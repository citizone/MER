import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	PATH_MODULE_ALIASES,
	entitlementEnforcementMode,
	moduleSlugFromApiPath,
	routeRegistry,
	toCsv,
} from "../../packages/backend-platform/src/index";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../support/api-harness";

/**
 * CONT-BE-2112 backend continuation (no real goods / credentials):
 * entitlement enforcement safety (complete route-base alias map +
 * report dry-run mode), idempotent public writes (submission /
 * classified seller post, food order, Tech review), and the
 * import/export API (catalog import+export, audit export,
 * notifications export) with tenant isolation.
 */

test("entitlement aliases: every org-scoped route base maps to a catalog module", () => {
	const catalog = new Set(MODULE_CATALOG.map((entry) => entry.slug));
	const bases = new Map<string, string>();
	for (const route of routeRegistry(process.cwd())) {
		const match = /^orgs\/:orgId\/([a-z0-9-]+)/.exec(route.path);
		if (match) bases.set(match[1]!, route.module);
	}
	assert.ok(bases.size >= 60, `expected many bases, got ${bases.size}`);
	for (const [base, owner] of bases) {
		const slug = moduleSlugFromApiPath(
			`/api/v1/orgs/${randomUUID()}/${base}/anything`,
		);
		assert.equal(
			slug,
			owner,
			`base ${base} must resolve to its owning module ${owner}, got ${slug}`,
		);
		assert.ok(catalog.has(slug!), `${slug} must be a catalog module`);
	}
	// The previously-bypassing aliases, spot-checked.
	assert.equal(
		moduleSlugFromApiPath("/api/v1/orgs/x/audit-logs"),
		"audit-activity",
	);
	assert.equal(
		moduleSlugFromApiPath("/api/v1/orgs/x/automation/api-keys"),
		"automation-api",
	);
	assert.equal(moduleSlugFromApiPath("/api/v1/orgs/x/pos/orders"), "pos-sales");
	assert.equal(moduleSlugFromApiPath("/api/v1/public/mer-platform/x"), null);
	assert.ok(Object.keys(PATH_MODULE_ALIASES).length >= 37);
});

test("entitlement mode: off by default, report dry-run, on enforces", () => {
	assert.equal(entitlementEnforcementMode({}), "off");
	assert.equal(
		entitlementEnforcementMode({ MER_ENTITLEMENT_ENFORCEMENT: "report" }),
		"report",
	);
	assert.equal(
		entitlementEnforcementMode({ MER_ENTITLEMENT_ENFORCEMENT: " ON " }),
		"on",
	);
	assert.equal(
		entitlementEnforcementMode({ MER_ENTITLEMENT_ENFORCEMENT: "yes" }),
		"off",
	);
});

test("csv: BOM, quoting and formula-injection neutralisation", () => {
	const csv = toCsv(["a", "b"], [["=SUM(A1:A2)", 'x,"y"'], ["@evil", null]]);
	assert.ok(csv.startsWith("\uFEFF"));
	assert.ok(csv.includes(`"'=SUM(A1:A2)"`));
	assert.ok(csv.includes(`"x,""y"""`));
	assert.ok(csv.includes(`"'@evil"`));
});

test("review idempotency: replay returns original pending review, conflict 409", async () => {
	const tenantId = randomUUID();
	const catalog = new ManageProducts(new InMemoryProductRepository());
	catalog.ensureCatalogBootstrap(tenantId);
	const product = await catalog.create(tenantId, {
		sku: "REV-IDEM-1",
		name: "San pham review",
	});
	const input = {
		authorName: "Pham Van D",
		rating: 5,
		content: "Dung tot",
	};
	const first = await catalog.createReview(tenantId, product.id, input, {
		forcePending: true,
		idempotencyKey: "cont-be-review-1",
	});
	assert.equal(first.status, "pending");
	const replay = await catalog.createReview(tenantId, product.id, input, {
		forcePending: true,
		idempotencyKey: "cont-be-review-1",
	});
	assert.equal(replay.id, first.id);
	await assert.rejects(
		catalog.createReview(
			tenantId,
			product.id,
			{ ...input, rating: 1 },
			{ forcePending: true, idempotencyKey: "cont-be-review-1" },
		),
		(error: unknown) =>
			typeof error === "object" &&
			error !== null &&
			(error as { code?: string }).code === "IDEMPOTENCY_KEY_REUSED",
	);
	const list = await catalog.listReviews(tenantId, { productId: product.id });
	assert.equal(list.total, 1);
	// The stored hash never reaches the public review view.
	const publicReviews = await catalog.publicProductReviews(
		tenantId,
		product.id,
	);
	assert.equal(publicReviews.total, 0); // still pending moderation
});

