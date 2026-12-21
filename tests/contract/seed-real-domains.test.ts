import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { seedExtendedModules } from "../../apps/api/src/seed/seed-extended";
import { PLATFORM_PERMISSIONS } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/domain/platform-admin";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { AutomationApiService } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api.service";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { SiteBuilderService } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder.service";
import { SiteOperationsService } from "../../packages/backend-modules/src/groups/system/modules/site-operations/application/site-operations.service";
import { ProductSeoService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { bootTestApi, type TestApi } from "../support/api-harness";

/**
 * Legacy fake-domain seed records (*.example.vn "Website seed ...")
 * must be renamed in place onto the real MER/WECONS domains when the
 * extended seed re-runs — same record ids, no duplicates, all live.
 */

let api: TestApi;
before(async () => {
	api = await bootTestApi();
});
after(async () => {
	await api.close();
});

test("seed re-run migrates legacy example.vn sites to real domains", async () => {
	const orgId = randomUUID();
	api.get(PlatformAdminService).provisionTenant(
		{
			actorId: "seed-test",
			permissions: [
				PLATFORM_PERMISSIONS.tenantsManage,
				PLATFORM_PERMISSIONS.tenantsRead,
			],
		},
		{
			name: "Seed Real Domains Org",
			slug: `seed-real-${orgId.slice(0, 8)}`,
			tenantId: orgId,
			ownerEmail: `seed-real-${orgId.slice(0, 8)}@example.vn`,
			ownerName: "Seed Real Owner",
			packageTier: "enterprise",
			requestKey: `seed-real-${orgId}`,
		},
	);

	const sites = api.get(SiteBuilderService);
	const legacySpecs = [
		["seed-ext-site", "Website seed mở rộng", "seed-ext-aaaa.example.vn"],
		["seed-ext-site-draft", "Website seed nháp", "seed-ext-draft-aaaa.example.vn"],
		["seed-ext-site-suspended", "Website seed tạm ngưng", "seed-ext-susp-aaaa.example.vn"],
		["seed-ext-pack-site", "Website gói seed mở rộng", "seed-ext-pack-aaaa.example.vn"],
	] as const;
	const legacyIds = new Map<string, string>();
	for (const [code, name, domain] of legacySpecs) {
		const site = sites.createSite(orgId, {
			code,
			name,
			domains: [domain],
			primaryDomain: domain,
			branding: { appName: name },
		});
		legacyIds.set(code, site.id);
	}
	sites.publishSite(orgId, legacyIds.get("seed-ext-site")!);
	sites.publishSite(orgId, legacyIds.get("seed-ext-site-suspended")!);
	sites.suspendSite(orgId, legacyIds.get("seed-ext-site-suspended")!);

	const operations = api.get(SiteOperationsService);
	const opsLive = operations.provisionSite(orgId, {
		blueprintCode: "news",
		siteCode: "seed-ext-ops-site",
		siteName: "Website vận hành seed",
		domains: ["seed-ext-ops-aaaa.example.vn"],
		primaryDomain: "seed-ext-ops-aaaa.example.vn",
		customerName: "Khách hàng seed",
		contactEmail: "seed-ext-ops@example.vn",
	}).operation;
	const opsSuspended = operations.provisionSite(orgId, {
		blueprintCode: "news",
		siteCode: "seed-ext-ops-suspended",
		siteName: "Website vận hành seed tạm ngưng",
		domains: ["seed-ext-ops-susp-aaaa.example.vn"],
		primaryDomain: "seed-ext-ops-susp-aaaa.example.vn",
		customerName: "Khách hàng seed",
		contactEmail: "seed-ext-ops@example.vn",
	}).operation;
	operations.suspendOperation(orgId, opsSuspended.id);

	const automation = api.get(AutomationApiService);
	automation.createSubscription(orgId, {
		url: "https://example.vn/seed-ext-webhook",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-legacy-test",
	});

	const platformSeo = api.get(PlatformSeoService);
	platformSeo.updateSettings("seed-test", orgId, {
		siteName: "MER Seed Mở Rộng",
		domains: [
			{ domain: "seed-ext-aaaa.example.vn", isPrimary: true },
			{ domain: "wecons.vn" },
		],
	});
	platformSeo.upsertTemplate("seed-test", orgId, "product", {
		titleTemplate: "{name} | MER Seed",
		descriptionTemplate: "{description}",
	});

	const productSeo = api.get(ProductSeoService);
	const storefrontSlug = `seed-ext-shop-${orgId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()}`;
	productSeo.registerStorefront({
		slug: storefrontSlug,
		tenantId: orgId,
		name: "Cửa hàng seed mở rộng",
		baseUrl: "https://seed-ext-aaaa.example.vn",
		defaultLocale: "vi-VN",
		locales: ["vi-VN", "en-US"],
	});

	const runSeed = () =>
		seedExtendedModules(api, {
			orgId,
			profile: "small",
			rng: () => 0.5,
			report: () => undefined,
		});
	await runSeed();

	const after1 = sites.listSites(orgId);
	assert.equal(after1.length, 6, JSON.stringify(after1.map((s) => s.code)));
	const byCode = new Map(after1.map((s) => [s.code, s]));
	const expected: Record<string, [string, string]> = {
		"mer-platform": ["MER Platform", "mercms.shop"],
		wecons: ["WECONS", "wecons.vn"],
		"mer-docs": ["MER Docs", "docs.mercms.shop"],
		"mer-admin": ["MER Admin", "admin.mercms.shop"],
		"mer-api": ["MER API", "api.mercms.shop"],
		"mer-platform-www": ["MER Platform www", "www.mercms.shop"],
	};
	for (const [code, [name, domain]] of Object.entries(expected)) {
		const site = byCode.get(code);
		assert.ok(site, `missing site ${code}`);
		assert.equal(site.name, name);
		assert.equal(site.primaryDomain, domain);
		assert.equal(site.status, "published", `${code} not published`);
		assert.ok(
			site.domains.every((d) => !d.endsWith(".example.vn")),
			`${code} still has fake domain`,
		);
	}
	assert.deepEqual(byCode.get("wecons")!.domains.sort(), [
		"wecons.vn",
		"www.wecons.vn",
	]);
	// Renamed in place: legacy builder records keep their ids.
	assert.equal(byCode.get("mer-platform")!.id, legacyIds.get("seed-ext-site"));
	assert.equal(byCode.get("wecons")!.id, legacyIds.get("seed-ext-site-draft"));
	assert.equal(byCode.get("mer-docs")!.id, legacyIds.get("seed-ext-site-suspended"));
	assert.equal(byCode.get("mer-admin")!.id, legacyIds.get("seed-ext-pack-site"));

	const ops = operations.listOperations(orgId);
	assert.equal(ops.length, 2);
	for (const operation of ops) {
		assert.equal(operation.status, "live", `${operation.siteCode} not live`);
		assert.equal(operation.customerName, "MER Team");
		assert.equal(operation.contactEmail, "phuc.pham.dev@gmail.com");
	}
	assert.deepEqual(
		ops.map((o) => o.siteCode).sort(),
		["mer-api", "mer-platform-www"],
	);
	assert.ok(ops.some((o) => o.id === opsLive.id));
	assert.ok(ops.some((o) => o.id === opsSuspended.id));

	const subscriptions = automation.listSubscriptions(orgId, {
		page: 1,
		pageSize: 50,
	}).items;
	assert.ok(subscriptions.length >= 2);
	assert.ok(
		subscriptions.every((s) => !s.url.includes("example.vn")),
		"webhook still on fake domain",
	);
	assert.ok(
		subscriptions.some(
			(s) => s.url === "https://api.mercms.shop/api/v1/health" && s.status === "active",
		),
	);
	assert.ok(
		subscriptions.some(
			(s) => s.url === "https://api.mercms.shop/api/v1/health" && s.status === "paused",
		),
	);

	const settings = platformSeo.getSettings(orgId);
	assert.equal(settings.siteName, "MER Platform");
	assert.ok(settings.domains.every((d) => !d.domain.endsWith(".example.vn")));
	assert.equal(
		settings.domains.find((d) => d.isPrimary)?.domain,
		"mercms.shop",
	);
	assert.ok(settings.domains.some((d) => d.domain === "wecons.vn"));
	assert.equal(
		platformSeo.listTemplates(orgId).find((t) => t.pageType === "product")
			?.titleTemplate,
		"{name} | MER Platform",
	);

	const storefront = productSeo
		.listStorefronts(orgId)
		.find((s) => s.slug === storefrontSlug);
	assert.equal(storefront?.name, "MER Platform");
	assert.equal(storefront?.baseUrl, "https://mercms.shop");

	// Second run: idempotent, same six sites with same ids.
	await runSeed();
	const after2 = sites.listSites(orgId);
	assert.equal(after2.length, 6);
	assert.deepEqual(
		after2.map((s) => s.id).sort(),
		after1.map((s) => s.id).sort(),
	);
});
