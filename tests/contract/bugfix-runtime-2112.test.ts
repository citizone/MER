import assert from "node:assert/strict";
import test from "node:test";
import {
	buildInventory,
	formatReport,
	type Mismatch,
} from "../support/bugfix-runtime-2112";

/**
 * BUGFIX-2112 (luồng 4) — mechanical runtime gate.
 *
 * Every HTTP call site in apps/web + frontend/src (mer helpers,
 * merApi, fetch, getJson/postJson/tech request wrappers, the
 * generated module-menus endpoint registry) is reconciled against
 * the backend route registry + committed OpenAPI. A call to a
 * non-existent route, wrong method, double /api/v1 prefix, legacy
 * template API, or OpenAPI drift FAILS here — that is the evidence
 * the owning stream fixes product code against; do not weaken this
 * gate to make it green.
 *
 * Soft classes (param-semantic, org-param, unknown query/body key,
 * trailing-slash, double-encode, undefined-risk, unresolved-dynamic)
 * are reported in full and capped: the cap only ratchets DOWN.
 */

const HARD = new Set<Mismatch["class"]>([
	"no-route",
	"method-mismatch",
	"double-api-prefix",
	"legacy-template-api",
	"openapi-drift",
]);

// Ratchet caps measured 2026-12-21 (dd02d7e). Lower when fixed; never raise
// without naming the new call sites in the commit message.
const SOFT_CAPS: Partial<Record<Mismatch["class"], number>> = {
	"unresolved-dynamic": 2, // GenericSectionView + ModuleDashboard (registry-driven, covered via config-endpoint scan)
	"param-semantic": 0,
	"org-param": 0,
	"trailing-slash": 0,
	"double-encode": 0,
	"undefined-risk": 0,
	"query-key-unknown-backend": 0,
	"body-key-unknown-backend": 1, // ownerDisplayName -> mapped to ownerName in platformAdmin.ts
};

const report = buildInventory();

test("bugfix2112 inventory: coverage floor (scan is not silently empty)", () => {
	assert.ok(report.backendRoutes >= 1600, `routes=${report.backendRoutes}`);
	assert.equal(report.openapiOps, report.backendRoutes, "OpenAPI ops == registry routes");
	assert.ok(report.callSites >= 2800, `callSites=${report.callSites}`);
	assert.ok(report.matched >= 2800, `matched=${report.matched}`);
	assert.ok(
		(report.byKind["config-endpoint"] ?? 0) >= 1500,
		"module-menus registry endpoints scanned",
	);
	assert.ok((report.byKind["mer-helper"] ?? 0) >= 1200, "admin mer helpers scanned");
	assert.ok((report.byKind["tech-request"] ?? 0) >= 15, "tech commerce scanned");
	assert.ok(report.interfaceKeys.length >= 20, "query/body interfaces scanned");
});

test("bugfix2112 inventory: zero hard call-site mismatches", () => {
	const hard = report.mismatches.filter((m) => HARD.has(m.class));
	assert.equal(
		hard.length,
		0,
		`hard mismatches (fix the call site / route, not this gate):\n${formatReport(report)}`,
	);
});

test("bugfix2112 inventory: soft mismatch ratchet", () => {
	const byClass = new Map<string, Mismatch[]>();
	for (const m of report.mismatches) {
		if (HARD.has(m.class)) continue;
		byClass.set(m.class, [...(byClass.get(m.class) ?? []), m]);
	}
	for (const [cls, cap] of Object.entries(SOFT_CAPS)) {
		const rows = byClass.get(cls) ?? [];
		assert.ok(
			rows.length <= cap!,
			`${cls}: ${rows.length} > cap ${cap}\n${rows
				.map((m) => `${m.file}:${m.line} ${m.method} /${m.path ?? "?"} ${m.detail}`)
				.join("\n")}`,
		);
	}
});
