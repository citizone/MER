import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import { SiteBuilderService } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder.service";
import { InMemorySiteBuilderStore } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder-store";
import { WebsitePacksService } from "../../packages/backend-modules/src/groups/system/modules/website-packs/application/website-packs.service";
import {
	BUILT_IN_BLUEPRINTS,
	ECOMMERCE_BLUEPRINT,
	NEWS_BLUEPRINT,
} from "../../packages/backend-modules/src/groups/system/modules/website-packs/domain/website-packs";

const TENANT = "11111111-1111-4111-8111-111111111111";

function makeStack() {
	const audit = new AuditStore();
	const platformCore = new PlatformCoreService(new InMemoryPlatformCoreStore(), {
		audit,
	});
	const sites = new SiteBuilderService(new InMemorySiteBuilderStore(), {
		audit,
		platformCore,
	});
	const cms = new ContentCmsService(new InMemoryContentCmsStore(), { audit });
	const packs = new WebsitePacksService({ audit, platformCore, sites, cms });
	return { audit, platformCore, sites, cms, packs };
}

function throwsCode(fn: () => unknown, code: string): ApiError {
	try {
		fn();
	} catch (error) {
		assert.ok(error instanceof ApiError, `expected ApiError, got ${error}`);
		assert.equal((error as ApiError).code, code);
		return error as ApiError;
	}
	assert.fail(`expected ${code} to be thrown`);
}

test("PACK-02/03: built-in blueprints are valid and every module slug exists in the real catalog", () => {
	const { packs, platformCore } = makeStack();
	const catalogSlugs = new Set(MODULE_CATALOG.map((entry) => entry.slug));
	const registrySlugs = new Set(platformCore.listManifests().map((m) => m.slug));
	// Original packs plus the 20-package market blueprint library.
	assert.deepEqual(
		packs.listBlueprints().map((b) => b.code),
		[
			"automotive",
			"b2b-wholesale",
			"clinic",
			"corporate",
			"cosmetics-store",
			"directory",
			"ecommerce",
			"education",
			"events",
			"fashion-store",
			"hotel-travel",
			"interior-construction",
			"jobs",
			"landing-page",
			"marketplace",
			"membership",
			"news",
			"nonprofit",
			"portfolio",
			"restaurant",
			"saas",
			"spa-booking",
		],
	);
	for (const blueprint of BUILT_IN_BLUEPRINTS) {
		for (const slug of blueprint.modules) {
			assert.ok(catalogSlugs.has(slug), `${blueprint.code}: ${slug} in catalog`);
			assert.ok(registrySlugs.has(slug), `${blueprint.code}: ${slug} in registry`);
		}
		// CORE website floor is always present.
		for (const core of ["platform-core", "site-builder", "content-cms", "headless-api"]) {
			assert.ok(blueprint.modules.includes(core), `${blueprint.code} has ${core}`);
		}
	}
	assert.ok(NEWS_BLUEPRINT.modules.includes("platform-seo"));
	assert.deepEqual(
		NEWS_BLUEPRINT.contentTypes.map((t) => t.code),
		["bai-viet", "chuyen-muc", "trang-tinh"],
	);
	// Ecommerce reuses existing commerce modules, no parallel shop module.
	for (const slug of [
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"product-seo",
		"marketing-automation",
	]) {
		assert.ok(ECOMMERCE_BLUEPRINT.modules.includes(slug), `ecommerce has ${slug}`);
	}
	assert.deepEqual(
		ECOMMERCE_BLUEPRINT.contentTypes.map((t) => t.code),
		["trang-tinh", "banner", "bai-viet", "danh-muc-noi-dung"],
	);
	assert.equal(packs.getBlueprint("news").version, "1.0.0");
});

