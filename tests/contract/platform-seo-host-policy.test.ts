import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { InMemoryPlatformSeoStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-store";
import { MockSearchProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/search-provider";
import {
	canonicalHostFor,
	effectiveHostPolicy,
	forcedRobotsForHost,
	isRobotsDisallowAllHost,
	isSitemapEligibleHost,
	platformHostPolicy,
} from "../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/host-policy";
import { resolveMetadata } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/metadata";
import {
	generateRobotsTxt,
	generateSitemapIndex,
} from "../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/sitemap";
import type { SeoSettings } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/domain/platform-seo";

const ACTOR = "seo-operator-1";

function makeService(): PlatformSeoService {
	return new PlatformSeoService(
		new InMemoryPlatformSeoStore(),
		new AuditStore(),
		new OutboxStore(),
		new MockSearchProvider(),
	);
}

function seedPlatformTenant(service: PlatformSeoService, tenantId: string) {
	return service.updateSettings(ACTOR, tenantId, {
		siteName: "MER",
		defaultLocale: "vi",
		locales: ["vi"],
		domains: [
			{ domain: "mercms.com", isPrimary: true },
			{ domain: "mercms.shop" },
			{ domain: "admin.mercms.shop" },
			{ domain: "api.mercms.shop" },
			{ domain: "docs.mercms.shop" },
		],
	});
}

test("policy table: the five platform hosts carry their architecture roles", () => {
	const apex = platformHostPolicy("mercms.com");
	assert.equal(apex?.role, "storefront");
	assert.equal(apex?.indexable, true);
	assert.equal(apex?.sitemapEligible, true);
	assert.equal(apex?.canonicalHost, "mercms.com");

	// Legacy .shop apex: 301 to .com, never canonical/indexable.
	const legacy = platformHostPolicy("mercms.shop");
	assert.equal(legacy?.role, "redirect");
	assert.equal(legacy?.indexable, false);
	assert.equal(legacy?.sitemapEligible, false);
	assert.equal(legacy?.canonicalHost, "mercms.com");

	const www = platformHostPolicy("www.mercms.shop");
	assert.equal(www?.role, "redirect");
	assert.equal(www?.indexable, false);
	assert.equal(www?.sitemapEligible, false);
	assert.equal(www?.canonicalHost, "mercms.com");

	const docs = platformHostPolicy("docs.mercms.shop");
	assert.equal(docs?.role, "docs");
	assert.equal(docs?.indexable, true);
	assert.equal(docs?.sitemapEligible, true);
	assert.equal(docs?.canonicalHost, "docs.mercms.com");

	for (const host of ["admin.mercms.shop", "api.mercms.shop"]) {
		const policy = platformHostPolicy(host);
		assert.equal(policy?.indexable, false, host);
		assert.equal(policy?.forcedRobots, "noindex,nofollow", host);
		assert.equal(policy?.sitemapEligible, false, host);
		assert.equal(policy?.robotsDisallowAll, true, host);
	}
});

test("policy: unlisted platform subdomains fail closed; tenant domains are out of scope", () => {
	const staging = platformHostPolicy("staging.mercms.shop");
	assert.ok(staging);
	assert.equal(staging.indexable, false);
	assert.equal(staging.sitemapEligible, false);
	assert.equal(staging.robotsDisallowAll, true);
	assert.equal(staging.canonicalHost, "mercms.com");

	assert.equal(platformHostPolicy("shop.example.com"), undefined);
	const tenant = effectiveHostPolicy("shop.example.com");
	assert.equal(tenant.role, "tenant");
	assert.equal(tenant.indexable, true);
	assert.equal(tenant.sitemapEligible, true);
});

test("policy helpers: canonical host and forced robots resolve per host", () => {
	assert.equal(canonicalHostFor("www.mercms.shop"), "mercms.com");
	assert.equal(canonicalHostFor("mercms.shop"), "mercms.com");
	assert.equal(canonicalHostFor("mercms.com"), "mercms.com");
	assert.equal(canonicalHostFor("docs.mercms.shop"), "docs.mercms.com");
	assert.equal(canonicalHostFor("shop.example.com"), "shop.example.com");
	assert.equal(forcedRobotsForHost("admin.mercms.shop"), "noindex,nofollow");
	assert.equal(forcedRobotsForHost("api.mercms.shop"), "noindex,nofollow");
	assert.equal(forcedRobotsForHost("mercms.shop"), "noindex,nofollow");
	assert.equal(forcedRobotsForHost("mercms.com"), undefined);
	assert.equal(isSitemapEligibleHost("admin.mercms.shop"), false);
	assert.equal(isSitemapEligibleHost("mercms.shop"), false);
	assert.equal(isSitemapEligibleHost("mercms.com"), true);
	assert.equal(isRobotsDisallowAllHost("api.mercms.shop"), true);
	assert.equal(isRobotsDisallowAllHost("mercms.com"), false);
});

test("settings: platform domains are stamped with role + indexation; platform policy wins", () => {
	const service = makeService();
	const settings = seedPlatformTenant(service, "org-mer");
	const byHost = new Map(settings.domains.map((d) => [d.domain, d]));
	assert.equal(byHost.get("mercms.com")?.hostRole, "storefront");
	assert.equal(byHost.get("mercms.com")?.indexation, "index");
	assert.equal(byHost.get("mercms.shop")?.hostRole, "redirect");
	assert.equal(byHost.get("mercms.shop")?.indexation, "noindex");
	assert.equal(byHost.get("admin.mercms.shop")?.hostRole, "admin");
	assert.equal(byHost.get("admin.mercms.shop")?.indexation, "noindex");
	assert.equal(byHost.get("api.mercms.shop")?.hostRole, "api");
	assert.equal(byHost.get("api.mercms.shop")?.indexation, "noindex");
	assert.equal(byHost.get("docs.mercms.shop")?.hostRole, "docs");
	assert.equal(byHost.get("docs.mercms.shop")?.indexation, "index");

	const described = service.describeHostPolicy("admin.mercms.shop");
	assert.equal(described.role, "admin");
	assert.equal(described.indexable, false);
});

test("sitemap: generation refuses non-public hosts and never lists their URLs", () => {
	const providers = [
		{
			id: "p1",
			tenantId: "org-mer",
			module: "catalog",
			type: "products",
			urls: [{ path: "/products/ao-thun-mer" }],
			registeredAt: 1,
		},
	];
	for (const host of [
		"admin.mercms.shop",
		"api.mercms.shop",
		"www.mercms.shop",
		"mercms.shop",
		"staging.mercms.shop",
	]) {
		assert.throws(
			() => generateSitemapIndex({ domain: host, providers }),
			/not sitemap-eligible/,
			host,
		);
	}
	const apex = generateSitemapIndex({ domain: "mercms.com", providers });
	assert.equal(apex.totalUrls, 1);
	assert.ok(
		apex.indexXml.includes("https://mercms.com/sitemap-products.xml"),
	);
	assert.ok(!apex.indexXml.includes("admin.mercms.shop"));
	assert.ok(!apex.indexXml.includes("api.mercms.shop"));

	const service = makeService();
	seedPlatformTenant(service, "org-mer");
	service.registerSitemapProvider(ACTOR, "org-mer", {
		module: "catalog",
		type: "products",
		urls: [{ path: "/products/ao-thun-mer" }],
	});
	assert.throws(
		() => service.sitemapIndex("org-mer", "admin.mercms.shop"),
		/not sitemap-eligible/,
	);
	const serviceIndex = service.sitemapIndex("org-mer", "mercms.com");
	assert.equal(serviceIndex.totalUrls, 1);
});

test("robots: admin/api hosts disallow everything and advertise no sitemap", () => {
	for (const host of ["admin.mercms.shop", "api.mercms.shop"]) {
		const robots = generateRobotsTxt({ domain: host });
		assert.equal(robots, "User-agent: *\nDisallow: /");
		assert.ok(!robots.includes("Sitemap:"));
	}
	const apex = generateRobotsTxt({ domain: "mercms.com" });
	assert.ok(apex.includes("Allow: /"));
	assert.ok(apex.includes("Sitemap: https://mercms.com/sitemap.xml"));

	const service = makeService();
	seedPlatformTenant(service, "org-mer");
	assert.equal(
		service.robotsTxt("org-mer", "api.mercms.shop"),
		"User-agent: *\nDisallow: /",
	);
});

test("metadata: admin/api hosts force noindex; www canonicalizes to the apex", () => {
	const service = makeService();
	seedPlatformTenant(service, "org-mer");
	service.registerEntity(ACTOR, "org-mer", {
		entityType: "product",
		entityId: "p1",
		module: "catalog-inventory",
		pageType: "product",
		path: "/products/ao-thun-mer",
		vars: { name: "Ao thun MER", brand: "MER", category: "Ao", price: "1" },
	});

	const onAdmin = service.resolveMetadataFor("org-mer", {
		pageType: "product",
		path: "/products/ao-thun-mer",
		entityType: "product",
		entityId: "p1",
		domain: "admin.mercms.shop",
	});
	assert.equal(onAdmin.robots, "noindex,nofollow");

	const onWww = service.resolveMetadataFor("org-mer", {
		pageType: "product",
		path: "/products/ao-thun-mer",
		entityType: "product",
		entityId: "p1",
		domain: "www.mercms.shop",
	});
	assert.equal(
		onWww.canonicalUrl,
		"https://mercms.com/products/ao-thun-mer",
	);
	assert.equal(onWww.openGraph.url, onWww.canonicalUrl);

	const onApex = service.resolveMetadataFor("org-mer", {
		pageType: "product",
		path: "/products/ao-thun-mer",
		entityType: "product",
		entityId: "p1",
		domain: "mercms.com",
	});
	assert.equal(onApex.robots, "index,follow");
	assert.equal(
		onApex.canonicalUrl,
		"https://mercms.com/products/ao-thun-mer",
	);
});

test("metadata (domain fn): forced robots beat an indexable template and entity", () => {
	const settings: SeoSettings = {
		tenantId: "org-mer",
		siteName: "MER",
		titleSeparator: "|",
		defaultLocale: "vi",
		locales: ["vi"],
		domains: [],
		gate: { minHealthScore: 80, maxCriticalFindings: 0, maxCwvBreaches: 0 },
		version: 1,
		updatedAt: 1,
	};
	const resolved = resolveMetadata({
		settings,
		domain: "api.mercms.shop",
		pageType: "home",
		path: "/",
	});
	assert.equal(resolved.robots, "noindex,nofollow");
	const tenantResolved = resolveMetadata({
		settings,
		domain: "shop.example.com",
		pageType: "home",
		path: "/",
	});
	assert.equal(tenantResolved.robots, "index,follow");
	assert.equal(tenantResolved.canonicalUrl, "https://shop.example.com/");
});
