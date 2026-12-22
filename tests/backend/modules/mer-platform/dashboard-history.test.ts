import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../../../packages/backend-modules/src/groups/system/modules/mer-platform/public";

/**
 * DASHFIX-2212: structured history (code+params, legacy rows parsed
 * on read), no-op spam guards, concurrent migration coalescing and
 * the dashboard KPI aggregate scoped per org/site.
 */

const UUID_RE =
	/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function fakeCatalog(overrides: Record<string, unknown> = {}) {
	return {
		ensureCatalogBootstrap: () => ({ created: 0, existing: 6 }),
		migrateTechProducts: async () => ({
			tenantId: randomUUID(),
			created: [],
			updated: [],
			unchanged: [],
			conflicts: [],
		}),
		productCounts: async () => ({
			published: 0,
			draft: 0,
			pending: 0,
			closed: 0,
			total: 0,
		}),
		...overrides,
	};
}

test("legacy history rows parse to code+params, no JSON/UUID/phone leaks", () => {
	const store = new InMemoryMerPlatformStore();
	const svc = new MerPlatformService(store);
	const org = randomUUID();
	const tenantUuid = randomUUID();
	const legacy: [string, string][] = [
		["settings.published", "Published settings version 2 for mercms"],
		[
			"tech-products.migrated",
			`Migrated legacy tech-products to catalog: ${JSON.stringify({
				tenantId: tenantUuid,
				created: [],
				updated: [],
				unchanged: ["laptop-a"],
				conflicts: [{ slug: "x", reason: "catalog name kept" }],
			})}`,
		],
		[
			"seed.defaults",
			"Seeded 12 default items, repaired 1 legacy covers (34 already present)",
		],
		["settings.unpublished", "Unpublished settings for mercms"],
		["item.created", "Created article bai-viet-moi (vi)"],
		["item.transitioned", "Moved food-item ga-ran to published"],
		[
			"submission.created",
			"New contact submission (platform) from Nguyen Van A (0901234567)",
		],
		[
			"settings.site-key-transferred",
			`Site key mercms transferred from ${tenantUuid} (3 submissions, 40 items)`,
		],
		[
			"food-order.created",
			"Food order MV-001 from Tran B (0912345678), subtotal 150000 VND, fee quoted",
		],
		["unknown.action", `Something happened for ${tenantUuid}`],
	];
	legacy.forEach(([action, summary], index) => {
		store.appendHistory({
			id: randomUUID(),
			tenantId: org,
			action,
			objectType: "settings",
			objectId: org,
			summary,
			createdAt: 1_700_000_000_000 + index,
		});
	});
	const history = svc.listHistory(org);
	const byCode = new Map(history.map((row) => [row.code, row]));
	assert.deepEqual(byCode.get("settings.published")?.params, {
		version: 2,
		siteKey: "mercms",
	});
	assert.deepEqual(byCode.get("tech-products.migrated")?.params, {
		created: 0,
		updated: 0,
		unchanged: 1,
		conflicts: 1,
	});
	assert.deepEqual(byCode.get("seed.defaults")?.params, {
		created: 12,
		repaired: 1,
		skipped: 34,
	});
	assert.deepEqual(byCode.get("item.created")?.params, {
		kind: "article",
		slug: "bai-viet-moi",
		locale: "vi",
	});
	assert.deepEqual(byCode.get("submission.created")?.params, {
		kind: "contact",
		pillar: "platform",
		name: "Nguyen Van A",
	});
	assert.deepEqual(byCode.get("settings.site-key-transferred")?.params, {
		siteKey: "mercms",
		submissions: 3,
		items: 40,
	});
	assert.deepEqual(byCode.get("unknown.action")?.params, {});
	const serialized = JSON.stringify(history);
	assert.ok(!serialized.includes(tenantUuid), "tenant UUID must not leak");
	assert.ok(!serialized.includes("0901234567"), "phone must not leak");
	assert.ok(!serialized.includes("summary"), "no summary field");
	assert.ok(!serialized.includes("tenantId"), "no tenantId field");
	// Settings-object rows omit objectId (it was the tenant UUID).
	assert.ok(history.every((row) => row.objectId === undefined));
});

