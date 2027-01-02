import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	catalogProductToTech,
	classifiedToListing,
	fetchCatalogProducts,
	fetchSitemapSlugs,
	mergeClassifiedListings,
	mergeTechProducts,
} from "../../apps/web/components/site/storefront-api";
import {
	API_ROUTE_COUNT,
	MODULE_COUNT,
	MODULE_ROUTE_COUNT,
} from "../../apps/web/components/site/platform-stats";
import { PRODUCTS } from "../../apps/web/components/site/products";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { ClassifiedsService } from "../../packages/backend-modules/src/groups/system/modules/classifieds/application/classifieds.service";
import { InMemoryClassifiedsStore } from "../../packages/backend-modules/src/groups/system/modules/classifieds/application/classifieds-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store";
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service";
import { listBackendModules, listBackendRoutes } from "../support/inventory";

/**
 * P0-3MANG contract: public catalog (published/active only, live
 * price/stock/variants, accent-insensitive search), Rao Vặt on the
 * classifieds backend (approved only, pending posting, report),
 * submission -> CRM lead for every kind/pillar with phone dedupe,
 * sanitized order tracking, dynamic sitemap slugs, frontend
 * merge/fallback mapping and the single-source route/module counts.
 */

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function wired() {
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const classifieds = new ClassifiedsService(new InMemoryClassifiedsStore());
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	const orders = {
		trackOrder: (tenantId: string, code: string, phone: string) => {
			if (code !== "ORD-1" || phone.replace(/\D/g, "") !== "0901234567") {
				const error = new Error("not found") as Error & { code?: string };
				error.code = "ORDER_NOT_FOUND";
				throw error;
			}
			return {
				id: "order-id",
				tenantId,
				code: "ORD-1",
				status: "shipped",
				paymentStatus: "paid",
				paymentMethod: "cod",
				trackingCode: "GHN123",
				carrier: "GHN",
				adminNote: "internal only",
				customer: { name: "A", phone, email: "a@example.com" },
				shippingAddress: { line1: "secret address" },
				items: [
					{
						sku: "DT-1",
						name: "Điện thoại",
						quantity: 1,
						unitPriceVnd: 1000,
						lineTotalVnd: 1000,
					},
				],
				totals: { grandTotalVnd: 1000 },
				paidAmountVnd: 1000,
				timeline: [
					{ type: "shipped", message: "Đã giao vận chuyển", actorId: "u1", createdAt: 1 },
				],
				createdAt: 1,
				updatedAt: 2,
			};
		},
	};
	const platform = new MerPlatformService(new InMemoryMerPlatformStore(), {
		catalog,
		classifieds,
		crm,
		orders: orders as never,
	});
	platform.seedDefaults(TENANT);
	platform.publishSettings(TENANT);
	return { catalog, classifieds, crm, platform };
}

test("public catalog: published/active only, price/stock/variants, accent search", async () => {
	const { catalog, platform } = wired();
	const phone = await catalog.create(TENANT, {
		sku: "DT-1",
		name: "Điện thoại thông minh",
		brandName: "MER",
		storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
	} as never);
	await catalog.createVariant(TENANT, phone.id, {
		sku: "DT-1-128",
		price: 5_000_000,
		compareAtPrice: 6_000_000,
		attributes: { storage: "128GB" },
	});
	await catalog.createVariant(TENANT, phone.id, {
		sku: "DT-1-256",
		price: 6_500_000,
		attributes: { storage: "256GB" },
	});
	const draft = await catalog.create(TENANT, {
		sku: "DT-DRAFT",
		name: "Điện thoại nháp",
		storefront: { publishStatus: "draft" },
	} as never);
	await catalog.createVariant(TENANT, draft.id, { sku: "DT-DRAFT-1", price: 1 });
	// Other tenant product must never leak through the site key.
	const foreign = await catalog.create(OTHER, {
		sku: "DT-X",
		name: "Điện thoại tenant khác",
		storefront: { publishStatus: "published" },
	} as never);
	await catalog.createVariant(OTHER, foreign.id, { sku: "DT-X-1", price: 2 });

	catalog.setStockLookup({
		availableQuantity: async (_tenant, sku) =>
			sku === "DT-1-128" ? 3 : sku === "DT-1-256" ? 2 : null,
	} as never);

	const list = await platform.publicCatalog("mercms", { q: "  DIEN   THOAI " }, { ip: "1.1.1.1" });
	assert.equal(list.total, 1);
	assert.equal(list.items[0]?.slug, phone.slug);
	assert.equal(list.items[0]?.priceVnd, 5_000_000);
	assert.equal(list.items[0]?.compareAtPriceVnd, 6_000_000);
	assert.equal(list.items[0]?.availableQuantity, 5);
	assert.equal(list.items[0]?.stockStatus, "in-stock");
	assert.equal(list.items[0]?.variants.length, 2);
	assert.equal(JSON.stringify(list).includes(TENANT), false);

	const detail = await platform.publicCatalogDetail("mercms", phone.slug!, { ip: "1.1.1.1" });
	assert.equal(detail.sku, "DT-1");
	await assert.rejects(
		() => platform.publicCatalogDetail("mercms", draft.slug!, { ip: "1.1.1.1" }),
		/not found|does not exist/i,
	);
	await assert.rejects(
		() => platform.publicCatalog("wrong-key", {}, { ip: "1.1.1.1" }),
		/not found|does not exist/i,
	);
	await assert.rejects(
		() => platform.publicCatalog("mercms", { sort: "bogus" }, { ip: "1.1.1.1" }),
		/VALIDATION|sort/i,
	);
	const inStock = await platform.publicCatalog("mercms", { inStock: true }, { ip: "1.1.1.1" });
	assert.equal(inStock.total, 1);
});

