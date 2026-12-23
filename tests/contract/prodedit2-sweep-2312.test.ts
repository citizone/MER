import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Sweep 23/12 (prodedit2): related-panel loads on admin detail/edit
// screens must fail inside their own panel (PanelErrorNotice via
// settlePanelLoads), never as a page-wide setError banner over a
// record that already loaded. Primary-record failures keep the
// page-wide error by design.

const read = (path: string) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const CASES: Array<{
  file: string;
  relatedLoads: string[];
  primaryKey?: string;
}> = [
  {
    file: "frontend/src/components/mer/pim/PimSection.tsx",
    relatedLoads: ["listProfileVersions", "getChannelProfile"],
  },
  {
    file: "frontend/src/components/mer/accounting/AccountingSection.tsx",
    relatedLoads: ["getLedger"],
    primaryKey: "account",
  },
  {
    file: "frontend/src/components/mer/commerce/Orders.tsx",
    relatedLoads: ["listOrderTransactions"],
    primaryKey: "order",
  },
  {
    file: "frontend/src/components/mer/finance/FinanceSection.tsx",
    relatedLoads: ["getDocument(orgId, a.documentId)"],
  },
  {
    file: "frontend/src/components/mer/bi/BiSection.tsx",
    relatedLoads: ["getBudgetVariance"],
    primaryKey: "budget",
  },
  {
    file: "frontend/src/components/mer/release/ReleaseSection.tsx",
    relatedLoads: ["listGates", "getProgress", "getReleaseNotes"],
  },
];

for (const { file, relatedLoads, primaryKey } of CASES) {
  test(`prodedit2 sweep: ${file} isolates related detail loads`, () => {
    const source = read(file);
    assert.match(source, /settlePanelLoads/);
    assert.match(source, /PanelErrorNotice/);
    for (const load of relatedLoads) {
      const index = source.indexOf(load);
      assert.ok(index >= 0, `${load} present`);
      // The related call must not sit in a try/catch that escalates
      // to the page-wide error state.
      const window = source.slice(index, index + 700);
      assert.doesNotMatch(
        window,
        /catch[^}]*setError/,
        `${load} must not setError page-wide`
      );
      // Nor be silently swallowed into a fake empty panel.
      assert.doesNotMatch(
        window,
        /\.catch\(\(\) => (null|\[\])/,
        `${load} must not be silently swallowed`
      );
    }
    if (primaryKey) {
      // Primary failure still escalates to the page-wide error.
      assert.match(
        source,
        new RegExp(`if \\(texts\\.${primaryKey}[^)]*\\)[\\s\\S]{0,120}setError`)
      );
    }
  });
}
