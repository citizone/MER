import assert from "node:assert/strict";
import test from "node:test";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import {
    runSeoAudit,
    summarizeGsc,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/audit";
import { InMemoryCategoryStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/category";
import { buildHreflangLinks } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/hreflang";
import {
    generateGoogleMerchantFeed,
    validateMerchantItem,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/merchant-feed";
import { InMemoryPublishedProductStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import type { PublishedProduct } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/published-product";
import { RedirectRegistry } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/slug";
import {
    generateRobotsTxt,
    generateSitemaps,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/sitemap";
import { InMemoryTagStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";
import type { Tag } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/tag";

const TENANT = "tenant-a";
const NOW = 1_700_000_000_000;

function makeProduct(
    overrides: Partial<PublishedProduct> = {},
): PublishedProduct {
    return {
        id: "p1",
        tenantId: TENANT,
        catalogProductId: "cat-1",
        status: "published",
        slug: "ao-thun",
        name: "Áo & Thun",
        description: "Áo thun <đẹp> & bền",
        seoTitle: "Áo Thun | MER",
        seoDescription: "Mua áo thun",
        images: [{ url: "https://cdn.example.com/a.jpg", alt: "Áo thun" }],
        brand: "MER",
        gtin: "8936000000017",
        sku: "AT-001",
        price: { amount: 123000, currency: "VND" },
        availability: "in_stock",
        categoryIds: [],
        tagIds: [],
        createdAt: NOW,
        updatedAt: NOW,
        ...overrides,
    };
}

test("sitemap splits at the configured limit and keeps lastmod + image titles", () => {
    const products = [1, 2, 3, 4, 5].map((n) =>
        makeProduct({ id: `p${n}`, slug: `sp-${n}`, updatedAt: NOW + n }),
    );
    const tag: Tag = {
        id: "t1",
        tenantId: TENANT,
        slug: "hot",
        name: "Hot",
        createdAt: NOW,
        updatedAt: NOW,
    };
    const thinTag: Tag = {
        id: "t2",
        tenantId: TENANT,
        slug: "thin",
        name: "Thin",
        createdAt: NOW,
        updatedAt: NOW,
    };
    const result = generateSitemaps({
        siteBaseUrl: "https://a.example.com",
        sitemapBaseUrl: "https://api.example.com/api/v1/public/shop-a",
        products,
        categories: [],
        tags: [tag, thinTag],
        tagProductCounts: new Map([
            ["t1", 3],
            ["t2", 1],
        ]),
        maxUrlsPerSitemap: 2,
    });
    const productFiles = result.files.filter((file) =>
        file.name.startsWith("sitemap-products"),
    );
    assert.deepEqual(
        productFiles.map((file) => file.name),
        [
            "sitemap-products.xml",
            "sitemap-products-2.xml",
            "sitemap-products-3.xml",
        ],
    );
    assert.ok(result.indexXml.includes("sitemap-products-3.xml"));
    assert.ok(productFiles[0].xml.includes(new Date(NOW + 1).toISOString()));
    assert.ok(
        productFiles[0].xml.includes("<image:title>Áo thun</image:title>"),
    );
    const tagFile = result.files.find(
        (file) => file.name === "sitemap-tags.xml",
    );
    assert.ok(tagFile?.xml.includes("/tags/hot"));
    assert.ok(!tagFile?.xml.includes("/tags/thin"));
});

test("robots.txt allows crawling, blocks internal paths and ends with the sitemap", () => {
    const robots = generateRobotsTxt({
        sitemapUrl: "https://api.example.com/api/v1/public/shop-a/sitemap.xml",
    });
    const lines = robots.split("\n");
    assert.equal(lines[0], "User-agent: *");
    assert.ok(lines.includes("Disallow: /api/"));
    assert.equal(
        lines[lines.length - 1],
        "Sitemap: https://api.example.com/api/v1/public/shop-a/sitemap.xml",
    );
});

test("merchant feed emits required g: fields, escapes XML and reports identifier gaps", () => {
    const valid = makeProduct();
    const noIdentifier = makeProduct({
        id: "p2",
        slug: "khong-ma",
        gtin: undefined,
        mpn: undefined,
        sku: "KM-002",
    });
    const feed = generateGoogleMerchantFeed([valid, noIdentifier], {
        baseUrl: "https://a.example.com",
        storefrontName: "MER Shop A",
        generatedAt: NOW,
    });
    assert.deepEqual(feed.includedProductIds, ["p1"]);
    assert.equal(feed.problems.length, 1);
    assert.equal(feed.problems[0].productId, "p2");
    assert.ok(
        feed.problems[0].errors.some((error) => error.includes("gtin or mpn")),
    );
    assert.ok(feed.xml.includes("<g:id>AT-001</g:id>"));
    assert.ok(feed.xml.includes("<g:price>123000.00 VND</g:price>"));
    assert.ok(feed.xml.includes("<g:availability>in_stock</g:availability>"));
    assert.ok(feed.xml.includes("<g:gtin>8936000000017</g:gtin>"));
    assert.ok(feed.xml.includes("Áo &amp; Thun"));
    assert.ok(feed.xml.includes("Áo thun &lt;đẹp&gt; &amp; bền"));
    assert.deepEqual(validateMerchantItem(valid), []);
});

test("hreflang set covers every locale plus x-default at the default locale", () => {
    const links = buildHreflangLinks({
        baseUrl: "https://a.example.com",
        path: "/products/ao-thun",
        locales: ["vi", "en"],
        defaultLocale: "vi",
    });
    assert.deepEqual(links, [
        { hreflang: "vi", href: "https://a.example.com/vi/products/ao-thun" },
        { hreflang: "en", href: "https://a.example.com/en/products/ao-thun" },
        {
            hreflang: "x-default",
            href: "https://a.example.com/vi/products/ao-thun",
        },
    ]);
});

test("audit flags duplicate titles, missing alt text and broken redirects", () => {
    const report = runSeoAudit({
        tenantId: TENANT,
        products: [
            makeProduct({ id: "p1", slug: "sp-1", seoTitle: "Trùng Title" }),
            makeProduct({
                id: "p2",
                slug: "sp-2",
                seoTitle: "Trùng Title",
                images: [{ url: "https://cdn.example.com/b.jpg", alt: "" }],
            }),
        ],
        categories: [],
        tags: [],
        redirects: [{ from: "sp-cu", to: "khong-ton-tai" }],
        existingSlugs: new Set(["sp-1", "sp-2"]),
        checkedAt: NOW,
    });
    const codes = report.issues.map((issue) => issue.code);
    assert.ok(codes.includes("DUPLICATE_TITLE"));
    assert.ok(codes.includes("MISSING_IMAGE_ALT"));
    assert.ok(codes.includes("BROKEN_REDIRECT"));
    assert.ok(report.score < 100);
});

test("service audit report and GSC summary aggregate correctly", () => {
    const products = new InMemoryPublishedProductStore();
    const service = new ProductSeoService(
        products,
        new InMemoryCategoryStore(),
        new InMemoryTagStore(),
        new RedirectRegistry(),
        () => NOW,
    );
    products.upsert(
        makeProduct({
            id: "p1",
            seoTitle: undefined,
            seoDescription: undefined,
        }),
    );
    const report = service.getAuditReport(TENANT);
    assert.ok(
        report.issues.some((issue) => issue.code === "MISSING_SEO_TITLE"),
    );
    assert.ok(
        report.issues.some((issue) => issue.code === "MISSING_SEO_DESCRIPTION"),
    );

    const summary = summarizeGsc([
        {
            page: "/products/ao-thun",
            clicks: 30,
            impressions: 100,
            ctr: 0.3,
            position: 5,
        },
        {
            page: "/products/quan",
            clicks: 10,
            impressions: 300,
            ctr: 0.033,
            position: 9,
        },
    ]);
    assert.equal(summary.totalClicks, 40);
    assert.equal(summary.totalImpressions, 400);
    assert.equal(summary.ctr, 0.1);
    assert.equal(summary.averagePosition, 8);
});
