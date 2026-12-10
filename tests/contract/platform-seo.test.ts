import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { InMemoryPlatformSeoStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-store";
import { MockSearchProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/search-provider";

const ACTOR = "seo-operator-1";

// Fake DNS TXT zone: seedTenant publishes the issued token here,
// mirroring the operator adding the TXT record at their registrar.
const dnsTxt = new Map<string, string[][]>();

function makeService(): PlatformSeoService {
  dnsTxt.clear();
  return new PlatformSeoService(
    new InMemoryPlatformSeoStore(),
    new AuditStore(),
    new OutboxStore(),
    new MockSearchProvider(),
    undefined,
    { dnsTxtResolver: async (hostname) => dnsTxt.get(hostname) ?? [] },
  );
}

async function verifySeeded(service: PlatformSeoService, tenantId: string) {
  await service.verifyDomain(ACTOR, tenantId, "shop.example.com");
}

function throwsCode(fn: () => unknown, code: string) {
  assert.throws(
    fn,
    (error: unknown) => error instanceof ApiError && error.code === code,
  );
}

function seedTenant(service: PlatformSeoService, tenantId: string) {
  const settings = service.updateSettings(ACTOR, tenantId, {
    siteName: "MER Shop",
    defaultLocale: "vi",
    locales: ["vi", "en"],
    domains: [{ domain: "shop.example.com", isPrimary: true }],
  });
  dnsTxt.set("shop.example.com", [
    [settings.domains[0]!.verificationToken!],
  ]);
  return settings;
}

const LONG_DESCRIPTION =
  "Day la bai viet huong dan chi tiet ve cach chon mua san pham phu hop voi nhu cau su dung hang ngay cua gia dinh Viet Nam hien dai ngay nay nhe ban";

test("settings: domain verification accepts only the generated token in DNS TXT", async () => {
  const service = makeService();
  const settings = seedTenant(service, "org-1");
  const domain = settings.domains[0];
  assert.ok(domain);
  assert.ok(domain.verificationToken?.startsWith("mer-seo-site-verification="));
  assert.equal(domain.verificationStatus, "pending");
  // Wrong TXT value in DNS: refused.
  dnsTxt.set("shop.example.com", [["mer-seo-site-verification=wrong"]]);
  await assert.rejects(
    service.verifyDomain(ACTOR, "org-1", "shop.example.com"),
    (error: unknown) =>
      error instanceof ApiError && error.code === "VALIDATION_FAILED",
  );
  // Issued token published in DNS: verified.
  dnsTxt.set("shop.example.com", [[domain.verificationToken!]]);
  const verified = await service.verifyDomain(
    ACTOR,
    "org-1",
    "shop.example.com",
  );
  assert.equal(verified.verificationStatus, "verified");
});

test("metadata: product resolves through the shared template; page type uses site vars", async () => {
  const service = makeService();
  seedTenant(service, "org-1");
  await verifySeeded(service, "org-1");
  service.registerEntity(ACTOR, "org-1", {
    entityType: "product",
    entityId: "p1",
    module: "catalog-inventory",
    pageType: "product",
    path: "/products/ao-thun-mer",
    localePaths: { en: "/en/products/ao-thun-mer" },
    vars: {
      name: "Áo thun MER",
      brand: "MER",
      category: "Áo",
      price: "199000 VND",
    },
  });
  const product = service.resolveMetadataFor("org-1", {
    pageType: "product",
    path: "/products/ao-thun-mer",
    entityType: "product",
    entityId: "p1",
  });
  assert.equal(product.title, "Áo thun MER | MER");
  assert.equal(product.description, "Áo thun MER — Áo · 199000 VND");
  assert.equal(
    product.canonicalUrl,
    "https://shop.example.com/products/ao-thun-mer",
  );
  assert.equal(product.openGraph.type, "product");
  assert.equal(product.robots, "index,follow");
  assert.deepEqual(
    product.hreflang.map((entry) => entry.locale),
    ["en", "x-default"],
  );

  const category = service.resolveMetadataFor("org-1", {
    pageType: "category",
    path: "/categories/ao",
    vars: { name: "Áo" },
  });
  assert.equal(category.title, "Áo | MER Shop");
  assert.equal(category.canonicalUrl, "https://shop.example.com/categories/ao");
});

test("slugs: a second owner for the same slug is a 409 conflict", () => {
  const service = makeService();
  seedTenant(service, "org-1");
  service.registerSlug(ACTOR, "org-1", {
    slug: "ao-thun-mer",
    entityType: "product",
    entityId: "p1",
    module: "catalog-inventory",
  });
  throwsCode(
    () =>
      service.registerSlug(ACTOR, "org-1", {
        slug: "ao-thun-mer",
        entityType: "product",
        entityId: "p2",
        module: "catalog-inventory",
      }),
    "CONFLICT",
  );
});

test("redirects: loops and chains are rejected; a clean rule resolves 301", () => {
  const service = makeService();
  seedTenant(service, "org-1");
  const rule = service.registerRedirect(ACTOR, "org-1", {
    fromPath: "/old-a",
    toPath: "/products/ao-thun-mer",
  });
  assert.equal(rule.statusCode, 301);
  // Self-loop.
  throwsCode(
    () =>
      service.registerRedirect(ACTOR, "org-1", {
        fromPath: "/old-c",
        toPath: "/old-c",
      }),
    "VALIDATION_FAILED",
  );
  // Chain: target is itself a redirect source.
  throwsCode(
    () =>
      service.registerRedirect(ACTOR, "org-1", {
        fromPath: "/old-b",
        toPath: "/old-a",
      }),
    "VALIDATION_FAILED",
  );
  // Two-cycle: pointing the target back at the source closes a loop.
  throwsCode(
    () =>
      service.registerRedirect(ACTOR, "org-1", {
        fromPath: "/products/ao-thun-mer",
        toPath: "/old-a",
      }),
    "VALIDATION_FAILED",
  );
  const decision = service.resolvePath("org-1", "/old-a");
  assert.equal(decision.statusCode, 301);
  assert.equal(decision.location, "/products/ao-thun-mer");
  const missing = service.resolvePath("org-1", "/khong-ton-tai");
  assert.equal(missing.statusCode, 404);
});

test("sitemap: the index aggregates two providers with correct counts and image entries", async () => {
  const service = makeService();
  seedTenant(service, "org-1");
  await verifySeeded(service, "org-1");
  service.registerSitemapProvider(ACTOR, "org-1", {
    module: "product-seo",
    type: "products",
    urls: [
      {
        path: "/products/ao-thun-mer",
        images: [
          {
            url: "https://cdn.example.com/ao.jpg",
            title: "Áo thun MER",
          },
        ],
      },
      { path: "/products/quan-jean" },
    ],
  });
  service.registerSitemapProvider(ACTOR, "org-1", {
    module: "content",
    type: "articles",
    urls: [{ path: "/tin-tuc/bai-1" }],
  });
  const index = service.sitemapIndex("org-1");
  assert.equal(index.totalUrls, 3);
  assert.equal(index.files.length, 2);
  assert.ok(index.indexXml.includes("sitemap-products.xml"));
  assert.ok(index.indexXml.includes("sitemap-articles.xml"));
  const productsFile = index.files.find(
    (file) => file.name === "sitemap-products.xml",
  );
  assert.ok(productsFile);
  assert.equal(productsFile.urlCount, 2);
  assert.ok(
    productsFile.xml.includes(
      "<image:loc>https://cdn.example.com/ao.jpg</image:loc>",
    ),
  );
  const robots = service.robotsTxt("org-1");
  assert.ok(robots.includes("Sitemap: https://shop.example.com/sitemap.xml"));
  assert.ok(robots.includes("Disallow: /api/"));
});

test("json-ld: validation catches a missing required field; render blocks invalid schema", async () => {
  const service = makeService();
  seedTenant(service, "org-1");
  await verifySeeded(service, "org-1");
  const invalid = service.validateSchema("org-1", "article", {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Bài viết",
    image: "https://cdn.example.com/a.jpg",
    datePublished: "2026-12-01",
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.some((error) => error.field === "author"));

  const organization = service.renderSchema("org-1", {
    entityType: "organization",
    entityId: "org-1",
  });
  assert.equal(organization.jsonLd["@type"], "Organization");
  assert.equal(organization.jsonLd.name, "MER Shop");
  assert.equal(organization.validation.valid, true);

  service.registerEntity(ACTOR, "org-1", {
    entityType: "article",
    entityId: "a-broken",
    module: "content",
    pageType: "article",
    path: "/tin-tuc/broken",
    schemaFields: { headline: "Thiếu trường bắt buộc" },
  });
  throwsCode(
    () =>
      service.renderSchema("org-1", {
        entityType: "article",
        entityId: "a-broken",
      }),
    "SCHEMA_INVALID",
  );
});

test("audit: seeded defects produce the documented health score; the gate flips with thresholds", async () => {
  const service = makeService();
  seedTenant(service, "org-audit");
  await verifySeeded(service, "org-audit");
  // Article titles come only from {name}; healthy pages carry an
  // explicit title, the defective one resolves none.
  service.upsertTemplate(ACTOR, "org-audit", "article", {
    titleTemplate: "{name}",
    descriptionTemplate: "{name}",
  });
  const healthySchema = {
    headline: "Bài viết",
    image: "https://cdn.example.com/a.jpg",
    datePublished: "2026-12-01",
    author: { "@type": "Organization", name: "MER Shop" },
  };
  service.registerEntity(ACTOR, "org-audit", {
    entityType: "article",
    entityId: "a1",
    module: "content",
    pageType: "article",
    path: "/about",
    title: "Giới thiệu MER Shop",
    description: LONG_DESCRIPTION,
    linksTo: ["/tin-tuc/bai-1"],
    schemaFields: healthySchema,
  });
  service.registerEntity(ACTOR, "org-audit", {
    entityType: "article",
    entityId: "a2",
    module: "content",
    pageType: "article",
    path: "/tin-tuc/bai-1",
    title: "Bài viết số một",
    description: LONG_DESCRIPTION,
    linksTo: ["/about"],
    schemaFields: healthySchema,
  });
  service.registerEntity(ACTOR, "org-audit", {
    entityType: "article",
    entityId: "a3",
    module: "content",
    pageType: "article",
    path: "/tin-tuc/bai-2",
    images: [{ url: "https://cdn.example.com/no-alt.jpg" }],
    schemaFields: {},
  });
  service.registerSitemapProvider(ACTOR, "org-audit", {
    module: "content",
    type: "articles",
    urls: [{ path: "/about" }, { path: "/tin-tuc/bai-1" }],
  });
  const measurement = service.recordCwvMeasurement("org-audit", {
    path: "/about",
    pageType: "article",
    lcpMs: 3000,
    inpMs: 100,
    cls: 0.05,
  });
  assert.deepEqual(measurement.breaches.length, 1);
  assert.equal(measurement.status, "breach");

  const run = service.runAudit(ACTOR, "org-audit");
  // a3: missing title (critical), missing from sitemap + orphan +
  // invalid schema (major x3), image without alt (minor);
  // /about CWV breach (major). Score = 100 - 10 - 4*4 - 1 = 73.
  assert.equal(run.counts.critical, 1);
  assert.equal(run.counts.major, 4);
  assert.equal(run.counts.minor, 1);
  assert.equal(run.healthScore, 73);

  const gateFail = service.seoGate("org-audit", "release-1");
  assert.equal(gateFail.passed, false);
  assert.equal(gateFail.releaseId, "release-1");
  assert.ok(gateFail.reasons.length >= 2);

  service.updateSettings(ACTOR, "org-audit", {
    gateThresholds: {
      minHealthScore: 70,
      maxCriticalFindings: 1,
      maxCwvBreaches: 1,
    },
  });
  const gatePass = service.seoGate("org-audit");
  assert.equal(gatePass.passed, true);
  assert.equal(gatePass.healthScore, 73);
});

test("search console: sync requires a verified domain and is deterministic", async () => {
  const service = makeService();
  const settings = seedTenant(service, "org-1");
  throwsCode(
    () =>
      service.syncSearchMetrics(ACTOR, "org-1", {
        domain: "shop.example.com",
        fromDate: "2026-12-01",
        toDate: "2026-12-03",
      }),
    "VALIDATION_FAILED",
  );
  await service.verifyDomain(ACTOR, "org-1", "shop.example.com");
  const synced = service.syncSearchMetrics(ACTOR, "org-1", {
    domain: "shop.example.com",
    fromDate: "2026-12-01",
    toDate: "2026-12-03",
  });
  assert.equal(synced.synced, 3);
  const first = service.listSearchMetrics("org-1", {});
  assert.equal(first.total, 3);
  service.syncSearchMetrics(ACTOR, "org-1", {
    domain: "shop.example.com",
    fromDate: "2026-12-01",
    toDate: "2026-12-03",
  });
  const second = service.listSearchMetrics("org-1", {});
  assert.deepEqual(
    second.items.map((row) => row.clicks),
    first.items.map((row) => row.clicks),
  );
});

test("crawl: registered URLs pick up index status from the path decision", () => {
  const service = makeService();
  seedTenant(service, "org-crawl");
  service.registerSlug(ACTOR, "org-crawl", {
    slug: "about",
    entityType: "page",
    entityId: "about",
    module: "content",
  });
  service.registerUrls(ACTOR, "org-crawl", {
    urls: [{ path: "/about" }, { path: "/khong-co" }],
  });
  const crawl = service.runCrawl(ACTOR, "org-crawl");
  assert.equal(crawl.crawled, 2);
  assert.equal(crawl.errors, 1);
  const about = crawl.records.find((record) => record.path === "/about");
  assert.equal(about?.indexStatus, "indexed");
  assert.equal(about?.statusCode, 200);
  const missing = crawl.records.find((record) => record.path === "/khong-co");
  assert.equal(missing?.indexStatus, "error");
  assert.equal(missing?.statusCode, 404);
});

test("tenant isolation: settings, entities and slugs never leak across tenants", () => {
  const service = makeService();
  seedTenant(service, "org-1");
  service.registerEntity(ACTOR, "org-1", {
    entityType: "page",
    entityId: "home",
    module: "content",
    pageType: "home",
    path: "/",
  });
  throwsCode(() => service.getSettings("org-2"), "NOT_FOUND");
  assert.equal(service.listEntities("org-2", {}).total, 0);
  const decision = service.resolvePath("org-2", "/old-a");
  assert.equal(decision.statusCode, 404);
});