// ── HTTP E2E ─────────────────────────────────────────────────────────

let api: TestApi;
let owner: TestActor;
let other: TestActor;
let tenant: string;
const siteKey = `cb-${randomUUID().slice(0, 8)}`;
const pub = `/public/mer-platform/${siteKey}`;

function req(
	method: string,
	path: string,
	body?: unknown,
	token?: string,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	other = await api.createActor(api.newTenant(), "owner");
	const base = `/orgs/${tenant}/mer-platform`;
	const put = await req("PUT", `${base}/settings`, { siteKey }, owner.token);
	assert.equal(put.status, 200, JSON.stringify(put.body));
	const publish = await req("POST", `${base}/settings/publish`, {}, owner.token);
	assert.equal(publish.status, 201, JSON.stringify(publish.body));
	// One published dish for the food-order idempotency flow.
	const dish = await req(
		"POST",
		`${base}/items`,
		{
			kind: "food-item",
			slug: "banh-trang-tron",
			locale: "vi",
			title: "Bánh tráng trộn",
			summary: "Bánh tráng trộn",
			body: "Bánh tráng trộn",
			data: { category: "an-vat", priceVnd: 25000, unit: "phần", available: true },
		},
		owner.token,
	);
	assert.equal(dish.status, 201, JSON.stringify(dish.body));
	const published = await req(
		"POST",
		`${base}/items/${dish.body.data.id}/transition`,
		{ to: "published" },
		owner.token,
	);
	assert.equal(published.status, 201, JSON.stringify(published.body));
});
after(async () => {
	await api.close();
});

test("submission idempotency: replay returns original, different payload 409, invalid key collected", async () => {
	const payload = {
		kind: "contact",
		name: "Nguyen Van A",
		phone: "0901234567",
		subject: "Tu van",
		message: "Can tu van website",
		idempotencyKey: "cont-be-submission-1",
	};
	const first = await req("POST", `${pub}/submissions`, payload);
	assert.equal(first.status, 201, JSON.stringify(first.body));
	const replay = await req("POST", `${pub}/submissions`, payload);
	assert.equal(replay.status, 201, JSON.stringify(replay.body));
	assert.equal(replay.body.data.id, first.body.data.id);
	assert.equal(replay.body.data.replayed, true);
	const conflict = await req("POST", `${pub}/submissions`, {
		...payload,
		message: "Noi dung khac han",
	});
	assert.equal(conflict.status, 409, JSON.stringify(conflict.body));
	assert.equal(conflict.body.error.code, "IDEMPOTENCY_KEY_REUSED");
	const badKey = await req("POST", `${pub}/submissions`, {
		...payload,
		idempotencyKey: "x",
	});
	assert.equal(badKey.status, 400, JSON.stringify(badKey.body));
	// Admin inbox holds exactly one row for the replayed submission.
	const inbox = await req(
		"GET",
		`/orgs/${tenant}/mer-platform/submissions?search=0901234567`,
		undefined,
		owner.token,
	);
	assert.equal(inbox.status, 200, JSON.stringify(inbox.body));
	assert.equal(inbox.body.data.total, 1);
});

test("classified seller post idempotency: one pending listing on replay", async () => {
	const payload = {
		title: "Ban laptop cu con tot",
		categoryCode: "dien-tu",
		description: "Laptop cu, pin tot, bao hanh 1 thang",
		province: "Ho Chi Minh",
		priceVnd: 5000000,
		name: "Tran Van B",
		phone: "0912345678",
		idempotencyKey: "cont-be-listing-1",
	};
	const first = await req("POST", `${pub}/classifieds/listings`, payload);
	assert.equal(first.status, 201, JSON.stringify(first.body));
	assert.equal(first.body.data.status, "pending");
	const replay = await req("POST", `${pub}/classifieds/listings`, payload);
	assert.equal(replay.status, 201, JSON.stringify(replay.body));
	assert.equal(replay.body.data.id, first.body.data.id);
	assert.equal(replay.body.data.replayed, true);
	const admin = await req(
		"GET",
		`/orgs/${tenant}/classifieds/listings?search=laptop`,
		undefined,
		owner.token,
	);
	assert.equal(admin.status, 200, JSON.stringify(admin.body));
	const rows = admin.body.data.items ?? admin.body.data;
	assert.equal(
		rows.filter((row: { id: string }) => row.id === first.body.data.id).length,
		1,
	);
});

