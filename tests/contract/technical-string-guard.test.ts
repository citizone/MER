import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Technical-string guard: user-facing backend text must never be composed
 * from raw technical keys (metric keys, enum/status values, camelCase
 * field names), e.g. `inventory.lowStockCount = 171 (limit 0)` in the
 * work queue. System-composed strings travel as a locale key + params
 * (`titleKey`/`titleParams`, `messageKey`/`messageParams`, …) alongside
 * the legacy verbatim string; enum-like parts travel as their own
 * `*FieldKey`/`*TierKey`/`*StatusKey`/… so the client translates them
 * instead of interpolating raw values into a locale template.
 *
 * Rules:
 * 1. No `(limit ${…}` / `(threshold ${…}` composition anywhere in the
 *    backend or seed (the original work-queue bug shape).
 * 2. No template interpolating a raw `.metric` value into a display
 *    string (`${x.metric} = ${…}` and friends).
 * 3. No `*Params`/`params` object carrying a raw enum-like property
 *    (`.metric`, `.severity`, `.status`, `.kind`, `.packageTier`,
 *    `.channel`, `.intent`, `.field`, `.operator`, `.source`) — those
 *    must be sibling `*Key` fields the frontend can translate.
 * 4. Seed display names/titles must not embed raw enum variables
 *    (`channelType`, `target`, `scenario`); use a human label.
 * 5. In the surfaces already migrated to key+params (KEYED_FILES), every
 *    composed `title|message|detail|reason|description|label|answer`
 *    template must carry its `*Key` within the next few lines.
 *
 * Internal strings are out of scope by construction: log/audit details,
 * API error codes/messages, and validation messages are not matched by
 * rules 1–4, and rule 5 only covers the migrated display surfaces.
 * Comment lines are skipped. Allowlist entries need a reason.
 */

const DISPLAY_FIELD =
	/\b(title|message|detail|reason|description|label|answer):\s*`[^`]*\$\{/;
const KEY_NEARBY = /(title|message|detail|reason|description|label|answer)Key/;
const LIMIT_COMPOSITION = /\((?:limit|threshold) \$\{/;
const RAW_METRIC_TEMPLATE = /\$\{[^}]*\.metric\b[^}]*\}/;
const RAW_PARAM_PROPERTY =
	/\.\s*(metric|severity|status|kind|packageTier|channel|intent|field|operator|source)\b/;
/** Only interpolation slots (v0, v1, …) count: named metadata fields
 * (metric:, severity:) alongside label keys are data, not display text. */
const RAW_PARAM_SLOT =
	/\bv\d+\s*:\s*(?![\w.]*Label(?:Key|En)\s*\()[\w.]*\.(metric|severity|status|kind|packageTier|channel|intent|field|operator|source)\b/;
const SEED_RAW_ENUM_NAME =
	/\b(name|title|seoTitle):\s*`[^`]*\$\{(channelType|target|scenario)\s*\}/;

/** Surfaces migrated to key+params; rule 5 keeps them that way. */
const KEYED_FILES = [
	"packages/backend-modules/src/groups/people/modules/performance/application/performance.service.ts",
	"packages/backend-modules/src/groups/system/modules/architecture-operations/application/up26-operations.service.ts",
	"packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service.ts",
	"packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/audit.ts",
	"packages/backend-modules/src/groups/ecommerce/modules/product-seo/domain/landing.ts",
	"packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service.ts",
	"packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service.ts",
	"packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service.ts",
	"packages/backend-modules/src/groups/sales/modules/marketing-automation/application/marketing-automation.service.ts",
	"packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-planning.service.ts",
	"packages/backend-modules/src/groups/system/modules/automation-api/application/up26-automation.service.ts",
	"packages/backend-modules/src/groups/operations/modules/release-progress/domain/release-progress.ts",
	"packages/backend-modules/src/groups/system/modules/industry-packs/application/up26-p1.service.ts",
	"packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-ai.service.ts",
	"packages/backend-modules/src/groups/system/modules/growth-ai/application/growth-commerce.service.ts",
];

/**
 * Legitimate exceptions, as `path:line-content-substring` → reason.
 * Keep this empty unless a string is provably internal-only.
 */
const ALLOWLIST: Record<string, string> = {};

function backendFiles(): string[] {
	return execFileSync(
		"git",
		["ls-files", "packages/backend-modules/src", "apps/api/src/seed"],
		{ encoding: "utf8" },
	)
		.split("\n")
		.filter((file) => file.endsWith(".ts"));
}

function isComment(line: string): boolean {
	const trimmed = line.trimStart();
	return (
		trimmed.startsWith("//") ||
		trimmed.startsWith("*") ||
		trimmed.startsWith("/*")
	);
}

function allowlisted(file: string, line: string): boolean {
	return Object.keys(ALLOWLIST).some(
		(entry) =>
			entry.startsWith(`${file}:`) &&
			line.includes(entry.slice(file.length + 1)),
	);
}

/** Extract every `*Params: { … }` / `params: { … }` object body. */
function paramBodies(source: string): { body: string; index: number }[] {
	const bodies: { body: string; index: number }[] = [];
	for (const match of source.matchAll(/\b\w*[Pp]arams:\s*\{([^}]*)\}/g)) {
		bodies.push({ body: match[1] ?? "", index: match.index ?? 0 });
	}
	return bodies;
}

