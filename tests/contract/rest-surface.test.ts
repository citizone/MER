import assert from "node:assert/strict";
import test from "node:test";
import {
    ApiError,
    AuditStore,
    InMemoryAlertSink,
    MetricsRegistry,
    TraceStore,
} from "../../packages/backend-platform/src/index";

/** Matches an ApiError by its stable machine-readable code. */
function hasCode(code: string) {
    return (error: unknown) => error instanceof ApiError && error.code === code;
}
import {
    GetAuditEvent,
    ListAuditAlerts,
} from "../../packages/backend-modules/src/groups/system/modules/audit-activity/application/query-audit-log";
import { GetMetricsSnapshot } from "../../packages/backend-modules/src/groups/system/modules/architecture-operations/application/get-metrics";
import { ListModules } from "../../packages/backend-modules/src/groups/system/modules/architecture-operations/application/list-modules";
import { ListTraces } from "../../packages/backend-modules/src/groups/system/modules/architecture-operations/application/list-traces";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import type { Category } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import type { PublishedProduct } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import type { Tag } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Str0ng!Passw0rd";
const NOW = 1_700_000_000_000;

// ----- catalog CRUD (ARCH-18) ---------------------------------------------

test("catalog CRUD: create, duplicate SKU rejected, update, soft close, filters, pagination", async () => {
    const products = new ManageProducts(new InMemoryProductRepository());
    const created = await products.create(TENANT_A, {
        sku: " ao-1 ",
        name: "Áo thun",
    });
    assert.equal(created.sku, "AO-1");
    assert.equal(created.status, "active");
    await assert.rejects(
        () => products.create(TENANT_A, { sku: "AO-1", name: "Trùng" }),
        hasCode("PRODUCT_SKU_TAKEN"),
    );
    // The same SKU is fine in another tenant.
    await products.create(TENANT_B, { sku: "AO-1", name: "Tenant B copy" });

    const renamed = await products.update(TENANT_A, created.id, {
        name: "Áo thun mới",
    });
    assert.equal(renamed.name, "Áo thun mới");

    const listed = await products.list(TENANT_A, {}, { page: 1, pageSize: 10 });
    assert.equal(listed.total, 1);
    assert.equal(listed.items[0]?.id, created.id);
    const searched = await products.list(TENANT_A, { search: "thun" });
    assert.equal(searched.total, 1);

    const closed = await products.close(TENANT_A, created.id);
    assert.equal(closed.status, "closed");
    assert.equal(
        (await products.list(TENANT_A, { status: "active" })).total,
        0,
    );
    assert.equal(
        (await products.list(TENANT_A, { status: "closed" })).total,
        1,
    );
    // Cross-tenant reads see nothing.
    await assert.rejects(
        () => products.get(TENANT_B, created.id),
        hasCode("PRODUCT_NOT_FOUND"),
    );
});

// ----- architecture-operations: trace list, metrics, registry -------------

test("trace list is paginated, time-filtered and tenant-scoped", () => {
    const store = new TraceStore();
    const step = (startedAt: number) => ({
        name: "call",
        stage: "api" as const,
        startedAt,
        durationMs: 5,
        status: "ok" as const,
    });
    store.recordStep(TENANT_A, "corr-1", step(1000));
    store.recordStep(TENANT_A, "corr-2", step(3000));
    store.recordStep(TENANT_B, "corr-3", step(2000));
    const list = new ListTraces(store);
    const all = list.execute(TENANT_A, {}, { page: 1, pageSize: 10 });
    assert.equal(all.total, 2);
    assert.deepEqual(
        all.items.map((trace) => trace.correlationId),
        ["corr-2", "corr-1"],
        "newest first",
    );
    const windowed = list.execute(
        TENANT_A,
        { from: 1500 },
        { page: 1, pageSize: 10 },
    );
    assert.deepEqual(
        windowed.items.map((trace) => trace.correlationId),
        ["corr-2"],
    );
    const page2 = list.execute(TENANT_A, {}, { page: 2, pageSize: 1 });
    assert.equal(page2.total, 2);
    assert.equal(page2.items[0]?.correlationId, "corr-1");
    assert.equal(list.execute(TENANT_B, {}).total, 1);
});