test("food order idempotency: replay returns same kitchen ticket", async () => {
	const payload = {
		name: "Le Thi C",
		phone: "0923456789",
		address: "123 Le Loi, Quan 1",
		lines: [{ slug: "banh-trang-tron", quantity: 2 }],
		idempotencyKey: "cont-be-food-1",
	};
	const first = await req("POST", `${pub}/food/orders`, payload);
	assert.equal(first.status, 201, JSON.stringify(first.body));
	assert.equal(first.body.data.subtotalVnd, 50000);
	const replay = await req("POST", `${pub}/food/orders`, payload);
	assert.equal(replay.status, 201, JSON.stringify(replay.body));
	assert.equal(replay.body.data.code, first.body.data.code);
	assert.equal(replay.body.data.replayed, true);
	const conflict = await req("POST", `${pub}/food/orders`, {
		...payload,
		lines: [{ slug: "banh-trang-tron", quantity: 3 }],
	});
	assert.equal(conflict.status, 409, JSON.stringify(conflict.body));
	const board = await req(
		"GET",
		`/orgs/${tenant}/mer-platform/food-orders?search=${first.body.data.code}`,
		undefined,
		owner.token,
	);
	assert.equal(board.status, 200, JSON.stringify(board.body));
	assert.equal(board.body.data.total, 1);
});

test("catalog import: dry-run, draft create + variant, SKU-idempotent re-import, all-errors validation", async () => {
	const rows = [
		{
			sku: "CONT-IMP-1",
			name: "Laptop import test",
			category: "laptop",
			brand: "MER Test Brand",
			priceVnd: 15000000,
			compareAtPriceVnd: 17000000,
		},
		{ sku: "CONT-IMP-2", name: "Chuot import test" },
	];
	const dry = await req(
		"POST",
		`/orgs/${tenant}/products/import`,
		{ dryRun: true, rows },
		owner.token,
	);
	assert.equal(dry.status, 201, JSON.stringify(dry.body));
	assert.deepEqual(dry.body.data.wouldCreate, ["CONT-IMP-1", "CONT-IMP-2"]);
	assert.deepEqual(dry.body.data.created, []);

	const bad = await req(
		"POST",
		`/orgs/${tenant}/products/import`,
		{
			rows: [
				{ sku: "", name: "X", priceVnd: -5, hacker: true },
				{ sku: "CONT-IMP-1", name: "Dup A" },
				{ sku: "CONT-IMP-1", name: "Dup B" },
			],
		},
		owner.token,
	);
	assert.equal(bad.status, 400, JSON.stringify(bad.body));
	const fields = (bad.body.error.details.fields as { field: string }[]).map(
		(f) => f.field,
	);
	for (const expected of [
		"rows[0].sku",
		"rows[0].priceVnd",
		"rows[0].hacker",
		"rows[2].sku",
	])
		assert.ok(fields.includes(expected), `missing ${expected} in ${fields}`);

	const imported = await req(
		"POST",
		`/orgs/${tenant}/products/import`,
		{ rows },
		owner.token,
	);
	assert.equal(imported.status, 201, JSON.stringify(imported.body));
	assert.equal(imported.body.data.created.length, 2);
	// Imported = draft, never auto-published to the public catalog.
	const list = await req(
		"GET",
		`/orgs/${tenant}/products?q=CONT-IMP-1`,
		undefined,
		owner.token,
	);
	assert.equal(list.status, 200, JSON.stringify(list.body));
	const product = list.body.data.items[0];
	assert.equal(product.publishStatus, "draft");
	assert.equal(product.priceMinVnd, 15000000);

	const again = await req(
		"POST",
		`/orgs/${tenant}/products/import`,
		{ rows },
		owner.token,
	);
	assert.equal(again.status, 201, JSON.stringify(again.body));
	assert.deepEqual(again.body.data.created, []);
	assert.equal(again.body.data.skipped.length, 2);

	// Cross-tenant: the other tenant importing the same SKU creates its
	// own product; it never sees this tenant's rows.
	const otherImport = await req(
		"POST",
		`/orgs/${other.tenantId}/products/import`,
		{ rows: [rows[0]] },
		other.token,
	);
	assert.equal(otherImport.status, 201, JSON.stringify(otherImport.body));
	assert.equal(otherImport.body.data.created.length, 1);
	assert.notEqual(
		otherImport.body.data.created[0].id,
		imported.body.data.created[0].id,
	);
});

