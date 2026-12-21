import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { SiteBuilderService } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder.service";
import { InMemorySiteBuilderStore } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error && (error as ApiError).code === code,
	);
}

function makeStack() {
	const audit = new AuditStore();
	const sites = new SiteBuilderService(new InMemorySiteBuilderStore(), {
		audit,
		manifestSlugs: ["platform-core", "catalog", "customer-crm", "pos-sales"],
	});
	return { audit, sites };
}

function createNews(sites: SiteBuilderService, tenant = TENANT_A) {
	return sites.createSite(
		tenant,
		{
			code: "tin-tuc-abc",
			name: "Tin tức ABC",
			domains: ["TinTucABC.vn", "www.tintucabc.vn"],
			primaryDomain: "tintucabc.vn",
			locale: "vi-VN",
			timezone: "Asia/Saigon",
			branding: { appName: "ABC News", logoUrl: "https://cdn.example.vn/logo.png" },
			modules: ["platform-core", "catalog"],
		},
		{ actorId: "owner-1" },
	);
}

test("SITE-01: create normalizes domains, defaults draft and validates modules", () => {
	const { sites } = makeStack();
	const site = createNews(sites);
	assert.equal(site.status, "draft");
	assert.deepEqual(site.domains, ["tintucabc.vn", "www.tintucabc.vn"]);
	assert.equal(site.primaryDomain, "tintucabc.vn");
	assert.equal(site.theme.colors.primary, "#405189");
	assert.deepEqual(
		sites.listSites(TENANT_A).map((s) => s.code),
		["tin-tuc-abc"],
	);
	throwsCode(
		() =>
			sites.createSite(TENANT_A, {
				code: "shop-abc",
				name: "Shop",
				domains: ["shopabc.vn"],
				modules: ["khong-ton-tai"],
			}),
		"VALIDATION_FAILED",
	);
});

test("SITE-01: duplicate code in tenant and duplicate domain anywhere are blocked", () => {
	const { sites } = makeStack();
	createNews(sites);
	throwsCode(
		() =>
			sites.createSite(TENANT_A, {
				code: "tin-tuc-abc",
				name: "Trùng mã",
				domains: ["khac.vn"],
			}),
		"SITE_CODE_DUPLICATE",
	);
	// Same domain from ANOTHER tenant is still blocked (platform-wide).
	throwsCode(
		() =>
			sites.createSite(TENANT_B, {
				code: "tin-tuc-xyz",
				name: "Tenant khác",
				domains: ["www.tintucabc.vn"],
			}),
		"SITE_DOMAIN_DUPLICATE",
	);
	// Updating a site onto another site's domain is blocked too.
	const other = sites.createSite(TENANT_B, {
		code: "shop-xyz",
		name: "Shop XYZ",
		domains: ["shopxyz.vn"],
	});
	throwsCode(
		() =>
			sites.updateSite(TENANT_B, other.id, {
				domains: ["tintucabc.vn"],
				primaryDomain: "tintucabc.vn",
			}),
		"SITE_DOMAIN_DUPLICATE",
	);
	// Keeping its own domains while renaming is fine.
	const renamed = sites.updateSite(TENANT_B, other.id, {
		name: "Shop XYZ mới",
		domains: ["shopxyz.vn", "www.shopxyz.vn"],
	});
	assert.equal(renamed.name, "Shop XYZ mới");
	assert.equal(renamed.primaryDomain, "shopxyz.vn");
});

test("SITE-01: invalid site input reports every bad field together", () => {
	const { sites } = makeStack();
	assert.throws(
		() =>
			sites.createSite(TENANT_A, {
				code: "Bad Code!",
				name: "",
				domains: ["khong-phai-hostname", "ok.vn", "OK.vn"],
				primaryDomain: "ngoai-danh-sach.vn",
				locale: "!!",
				timezone: "Sao/Hoa",
			}),
		(error: unknown) => {
			if (!(error instanceof Error)) return false;
			const fields = (
				(error as ApiError).details as { fields: { field: string }[] }
			).fields.map((f) => f.field);
			for (const expected of [
				"code",
				"name",
				"domains[0]",
				"domains[2]",
				"primaryDomain",
				"locale",
				"timezone",
			]) {
				assert.ok(fields.includes(expected), `${expected} in ${fields}`);
			}
			return (error as ApiError).code === "VALIDATION_FAILED";
		},
	);
});

