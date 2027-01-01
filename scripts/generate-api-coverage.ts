import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeCoverage, renderCoverageMarkdown } from "../tests/support/coverage";
import { REPO_ROOT } from "../tests/support/inventory";

/**
 * Regenerate template_admin/docs/api-test-coverage.md from the live route inventory and
 * test corpus. Run: node --import tsx scripts/generate-api-coverage.ts
 */
const report = analyzeCoverage();
const out = join(REPO_ROOT, "template_admin/docs/api-test-coverage.md");
writeFileSync(out, renderCoverageMarkdown(report));
const covered = report.routes.filter((r) => r.covered).length;
console.log(
	`wrote ${out}: ${report.modules.length} modules, ${report.routes.length} routes, ${covered} covered`,
);