test("PACK-06: provision news creates site with blueprint modules/theme, content types and sample entries", () => {
	const { packs, cms, sites, platformCore } = makeStack();
	const report = packs.provision(
		TENANT,
		{
			blueprintCode: "news",
			siteCode: "tin-tuc-abc",
			siteName: "Tin tức ABC",
			domains: ["tintucabc.vn", "www.tintucabc.vn"],
			locale: "vi-VN",
			timezone: "Asia/Saigon",
			branding: { appName: "ABC News" },
		},
		{ actorId: "owner-1" },
	);
	assert.equal(report.blueprint.code, "news");
	assert.equal(report.site.code, "tin-tuc-abc");
	assert.deepEqual(report.site.modules, NEWS_BLUEPRINT.modules);
	assert.equal(report.site.theme.colors.primary, NEWS_BLUEPRINT.theme.colors.primary);
	assert.equal(report.site.theme.fontFamily, NEWS_BLUEPRINT.theme.fontFamily);
	assert.deepEqual(
		[...report.enabledModules].sort(),
		[...NEWS_BLUEPRINT.modules].sort(),
	);
	assert.deepEqual(report.createdContentTypes, ["bai-viet", "chuyen-muc", "trang-tinh"]);
	assert.deepEqual(report.skippedContentTypes, []);
	assert.equal(report.createdEntries.length, NEWS_BLUEPRINT.sampleEntries.length);
	assert.deepEqual(report.skippedEntries, []);

	// Real state, not just the report: site, CMS types/entries, enablement.
	assert.equal(sites.getSite(TENANT, report.site.id).code, "tin-tuc-abc");
	assert.deepEqual(
		cms.listContentTypes(TENANT).map((t) => t.code),
		["bai-viet", "chuyen-muc", "trang-tinh"],
	);
	const articles = cms.listEntries(TENANT, { typeCode: "bai-viet" });
	assert.equal(articles.total, 2);
	assert.ok(
		articles.items.some((e) => e.slug === "chao-mung-den-voi-trang-tin"),
	);
	const enabled = platformCore
		.listSiteModules(TENANT)
		.filter((state) => state.enabled)
		.map((state) => state.slug);
	for (const slug of NEWS_BLUEPRINT.modules) {
		assert.ok(enabled.includes(slug), `${slug} enabled`);
	}
});

test("PACK-06: provisioning a second site in the same tenant skips existing types and sample slugs", () => {
	const { packs, cms } = makeStack();
	packs.provision(TENANT, {
		blueprintCode: "news",
		siteCode: "tin-tuc-abc",
		siteName: "Tin tức ABC",
		domains: ["tintucabc.vn"],
	});
	const second = packs.provision(TENANT, {
		blueprintCode: "news",
		siteCode: "tin-tuc-xyz",
		siteName: "Tin tức XYZ",
		domains: ["tintucxyz.vn"],
	});
	assert.equal(second.site.code, "tin-tuc-xyz");
	assert.deepEqual(second.createdContentTypes, []);
	assert.deepEqual(second.skippedContentTypes, ["bai-viet", "chuyen-muc", "trang-tinh"]);
	assert.deepEqual(second.createdEntries, []);
	assert.equal(second.skippedEntries.length, NEWS_BLUEPRINT.sampleEntries.length);
	// No duplicates were created.
	assert.equal(cms.listEntries(TENANT, { typeCode: "bai-viet" }).total, 2);
});

test("PACK-06: provision ecommerce enables the existing commerce modules and seeds marketing content", () => {
	const { packs, cms } = makeStack();
	const report = packs.provision(TENANT, {
		blueprintCode: "ecommerce",
		siteCode: "my-pham-abc",
		siteName: "Mỹ phẩm ABC",
		domains: ["myphamabc.vn"],
		withSampleData: true,
	});
	for (const slug of [
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"product-seo",
		"marketing-automation",
	]) {
		assert.ok(report.enabledModules.includes(slug), `${slug} enabled`);
		assert.ok(report.site.modules.includes(slug), `${slug} on site`);
	}
	assert.deepEqual(report.createdContentTypes, [
		"trang-tinh",
		"banner",
		"bai-viet",
		"danh-muc-noi-dung",
	]);
	assert.equal(report.createdEntries.length, ECOMMERCE_BLUEPRINT.sampleEntries.length);
	assert.equal(cms.listEntries(TENANT, { typeCode: "banner" }).total, 1);

	// withSampleData=false seeds nothing.
	const bare = makeStack();
	const bareReport = bare.packs.provision(TENANT, {
		blueprintCode: "ecommerce",
		siteCode: "shop-trong",
		siteName: "Shop trống",
		domains: ["shoptrong.vn"],
		withSampleData: false,
	});
	assert.deepEqual(bareReport.createdEntries, []);
	assert.equal(bare.cms.listEntries(TENANT, {}).total, 0);
});