test("submission -> CRM lead per kind/pillar, phone dedupe, listing pending", async () => {
	const { platform, crm, classifieds } = wired();
	const kinds = [
		{ kind: "booking", sourcePath: "/dat-lich-tu-van", pillar: "platform" },
		{ kind: "contact", sourcePath: "/lien-he", pillar: "platform" },
		{ kind: "estimate", sourcePath: "/uoc-tinh-chi-phi", pillar: "platform" },
		{ kind: "order", sourcePath: "/mer-tech", pillar: "tech" },
		{ kind: "order", sourcePath: "/mer-market/an-vat", pillar: "market" },
	] as const;
	for (const [index, row] of kinds.entries()) {
		const result = platform.submitPublic(
			"mercms",
			{
				kind: row.kind,
				name: "Khách Kiểm Tra",
				phone: "0901234567",
				subject: `Yêu cầu ${index}`,
				message: "Nội dung yêu cầu kiểm tra",
				sourcePath: row.sourcePath,
				payload:
					row.sourcePath === "/mer-market/an-vat"
						? { pillar: "mer-an-vat" }
						: row.sourcePath === "/mer-tech"
							? { pillar: "mer-tech" }
							: {},
			},
			{ ip: `2.2.2.${index}` },
		);
		assert.equal(result.pillar, row.pillar);
		assert.ok(result.crmLeadId, "lead captured");
		assert.ok(result.crmCustomerId, "customer captured");
	}
	const leads = crm.listLeads(TENANT, { pageSize: 50 });
	assert.equal(leads.total, kinds.length);
	assert.equal(new Set(leads.items.map((lead) => lead.customerId)).size, 1, "one customer per phone");
	assert.equal(crm.listLeads(TENANT, { pillar: "tech" }).total, 1);
	assert.equal(crm.listLeads(TENANT, { search: "khach kiem" }).total, kinds.length);

	// Listing submission creates a pending classifieds listing.
	const posted = platform.publicCreateClassifiedListing(
		"mercms",
		{
			title: "Bán laptop kiểm tra còn đẹp",
			categoryCode: "dien-tu",
			priceVnd: 7_000_000,
			province: "Quận 7, TP. Hồ Chí Minh",
			description: "Máy còn đẹp, pin tốt, giao dịch trực tiếp tại quận 7.",
			name: "Người Đăng",
			phone: "0912345678",
		},
		{ ip: "3.3.3.3" },
	);
	assert.equal(posted.status, "pending");
	assert.ok(posted.id && posted.slug);
	// Pending is invisible publicly until moderation approves it.
	assert.equal(
		platform.publicClassifiedListings("mercms", {}, { ip: "3.3.3.3" }).total,
		0,
	);
	assert.throws(
		() => platform.publicClassifiedListing("mercms", posted.slug, { ip: "3.3.3.3" }),
		/not found|does not exist/i,
	);
	classifieds.approveListing(TENANT, posted.id, { actorId: "admin" });
	const board = platform.publicClassifiedListings(
		"mercms",
		{ search: "laptop kiem tra" },
		{ ip: "3.3.3.3" },
	);
	assert.equal(board.total, 1);
	assert.equal(board.items[0]?.slug, posted.slug);
	assert.equal(JSON.stringify(board).includes("posterId"), false);

	// Report flow + duplicate guard.
	const report = platform.publicReportClassifiedListing(
		"mercms",
		posted.slug,
		{ reason: "Giá đăng khác giá khi liên hệ thực tế", reporterPhone: "0909999999" },
		{ ip: "4.4.4.4" },
	);
	assert.equal(report.status, "open");
	assert.throws(
		() =>
			platform.publicReportClassifiedListing(
				"mercms",
				posted.slug,
				{ reason: "Báo cáo trùng lặp cùng người", reporterPhone: "0909999999" },
				{ ip: "4.4.4.4" },
			),
		/REPORT_DUPLICATE|already/i,
	);
	// Honeypot report creates nothing but looks successful.
	const honeypot = platform.publicReportClassifiedListing(
		"mercms",
		posted.slug,
		{ reason: "spam spam spam spam", website: "http://spam.example" },
		{ ip: "4.4.4.5" },
	);
	assert.equal(honeypot.status, "open");
	assert.equal(classifieds.listReports(TENANT, {}).total, 1);
});

