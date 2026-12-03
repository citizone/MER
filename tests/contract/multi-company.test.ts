import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { MultiCompanyService } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company.service";
import { InMemoryMultiCompanyStore } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const ORG_1 = "33333333-3333-4333-8333-333333333333";
const ORG_2 = "44444444-4444-4444-8444-444444444444";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const companies = new MultiCompanyService(new InMemoryMultiCompanyStore(), {
        audit,
        accounting,
    });
    return { audit, outbox, accounting, companies };
}

test("multi-company: registry, parent links and record-only intercompany transactions", () => {
    const s = makeStack();
    const parent = s.companies.registerCompany(TENANT_A, {
        code: "MER-HQ",
        name: "MER Holdings",
    });
    const sub1 = s.companies.registerCompany(TENANT_A, {
        code: "MER-HCM",
        name: "MER Ho Chi Minh",
        taxCode: "0312345678",
        parentCompanyId: parent.id,
    });
    const sub2 = s.companies.registerCompany(TENANT_A, {
        code: "MER-HN",
        name: "MER Ha Noi",
        parentCompanyId: parent.id,
    });
    throwsCode(
        () =>
            s.companies.registerCompany(TENANT_A, {
                code: "MER-HCM",
                name: "Duplicate",
            }),
        "COMPANY_CODE_TAKEN",
    );

    const subsidiaries = s.companies.listSubsidiaries(TENANT_A, parent.id);
    assert.deepEqual(
        subsidiaries.map((company) => company.code),
        ["MER-HCM", "MER-HN"],
    );

    const tx = s.companies.recordIntercompanyTransaction(TENANT_A, {
        fromCompanyId: parent.id,
        toCompanyId: sub1.id,
        type: "loan",
        amount: 500_000_000,
        reference: "LOAN-2026-01",
    });
    assert.ok(
        tx.mirrorNote?.includes("MER-HCM"),
        "the mirror note names the counterparty books",
    );
    throwsCode(
        () =>
            s.companies.recordIntercompanyTransaction(TENANT_A, {
                fromCompanyId: sub1.id,
                toCompanyId: sub1.id,
                type: "loan",
                amount: 1,
            }),
        "INTERCOMPANY_SAME_COMPANY",
    );
    assert.equal(s.companies.listIntercompanyTransactions(TENANT_A).total, 1);
    throwsCode(
        () => s.companies.getCompany(TENANT_B, sub2.id),
        "COMPANY_NOT_FOUND",
    );
});

test("multi-company: consolidation sums the trial balances of two orgs, gross and balanced", () => {
    const s = makeStack();
    // Org 1 books: owner capital in cash.
    s.accounting.postEntry(ORG_1, {
        memo: "Owner capital",
        lines: [
            { accountCode: "111", debit: 1_000_000, credit: 0 },
            { accountCode: "411", debit: 0, credit: 1_000_000 },
        ],
    });
    // Org 2 books: capital, then a cash purchase of goods.
    s.accounting.postEntry(ORG_2, {
        memo: "Owner capital",
        lines: [
            { accountCode: "111", debit: 2_000_000, credit: 0 },
            { accountCode: "411", debit: 0, credit: 2_000_000 },
        ],
    });
    s.accounting.postEntry(ORG_2, {
        memo: "Buy goods for cash",
        lines: [
            { accountCode: "156", debit: 500_000, credit: 0 },
            { accountCode: "111", debit: 0, credit: 500_000 },
        ],
    });

    const report = s.companies.consolidate([ORG_1, ORG_2]);
    assert.equal(report.balanced, true);
    assert.equal(report.totalDebit, 3_500_000);
    assert.equal(report.totalCredit, 3_500_000);
    const cash = report.rows.find((row) => row.accountCode === "111")!;
    assert.equal(cash.totalDebit, 3_000_000);
    assert.equal(cash.totalCredit, 500_000);
    assert.equal(
        report.rows.find((row) => row.accountCode === "156")?.totalDebit,
        500_000,
    );
    assert.equal(
        report.rows.find((row) => row.accountCode === "411")?.totalCredit,
        3_000_000,
    );

    // A single org consolidates to exactly its own trial balance.
    const single = s.companies.consolidate([ORG_1]);
    assert.equal(single.totalDebit, 1_000_000);
    assert.equal(single.totalCredit, 1_000_000);

    throwsCode(
        () => s.companies.consolidate([]),
        "CONSOLIDATION_ORGS_REQUIRED",
    );
});
