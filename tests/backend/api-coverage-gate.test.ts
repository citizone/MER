import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
	KNOWN_PUBLIC_GAPS,
	KNOWN_UNCOVERED_MODULES,
	analyzeCoverage,
	renderCoverageMarkdown,
} from "../support/coverage";
import { REPO_ROOT } from "../support/inventory";

/**
 * Route -> test coverage gate (API hardening, worker D).
 *
 * Fails when:
 *  - a route is added without route-matrix or bespoke coverage
 *    (outside the exact known-gap baseline in tests/support/coverage.ts);
 *  - a public route is added without a bespoke test;
 *  - a non-public route declares no permission (write routes included:
 *    the session guard 403s everyone when metadata is missing, and the
 *    staff-denial matrix check is skipped, so this must be caught here);
 *  - template_admin/docs/api-test-coverage.md is stale (regenerate with
 *    `node --import tsx scripts/generate-api-coverage.ts`).
 */
const report = analyzeCoverage();
const label = (rc: (typeof report.routes)[number]) =>
	`${rc.route.method} /${rc.route.path} (${rc.route.module})`;

test("coverage gate: every route has matrix or bespoke coverage", () => {
	const uncovered = report.routes.filter(
		(rc) =>
			!rc.covered &&
			!(rc.route.module in KNOWN_UNCOVERED_MODULES) &&
			rc.route.module !== "api-core",
	);
	assert.deepEqual(
		uncovered.map(label),
		[],
		"routes without test coverage: add runRouteMatrix to the module test or a bespoke test",
	);
	// The baseline must shrink as gaps are fixed, never silently rot.
	for (const mod of Object.keys(KNOWN_UNCOVERED_MODULES)) {
		const list = report.byModule.get(mod) ?? [];
		assert.ok(
			list.some((rc) => !rc.covered),
			`${mod} is now fully covered: remove it from KNOWN_UNCOVERED_MODULES`,
		);
	}
});

test("coverage gate: public routes have bespoke tests", () => {
	const gaps = report.routes
		.filter((rc) => rc.publicGap)
		.map((rc) => `${rc.route.method} ${rc.route.path}`)
		.sort();
	assert.deepEqual(
		gaps,
		[...KNOWN_PUBLIC_GAPS].sort(),
		"public routes without a bespoke test changed: add a bespoke test (matrix alone does not cover public routes) or update KNOWN_PUBLIC_GAPS with a reason",
	);
});

test("coverage gate: non-public routes declare a permission", () => {
	const gaps = report.routes.filter((rc) => rc.permissionGap);
	assert.deepEqual(
		gaps.map(label),
		[],
		"routes without permission metadata: declare @SetMetadata(<MODULE>_PERMISSION, \"<module>.read|manage\")",
	);
	// Manufacturing writes specifically: multi-line @SetMetadata with a
	// trailing comma used to be invisible to the inventory parser, which
	// silently skipped the staff-denial matrix check for 9 write routes.
	const manufacturingWrites = report.routes.filter(
		(rc) =>
			rc.route.module === "manufacturing-quality" &&
			rc.route.method !== "GET" &&
			!rc.route.path.endsWith("bom-explosion") &&
			!rc.route.path.endsWith("production-plan"),
	);
	assert.equal(manufacturingWrites.length, 9);
	for (const rc of manufacturingWrites) {
		assert.equal(
			rc.route.permission,
			"manufacturing-quality.manage",
			`${label(rc)} must declare manufacturing-quality.manage`,
		);
	}
});

test("coverage gate: template_admin/docs/api-test-coverage.md is up to date", () => {
	const expected = renderCoverageMarkdown(report);
	const actual = readFileSync(
		join(REPO_ROOT, "template_admin/docs/api-test-coverage.md"),
		"utf8",
	);
	assert.equal(
		actual,
		expected,
		"template_admin/docs/api-test-coverage.md is stale: run node --import tsx scripts/generate-api-coverage.ts",
	);
});
