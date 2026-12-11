import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MODULE_MENUS } from "../../frontend/src/config/module-menus";
import { MODULE_DASHBOARDS } from "../../frontend/src/components/mer/shared/dashboard/moduleDashboardConfig";
import {
	actionQueue,
	dailyTrend,
	moneySum,
	recentItems,
	statusLabel,
	statusSlices,
	type SourceResult,
} from "../../frontend/src/components/mer/shared/dashboard/types";

/**
 * Per-module dashboards (55 modules): the landing page of every module
 * renders KPI cards, a status donut, a trend, an action queue and
 * recent activity aggregated from real list endpoints curated in
 * moduleDashboardConfig.ts. This gate keeps the registry complete and
 * honest: every module curated, every source a real parameter-free GET
 * list endpoint from the generated menu registry, and the aggregation
 * helpers never invent numbers.
 */

// Status labels live in the locale files (mer.status.*); build the
// translator the aggregation helpers now take.
const localeOf = (lang: string): Record<string, string> =>
	JSON.parse(
		readFileSync(
			`frontend/src/components/Common/locales/${lang}.json`,
			"utf8",
		),
	);
const translator =
	(lang: string) =>
	(key: string, options?: { defaultValue?: string }): string =>
		localeOf(lang)[key] ?? options?.defaultValue ?? key;
const tVi = translator("vi");
const tEn = translator("en");

const DENIED_PATH =
	/\/(search|resolve|health|export|lookup|compare|summary|overview|policy|configuration|settings|blueprint|facets|gate|status|metrics)(\/|$)/;

test("dashboards: every module has a curated dashboard config", () => {
	assert.equal(MODULE_MENUS.length, 55);
	for (const mod of MODULE_MENUS) {
		const config = MODULE_DASHBOARDS[mod.slug];
		assert.ok(config, `missing dashboard config for ${mod.slug}`);
		assert.ok(
			config.sources.length >= 1 && config.sources.length <= 4,
			`${mod.slug}: expected 1-4 dashboard sources`,
		);
	}
	assert.deepEqual(
		Object.keys(MODULE_DASHBOARDS).sort(),
		MODULE_MENUS.map((m) => m.slug).sort(),
		"dashboard registry must not carry stale module slugs",
	);
});

test("dashboards: every source resolves to a real list endpoint", () => {
	for (const mod of MODULE_MENUS) {
		for (const ref of MODULE_DASHBOARDS[mod.slug]?.sources ?? []) {
			const [sectionId, endpointIndex] =
				typeof ref === "string" ? [ref, 0] : ref;
			const submenu = mod.submenus.find((s) => s.id === sectionId);
			assert.ok(submenu, `${mod.slug}: unknown section ${sectionId}`);
			const readable = submenu.endpoints.filter(
				(ep) =>
					ep.method === "GET" &&
					ep.path
						.split("/")
						.every(
							(segment) =>
								!segment.startsWith(":") ||
								segment === ":orgId",
						),
			);
			const endpoint = readable[endpointIndex];
			assert.ok(
				endpoint,
				`${mod.slug}/${sectionId}: no readable GET at index ${endpointIndex}`,
			);
			assert.ok(
				!DENIED_PATH.test(endpoint.path),
				`${mod.slug}/${sectionId}: ${endpoint.path} is not a list endpoint`,
			);
		}
	}
});

test("dashboards: module landing renders the dashboard kit", () => {
	const overview = readFileSync(
		"frontend/src/components/mer/ModuleOverview.tsx",
		"utf8",
	);
	assert.match(overview, /ModuleDashboard/);
	const kit = readFileSync(
		"frontend/src/components/mer/shared/dashboard/kit.tsx",
		"utf8",
	);
	for (const name of [
		"ModuleDashboardShell",
		"KpiStatCard",
		"ChartCard",
		"ProgressList",
		"ActivityFeed",
		"ActionQueueCard",
		"EmptyState",
	]) {
		assert.match(kit, new RegExp(`export function ${name}`), name);
	}
	// No API details in the admin UI.
	assert.doesNotMatch(kit, /\/orgs\/|merGet|merPage/);
});

const result = (
	label: string,
	rows: Record<string, unknown>[],
): SourceResult => ({
	source: {
		sectionId: label,
		label,
		href: `/modules/x/${label}`,
		path: "/orgs/:orgId/x",
		icon: "ri-test-line",
	},
	rows,
	total: rows.length,
	capped: false,
	error: null,
});

test("dashboards: aggregation counts only real row fields", () => {
	const now = Date.now();
	const rows = [
		{ name: "A", status: "pending", total: 100, createdAt: now },
		{
			name: "B",
			status: "pending",
			total: 50,
			createdAt: now - 86_400_000,
		},
		{ name: "C", status: "completed", total: 25, createdAt: now },
		{ name: "D" },
	];
	assert.deepEqual(
		statusSlices(rows, tVi).map((s) => [s.status, s.count]),
		[
			["pending", 2],
			["completed", 1],
		],
	);
	assert.equal(moneySum(rows), 175);
	assert.equal(moneySum([{ name: "x" }]), null);
	const trend = dailyTrend(rows, 14, "vi-VN");
	assert.ok(trend);
	assert.equal(
		trend.reduce((sum, p) => sum + p.count, 0),
		3,
	);
	// One dated row is not a trend; no dates is not a trend either.
	assert.equal(dailyTrend([{ createdAt: now }], 14, "vi-VN"), null);
	assert.equal(dailyTrend([{ name: "x" }], 14, "vi-VN"), null);
});

test("dashboards: action queue and recent items stay honest", () => {
	const results = [
		result("Đơn hàng", [
			{ name: "Đơn 1", status: "overdue", createdAt: 2000 },
			{ name: "Đơn 2", status: "completed", createdAt: 3000 },
			{ status: "pending", createdAt: 4000 },
		]),
	];
	const queue = actionQueue(results, tVi);
	assert.deepEqual(
		queue.map((q) => [q.label, q.count, q.tone]),
		[
			["Đơn hàng — Quá hạn", 1, "danger"],
			["Đơn hàng — Chờ xử lý", 1, "warning"],
		],
	);
	// Recent items need a human title and sort newest first; the
	// title-less pending row is not shown as a fake entry.
	assert.deepEqual(
		recentItems(results, tVi).map((i) => i.title),
		["Đơn 2", "Đơn 1"],
	);
	// Unknown statuses are humanised, never raw codes.
	assert.equal(statusLabel("awaiting_pickup", tVi), "Awaiting pickup");
	assert.equal(statusLabel("pending", tVi), "Chờ xử lý");
	assert.equal(statusLabel("pending", tEn), "Pending");
});