test("lead admin update: transitions guarded, tenant isolated", () => {
	const { platform, crm } = wired();
	const result = platform.submitPublic(
		"mercms",
		{
			kind: "contact",
			name: "Khách Lead",
			phone: "0901111222",
			subject: "Tư vấn website",
			message: "Cần tư vấn làm website bán hàng",
			sourcePath: "/lien-he",
		},
		{ ip: "5.5.5.5" },
	);
	const leadId = result.crmLeadId!;
	const updated = crm.updateLead(TENANT, leadId, {
		status: "contacted",
		note: "Đã gọi, hẹn demo",
	});
	assert.equal(updated.status, "contacted");
	assert.ok(updated.history.length >= 2);
	crm.updateLead(TENANT, leadId, { status: "closed" });
	assert.throws(
		() => crm.updateLead(TENANT, leadId, { status: "new" as never }),
		/INVALID_TRANSITION|Cannot|transition/i,
	);
	assert.throws(() => crm.getLead(OTHER, leadId), /not found|does not exist/i);
});

test("order tracking sanitized; wrong phone indistinguishable", () => {
	const { platform } = wired();
	const tracked = platform.publicOrderTrack(
		"mercms",
		{ code: "ORD-1", phone: "090 123 4567" },
		{ ip: "6.6.6.6" },
	);
	assert.equal(tracked.code, "ORD-1");
	assert.equal(tracked.trackingCode, "GHN123");
	const raw = JSON.stringify(tracked);
	for (const forbidden of ["adminNote", "internal only", "secret address", "actorId", TENANT]) {
		assert.equal(raw.includes(forbidden), false, forbidden);
	}
	assert.throws(
		() => platform.publicOrderTrack("mercms", { code: "ORD-1", phone: "0909999999" }, { ip: "6.6.6.6" }),
		/not found/i,
	);
	assert.throws(
		() => platform.publicOrderTrack("mercms", { code: "", phone: "x" }, { ip: "6.6.6.6" }),
		/not found/i,
	);
});

test("sitemap slugs: tech from catalog only + classified, empty-safe", async () => {
	const { catalog, platform, classifieds } = wired();
	const product = await catalog.create(TENANT, {
		sku: "SM-1",
		name: "Sản phẩm sitemap",
		storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
	} as never);
	await catalog.createVariant(TENANT, product.id, { sku: "SM-1-A", price: 1000 });
	const posted = platform.publicCreateClassifiedListing(
		"mercms",
		{
			title: "Tin sitemap kiểm tra",
			categoryCode: "khac",
			province: "TP. Hồ Chí Minh",
			description: "Mô tả tin kiểm tra sitemap đủ dài để đăng.",
			name: "Người Đăng",
			phone: "0912345678",
		},
		{ ip: "7.7.7.7" },
	);
	classifieds.approveListing(TENANT, posted.id, { actorId: "admin" });
	const slugs = await platform.publicSitemapSlugs("mercms", { ip: "7.7.7.7" });
	assert.ok(slugs.tech.some((row) => row.slug === product.slug));
	assert.ok(slugs.classified.some((row) => row.slug === posted.slug));
	assert.ok(Array.isArray(slugs.food) && Array.isArray(slugs.articles));
});