test("metrics snapshot only returns the requesting tenant counters", () => {
    const registry = new MetricsRegistry();
    registry.increment("api_requests_total", { tenantId: TENANT_A });
    registry.increment("api_requests_total", { tenantId: TENANT_A });
    registry.increment("api_requests_total", { tenantId: TENANT_B });
    const snapshot = new GetMetricsSnapshot(registry).execute(TENANT_A);
    assert.equal(snapshot.length, 1);
    assert.equal(snapshot[0]?.value, 2);
    assert.equal(snapshot[0]?.labels.tenantId, TENANT_A.toLowerCase());
});

test("module registry serves the classification catalog with folders", () => {
    const modules = new ListModules().execute();
    const seo = modules.find((entry) => entry.slug === "product-seo");
    assert.equal(seo?.folder, "ecommerce");
    const accounts = modules.find((entry) => entry.slug === "user-accounts");
    assert.equal(accounts?.folder, "system");
});

// ----- audit-activity: event detail + alerts -------------------------------

test("audit event detail is tenant-scoped and alerts list only the tenant alerts", () => {
    const sink = new InMemoryAlertSink();
    const store = new AuditStore(sink);
    const input = {
        actorId: "user-1",
        objectType: "order",
        objectId: "order-1",
    };
    const sensitive = store.append({
        ...input,
        tenantId: TENANT_A,
        action: "data.export",
        timestamp: 2000,
    });
    store.append({
        ...input,
        tenantId: TENANT_A,
        action: "record.updated",
        timestamp: 3000,
    });
    store.append({
        ...input,
        tenantId: TENANT_B,
        action: "data.export",
        timestamp: 4000,
    });

    const getEvent = new GetAuditEvent(store);
    assert.equal(
        getEvent.execute(TENANT_A, sensitive.id).action,
        "data.export",
    );
    assert.throws(
        () => getEvent.execute(TENANT_B, sensitive.id),
        hasCode("AUDIT_EVENT_NOT_FOUND"),
    );

    const alerts = new ListAuditAlerts(sink).execute(TENANT_A);
    assert.equal(alerts.total, 1);
    assert.equal(alerts.items[0]?.eventId, sensitive.id);
    assert.equal(new ListAuditAlerts(sink).execute(TENANT_B).total, 1);
});

// ----- user-accounts: list page, profile, close ----------------------------

test("account list page filters by kind/status and paginates; cross-tenant is empty", () => {
    const service = new UserAccountsService(
        new InMemoryAccountStore(),
        new AuditStore(),
    );
    const { inviteToken } = service.inviteStaff(TENANT_A, {
        email: "staff@mer.example",
        displayName: "Staff",
    });
    service.registerCustomer(TENANT_A, {
        email: "khach@mer.example",
        displayName: "Khach",
        password: PASSWORD,
    });
    service.inviteStaff(TENANT_B, {
        email: "other@mer.example",
        displayName: "Other",
    });
    void inviteToken;

    const all = service.listAccountsPage(TENANT_A);
    assert.equal(all.total, 2);
    assert.equal(
        service.listAccountsPage(TENANT_A, { kind: "customer" }).total,
        1,
    );
    assert.equal(
        service.listAccountsPage(TENANT_A, { status: "invited" }).total,
        2,
    );
    assert.equal(
        service.listAccountsPage(TENANT_A, {}, { page: 2, pageSize: 1 }).items
            .length,
        1,
    );
    assert.equal(service.listAccountsPage(TENANT_B).total, 1);
    assert.equal(
        service.listAccountsPage("33333333-3333-4333-8333-333333333333").total,
        0,
    );
});