test("exports: catalog/audit/notifications CSV, tenant + recipient scoped", async () => {
	const catalogCsv = await req(
		"GET",
		`/orgs/${tenant}/products/export.csv?q=CONT-IMP`,
		undefined,
		owner.token,
	);
	assert.equal(catalogCsv.status, 200, JSON.stringify(catalogCsv.body));
	assert.match(
		catalogCsv.headers.get("content-type") ?? "",
		/text\/csv/,
	);
	assert.ok(String(catalogCsv.body).includes("CONT-IMP-1"));
	assert.ok(!String(catalogCsv.body).includes("costPrice"));

	const auditCsv = await req(
		"GET",
		`/orgs/${tenant}/audit-logs/export.csv`,
		undefined,
		owner.token,
	);
	assert.equal(auditCsv.status, 200, JSON.stringify(auditCsv.body));
	assert.ok(String(auditCsv.body).includes('"hash"'));
	// Excel twin: OOXML zip payload + spreadsheet content type;
	// unauthenticated export refused like the CSV.
	const auditXlsx = await req(
		"GET",
		`/orgs/${tenant}/audit-logs/export.xlsx`,
		undefined,
		owner.token,
	);
	assert.equal(auditXlsx.status, 200);
	assert.match(
		auditXlsx.headers.get("content-type") ?? "",
		/spreadsheetml\.sheet/,
	);
	assert.match(
		auditXlsx.headers.get("content-disposition") ?? "",
		/mer-audit-logs\.xlsx/,
	);
	assert.ok(String(auditXlsx.body).startsWith("PK"));
	assert.ok(String(auditXlsx.body).includes("xl/worksheets/sheet1.xml"));
	const anonXlsx = await req("GET", `/orgs/${tenant}/audit-logs/export.xlsx`);
	assert.equal(anonXlsx.status, 401);
	// Another tenant's export must not contain this tenant's events:
	// header-only or its own rows, never our submission action rows
	// referencing our tenant id.
	const otherAudit = await req(
		"GET",
		`/orgs/${other.tenantId}/audit-logs/export.csv`,
		undefined,
		other.token,
	);
	assert.equal(otherAudit.status, 200);
	assert.ok(!String(otherAudit.body).includes(tenant));

	const notifCsv = await req(
		"GET",
		`/orgs/${tenant}/notifications/export.csv`,
		undefined,
		owner.token,
	);
	assert.equal(notifCsv.status, 200, JSON.stringify(notifCsv.body));
	assert.ok(String(notifCsv.body).includes('"title"'));
	// Unauthenticated export is refused.
	const anon = await req("GET", `/orgs/${tenant}/notifications/export.csv`);
	assert.equal(anon.status, 401);
});

test("public SEO sitemap file: unknown storefront/file is a clean 404, never 401/5xx", async () => {
	const missing = await req(
		"GET",
		"/public/khong-co-storefront-nay/sitemaps/products.xml",
	);
	assert.equal(missing.status, 404, JSON.stringify(missing.body));
});

test("entitlement guard E2E: report stamps would-refuse, on refuses aliased module, core stays open", async () => {
	const previous = process.env.MER_ENTITLEMENT_ENFORCEMENT;
	try {
		// automation-api is growth+; this tenant has no registry tier,
		// so it resolves to the starter default. The aliased base
		// /automation must resolve to automation-api (the old bypass).
		process.env.MER_ENTITLEMENT_ENFORCEMENT = "report";
		const reported = await req(
			"GET",
			`/orgs/${tenant}/automation/api-keys`,
			undefined,
			owner.token,
		);
		assert.equal(reported.status, 200, JSON.stringify(reported.body));
		assert.equal(
			reported.headers.get("x-mer-entitlement-module"),
			"automation-api",
		);
		assert.match(
			reported.headers.get("x-mer-entitlement-decision") ?? "",
			/^would-refuse:/,
		);
		process.env.MER_ENTITLEMENT_ENFORCEMENT = "on";
		const refused = await req(
			"GET",
			`/orgs/${tenant}/automation/api-keys`,
			undefined,
			owner.token,
		);
		assert.equal(refused.status, 403, JSON.stringify(refused.body));
		// CORE module (audit-activity via the /audit-logs alias) stays
		// reachable so the tenant can always see why it was refused.
		const core = await req(
			"GET",
			`/orgs/${tenant}/audit-logs`,
			undefined,
			owner.token,
		);
		assert.equal(core.status, 200, JSON.stringify(core.body));
	} finally {
		if (previous === undefined)
			delete process.env.MER_ENTITLEMENT_ENFORCEMENT;
		else process.env.MER_ENTITLEMENT_ENFORCEMENT = previous;
	}
});