test("frontend mapping/merge: catalog only, CMS never merged back, API failure safe", async () => {
	const tech = catalogProductToTech({
		slug: "dien-thoai-x",
		name: "Điện thoại X",
		sku: "DT-X",
		brandName: "MER",
		categoryId: "dien-thoai",
		priceVnd: 1000,
		stockStatus: "in-stock",
		availableQuantity: 2,
		variants: [{ id: "v1", sku: "DT-X-1", priceVnd: 1000, attributes: {} }],
	});
	assert.equal(tech?.source, "catalog");
	assert.equal(tech?.priceVnd, 1000);
	const cms = [{ ...tech!, source: "cms" as const, priceVnd: 999, title: "CMS cũ" }];
	assert.equal(mergeTechProducts(cms, [tech!])[0]?.priceVnd, 1000);
	// CATALOG-FIX-2012: legacy CMS rows are migrated server-side and
	// never merged back — empty/unreachable catalog = honest empty.
	assert.deepEqual(mergeTechProducts(cms, null), []);
	assert.deepEqual(mergeTechProducts(cms, []), []);

	const listing = classifiedToListing({
		id: "l1",
		slug: "tin-x",
		title: "Tin X",
		categoryCode: "dien-tu",
		priceVnd: 500,
		province: "Quận 1",
		description: "Mô tả",
		posterName: "A",
		posterPhone: "0901234567",
		images: [],
		attributes: {},
	});
	assert.equal(listing?.source, "classifieds");
	assert.equal(mergeClassifiedListings([], [listing!]).length, 1);
	assert.equal(mergeClassifiedListings([listing!], null).length, 1);

	const failing = (async () => {
		throw new Error("down");
	}) as typeof fetch;
	assert.equal(await fetchCatalogProducts(failing), null);
	assert.deepEqual(await fetchSitemapSlugs(failing), {
		tech: [],
		food: [],
		classified: [],
		articles: [],
	});
});

test("route/module counts: single source matches live inventory + PRODUCTS", () => {
	const modules = listBackendModules();
	const routes = listBackendRoutes();
	assert.equal(modules.length, MODULE_COUNT);
	assert.equal(routes.length, API_ROUTE_COUNT);
	assert.equal(PRODUCTS.length, MODULE_COUNT);
	assert.equal(
		PRODUCTS.reduce((sum, product) => sum + product.routes, 0),
		MODULE_ROUTE_COUNT,
	);
	assert.equal(MODULE_ROUTE_COUNT + 1, API_ROUTE_COUNT, "+1 api-core health route");
	const perModule = new Map<string, number>();
	for (const route of routes) {
		perModule.set(route.module, (perModule.get(route.module) ?? 0) + 1);
	}
	for (const product of PRODUCTS) {
		assert.equal(
			product.routes,
			perModule.get(product.slug),
			`${product.slug} routes`,
		);
	}
	// No stale hardcoded count survives in public copy.
	for (const file of [
		"apps/web/components/landing/locales.ts",
		"apps/web/components/site/content.ts",
		"apps/web/components/site/projects.ts",
		"apps/web/components/site/pain-articles-7.ts",
		"apps/web/components/site/value-content.ts",
	]) {
		const src = readFileSync(join(process.cwd(), file), "utf8");
		assert.equal(/1\.498|1,498/.test(src), false, file);
	}
});

test("public counts: no hardcoded module/route number anywhere in apps/web", () => {
	// Module/route totals in visible copy must interpolate
	// MODULE_COUNT / formatRouteCount from platform-stats (derived
	// from PRODUCTS); a hand-typed total drifts stale (the old
	// CountUp value={67} + "67 module" copy did). Comment lines are
	// history, not public copy, and are skipped.
	const stale = [
		/<CountUp value=\{(?:67|73)\}/,
		/\b[1-9]\d+\s+(?:module|modules)\b/,
		/\b[1-9]\d+-module\b/,
		/\b[1-9]\d+\s+bài\s+(?:viết|phân tích)/,
		/\b[1-9]\d+\s+(?:real|business|proven|ready)\s+modules?\b/,
		/\b[1-9]\d+\s+analyses\b/,
		/\bAll [1-9]\d+\b[^\n]*module/,
		/Tất cả [1-9]\d+\s+(?:bài|module)/,
		/1[.,]61[01]\b/,
		/1\.498|1,498/,
	];
	const walk = (dir: string): string[] =>
		readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) return walk(path);
			return /\.tsx?$/.test(entry.name) ? [path] : [];
		});
	for (const file of walk(join(process.cwd(), "apps/web"))) {
		const lines = readFileSync(file, "utf8").split("\n");
		lines.forEach((line, index) => {
			const trimmed = line.trim();
			if (
				trimmed.startsWith("*") ||
				trimmed.startsWith("//") ||
				trimmed.startsWith("/*")
			) {
				return;
			}
			for (const pattern of stale) {
				assert.equal(
					pattern.test(line),
					false,
					`${file}:${index + 1} hardcoded public count: ${trimmed}`,
				);
			}
		});
	}
	// The counters themselves are wired to the derived total.
	for (const file of [
		"apps/web/components/landing/LandingPage.tsx",
		"apps/web/components/site/premium.tsx",
	]) {
		const src = readFileSync(join(process.cwd(), file), "utf8");
		assert.match(src, /<CountUp value=\{MODULE_COUNT\}/, file);
	}
});