test("publish/unpublish/settings repeats are no-ops without history spam", () => {
	const svc = new MerPlatformService(new InMemoryMerPlatformStore());
	const org = randomUUID();
	svc.seedDefaults(org);
	const v1 = svc.getSettings(org).publishedVersion;
	assert.ok(v1 >= 1);
	// Repeat publish, no draft change.
	assert.equal(svc.publishSettings(org).publishedVersion, v1);
	assert.equal(svc.publishSettings(org).publishedVersion, v1);
	// Identical draft save.
	svc.updateSettings(org, { siteName: svc.getSettings(org).draft.siteName });
	const count = (code: string) =>
		svc.listHistory(org).filter((row) => row.code === code).length;
	assert.equal(count("settings.published"), 1);
	assert.equal(count("seed.defaults"), 1);
	assert.equal(count("settings.updated"), 0);
	// Seed inner writes are silent: no per-item rows.
	assert.equal(count("item.created"), 0);
	assert.equal(count("item.transitioned"), 0);
	// Real change publishes a new version exactly once.
	svc.updateSettings(org, { siteName: "MER Platform mới" });
	assert.equal(count("settings.updated"), 1);
	assert.equal(svc.publishSettings(org).publishedVersion, v1 + 1);
	assert.equal(svc.publishSettings(org).publishedVersion, v1 + 1);
	assert.equal(count("settings.published"), 2);
	// Repeat unpublish.
	svc.unpublishSettings(org);
	svc.unpublishSettings(org);
	assert.equal(count("settings.unpublished"), 1);
	// New rows carry params, never a sentence.
	const published = svc
		.listHistory(org)
		.find((row) => row.code === "settings.published");
	assert.equal(published?.params.version, v1 + 1);
	assert.equal(published?.params.siteKey, "mercms");
});

test("seed rerun is a no-op: no new history rows", () => {
	const svc = new MerPlatformService(new InMemoryMerPlatformStore());
	const org = randomUUID();
	const first = svc.seedDefaults(org);
	assert.ok(first.created > 0);
	const before = svc.listHistory(org).length;
	const second = svc.seedDefaults(org);
	assert.equal(second.created, 0);
	assert.equal(second.repaired, 0);
	assert.equal(svc.listHistory(org).length, before);
});

test("no-op migration records nothing and strips tenantId from report", async () => {
	const svc = new MerPlatformService(new InMemoryMerPlatformStore(), {
		catalog: fakeCatalog(),
	} as never);
	const org = randomUUID();
	svc.seedDefaults(org);
	const before = svc.listHistory(org).length;
	// Bootstrap runs this on every API start.
	for (let i = 0; i < 3; i++) {
		const report = (await svc.migrateTechProductsToCatalog(org)) as Record<
			string,
			unknown
		>;
		assert.equal(report.tenantId, undefined);
		assert.equal(report.legacyCount, 0);
	}
	assert.equal(svc.listHistory(org).length, before);
});

test("concurrent migrations coalesce; changed run records once with counts", async () => {
	let runs = 0;
	const catalog = fakeCatalog({
		migrateTechProducts: async () => {
			runs += 1;
			await new Promise((resolve) => setTimeout(resolve, 20));
			return {
				tenantId: randomUUID(),
				created: ["laptop-a"],
				updated: [],
				unchanged: ["pc-b"],
				conflicts: [],
			};
		},
	});
	const svc = new MerPlatformService(new InMemoryMerPlatformStore(), {
		catalog,
	} as never);
	const org = randomUUID();
	const results = await Promise.all([
		svc.migrateTechProductsToCatalog(org),
		svc.migrateTechProductsToCatalog(org),
		svc.migrateTechProductsToCatalog(org),
	]);
	assert.equal(runs, 1, "concurrent runs coalesce to one execution");
	assert.ok(results.every((r) => r === results[0]));
	const rows = svc
		.listHistory(org)
		.filter((row) => row.code === "tech-products.migrated");
	assert.equal(rows.length, 1);
	assert.deepEqual(rows[0]?.params, {
		created: 1,
		updated: 0,
		unchanged: 1,
		conflicts: 0,
		legacyCount: 0,
	});
	assert.ok(!UUID_RE.test(JSON.stringify(rows[0]?.params)));
});

