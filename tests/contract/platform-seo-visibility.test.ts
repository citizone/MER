import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { InMemoryPlatformSeoStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-store";
import { MockSearchProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/search-provider";
import { PlatformSeoVisibilityService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-visibility.service";
import { InMemoryPlatformSeoVisibilityStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-visibility-store";
import { MockGbpProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/gbp-provider";
import {
	MockSerpProvider,
	type SerpProvider,
} from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/serp-provider";

const ACTOR = "seo-operator-1";
const TENANT = "org-1";

const dnsTxt = new Map<string, string[][]>();

function makeServices(serpProvider: SerpProvider = new MockSerpProvider()) {
	dnsTxt.clear();
	const platform = new PlatformSeoService(
		new InMemoryPlatformSeoStore(),
		new AuditStore(),
		new OutboxStore(),
		new MockSearchProvider(),
		undefined,
		{ dnsTxtResolver: async (hostname) => dnsTxt.get(hostname) ?? [] },
	);
	const outbox = new OutboxStore();
	const visibility = new PlatformSeoVisibilityService(
		platform,
		new InMemoryPlatformSeoVisibilityStore(),
		new AuditStore(),
		outbox,
		new MockGbpProvider(),
		serpProvider,
	);
	return { platform, visibility, outbox };
}

function seedTenant(platform: PlatformSeoService, tenantId = TENANT) {
	const settings = platform.updateSettings(ACTOR, tenantId, {
		siteName: "MER Shop",
		defaultLocale: "vi",
		locales: ["vi"],
		domains: [{ domain: "shop.example.com", isPrimary: true }],
	});
	dnsTxt.set("shop.example.com", [
		[settings.domains[0]!.verificationToken!],
	]);
	return settings;
}

async function verifyDomain(platform: PlatformSeoService, tenantId = TENANT) {
	await platform.verifyDomain(ACTOR, tenantId, "shop.example.com");
}

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

function registerPage(
	platform: PlatformSeoService,
	input: {
		path: string;
		pageType: string;
		title: string;
		description?: string;
		linksTo?: string[];
	},
) {
	platform.registerEntity(ACTOR, TENANT, {
		entityType: "page",
		entityId: input.path,
		module: "platform-seo",
		pageType: input.pageType,
		path: input.path,
		title: input.title,
		description: input.description ?? `${input.title} description`,
		linksTo: input.linksTo ?? [],
		vars: { name: input.title, storefront: "MER Shop" },
	});
}

test("sitelinks readiness: seeded site score matches hand-computed checks", () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	registerPage(platform, {
		path: "/",
		pageType: "home",
		title: "MER Shop",
		linksTo: ["/categories/phones", "/a"],
	});
	registerPage(platform, {
		path: "/categories/phones",
		pageType: "category",
		title: "Điện thoại",
		linksTo: ["/"],
	});
	registerPage(platform, {
		path: "/a",
		pageType: "page",
		title: "Trang A",
		linksTo: ["/b"],
	});
	registerPage(platform, {
		path: "/b",
		pageType: "page",
		title: "Trang B",
		linksTo: ["/deep"],
	});
	registerPage(platform, {
		path: "/deep",
		pageType: "page",
		title: "Trang sâu",
		linksTo: [],
	});
	registerPage(platform, {
		path: "/landing/orphan",
		pageType: "landing",
		title: "Trang mồ côi",
		linksTo: [],
	});
	platform.registerSitemapProvider(ACTOR, TENANT, {
		module: "test",
		type: "pages",
		urls: [
			{ path: "/" },
			{ path: "/categories/phones" },
			{ path: "/a" },
			{ path: "/b" },
		],
	});

	const report = visibility.sitelinksReadiness(TENANT);
	assert.equal(report.domain, "shop.example.com");
	assert.equal(report.summary.candidateCount, 6);
	assert.equal(report.summary.orphanCount, 1);
	assert.equal(report.summary.beyondMaxDepth, 2);
	assert.deepEqual(report.summary.duplicateTitles, []);
	// Hand-computed: /, category, /a, /b pass 6/6 = 100 each;
	// /deep fails depth (3 clicks) + sitemap = 4/6 = 67;
	// /landing/orphan fails depth + orphan + sitemap = 3/6 = 50.
	// Site score = (100*4 + 67 + 50) / 6 = 86.
	assert.equal(report.score, 86);
	const byPath = new Map(report.candidates.map((c) => [c.path, c]));
	assert.equal(byPath.get("/")!.score, 100);
	assert.equal(byPath.get("/deep")!.score, 67);
	assert.equal(byPath.get("/deep")!.depth, 3);
	assert.equal(byPath.get("/landing/orphan")!.score, 50);
	assert.equal(byPath.get("/landing/orphan")!.depth, undefined);
	const orphanChecks = byPath.get("/landing/orphan")!.checks;
	assert.equal(
		orphanChecks.find((check) => check.key === "orphan")!.passed,
		false,
	);
});

test("searchbox: JSON-LD validates against the registry and renders; bad template rejected", async () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	await verifyDomain(platform);
	platform.registerSlug(ACTOR, TENANT, {
		slug: "search",
		entityType: "page",
		entityId: "search",
		module: "platform-seo",
	});

	const { jsonLd, config } = visibility.searchboxSchema(TENANT);
	assert.equal(config.searchPath, "/search");
	assert.equal(jsonLd["@type"], "WebSite");
	const action = jsonLd.potentialAction as {
		target: { urlTemplate: string };
	};
	assert.equal(
		action.target.urlTemplate,
		"https://shop.example.com/search?q={search_term_string}",
	);

	const validation = visibility.validateSearchbox(TENANT);
	assert.equal(validation.valid, true);
	assert.ok(
		validation.checks.every((check) => check.passed),
		JSON.stringify(validation.checks),
	);

	throwsCode(
		() =>
			visibility.updateSearchboxConfig(ACTOR, TENANT, {
				targetTemplate: "/search?q=term",
			}),
		"VALIDATION_FAILED",
	);
	throwsCode(
		() =>
			visibility.updateSearchboxConfig(ACTOR, TENANT, {
				targetTemplate: "/tim-kiem?k={search_term_string}",
			}),
		"VALIDATION_FAILED",
	);
	const updated = visibility.updateSearchboxConfig(ACTOR, TENANT, {
		searchPath: "/search",
		queryParam: "k",
		targetTemplate: "/search?k={search_term_string}",
	});
	assert.equal(updated.queryParam, "k");
});

const BRANCH_1 = {
	branchEntityId: "co-hcm-1",
	name: "MER Quận 1",
	category: "Electronics store",
	address: {
		street: "12 Lê Lợi",
		locality: "Hồ Chí Minh",
		region: "Hồ Chí Minh",
		postalCode: "700000",
		country: "VN",
	},
	geo: { latitude: 10.7769, longitude: 106.7009 },
	phone: "+84 28 1234 5678",
	openingHours: ["Mo-Sa 08:00-21:00"],
	sameAs: ["https://shop.example.com/stores/mer-hcm-q1"],
	path: "/stores/mer-hcm-q1",
	regionCode: "hcm",
};

test("branches: GBP sync is per-branch and idempotent; drift is detected", async () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	await verifyDomain(platform);
	const branch1 = visibility.upsertBranch(ACTOR, TENANT, BRANCH_1);
	const branch2 = visibility.upsertBranch(ACTOR, TENANT, {
		...BRANCH_1,
		branchEntityId: "co-hn-1",
		name: "MER Hoàn Kiếm",
		path: "/stores/mer-hn-hk",
		regionCode: "hn",
		address: {
			street: "5 Hàng Bài",
			locality: "Hà Nội",
			region: "Hà Nội",
			postalCode: "100000",
			country: "VN",
		},
	});

	const first = visibility.syncBranchToGbp(ACTOR, TENANT, branch1.id);
	assert.equal(first.status, "synced");
	assert.equal(first.provider, "mock-gbp");
	const second = visibility.syncBranchToGbp(ACTOR, TENANT, branch1.id);
	assert.equal(second.remoteLocationId, first.remoteLocationId);
	assert.equal(second.id, first.id);
	visibility.syncBranchToGbp(ACTOR, TENANT, branch2.id);

	const consistency = visibility.gbpConsistency(TENANT);
	assert.equal(consistency.mockData, true);
	assert.equal(consistency.branches.length, 2);
	assert.equal(consistency.consistent, true);

	const schema = visibility.branchSchema(TENANT, branch1.id);
	assert.equal(schema.valid, true);
	assert.equal(schema.jsonLd["@type"], "LocalBusiness");
	assert.equal(
		schema.jsonLd.url,
		"https://shop.example.com/stores/mer-hcm-q1",
	);
	assert.ok(String(schema.jsonLd.hasMap).includes("google.com/maps"));

	// Editing the canonical profile after sync creates real drift.
	visibility.upsertBranch(ACTOR, TENANT, {
		...BRANCH_1,
		phone: "+84 28 9999 0000",
	});
	const gbp = visibility.getBranchGbp(TENANT, branch1.id);
	assert.equal(gbp.drifted, true);
	const after = visibility.gbpConsistency(TENANT);
	const drifted = after.branches.find(
		(entry) => entry.branchId === branch1.id,
	)!;
	assert.ok(
		drifted.mismatches.some((mismatch) => mismatch.field === "phone"),
	);
	assert.equal(after.consistent, false);
});

test("branches: GBP sync records field errors instead of throwing", () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	const branch = visibility.upsertBranch(ACTOR, TENANT, {
		...BRANCH_1,
		branchEntityId: "co-no-phone",
		path: "/stores/mer-no-phone",
		phone: undefined,
		address: { ...BRANCH_1.address, postalCode: undefined },
	});
	const record = visibility.syncBranchToGbp(ACTOR, TENANT, branch.id);
	assert.equal(record.status, "error");
	assert.ok(record.errors.length >= 2);
	assert.ok(record.errors.some((error) => error.field === "primaryPhone"));
});

test("regions: near-duplicate warning fires above the similarity threshold", () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	const sections = [
		"Cửa hàng MER tại khu vực cung cấp điện thoại laptop chính hãng bảo hành toàn quốc giao hàng nhanh trong ngày hỗ trợ trả góp lãi suất thấp cho khách hàng thân thiết",
	];
	const first = visibility.upsertRegionPage(ACTOR, TENANT, {
		regionCode: "hcm",
		name: "Hồ Chí Minh",
		path: "/regions/hcm",
		title: "MER tại Hồ Chí Minh",
		description: "Hệ thống cửa hàng MER tại Hồ Chí Minh",
		sections,
	});
	assert.deepEqual(first.warnings, []);
	const duplicate = visibility.upsertRegionPage(ACTOR, TENANT, {
		regionCode: "hn",
		name: "Hà Nội",
		path: "/regions/hn",
		title: "MER tại Hà Nội",
		description: "Hệ thống cửa hàng MER tại Hà Nội",
		sections,
	});
	assert.equal(duplicate.warnings.length, 1);
	assert.equal(duplicate.warnings[0]!.kind, "near-duplicate");
	assert.equal(duplicate.warnings[0]!.regionCode, "hcm");
	assert.ok(duplicate.warnings[0]!.similarity >= 0.8);
	const distinct = visibility.upsertRegionPage(ACTOR, TENANT, {
		regionCode: "dn",
		name: "Đà Nẵng",
		path: "/regions/dn",
		title: "MER tại Đà Nẵng",
		description: "Hệ thống cửa hàng MER tại Đà Nẵng",
		sections: [
			"Dịch vụ sửa chữa bảo trì thiết bị tận nơi cho doanh nghiệp vừa và nhỏ kèm hợp đồng bảo trì định kỳ hàng quý",
		],
	});
	assert.deepEqual(distinct.warnings, []);

	visibility.selectRegion(TENANT, { visitorId: "v-1", regionCode: "hcm" });
	assert.equal(
		visibility.getRegionSelection(TENANT, "v-1").regionCode,
		"hcm",
	);
});

