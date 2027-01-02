import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	ApiError,
	buildOpenApiDocument,
	checkModuleEntitlement,
	entitlementEnforcementEnabled,
	moduleSlugFromApiPath,
	registerEntitlementChecker,
	routeRegistry,
} from "../../packages/backend-platform/src/index";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { validateCatalogRefs } from "../../packages/backend-modules/src/groups/ecommerce/shared/catalog-ref-validation";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store";
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service";
import { NotificationsService } from "../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications.service";
import { InMemoryNotificationsStore } from "../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications-store";
import { TIER_USAGE_LIMITS } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/domain/platform-admin";
import { PackageEntitlementsService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/package-entitlements.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import {
	PACKAGE_QUOTAS,
	packageModules,
} from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/package-entitlements";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { listBackendRoutes, REPO_ROOT } from "../support/inventory";

/**
 * Platform P0 (2026-12-21): package entitlements (tier -> modules/quota,
 * per-tenant check, admin overrides), solution composer (industry/scale/
 * modules -> configuration + reference estimate, saved, CRM lead),
 * OpenAPI generated from the route registry, in-app admin notifications
 * on new lead/order/listing, and catalog picker reference validation
 * (promotion scope + blog related products).
 */

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function hasCode(code: string) {
	return (error: unknown) => error instanceof ApiError && error.code === code;
}

function entitlements(
	tier: "starter" | "growth" | "business" | "enterprise" = "starter",
) {
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	const service = new PackageEntitlementsService(
		new InMemoryPlatformCoreStore(),
		{
			tenantTier: {
				tenantPackageTier: (tenantId: string) =>
					tenantId === TENANT ? tier : undefined,
			},
			crm,
		},
	);
	return { service, crm };
}

test("entitlements: tier resolves modules/quotas, core always on, dependency blocks", () => {
	const { service } = entitlements("starter");
	const effective = service.effective(TENANT);
	assert.equal(effective.packageTier, "starter");
	assert.equal(effective.packageTierSource, "platform-registry");
	assert.equal(effective.totalModules, MODULE_CATALOG.length);
	assert.equal(
		effective.entitledCount,
		effective.modules.filter((m) => m.entitled).length,
	);
	// CORE module entitled regardless of tier.
	assert.equal(service.check(TENANT, "platform-core").allowed, true);
	assert.equal(service.check(TENANT, "platform-core").reason, "core");
	// A growth+ module is outside starter (catalog declares tiers).
	const growthOnly = effective.modules.find(
		(m) => m.reason === "not-in-package",
	);
	assert.ok(growthOnly, "starter excludes some module");
	assert.equal(service.check(TENANT, growthOnly.slug).allowed, false);
	// Unknown module never gates (guard permission checks already ran).
	assert.equal(service.check(TENANT, "no-such-module").allowed, true);
	// Tenant absent from registry gets the documented default tier.
	const other = service.effective(OTHER);
	assert.equal(other.packageTierSource, "default");
	assert.equal(other.packageTier, "starter");
	// Quota table mirrors platform-admin TIER_USAGE_LIMITS exactly.
	assert.deepEqual(PACKAGE_QUOTAS, TIER_USAGE_LIMITS);
	// Package module sets grow with the tier.
	assert.ok(
		packageModules("enterprise").length >= packageModules("starter").length,
	);
});

test("entitlements: admin overrides grant/revoke + quota, validation collects all errors", () => {
	const { service } = entitlements("starter");
	const before = service.effective(TENANT);
	const outside = before.modules.find((m) => m.reason === "not-in-package")!;
	const inside = before.modules.find(
		(m) => m.reason === "package" && !m.core,
	)!;
	const updated = service.update(
		TENANT,
		{
			moduleOverrides: { [outside.slug]: true, [inside.slug]: false },
			quotaOverrides: { activeUsers: 42, products: null },
		},
		{ actorId: "admin-1" },
	);
	// Grant works unless a dependency blocks it (reported, not silent).
	const granted = updated.modules.find((m) => m.slug === outside.slug)!;
	assert.ok(
		granted.entitled || granted.reason === "dependency-missing",
		`grant resolved: ${granted.reason}`,
	);
	assert.equal(service.check(TENANT, inside.slug).allowed, false);
	assert.equal(
		service.check(TENANT, inside.slug).reason,
		"disabled-by-override",
	);
	assert.equal(updated.quotas.activeUsers, 42);
	assert.equal(updated.quotaSources.activeUsers, "override");
	assert.equal(updated.quotas.products, null);
	assert.equal(updated.version, 1);
	// Tenant isolation: the other tenant sees none of this.
	assert.equal(service.effective(OTHER).version, 0);
	// All validation errors together: unknown module, CORE revoke,
	// unknown quota, bad quota value, tier self-upgrade attempt.
	assert.throws(
		() =>
			service.update(TENANT, {
				packageTier: "enterprise",
				moduleOverrides: {
					"no-such": true,
					"platform-core": false,
					catalog: "yes",
				},
				quotaOverrides: { nope: 1, activeUsers: -5 },
			} as never),
		(error: unknown) => {
			if (!(error instanceof ApiError)) return false;
			const fields = (
				error.details as { fields: { field: string; code: string }[] }
			).fields;
			const codes = fields.map((f) => `${f.field}:${f.code}`);
			return (
				codes.includes("packageTier:UNKNOWN_FIELD") &&
				codes.includes("moduleOverrides.no-such:UNKNOWN_MODULE") &&
				codes.includes("moduleOverrides.platform-core:CORE_MODULE") &&
				codes.includes("quotaOverrides.nope:UNKNOWN_QUOTA") &&
				fields.length >= 5
			);
		},
	);
});

test("entitlement guard registry: path mapping + opt-in enforcement", () => {
	assert.equal(
		moduleSlugFromApiPath(`/api/v1/orgs/${TENANT}/catalog-inventory/stock`),
		"catalog-inventory",
	);
	assert.equal(
		moduleSlugFromApiPath(`/api/v1/orgs/${TENANT}/products/123`),
		"catalog",
	);
	assert.equal(moduleSlugFromApiPath("/api/v1/platform/tenants"), null);
	assert.equal(moduleSlugFromApiPath("/api/v1/health"), null);
	assert.equal(entitlementEnforcementEnabled({}), false);
	assert.equal(
		entitlementEnforcementEnabled({ MER_ENTITLEMENT_ENFORCEMENT: "on" }),
		true,
	);
	const { service } = entitlements("starter");
	registerEntitlementChecker((tenantId, slug) =>
		service.guardDecision(tenantId, slug),
	);
	try {
		assert.equal(
			checkModuleEntitlement(TENANT, "platform-core").allowed,
			true,
		);
	} finally {
		registerEntitlementChecker(null);
	}
	assert.equal(checkModuleEntitlement(TENANT, "anything").allowed, true);
});

test("solution composer: industry + scale + extras -> config, tier, estimate; save + CRM lead", () => {
	const { service, crm } = entitlements();
	const options = service.composerOptions();
	assert.ok(
		options.industryPacks.some((p) => p.code === "retail-electronics"),
	);
	assert.equal(options.modules.length, MODULE_CATALOG.length);

	const composed = service.compose({
		industryPackCode: "retail-electronics",
		scale: "small-chain",
		branches: 3,
		users: 15,
		extraModules: ["commerce-promotions"],
	});
	assert.ok(composed.modules.includes("platform-core"), "CORE included");
	assert.ok(composed.modules.includes("catalog"));
	assert.ok(composed.modules.includes("commerce-promotions"));
	// Dependencies resolved before dependents.
	assert.ok(
		composed.modules.indexOf("catalog") <
			composed.modules.indexOf("commerce-promotions"),
	);
	assert.ok(
		["growth", "business", "enterprise"].includes(composed.recommendedTier),
	);
	assert.ok(composed.estimate.complexityPoints > 0);
	assert.ok(composed.estimate.rolloutWaves.length >= 2);
	// No invented price anywhere in the estimate.
	assert.equal(JSON.stringify(composed).includes("Vnd"), false);
	assert.equal(JSON.stringify(composed).includes("price"), false);

	// Validation collects unknown pack/module/scale together.
	assert.throws(
		() =>
			service.compose({
				industryPackCode: "nope",
				scale: "huge",
				extraModules: ["no-such-module"],
				excludeModules: ["platform-core"],
			}),
		(error: unknown) =>
			error instanceof ApiError &&
			(error.details as { fields: unknown[] }).fields.length >= 4,
	);

	// Excluding a dependency of a requested module is refused, not
	// silently dropped from the configuration.
	assert.throws(
		() =>
			service.compose({
				scale: "single-store",
				extraModules: ["commerce-promotions"],
				excludeModules: ["catalog"],
			}),
		hasCode("SOLUTION_UNRESOLVABLE"),
	);

	const saved = service.saveSolution(
		TENANT,
		{
			name: "Giải pháp chuỗi điện máy",
			note: "Pilot 1 chi nhánh",
			industryPackCode: "retail-electronics",
			scale: "small-chain",
			branches: 3,
			users: 15,
			contact: {
				name: "Khách Chuỗi",
				phone: "0901234567",
				email: "khach@example.com",
			},
		},
		{ actorId: "admin-1" },
	);
	assert.ok(saved.crmLeadId, "contact captures a CRM lead");
	const leads = crm.listLeads(TENANT, {});
	assert.equal(leads.total, 1);
	assert.equal(leads.items[0]?.id, saved.crmLeadId);
	// Accent-insensitive search over saved solutions.
	assert.equal(
		service.listSolutions(TENANT, { search: "  CHUOI   dien may " }).total,
		1,
	);
	assert.equal(service.listSolutions(OTHER, {}).total, 0);
	assert.throws(
		() => service.getSolution(OTHER, saved.id),
		hasCode("SOLUTION_NOT_FOUND"),
	);
	assert.deepEqual(service.deleteSolution(TENANT, saved.id), {
		deleted: true,
		id: saved.id,
	});
	assert.equal(service.listSolutions(TENANT, {}).total, 0);
});

test("openapi: generated from route registry, committed document matches", () => {
	const registry = routeRegistry(REPO_ROOT);
	const inventory = listBackendRoutes();
	assert.equal(registry.length, inventory.length, "registry == inventory");
	const key = (r: { method: string; path: string; module: string }) =>
		`${r.method} ${r.path} ${r.module}`;
	assert.deepEqual(
		registry.map(key).sort(),
		inventory.map(key).sort(),
		"same routes route-for-route",
	);
	const document = buildOpenApiDocument(registry);
	assert.equal(document["x-mer-route-count"], registry.length);
	const entitlementsPath =
		document.paths["/api/v1/orgs/{orgId}/platform-core/entitlements"];
	assert.ok(entitlementsPath?.get, "entitlements GET documented");
	assert.equal(
		(entitlementsPath.get as { "x-mer-permission": string })[
			"x-mer-permission"
		],
		"platform-core.read",
	);
	assert.ok(
		document.paths["/api/v1/orgs/{orgId}/platform-core/openapi"]?.get,
		"openapi endpoint itself documented",
	);
	assert.ok(
		document.paths["/api/v1/platform/tenants/{tenantId}/package-tier"]
			?.patch,
		"operator package-tier route documented",
	);
	// Committed v1.json is the generated document, not a stub.
	const committed = JSON.parse(
		readFileSync(
			join(REPO_ROOT, "packages/contracts/openapi/v1.json"),
			"utf8",
		),
	) as typeof document;
	assert.equal(committed["x-mer-route-count"], registry.length);
	assert.equal(
		Object.keys(committed.paths).length,
		Object.keys(document.paths).length,
	);
	// OpenAPI is a dev surface: declared in menus but never in sidebar.
	const menus = readFileSync(
		join(REPO_ROOT, "frontend/src/config/module-menus.ts"),
		"utf8",
	);
	const openapiSection = menus.slice(menus.indexOf('"id": "openapi"'));
	assert.ok(openapiSection.slice(0, 400).includes('"inMenu": false'));
	assert.ok(menus.includes('"id": "entitlements"'));
	assert.ok(menus.includes('"id": "solution-composer"'));
});

function notificationsWithAdmins() {
	const accounts = [
		{
			id: "owner-1",
			displayName: "Owner",
			kind: "staff",
			status: "active",
			roles: ["owner"],
		},
		{
			id: "admin-1",
			displayName: "Admin",
			kind: "staff",
			status: "active",
			roles: ["admin"],
		},
		{
			id: "staff-1",
			displayName: "Staff",
			kind: "staff",
			status: "active",
			roles: ["staff"],
		},
	];
	const service = new NotificationsService(new InMemoryNotificationsStore(), {
		accounts: { listAccounts: () => accounts },
	});
	return service;
}

test("notifications: notifyAdmins reaches owner/admin only, dedupes, no-admin is not an error", () => {
	const notifications = notificationsWithAdmins();
	const first = notifications.notifyAdmins(TENANT, {
		category: "message",
		title: "Khách hàng mới liên hệ / New customer lead",
		body: "Khách A — Tư vấn",
		actionUrl: "/modules/mer-platform/inbox",
		dedupeKey: "submission:sub-1",
	});
	assert.equal(first.created, 2);
	const retry = notifications.notifyAdmins(TENANT, {
		category: "message",
		title: "Khách hàng mới liên hệ / New customer lead",
		body: "Khách A — Tư vấn",
		actionUrl: "/modules/mer-platform/inbox",
		dedupeKey: "submission:sub-1",
	});
	assert.equal(retry.created, 0);
	assert.equal(retry.deduped, 2);
	assert.equal(notifications.summary(TENANT, "owner-1").unread, 1);
	assert.equal(notifications.summary(TENANT, "staff-1").unread, 0);
	assert.equal(
		notifications.list(TENANT, "admin-1", { tab: "alerts" }).total,
		1,
	);
	const empty = new NotificationsService(new InMemoryNotificationsStore(), {
		accounts: { listAccounts: () => [] },
	});
	assert.deepEqual(
		empty.notifyAdmins(TENANT, {
			category: "order",
			title: "Đơn hàng mới / New order",
			body: "MER-1",
			dedupeKey: "order:1",
		}),
		{ created: 0, deduped: 0, total: 0 },
	);
});

test("mer-platform submission notifies admins for lead, order and listing", () => {
	const notifications = notificationsWithAdmins();
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	const platform = new MerPlatformService(new InMemoryMerPlatformStore(), {
		crm,
		notify: notifications,
	});
	platform.seedDefaults(TENANT);
	platform.publishSettings(TENANT);
	const lead = platform.submitPublic("mercms", {
		kind: "contact",
		name: "Khách Lead",
		phone: "0901111222",
		subject: "Tư vấn website",
		message: "Cần tư vấn",
	});
	assert.ok(lead.id);
	assert.equal(notifications.summary(TENANT, "owner-1").unread, 1);
	const order = platform.submitPublic("mercms", {
		kind: "order",
		name: "Khách Đơn",
		phone: "0903333444",
		subject: "Đặt laptop",
		message: "Mua 1 laptop",
		payload: { pillar: "mer-tech" },
	});
	assert.ok(order.id);
	assert.equal(notifications.summary(TENANT, "owner-1").unread, 2);
	const listing = platform.submitPublic("mercms", {
		kind: "listing",
		name: "Người Rao",
		phone: "0905555666",
		subject: "Bán xe",
		message: "Xe đẹp",
		payload: { listingTitle: "Xe máy cũ", category: "xe-co" },
	});
	assert.ok(listing.id);
	assert.equal(notifications.summary(TENANT, "owner-1").unread, 3);
	const alerts = notifications.list(TENANT, "owner-1", { tab: "alerts" });
	const categories = alerts.items.map((item) => item.category).sort();
	assert.deepEqual(categories, ["approval", "message", "order"]);
});

test("catalog picker refs: promotion scope + blog related products validate against real catalog", async () => {
	const catalog = new ManageProducts(new InMemoryProductRepository());
	catalog.ensureCatalogBootstrap(TENANT);
	const product = await catalog.create(TENANT, {
		sku: "PICK-1",
		name: "Sản phẩm picker",
		brandName: "MER",
		storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
	} as never);
	await catalog.createVariant(TENANT, product.id, {
		sku: "PICK-1-A",
		price: 1_000_000,
	});
	// Real refs pass.
	await validateCatalogRefs(catalog, TENANT, {
		productIds: [product.id],
		categorySlugs: ["dien-thoai"],
		variantSkus: ["PICK-1-A"],
	});
	// Forged refs from another tenant / invented ids fail together.
	await assert.rejects(
		() =>
			validateCatalogRefs(catalog, OTHER, {
				productIds: [product.id],
				categorySlugs: ["khong-ton-tai"],
				brandSlugs: ["khong-co"],
				variantSkus: ["NOPE-1"],
			}),
		(error: unknown) =>
			error instanceof ApiError &&
			(error.details as { fields: unknown[] }).fields.length === 4,
	);
	// Blog entry stores related product ids (dedupe + cap in service).
	const cms = new ContentCmsService(new InMemoryContentCmsStore());
	cms.createContentType(TENANT, {
		code: "post",
		name: "Bài viết",
		fields: [
			{
				key: "body",
				label: "Nội dung",
				type: "richtext",
				required: false,
			},
		],
	});
	const entry = cms.createEntry(TENANT, {
		typeCode: "post",
		slug: "bai-co-san-pham-lien-quan",
		title: "Bài có sản phẩm liên quan",
		fields: { body: "<p>x</p>" },
		relatedProductIds: [product.id, product.id],
	});
	assert.deepEqual(entry.relatedProductIds, [product.id]);
	const updated = cms.updateEntry(TENANT, entry.id, {
		relatedProductIds: [],
	});
	assert.deepEqual(updated.relatedProductIds, []);
	// Picker UI is wired into promotion + blog admin screens.
	const promotionsUi = readFileSync(
		join(
			REPO_ROOT,
			"frontend/src/components/mer/commerce/ShippingPromotions.tsx",
		),
		"utf8",
	);
	assert.ok(promotionsUi.includes("CatalogPicker"));
	assert.ok(promotionsUi.includes("scopeRefs"));
	const blogUi = readFileSync(
		join(REPO_ROOT, "frontend/src/components/mer/platform/BlogSection.tsx"),
		"utf8",
	);
	assert.ok(blogUi.includes("CatalogPicker"));
	assert.ok(blogUi.includes("relatedProductIds"));
});