test("PACK-01: an invalid blueprint reports every field error together", () => {
	const { packs } = makeStack();
	const error = throwsCode(
		() =>
			packs.registerBlueprint({
				code: "Bad Code!",
				name: "",
				version: "v1",
				description: "",
				modules: ["platform-core", "module-khong-ton-tai", "platform-core"],
				contentTypes: [
					{
						code: "bai-viet",
						name: "Bài viết",
						fields: [
							{ key: "chuyen-muc", label: "Chuyên mục", type: "select", required: true },
							{ key: "chuyen-muc", label: "Trùng", type: "khong-biet", required: "yes" },
						],
					},
					{ code: "bai-viet", name: "Trùng loại", fields: [] },
				],
				theme: { colors: { primary: "do" }, fontSizeBase: 99 },
				sampleEntries: [
					{
						typeCode: "loai-la",
						slug: "Bai Mau!",
						title: "",
						fields: { "truong-la": 1 },
					},
					{
						typeCode: "bai-viet",
						slug: "bai-mau",
						title: "Bài mẫu",
						fields: { "chuyen-muc": "ngoai-danh-sach", "truong-la": true },
					},
				],
				roles: [{ code: "bien-tap", name: "", permissions: ["khong-dung-dinh-dang"] }],
				menu: [{ label: "", path: "khong-co-gach-cheo" }],
			}),
		"VALIDATION_FAILED",
	);
	const fields = (error.details as { fields: { field: string }[] }).fields.map(
		(f) => f.field,
	);
	for (const expected of [
		"code",
		"name",
		"version",
		"description",
		"modules[1]",
		"modules[2]",
		"contentTypes[0].fields[0].options",
		"contentTypes[0].fields[1].key",
		"contentTypes[0].fields[1].type",
		"contentTypes[0].fields[1].required",
		"contentTypes[1].code",
		"theme.colors.primary",
		"theme.fontSizeBase",
		"sampleEntries[0].typeCode",
		"sampleEntries[0].slug",
		"sampleEntries[0].title",
		"sampleEntries[1].fields.chuyen-muc",
		"sampleEntries[1].fields.truong-la",
		"roles[0].name",
		"roles[0].permissions[0]",
		"menu[0].label",
		"menu[0].path",
	]) {
		assert.ok(fields.includes(expected), `missing field error ${expected}: ${fields}`);
	}
	// Duplicate registration is refused, never overwritten.
	throwsCode(() => packs.registerBlueprint(NEWS_BLUEPRINT), "BLUEPRINT_EXISTS");
});

test("PACK-06: unknown blueprint is 404 and bad provision input reports all fields", () => {
	const { packs } = makeStack();
	throwsCode(() => packs.getBlueprint("khong-co"), "BLUEPRINT_NOT_FOUND");
	throwsCode(
		() =>
			packs.provision(TENANT, {
				blueprintCode: "khong-co",
				siteCode: "site-abc",
				siteName: "Site ABC",
				domains: ["siteabc.vn"],
			}),
		"BLUEPRINT_NOT_FOUND",
	);
	const error = throwsCode(
		() =>
			packs.provision(TENANT, {
				blueprintCode: "",
				siteCode: "Sai Code",
				siteName: "",
				domains: [],
				withSampleData: "yes",
			}),
		"VALIDATION_FAILED",
	);
	const fields = (error.details as { fields: { field: string }[] }).fields.map(
		(f) => f.field,
	);
	assert.deepEqual(
		[...fields].sort(),
		["blueprintCode", "domains", "siteCode", "siteName", "withSampleData"],
	);
});

test("PACK-06: a mid-provision failure names the failing step and keeps the original error", () => {
	const { packs } = makeStack();
	packs.provision(TENANT, {
		blueprintCode: "news",
		siteCode: "tin-tuc-abc",
		siteName: "Tin tức ABC",
		domains: ["tintucabc.vn"],
	});
	// Same domain again: create-site step must fail loudly with its step.
	const error = throwsCode(
		() =>
			packs.provision(TENANT, {
				blueprintCode: "news",
				siteCode: "tin-tuc-khac",
				siteName: "Tin tức khác",
				domains: ["tintucabc.vn"],
			}),
		"SITE_DOMAIN_DUPLICATE",
	);
	assert.equal(
		(error.details as { step?: string }).step,
		"create-site",
	);
});