test("clusters: duplicate intent inside a cluster is a cannibalization conflict", () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	registerPage(platform, {
		path: "/huong-dan/chon-dien-thoai",
		pageType: "article",
		title: "Cách chọn điện thoại",
		linksTo: ["/huong-dan/chon-dien-thoai-theo-nhu-cau"],
	});
	registerPage(platform, {
		path: "/huong-dan/chon-dien-thoai-theo-nhu-cau",
		pageType: "article",
		title: "Chọn điện thoại theo nhu cầu",
		linksTo: ["/huong-dan/chon-dien-thoai"],
	});
	const cluster = visibility.upsertCluster(ACTOR, TENANT, {
		name: "Chọn điện thoại",
		pillarPath: "/huong-dan/chon-dien-thoai",
		members: [
			{
				path: "/huong-dan/chon-dien-thoai",
				role: "pillar",
				intent: "cách chọn điện thoại",
			},
			{
				path: "/huong-dan/chon-dien-thoai-theo-nhu-cau",
				role: "satellite",
				intent: "Cách chọn điện thoại",
			},
		],
	});
	const evaluation = visibility.evaluateCluster(TENANT, cluster.id);
	assert.ok(
		evaluation.conflicts.some(
			(conflict) => conflict.kind === "duplicate-intent",
		),
		JSON.stringify(evaluation.conflicts),
	);
});

