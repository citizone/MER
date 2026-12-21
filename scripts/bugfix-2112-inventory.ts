/**
 * BUGFIX-2112 gate CLI: mechanical call-site ↔ route inventory.
 * Usage: node --import tsx scripts/bugfix-2112-inventory.ts [--json]
 * Exit 1 when any hard mismatch (no-route / method-mismatch /
 * double-api-prefix / legacy-template-api / openapi-drift) exists.
 */
import {
	buildInventory,
	formatReport,
} from "../tests/support/bugfix-runtime-2112";

const HARD = new Set([
	"no-route",
	"method-mismatch",
	"double-api-prefix",
	"legacy-template-api",
	"openapi-drift",
]);

const report = buildInventory();
if (process.argv.includes("--json")) {
	const { calls: _calls, routes: _routes, ...rest } = report;
	console.log(JSON.stringify(rest, null, 2));
} else {
	console.log(formatReport(report));
}
const hard = report.mismatches.filter((m) => HARD.has(m.class));
console.error(`\nHARD mismatches: ${hard.length}`);
process.exit(hard.length ? 1 : 0);