test("dashboard aggregate KPIs are real, org-scoped, honest when empty", async () => {
	const orgA = randomUUID();
	const orgB = randomUUID();
	const catalog = fakeCatalog({
		productCounts: async (tenantId: string) =>
			tenantId === orgA
				? { published: 2, draft: 1, pending: 0, closed: 0, total: 3 }
				: { published: 0, draft: 0, pending: 0, closed: 0, total: 0 },
	});
	const classifieds = {
		listingCounts: (tenantId: string) =>
			tenantId === orgA
				? { pending: 4, approved: 5, rejected: 1, expired: 0, hidden: 0 }
				: { pending: 0, approved: 0, rejected: 0, expired: 0, hidden: 0 },
	};
	const store = new InMemoryMerPlatformStore();
	const svc = new MerPlatformService(store, { catalog, classifieds } as never);
	svc.seedDefaults(orgA);
	svc.submitPublic("mercms", {
		kind: "contact",
		name: "Khách A",
		phone: "0901234567",
		message: "Cần tư vấn",
	});
	store.insertFoodOrder({
		id: randomUUID(),
		tenantId: orgA,
		status: "preparing",
	} as never);
	store.insertFoodOrder({
		id: randomUUID(),
		tenantId: orgA,
		status: "pending",
	} as never);

	const dashA = await svc.dashboardAggregate(orgA);
	assert.equal(dashA.kpis.inbox.new, 1);
	assert.equal(dashA.kpis.techProducts.published, 2);
	assert.equal(dashA.kpis.techProducts.draft, 1);
	assert.equal(dashA.kpis.classifieds.pending, 4);
	assert.equal(dashA.kpis.classifieds.total, 10);
	assert.equal(dashA.kpis.foodOrders.pending, 1);
	assert.equal(dashA.kpis.foodOrders.kitchen, 1);
	assert.ok(dashA.kpis.articles.published > 0);
	assert.equal(dashA.kpis.foodItems.total, 0);
	assert.equal(dashA.kpis.publish.published, true);
	assert.equal(dashA.kpis.publish.siteKey, "mercms");
	assert.ok(dashA.recentHistory.length > 0);
	assert.ok(dashA.recentHistory.every((row) => row.code && row.params));
	assert.ok(!JSON.stringify(dashA).includes("costPrice"));

	// Other org sees honest zeros, never org A's numbers.
	const dashB = await svc.dashboardAggregate(orgB);
	assert.equal(dashB.kpis.inbox.total, 0);
	assert.equal(dashB.kpis.techProducts.published, 0);
	assert.equal(dashB.kpis.classifieds.pending, 0);
	assert.equal(dashB.kpis.foodOrders.total, 0);
	assert.equal(dashB.kpis.articles.total, 0);
	assert.equal(dashB.recentHistory.length, 0);

	// Unwired ports: available=false + null, not invented zeros.
	const bare = new MerPlatformService(new InMemoryMerPlatformStore());
	const dashBare = await bare.dashboardAggregate(randomUUID());
	assert.equal(dashBare.kpis.techProducts.available, false);
	assert.equal(dashBare.kpis.techProducts.published, null);
	assert.equal(dashBare.kpis.classifieds.available, false);
	assert.equal(dashBare.kpis.classifieds.pending, null);
});
