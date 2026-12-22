import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	containsTechnicalText,
	groupConsecutiveHistory,
	localizeHistorySummary,
	normalizeLegacySystemText,
} from "../../frontend/src/lib/mer/systemLabels";

/**
 * MER Platform dashboard/history (2026-12-22 screenshot): the dashboard
 * route rendered the raw English history table (JSON tenantId UUIDs
 * repeated) plus the settings publish buttons, and KPI/tab text was
 * clipped. These tests pin the readable vi/en rendering of the exact
 * legacy strings from the screenshot, consecutive-duplicate grouping,
 * the publish actions living only in the settings section, and a
 * guard that no admin surface renders raw summary/action/actor ids.
 */

const en = JSON.parse(
	readFileSync("frontend/src/components/Common/locales/en.json", "utf8"),
) as Record<string, string>;
const vi = JSON.parse(
	readFileSync("frontend/src/components/Common/locales/vi.json", "utf8"),
) as Record<string, string>;

function translator(dict: Record<string, string>) {
	return (key: string, params: Record<string, string | number> = {}) => {
		const template = dict[key];
		if (!template) return key;
		return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) =>
			String(params[name] ?? ""),
		);
	};
}
const tEn = translator(en);
const tVi = translator(vi);

const UUID = "3f8a2c1e-1234-4abc-9def-0123456789ab";
// Exact legacy shapes from the 22/12 admin screenshot + sibling records
// the same backend record() calls compose.
const LEGACY: [string, string][] = [
	["Published settings version 2 for mercms", "settings.published"],
	["Unpublished settings for mercms", "settings.unpublished"],
	["Updated draft settings for mercms", "settings.updated"],
	[
		`Migrated legacy tech-products to catalog: {"tenantId":"${UUID}","created":["${UUID}"],"updated":[],"conflicts":[]}`,
		"tech-products.migrated",
	],
	[
		"Seeded 12 default items, repaired 8 legacy covers (98 already present)",
		"seed.defaults",
	],
	["Created article bai-viet-moi (vi)", "item.created"],
	["Moved classified-listing tin-rao-vat to draft", "item.transitioned"],
	["New consultation submission (platform) from Nguyen Van A (0901234567)", "submission.created"],
	["Submission consultation from Nguyen Van A is now contacted", "submission.updated"],
	["Uploaded media cover.png (image/png, 204800 bytes)", "media.uploaded"],
	["Deleted media cover.png", "media.deleted"],
	["Delivery zone q1 (Quan 1) fee 30000 VND, active=true", "delivery-zone.updated"],
	["Delivery zone q1 deleted", "delivery-zone.deleted"],
	["Food order MV-001 from Tran Thi B (0912345678), subtotal 150000 VND, fee configured", "food-order.created"],
	["Food order MV-001: pending -> confirmed", "food-order.transition"],
	[`Site key mercms transferred from ${UUID} (3 submissions, 12 items)`, "settings.site-key-transferred"],
];

test("legacy history strings render readable vi/en, no JSON/UUID/phone", () => {
	for (const [summary, action] of LEGACY) {
		for (const [t, lang] of [
			[tVi, "vi"],
			[tEn, "en"],
		] as const) {
			const rendered = localizeHistorySummary(t, { summary, action });
			assert.ok(rendered.length > 0, `${lang}: ${summary}`);
			assert.ok(!containsTechnicalText(rendered), `${lang}: ${rendered}`);
			assert.ok(!rendered.includes(UUID), `${lang}: ${rendered}`);
			assert.ok(!rendered.includes("tenantId"), `${lang}: ${rendered}`);
			assert.ok(!rendered.includes("0901234567"), `${lang}: ${rendered}`);
			assert.ok(!rendered.includes("0912345678"), `${lang}: ${rendered}`);
			assert.ok(!rendered.includes("{{"), `${lang}: ${rendered}`);
		}
	}
	// Spot-check the exact screenshot lines in both languages.
	assert.equal(
		localizeHistorySummary(tVi, {
			summary: "Published settings version 2 for mercms",
			action: "settings.published",
		}),
		"Đã xuất bản cài đặt website mercms (phiên bản 2)",
	);
	assert.equal(
		localizeHistorySummary(tEn, {
			summary: "Published settings version 2 for mercms",
			action: "settings.published",
		}),
		"Published website settings for mercms (version 2)",
	);
	assert.match(
		localizeHistorySummary(tVi, {
			summary: LEGACY[3]![0],
			action: LEGACY[3]![1],
		}),
		/tạo mới 1, cập nhật 0, xung đột cần kiểm tra 0/,
	);
	assert.match(
		localizeHistorySummary(tVi, {
			summary: LEGACY[4]![0],
			action: LEGACY[4]![1],
		}),
		/thêm 12 mục, sửa 8 ảnh bìa cũ \(98 mục đã có sẵn\)/,
	);
});

test("summaryKey/Params render from the template; technical params scrubbed", () => {
	const record = {
		summary: `Published settings version 9 for mercms ${UUID}`,
		summaryKey: "mer.system.history.settingsPublished",
		summaryParams: { v0: 9, v1: "mercms" },
		action: "settings.published",
	};
	assert.equal(
		localizeHistorySummary(tVi, record),
		"Đã xuất bản cài đặt website mercms (phiên bản 9)",
	);
	const technicalParam = {
		summary: "",
		summaryKey: "mer.system.history.settingsPublished",
		summaryParams: { v0: 9, v1: `{"tenantId":"${UUID}"}` },
		action: "settings.published",
	};
	const rendered = localizeHistorySummary(tEn, technicalParam);
	assert.ok(!containsTechnicalText(rendered), rendered);
});

