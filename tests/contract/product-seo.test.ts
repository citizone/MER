import assert from "node:assert/strict";
import test from "node:test";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import {
    InMemoryCategoryStore,
    buildCategoryBreadcrumb,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import type { Category } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import {
    buildProductJsonLd,
    validateProductJsonLd,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/json-ld";
import {
    buildPageMetadata,
    renderSeoTemplate,
    robotsForPage,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/metadata";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import type { PublishedProduct } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import {
    RedirectRegistry,
    ensureUniqueSlug,
    slugifyVietnamese,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import type { Tag } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import {
    buildSeoMetadata,
    renderSeoTemplate as renderUiTemplate,
} from "../../packages/ui/src/seo";

const TENANT_A = "tenant-a";
const TENANT_B = "tenant-b";
const NOW = 1_700_000_000_000;

function makeProduct(
    overrides: Partial<PublishedProduct> = {},
): PublishedProduct {
    return {
        id: "p1",
        tenantId: TENANT_A,
        catalogProductId: "cat-1",
        status: "published",
        slug: "ao-thun-dep",
        name: "Áo Thun Đẹp",
        description: "Áo thun cotton thoáng mát",
        seoTitle: "Áo Thun Đẹp | MER",
        seoDescription: "Mua áo thun đẹp chính hãng",
        images: [
            {
                url: "https://cdn.example.com/ao-thun.jpg",
                alt: "Áo thun đẹp mặt trước",
            },
        ],
        brand: "MER",
        gtin: "8936000000017",
        sku: "AT-001",
        price: { amount: 199000, currency: "VND" },
        availability: "in_stock",
        categoryIds: [],
        tagIds: [],
        createdAt: NOW,
        updatedAt: NOW,
        ...overrides,
    };
}

function makeService() {
    const products = new InMemoryPublishedProductStore();
    const categories = new InMemoryCategoryStore();
    const tags = new InMemoryTagStore();
    const redirects = new RedirectRegistry();
    const service = new ProductSeoService(
        products,
        categories,
        tags,
        redirects,
        () => NOW,
    );
    service.registerStorefront({
        slug: "shop-a",
        tenantId: TENANT_A,
        name: "MER Shop A",
        baseUrl: "https://a.example.com",
        publicApiUrl: "https://api.example.com/api/v1/public/shop-a",
        defaultLocale: "vi",
        locales: ["vi", "en"],
    });
    service.registerStorefront({
        slug: "shop-b",
        tenantId: TENANT_B,
        name: "MER Shop B",
        baseUrl: "https://b.example.com",
        defaultLocale: "vi",
        locales: ["vi"],
    });
    return { service, products, categories, tags, redirects };
}

test("slugify strips Vietnamese diacritics and normalizes separators", () => {
    assert.equal(slugifyVietnamese("Áo Thun Đẹp Ơi!"), "ao-thun-dep-oi");
    assert.equal(slugifyVietnamese("Đường Ướt 123"), "duong-uot-123");
    assert.equal(slugifyVietnamese("Quần Âu & Vest (Mới)"), "quan-au-vest-moi");
    assert.equal(slugifyVietnamese("  --Giày--Thể Thao-- "), "giay-the-thao");
});

test("slugs are unique per tenant and independent across tenants", () => {
    const { products } = makeService();
    products.upsert(makeProduct({ id: "p1", slug: "ao-thun" }));
    const next = ensureUniqueSlug("ao-thun", (slug) =>
        products.slugExists(TENANT_A, slug),
    );
    assert.equal(next, "ao-thun-2");
    const otherTenant = ensureUniqueSlug("ao-thun", (slug) =>
        products.slugExists(TENANT_B, slug),
    );
    assert.equal(otherTenant, "ao-thun");
});

test("redirect registry resolves in one hop, flattens chains and rejects loops", () => {
    const registry = new RedirectRegistry();
    registry.register(TENANT_A, "ao-cu", "ao-moi");
    registry.register(TENANT_A, "ao-moi", "ao-moi-nhat");
    // Registering the second redirect rewrote the first one straight to the final target.
    assert.equal(registry.resolve(TENANT_A, "ao-cu"), "ao-moi-nhat");
    assert.equal(registry.resolve(TENANT_A, "ao-moi"), "ao-moi-nhat");
    assert.throws(
        () => registry.register(TENANT_A, "ao-moi-nhat", "ao-cu"),
        RangeError,
    );
    assert.throws(() => registry.register(TENANT_A, "x", "x"), RangeError);
    assert.equal(registry.resolve(TENANT_B, "ao-cu"), undefined);
});

test("product JSON-LD carries the Google-required fields and validates", () => {
    const product = makeProduct({ rating: { average: 4.8, count: 25 } });
    const jsonLd = buildProductJsonLd(
        product,
        "https://a.example.com/products/ao-thun-dep",
    );
    assert.equal(jsonLd["@type"], "Product");
    const offers = jsonLd.offers as Record<string, unknown>;
    assert.equal(offers.price, "199000.00");
    assert.equal(offers.priceCurrency, "VND");
    assert.equal(offers.availability, "https://schema.org/InStock");
    assert.equal(offers.itemCondition, "https://schema.org/NewCondition");
    assert.equal(jsonLd.gtin, "8936000000017");
    assert.ok(jsonLd.aggregateRating);
    assert.deepEqual(validateProductJsonLd(jsonLd), []);

    const broken = buildProductJsonLd(
        makeProduct({ images: [] }),
        "https://a.example.com/products/x",
    );
    const errors = validateProductJsonLd(broken);
    assert.ok(errors.some((error) => error.includes("image")));
    const noPrice = {
        ...jsonLd,
        offers: {
            priceCurrency: "VND",
            availability: "https://schema.org/InStock",
        },
    };
    assert.ok(
        validateProductJsonLd(noPrice).some((error) =>
            error.includes("offers.price"),
        ),
    );
});

test("category breadcrumb walks from the root down to the category", () => {
    const root: Category = {
        id: "c1",
        tenantId: TENANT_A,
        slug: "thoi-trang",
        name: "Thời trang",
        createdAt: NOW,
        updatedAt: NOW,
    };
    const mid: Category = {
        id: "c2",
        tenantId: TENANT_A,
        parentId: "c1",
        slug: "ao",
        name: "Áo",
        createdAt: NOW,
        updatedAt: NOW,
    };
    const leaf: Category = {
        id: "c3",
        tenantId: TENANT_A,
        parentId: "c2",
        slug: "ao-thun",
        name: "Áo thun",
        createdAt: NOW,
        updatedAt: NOW,
    };
    const chain = buildCategoryBreadcrumb([leaf, root, mid], "c3");
    assert.deepEqual(
        chain.map((category) => category.slug),
        ["thoi-trang", "ao", "ao-thun"],
    );
});

test("robots matrix: published indexable, draft noindex/nofollow, thin tag noindex/follow", () => {
    assert.equal(
        robotsForPage({ pageType: "product", status: "published" }),
        "index,follow",
    );
    assert.equal(
        robotsForPage({ pageType: "product", status: "draft" }),
        "noindex,nofollow",
    );
    assert.equal(
        robotsForPage({ pageType: "tag", publishedCount: 2 }),
        "noindex,follow",
    );
    assert.equal(
        robotsForPage({ pageType: "tag", publishedCount: 3 }),
        "index,follow",
    );
});

test("module metadata agrees with the ARCH-10 UI builder and its templates", () => {
    const metadata = buildPageMetadata({
        pageType: "product",
        baseUrl: "https://a.example.com",
        path: "/products/ao-thun-dep",
        vars: {
            name: "Áo Thun Đẹp",
            brand: "MER",
            price: "199000.00 VND",
            category: "Áo",
        },
        robots: robotsForPage({ pageType: "product", status: "published" }),
    });
    const ui = buildSeoMetadata({
        title: metadata.title,
        description: metadata.description,
        canonicalUrl: metadata.canonicalUrl,
        surface: "storefront",
    });
    assert.equal(metadata.robots, ui.robots);
    assert.equal(metadata.title, "Áo Thun Đẹp | MER");
    assert.equal(
        metadata.canonicalUrl,
        "https://a.example.com/products/ao-thun-dep",
    );
    const vars = { name: "Áo Thun Đẹp", brand: "MER" };
    assert.equal(
        renderSeoTemplate("{name} | {brand}", vars),
        renderUiTemplate("{name} | {brand}", vars),
    );
    assert.equal(
        renderSeoTemplate("{name} | {brand}", { name: "Áo Thun Đẹp" }),
        "Áo Thun Đẹp",
    );
});

test("tag page crosses the index threshold at exactly 3 published products", () => {
    const { service, products, tags } = makeService();
    const tag: Tag = {
        id: "t1",
        tenantId: TENANT_A,
        slug: "ban-chay",
        name: "Bán chạy",
        createdAt: NOW,
        updatedAt: NOW,
    };
    tags.upsert(tag);
    products.upsert(makeProduct({ id: "p1", tagIds: ["t1"] }));
    products.upsert(
        makeProduct({ id: "p2", slug: "ao-thun-2", tagIds: ["t1"] }),
    );
    let page = service.getPublicTag("shop-a", "ban-chay");
    assert.equal(page?.indexable, false);
    assert.equal(page?.metadata.robots, "noindex,follow");
    products.upsert(
        makeProduct({ id: "p3", slug: "ao-thun-3", tagIds: ["t1"] }),
    );
    page = service.getPublicTag("shop-a", "ban-chay");
    assert.equal(page?.indexable, true);
    assert.equal(page?.metadata.robots, "index,follow");
});

test("renaming a slug registers a 301 redirect and public lookup follows it", () => {
    const { service, products } = makeService();
    products.upsert(makeProduct({ id: "p1", slug: "ao-thun" }));
    const renamed = service.renameProductSlug(TENANT_A, "p1", "Áo Thun Mới");
    assert.equal(renamed.slug, "ao-thun-moi");
    const lookup = service.getPublicProduct("shop-a", "ao-thun");
    assert.equal(lookup?.kind, "redirect");
    if (lookup?.kind === "redirect")
        assert.equal(lookup.url, "https://a.example.com/products/ao-thun-moi");
    const page = service.getPublicProduct("shop-a", "ao-thun-moi");
    assert.equal(page?.kind, "page");
});

test("cross-tenant: storefront B never sees tenant A products, even with the same slug", () => {
    const { service, products } = makeService();
    products.upsert(
        makeProduct({ id: "p1", tenantId: TENANT_A, slug: "ao-thun" }),
    );
    assert.equal(service.getPublicProduct("shop-b", "ao-thun"), undefined);
    products.upsert(
        makeProduct({
            id: "p9",
            tenantId: TENANT_B,
            slug: "ao-thun",
            name: "Áo của B",
        }),
    );
    const pageB = service.getPublicProduct("shop-b", "ao-thun");
    assert.equal(pageB?.kind, "page");
    if (pageB?.kind === "page")
        assert.equal(pageB.page.product.tenantId, TENANT_B);
    const feedB = service.getMerchantFeed("shop-b");
    assert.deepEqual(feedB.includedProductIds, ["p9"]);
});

test("draft products are not served on public pages", () => {
    const { service, products } = makeService();
    products.upsert(
        makeProduct({ id: "p1", slug: "ao-nhap", status: "draft" }),
    );
    assert.equal(service.getPublicProduct("shop-a", "ao-nhap"), undefined);
    service.publishProduct(TENANT_A, "p1");
    assert.equal(service.getPublicProduct("shop-a", "ao-nhap")?.kind, "page");
    service.unpublishProduct(TENANT_A, "p1");
    assert.equal(service.getPublicProduct("shop-a", "ao-nhap"), undefined);
});