test("profile update patches preferences and rejects closed accounts; close anonymizes", () => {
    const service = new UserAccountsService(
        new InMemoryAccountStore(),
        new AuditStore(),
    );
    const { account, inviteToken } = service.inviteStaff(TENANT_A, {
        email: "staff@mer.example",
        displayName: "Staff",
    });
    service.acceptInvite(TENANT_A, inviteToken, PASSWORD);

    const updated = service.updateProfile(TENANT_A, account.id, {
        displayName: "Staff Mới",
        locale: "vi",
        timezone: "Asia/Ho_Chi_Minh",
        notificationPreferences: { email: true, sms: false },
    });
    assert.equal(updated.displayName, "Staff Mới");
    assert.equal(updated.profile.locale, "vi");
    assert.deepEqual(updated.profile.notificationPreferences, {
        email: true,
        sms: false,
    });
    assert.throws(
        () => service.updateProfile(TENANT_B, account.id, { locale: "en" }),
        hasCode("NOT_FOUND"),
    );
    assert.throws(
        () =>
            service.updateProfile(TENANT_A, account.id, { displayName: "  " }),
        hasCode("VALIDATION_ERROR"),
    );

    const closed = service.close(TENANT_A, account.id, "admin-1", {
        anonymize: true,
    });
    assert.equal(closed.status, "closed");
    assert.equal(closed.email, `anonymized-${account.id}@invalid.local`);
    assert.throws(
        () => service.updateProfile(TENANT_A, account.id, { locale: "en" }),
        hasCode("ACCOUNT_CLOSED"),
    );
});

// ----- product-seo admin lists ----------------------------------------------

function makeSeoService() {
    const products = new InMemoryPublishedProductStore();
    const categories = new InMemoryCategoryStore();
    const tags = new InMemoryTagStore();
    const service = new ProductSeoService(
        products,
        categories,
        tags,
        new RedirectRegistry(),
        () => NOW,
    );
    return { service, products, categories, tags };
}

function makePublished(
    overrides: Partial<PublishedProduct> = {},
): PublishedProduct {
    return {
        id: "p1",
        tenantId: TENANT_A,
        catalogProductId: "cat-1",
        status: "published",
        slug: "ao-thun",
        name: "Áo Thun",
        images: [{ url: "https://cdn.example.com/a.jpg", alt: "Áo" }],
        sku: "AT-1",
        price: { amount: 100000, currency: "VND" },
        availability: "in_stock",
        categoryIds: [],
        tagIds: [],
        createdAt: NOW,
        updatedAt: NOW,
        ...overrides,
    };
}

test("seo admin lists: products paginated by status, category tree nested, tags carry index status", () => {
    const { service, products, categories, tags } = makeSeoService();
    const root: Category = {
        id: "c1",
        tenantId: TENANT_A,
        slug: "thoi-trang",
        name: "Thời trang",
        createdAt: NOW,
        updatedAt: NOW,
    };
    const child: Category = {
        id: "c2",
        tenantId: TENANT_A,
        parentId: "c1",
        slug: "ao",
        name: "Áo",
        createdAt: NOW,
        updatedAt: NOW,
    };
    categories.upsert(root);
    categories.upsert(child);
    const tag: Tag = {
        id: "t1",
        tenantId: TENANT_A,
        slug: "ban-chay",
        name: "Bán chạy",
        createdAt: NOW,
        updatedAt: NOW,
    };
    tags.upsert(tag);
    products.upsert(
        makePublished({ id: "p1", tagIds: ["t1"], categoryIds: ["c2"] }),
    );
    products.upsert(
        makePublished({
            id: "p2",
            slug: "quan-jean",
            tagIds: ["t1"],
            updatedAt: NOW + 1,
        }),
    );
    products.upsert(
        makePublished({
            id: "p3",
            slug: "nhap",
            status: "draft",
            updatedAt: NOW + 2,
        }),
    );
    products.upsert(
        makePublished({ id: "p9", tenantId: TENANT_B, slug: "ao-thun" }),
    );

    const published = service.listPublishedProducts(
        TENANT_A,
        { status: "published" },
        { page: 1, pageSize: 1 },
    );
    assert.equal(published.total, 2);
    assert.equal(published.items[0]?.id, "p2", "newest first");
    assert.equal(service.listPublishedProducts(TENANT_A).total, 3);
    assert.equal(service.listPublishedProducts(TENANT_B).total, 1);

    const tree = service.listCategoryTree(TENANT_A);
    assert.equal(tree.length, 1);
    assert.equal(tree[0]?.category.id, "c1");
    assert.equal(tree[0]?.children[0]?.category.id, "c2");

    const overview = service.listTagsOverview(TENANT_A);
    assert.equal(overview.length, 1);
    assert.equal(overview[0]?.publishedProductCount, 2);
    assert.equal(
        overview[0]?.indexable,
        false,
        "below the 3-product index threshold",
    );
});
