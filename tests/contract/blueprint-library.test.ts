import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import { SiteBuilderService } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder.service";
import { InMemorySiteBuilderStore } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder-store";
import { WebsitePacksService } from "../../packages/backend-modules/src/groups/system/modules/website-packs/application/website-packs.service";
import { BLUEPRINT_LIBRARY } from "../../packages/backend-modules/src/groups/system/modules/website-packs/domain/blueprint-library";
import {
	BUILT_IN_BLUEPRINTS,
	CORE_WEBSITE_MODULES,
} from "../../packages/backend-modules/src/groups/system/modules/website-packs/domain/website-packs";

const EXPECTED_CODES = [
	"corporate",
	"landing-page",
	"portfolio",
	"restaurant",
	"spa-booking",
	"clinic",
	"education",
	"hotel-travel",
	"marketplace",
	"directory",
	"jobs",
	"nonprofit",
	"saas",
	"b2b-wholesale",
	"interior-construction",
	"automotive",
	"events",
	"membership",
	"fashion-store",
	"cosmetics-store",
];

/** Blueprints registered by industry modules, not by website-packs. */
const INDUSTRY_CODES = ["news-pro", "real-estate", "classifieds"];

function makeStack() {
	const audit = new AuditStore();
	const platformCore = new PlatformCoreService(
		new InMemoryPlatformCoreStore(),
		{
			audit,
		},
	);
	const sites = new SiteBuilderService(new InMemorySiteBuilderStore(), {
		audit,
		platformCore,
	});
	const cms = new ContentCmsService(new InMemoryContentCmsStore(), { audit });
	const packs = new WebsitePacksService({ audit, platformCore, sites, cms });
	return { audit, platformCore, sites, cms, packs };
}

test("blueprint library: all 20 market packages register into the real WebsitePacksService", () => {
	const { packs, platformCore } = makeStack();
	assert.equal(BLUEPRINT_LIBRARY.length, 20);
	assert.deepEqual(
		BLUEPRINT_LIBRARY.map((b) => b.code),
		EXPECTED_CODES,
	);

	// No code collides with the original packs or industry blueprints.
	const builtInCodes = new Set(BUILT_IN_BLUEPRINTS.map((b) => b.code));
	for (const blueprint of BLUEPRINT_LIBRARY) {
		assert.ok(
			!builtInCodes.has(blueprint.code),
			`${blueprint.code} not a built-in`,
		);
		assert.ok(
			!INDUSTRY_CODES.includes(blueprint.code),
			`${blueprint.code} not an industry blueprint`,
		);
	}
	assert.equal(new Set(BLUEPRINT_LIBRARY.map((b) => b.code)).size, 20);

	// Construction already registered (and validated) every package:
	// 20 library + news + ecommerce = 22 blueprints listed.
	const listed = packs.listBlueprints();
	assert.equal(listed.length, 22);
	for (const code of EXPECTED_CODES) {
		assert.equal(packs.getBlueprint(code).code, code);
	}

	// Every module slug is real: in the catalog and in the registry,
	// CORE website floor always present, plus business modules.
	const catalogSlugs = new Set(MODULE_CATALOG.map((entry) => entry.slug));
	const registrySlugs = new Set(
		platformCore.listManifests().map((m) => m.slug),
	);
	for (const blueprint of BLUEPRINT_LIBRARY) {
		for (const core of CORE_WEBSITE_MODULES) {
			assert.ok(
				blueprint.modules.includes(core),
				`${blueprint.code} has CORE ${core}`,
			);
		}
		assert.ok(
			blueprint.modules.length > CORE_WEBSITE_MODULES.length,
			`${blueprint.code} adds business modules`,
		);
		for (const slug of blueprint.modules) {
			assert.ok(
				catalogSlugs.has(slug),
				`${blueprint.code}: ${slug} in catalog`,
			);
			assert.ok(
				registrySlugs.has(slug),
				`${blueprint.code}: ${slug} in registry`,
			);
		}
		// Each package is genuinely distinct: own content types,
		// sample entries, roles, menu and theme.
		assert.ok(
			blueprint.contentTypes.length >= 3,
			`${blueprint.code} content types`,
		);
		assert.ok(
			blueprint.sampleEntries.length >= 3,
			`${blueprint.code} samples`,
		);
		assert.ok(blueprint.roles.length >= 2, `${blueprint.code} roles`);
		assert.ok(blueprint.menu.length >= 5, `${blueprint.code} menu`);
		for (const item of blueprint.menu) {
			assert.ok(
				item.path.startsWith("/"),
				`${blueprint.code} menu path ${item.path}`,
			);
		}
	}
	// Themes and content-type sets differ across packages.
	assert.equal(
		new Set(BLUEPRINT_LIBRARY.map((b) => b.theme.colors.primary)).size,
		20,
	);
	assert.equal(
		new Set(
			BLUEPRINT_LIBRARY.map((b) =>
				b.contentTypes.map((t) => t.code).join(","),
			),
		).size,
		20,
	);
});