test("unknown technical summary falls back to the action sentence", () => {
	const rendered = localizeHistorySummary(tVi, {
		summary: `{"tenantId":"${UUID}","objectId":"${UUID}"}`,
		action: "settings.published",
	});
	assert.equal(rendered, "Đã xuất bản cài đặt website");
	const scrubbed = normalizeLegacySystemText(
		tVi,
		`Repaired covers for tenant ${UUID}: {"tenantId":"${UUID}"}`,
	);
	assert.ok(!containsTechnicalText(scrubbed), scrubbed);
});

test("consecutive duplicate history rows group with count + time range", () => {
	const rows = [
		{ id: "1", summary: LEGACY[3]![0], action: LEGACY[3]![1], createdAt: 3000 },
		{ id: "2", summary: LEGACY[3]![0], action: LEGACY[3]![1], createdAt: 2000 },
		{ id: "3", summary: LEGACY[3]![0], action: LEGACY[3]![1], createdAt: 1000 },
		{ id: "4", summary: LEGACY[0]![0], action: LEGACY[0]![1], createdAt: 500 },
		{ id: "5", summary: LEGACY[3]![0], action: LEGACY[3]![1], createdAt: 100 },
	];
	const groups = groupConsecutiveHistory(rows, row =>
		localizeHistorySummary(tVi, row),
	);
	assert.equal(groups.length, 3);
	assert.equal(groups[0]!.count, 3);
	assert.equal(groups[0]!.firstAt, 1000);
	assert.equal(groups[0]!.lastAt, 3000);
	assert.equal(groups[1]!.count, 1);
	// Non-consecutive repeat stays its own row.
	assert.equal(groups[2]!.count, 1);
});

test("dashboard has no publish actions; settings owns the publish panel", () => {
	const source = readFileSync(
		"frontend/src/components/mer/platform/MerPlatformSection.tsx",
		"utf8",
	);
	// Publish panel is rendered only inside the settings branch.
	assert.match(source, /\{isSettings && \(/);
	assert.equal(source.match(/\{publishPanel\}/g)?.length, 2);
	const dashboardBlock = source.slice(
		source.indexOf("{isDashboard && ("),
		source.indexOf("{isSettings && ("),
	);
	assert.ok(dashboardBlock.length > 0);
	for (const forbidden of [
		"mer.merPlatform.saveDraft",
		"mer.merPlatform.publish\"",
		"mer.merPlatform.unpublish",
		"mer.merPlatform.seedDefaults",
		"settings/publish",
		"seed-defaults",
		"{row.summary}",
	]) {
		assert.ok(
			!dashboardBlock.includes(forbidden),
			`dashboard still renders ${forbidden}`,
		);
	}
	// Dashboard counts come from the aggregate + real list totals.
	assert.match(source, /mer-platform\/dashboard/);
	assert.match(source, /items\?kind=/);
	assert.match(source, /listProducts\(orgId, \{ publishStatus:/);
	assert.match(source, /localizeHistorySummary\(t, row\)/);
	assert.match(source, /groupConsecutiveHistory\(dashboard\.recentHistory/);
});

test("guard: no admin surface renders raw summary/action/actor/hash", () => {
	const files = execFileSync(
		"git",
		["ls-files", "frontend/src"],
		{ encoding: "utf8" },
	)
		.split("\n")
		.filter((f) => f.endsWith(".tsx"));
	const offenders: string[] = [];
	const patterns: [RegExp, string][] = [
		[/\{\s*[A-Za-z_.]*\.summary\s*\}/, "raw .summary"],
		[/\{\s*[A-Za-z_.]*\.actorId\s*\}/, "raw .actorId"],
		[/\{\s*[A-Za-z_.]*\.(prevHash|hash)\s*\}/, "raw hash"],
		[/\{\s*entry\.message\s*\}/, "raw timeline message"],
		[/\{\s*x\.detail\s*\}/, "raw automation detail"],
	];
	for (const file of files) {
		const source = readFileSync(file, "utf8");
		for (const [pattern, label] of patterns) {
			if (pattern.test(source)) offenders.push(`${file}: ${label}`);
		}
	}
	assert.deepEqual(offenders, []);
});

test("guard: KPI labels wrap and tabs scroll instead of clipping", () => {
	const css = readFileSync("frontend/src/assets/scss/custom.scss", "utf8");
	assert.match(
		css,
		/\.mer-kpi-card \{[\s\S]*?\.mer-kpi-label,\s*\n\s*\.mer-kpi-hint \{\s*\n\s*white-space: normal;/,
	);
	assert.match(css, /\.nav-tabs,[\s\S]*?overflow-x: auto;/);
	assert.match(css, /#page-topbar \.app-search \{[^}]*min-width:/);
});

test("structured code+params history renders vi/en without summary", () => {
	const published = {
		code: "settings.published",
		action: "settings.published",
		params: { version: 2, siteKey: "mercms" },
	};
	assert.match(localizeHistorySummary(tVi, published), /mercms/);
	assert.match(localizeHistorySummary(tVi, published), /2/);
	assert.notEqual(
		localizeHistorySummary(tVi, published),
		localizeHistorySummary(tEn, published),
	);
	const migrated = {
		code: "tech-products.migrated",
		action: "tech-products.migrated",
		params: { created: 0, updated: 0, unchanged: 0, conflicts: 0 },
	};
	const rendered = localizeHistorySummary(tVi, migrated);
	assert.ok(rendered.length > 0);
	assert.equal(containsTechnicalText(rendered), false);
	const seeded = {
		code: "seed.defaults",
		action: "seed.defaults",
		params: { created: 12, repaired: 8, skipped: 98 },
	};
	assert.match(localizeHistorySummary(tVi, seeded), /12/);
	assert.match(localizeHistorySummary(tEn, seeded), /98/);
});