function lineOf(source: string, index: number): number {
	return source.slice(0, index).split("\n").length;
}

test("technical-string guard: patterns catch the original bug shapes", () => {
	// The reported work-queue title and its locale-template twin.
	assert.ok(
		LIMIT_COMPOSITION.test(
			"title: `${instance.metric} = ${instance.value} (limit ${instance.limit})`,",
		),
	);
	assert.ok(
		LIMIT_COMPOSITION.test(
			"text: `attention: ${alert.metric} = ${alert.value} (threshold ${alert.limit}, severity ${alert.severity})`,",
		),
	);
	assert.ok(RAW_METRIC_TEMPLATE.test("`${rule.metric} = ${instance.value}`"));
	// Raw enum/metric values smuggled through interpolation params.
	for (const sample of [
		"titleParams: { v0: instance.metric, v1: instance.value }",
		"params: {\n\tv0: alert.metric,\n\tv3: alert.severity,\n}",
		"messageParams: { v0: tenant.packageTier }",
		"params: { v1: overview.revenue.source }",
	]) {
		const bodies = paramBodies(sample);
		assert.equal(bodies.length, 1, sample);
		assert.ok(RAW_PARAM_SLOT.test(bodies[0]!.body), sample);
	}
	// Numeric / user-data params stay legal.
	for (const sample of [
		"titleParams: { v0: sku.suggestedOrderQuantity, v1: sku.sku }",
		"messageParams: { v0: staleDays }",
	]) {
		assert.ok(
			!RAW_PARAM_SLOT.test(paramBodies(sample)[0]!.body),
			sample,
		);
	}
	// Label-key slots + named metadata are the migrated shape, not raw.
	for (const sample of [
		"titleParams: { v0: metricLabelKey(rule.metric), v1: instance.value, metric: rule.metric, severity: instance.severity }",
		"params: { v0: alert.metricKey, v3: severityLabelKey(alert.severity) }",
	]) {
		assert.ok(
			!RAW_PARAM_SLOT.test(paramBodies(sample)[0]!.body),
			sample,
		);
	}
	assert.ok(SEED_RAW_ENUM_NAME.test("name: `MER Demo ${channelType}`,"));
	assert.ok(SEED_RAW_ENUM_NAME.test("title: `Bài viết seed ${target}`,"));
});

test("technical-string guard: no raw technical keys in display strings", () => {
	const offenders: string[] = [];
	for (const file of backendFiles()) {
		const source = readFileSync(file, "utf8");
		const lines = source.split("\n");
		lines.forEach((line, index) => {
			if (isComment(line) || allowlisted(file, line)) return;
			const at = `${file}:${index + 1}`;
			if (LIMIT_COMPOSITION.test(line)) {
				offenders.push(
					`${at} (limit/threshold composition) ${line.trim()}`,
				);
			}
			const withoutLabelHelpers = line.replace(
				/\$\{[^}]*Label(?:Key|En)\s*\([^}]*\)[^}]*\}/g,
				"",
			);
			if (
				RAW_METRIC_TEMPLATE.test(withoutLabelHelpers) &&
				/\b(title|message|detail|reason|description|label|answer|text|body|subject):/.test(
					line,
				)
			) {
				offenders.push(
					`${at} (raw metric in display string) ${line.trim()}`,
				);
			}
			if (
				file.startsWith("apps/api/src/seed/") &&
				SEED_RAW_ENUM_NAME.test(line)
			) {
				offenders.push(
					`${at} (seed name embeds raw enum) ${line.trim()}`,
				);
			}
		});
		for (const { body, index } of paramBodies(source)) {
			if (RAW_PARAM_SLOT.test(body)) {
				offenders.push(
					`${file}:${lineOf(source, index)} (raw enum/metric in params) ${body.trim().replace(/\s+/g, " ")}`,
				);
			}
		}
	}
	assert.deepEqual(
		offenders,
		[],
		`raw technical keys in user-facing strings:\n${offenders.join("\n")}`,
	);
});

test("technical-string guard: migrated surfaces keep key+params", () => {
	const offenders: string[] = [];
	for (const file of KEYED_FILES) {
		const lines = readFileSync(file, "utf8").split("\n");
		lines.forEach((line, index) => {
			if (isComment(line) || allowlisted(file, line)) return;
			if (!DISPLAY_FIELD.test(line)) return;
			const nearby = lines.slice(index, index + 5).join("\n");
			if (!KEY_NEARBY.test(nearby)) {
				offenders.push(
					`${file}:${index + 1} (composed display string without *Key) ${line.trim()}`,
				);
			}
		});
	}
	assert.deepEqual(
		offenders,
		[],
		`migrated surfaces regressed to verbatim-only strings:\n${offenders.join("\n")}`,
	);
});