test("SITE-02: theme merge validates all bad fields and exposes CSS variables", () => {
	const { sites } = makeStack();
	const site = createNews(sites);
	const view = sites.updateTheme(TENANT_A, site.id, {
		colors: { primary: "#FF0000" },
		radius: 12,
	});
	assert.equal(view.theme.colors.primary, "#ff0000");
	assert.equal(view.theme.colors.accent, "#0ab39c"); // untouched token kept
	assert.equal(view.cssVariables["--mer-color-primary"], "#ff0000");
	assert.equal(view.cssVariables["--mer-radius"], "12px");

	assert.throws(
		() =>
			sites.updateTheme(TENANT_A, site.id, {
				colors: { primary: "do", background: "#12345" },
				fontFamily: "",
				fontSizeBase: 40,
				radius: -1,
				spacingUnit: 99,
			}),
		(error: unknown) => {
			if (!(error instanceof Error)) return false;
			const fields = (
				(error as ApiError).details as { fields: { field: string }[] }
			).fields.map((f) => f.field);
			assert.deepEqual(fields.sort(), [
				"theme.colors.background",
				"theme.colors.primary",
				"theme.fontFamily",
				"theme.fontSizeBase",
				"theme.radius",
				"theme.spacingUnit",
			]);
			return (error as ApiError).code === "VALIDATION_FAILED";
		},
	);
	// Failed update leaves the stored theme untouched.
	assert.equal(sites.getTheme(TENANT_A, site.id).theme.radius, 12);
});

test("SITE-07: resolve by domain returns site, tenant, theme and status", () => {
	const { sites } = makeStack();
	const site = createNews(sites);
	sites.publishSite(TENANT_A, site.id);
	const resolved = sites.resolveSiteByDomain("WWW.TinTucABC.vn");
	assert.equal(resolved.site.id, site.id);
	assert.equal(resolved.tenantId, TENANT_A);
	assert.equal(resolved.status, "published");
	assert.equal(resolved.cssVariables["--mer-color-primary"], "#405189");

	sites.suspendSite(TENANT_A, site.id);
	assert.equal(sites.resolveSiteByDomain("tintucabc.vn").status, "suspended");

	throwsCode(
		() => sites.resolveSiteByDomain("khong-co.vn"),
		"SITE_DOMAIN_NOT_FOUND",
	);
	throwsCode(() => sites.resolveSiteByDomain("!!"), "VALIDATION_FAILED");
});

test("SITE-07: tenant isolation hides other tenants' sites", () => {
	const { sites } = makeStack();
	const site = createNews(sites);
	assert.deepEqual(sites.listSites(TENANT_B), []);
	throwsCode(() => sites.getSite(TENANT_B, site.id), "SITE_NOT_FOUND");
	throwsCode(
		() => sites.updateTheme(TENANT_B, site.id, { radius: 4 }),
		"SITE_NOT_FOUND",
	);
	throwsCode(
		() => sites.publishSite(TENANT_B, site.id),
		"SITE_NOT_FOUND",
	);
});

test("SITE-05: figma handover carries tokens, CSS variables and checklist", () => {
	const { sites } = makeStack();
	const site = createNews(sites);
	sites.updateTheme(TENANT_A, site.id, { colors: { accent: "#123abc" } });
	const handover = sites.getFigmaHandover(TENANT_A, site.id);
	assert.equal(handover.site.primaryDomain, "tintucabc.vn");
	assert.equal(handover.cssVariables["--mer-color-accent"], "#123abc");
	assert.ok(handover.cssVariables["--mer-font-family"]);
	assert.equal(handover.breakpoints.length, 3);
	assert.deepEqual(
		handover.componentMap.map((c) => c.component),
		["header", "hero", "list", "detail", "form", "footer"],
	);
	assert.ok(handover.acceptanceChecklist.length >= 5);
	assert.ok(
		handover.sampleDataEndpoints.some((e) => e.includes("public/sites/resolve")),
	);
});

test("SITE-01: updateSite renames code in place, blocks duplicate/invalid code", () => {
	const { sites } = makeStack();
	const legacy = sites.createSite(TENANT_A, {
		code: "seed-ext-site",
		name: "Website seed mở rộng",
		domains: ["seed-ext-1234.example.vn"],
		primaryDomain: "seed-ext-1234.example.vn",
	});
	const renamed = sites.updateSite(TENANT_A, legacy.id, {
		code: "mer-platform",
		name: "MER Platform",
		domains: ["mercms.shop"],
		primaryDomain: "mercms.shop",
		branding: { appName: "MER Platform" },
	});
	assert.equal(renamed.id, legacy.id);
	assert.equal(renamed.code, "mer-platform");
	assert.deepEqual(renamed.domains, ["mercms.shop"]);
	assert.deepEqual(
		sites.listSites(TENANT_A).map((s) => s.code),
		["mer-platform"],
	);
	const other = sites.createSite(TENANT_A, {
		code: "wecons",
		name: "WECONS",
		domains: ["wecons.vn"],
	});
	throwsCode(
		() => sites.updateSite(TENANT_A, other.id, { code: "mer-platform" }),
		"SITE_CODE_DUPLICATE",
	);
	throwsCode(
		() => sites.updateSite(TENANT_A, other.id, { code: "Bad Code!" }),
		"VALIDATION_FAILED",
	);
	// Same code in another tenant stays allowed (tenant-unique only).
	const foreign = sites.createSite(TENANT_B, {
		code: "mer-platform",
		name: "Tenant khác",
		domains: ["tenant-khac.vn"],
	});
	assert.equal(foreign.code, "mer-platform");
});