test("serp: sync is refused for unverified domains and stores labelled mock rows for verified ones", async () => {
	const { platform, visibility } = makeServices();
	seedTenant(platform);
	registerPage(platform, {
		path: "/",
		pageType: "home",
		title: "MER Shop",
		linksTo: [],
	});
	throwsCode(
		() =>
			visibility.syncSerpFeatures(ACTOR, TENANT, {
				fromDate: "2026-01-01",
				toDate: "2026-01-03",
			}),
		"VALIDATION_FAILED",
	);
	await verifyDomain(platform);
	const synced = visibility.syncSerpFeatures(ACTOR, TENANT, {
		fromDate: "2026-01-01",
		toDate: "2026-01-03",
	});
	assert.equal(synced.mockData, true);
	assert.equal(synced.provider, "mock-serp");
	// 1 indexable page x 3 days x 5 features.
	assert.equal(synced.records, 15);
	const listed = visibility.listSerpFeatures(TENANT, {
		feature: "sitelinks",
	});
	assert.equal(listed.total, 3);
	const trends = visibility.serpTrends(TENANT, {});
	assert.ok(trends.series.length > 0);
});

test("serp alerts: a feature lost between windows raises an outbox event", async () => {
	const stub: SerpProvider = {
		id: "stub-serp",
		fetchAppearance: () => [
			{
				date: "2026-01-05",
				page: "/",
				query: "mer shop",
				feature: "sitelinks",
				present: true,
				clicks: 10,
				impressions: 100,
				position: 1,
			},
			{
				date: "2026-02-05",
				page: "/",
				query: "mer shop",
				feature: "sitelinks",
				present: false,
				clicks: 0,
				impressions: 4,
				position: 0,
			},
		],
	};
	const { platform, visibility, outbox } = makeServices(stub);
	seedTenant(platform);
	await verifyDomain(platform);
	registerPage(platform, {
		path: "/",
		pageType: "home",
		title: "MER Shop",
		linksTo: [],
	});
	visibility.syncSerpFeatures(ACTOR, TENANT, {
		fromDate: "2026-01-01",
		toDate: "2026-02-28",
	});
	const result = visibility.evaluateSerpAlerts(ACTOR, TENANT, {
		splitDate: "2026-02-01",
	});
	assert.equal(result.alerts.length, 1);
	assert.equal(result.alerts[0]!.page, "/");
	assert.equal(result.alerts[0]!.feature, "sitelinks");
	assert.equal(result.alerts[0]!.lastPresentDate, "2026-01-05");
	const events = outbox
		.list(TENANT)
		.filter(
			(record) =>
				record.envelope.type === "platform-seo.serp-feature-lost",
		);
	assert.equal(events.length, 1);
});