test("blueprint library: provision restaurant creates site with F&B modules and content types", () => {
	const { packs, cms, sites } = makeStack();
	const tenant = "22222222-2222-4222-8222-222222222222";
	const report = packs.provision(
		tenant,
		{
			blueprintCode: "restaurant",
			siteCode: "nha-hang-mau",
			siteName: "Nhà hàng mẫu",
			domains: ["nhahangmau.vn"],
			locale: "vi-VN",
			timezone: "Asia/Saigon",
		},
		{ actorId: "owner-1" },
	);
	assert.equal(report.blueprint.code, "restaurant");
	for (const slug of ["fnb-kitchen", "pos-sales", "catalog-inventory"]) {
		assert.ok(report.site.modules.includes(slug), `site has ${slug}`);
		assert.ok(report.enabledModules.includes(slug), `enabled ${slug}`);
	}
	assert.deepEqual(report.createdContentTypes, [
		"thuc-don",
		"mon-an",
		"chi-nhanh",
		"khuyen-mai",
	]);
	assert.equal(report.createdEntries.length, 3);
	assert.equal(sites.getSite(tenant, report.site.id).code, "nha-hang-mau");
	assert.deepEqual(
		cms.listContentTypes(tenant).map((t) => t.code),
		["chi-nhanh", "khuyen-mai", "mon-an", "thuc-don"],
	);
});

test("blueprint library: provision clinic creates site with booking/CRM modules and content types", () => {
	const { packs, cms, sites } = makeStack();
	const tenant = "33333333-3333-4333-8333-333333333333";
	const report = packs.provision(
		tenant,
		{
			blueprintCode: "clinic",
			siteCode: "phong-kham-mau",
			siteName: "Phòng khám mẫu",
			domains: ["phongkhammau.vn"],
			locale: "vi-VN",
			timezone: "Asia/Saigon",
		},
		{ actorId: "owner-1" },
	);
	assert.equal(report.blueprint.code, "clinic");
	for (const slug of ["services-booking", "customer-crm"]) {
		assert.ok(report.site.modules.includes(slug), `site has ${slug}`);
		assert.ok(report.enabledModules.includes(slug), `enabled ${slug}`);
	}
	assert.deepEqual(report.createdContentTypes, [
		"chuyen-khoa",
		"bac-si",
		"dich-vu-kham",
		"bai-viet-suc-khoe",
	]);
	assert.equal(report.createdEntries.length, 3);
	assert.equal(sites.getSite(tenant, report.site.id).code, "phong-kham-mau");
	assert.deepEqual(
		cms.listContentTypes(tenant).map((t) => t.code),
		["bac-si", "bai-viet-suc-khoe", "chuyen-khoa", "dich-vu-kham"],
	);
	// Clinic theme is its own, not the restaurant theme.
	assert.notEqual(
		report.site.theme.colors.primary,
		packs.getBlueprint("restaurant").theme.colors.primary,
	);
});
