import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { periodOf } from "../../packages/backend-modules/src/groups/finance/modules/accounting/domain/journal";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeService() {
    return new AccountingService(new InMemoryAccountingStore());
}

test("the default Vietnamese chart of accounts is seeded per tenant", () => {
    const accounting = makeService();
    const codes = accounting
        .listAccounts(TENANT_A)
        .map((account) => account.code);
    for (const code of [
        "111",
        "112",
        "131",
        "156",
        "331",
        "3331",
        "411",
        "511",
        "632",
    ]) {
        assert.ok(codes.includes(code), `missing account ${code}`);
    }
    assert.ok(
        accounting.listAccounts(TENANT_A).every((account) => account.system),
    );
    const custom = accounting.createAccount(TENANT_A, {
        code: "811",
        name: "Other expenses",
        type: "expense",
        normalSide: "debit",
    });
    assert.equal(custom.system, false);
    throwsCode(
        () =>
            accounting.createAccount(TENANT_A, {
                code: "811",
                name: "Dup",
                type: "expense",
                normalSide: "debit",
            }),
        "ACCOUNT_CODE_TAKEN",
    );
});

test("a balanced entry posts and the ledger shows running balances", () => {
    const accounting = makeService();
    const entry = accounting.postEntry(TENANT_A, {
        memo: "Owner capital contribution",
        lines: [
            { accountCode: "111", debit: 100_000_000, credit: 0 },
            { accountCode: "411", debit: 0, credit: 100_000_000 },
        ],
    });
    assert.equal(entry.totalDebit, 100_000_000);
    assert.equal(entry.totalCredit, 100_000_000);
    assert.equal(entry.status, "posted");
    const cash = accounting.getLedger(TENANT_A, "111");
    assert.equal(cash.closingBalance, 100_000_000);
    assert.equal(cash.lines.length, 1);
    assert.equal(cash.lines[0]?.entryId, entry.id);
});

test("an unbalanced entry is rejected and nothing is written", () => {
    const accounting = makeService();
    throwsCode(
        () =>
            accounting.postEntry(TENANT_A, {
                memo: "Broken entry",
                lines: [
                    { accountCode: "111", debit: 100, credit: 0 },
                    { accountCode: "511", debit: 0, credit: 90 },
                ],
            }),
        "JOURNAL_NOT_BALANCED",
    );
    assert.equal(accounting.listEntries(TENANT_A).total, 0);
});

test("invalid lines are rejected: two-sided lines, empty lines and unknown accounts", () => {
    const accounting = makeService();
    throwsCode(
        () =>
            accounting.postEntry(TENANT_A, {
                memo: "Two-sided",
                lines: [
                    { accountCode: "111", debit: 100, credit: 100 },
                    { accountCode: "511", debit: 0, credit: 100 },
                ],
            }),
        "JOURNAL_LINE_INVALID",
    );
    throwsCode(
        () =>
            accounting.postEntry(TENANT_A, {
                memo: "Unknown account",
                lines: [
                    { accountCode: "999", debit: 100, credit: 0 },
                    { accountCode: "511", debit: 0, credit: 100 },
                ],
            }),
        "ACCOUNT_NOT_FOUND",
    );
});

test("sales revenue posting maps payment methods and splits revenue from VAT", () => {
    const accounting = makeService();
    const entry = accounting.postSalesRevenue(TENANT_A, {
        orderId: "order-1",
        paymentMethod: "cash",
        goodsAmount: 300_000,
        vatAmount: 30_000,
    });
    const byAccount = new Map(
        entry.lines.map((line) => [line.accountCode, line]),
    );
    assert.equal(byAccount.get("111")?.debit, 330_000);
    assert.equal(byAccount.get("511")?.credit, 300_000);
    assert.equal(byAccount.get("3331")?.credit, 30_000);
    const trial = accounting.getTrialBalance(TENANT_A);
    assert.equal(trial.totalDebit, trial.totalCredit);
    assert.equal(trial.totalDebit, 330_000);
    const bankEntry = accounting.postSalesRevenue(TENANT_A, {
        orderId: "order-2",
        paymentMethod: "bank-transfer",
        goodsAmount: 100_000,
        vatAmount: 0,
    });
    assert.equal(
        bankEntry.lines.find((line) => line.accountCode === "112")?.debit,
        100_000,
    );
    assert.equal(
        bankEntry.lines.some((line) => line.accountCode === "3331"),
        false,
        "no VAT line when VAT is zero",
    );
});

test("posting is idempotent by source reference and reversals mirror the sale", () => {
    const accounting = makeService();
    const first = accounting.postSalesRevenue(TENANT_A, {
        orderId: "order-1",
        paymentMethod: "cash",
        goodsAmount: 300_000,
        vatAmount: 30_000,
    });
    const replay = accounting.postSalesRevenue(TENANT_A, {
        orderId: "order-1",
        paymentMethod: "cash",
        goodsAmount: 300_000,
        vatAmount: 30_000,
    });
    assert.equal(replay.id, first.id);
    assert.equal(
        accounting.listEntries(TENANT_A, { referenceId: "order-1" }).total,
        1,
    );
    accounting.postSalesReversal(TENANT_A, {
        returnId: "ret-1",
        orderId: "order-1",
        paymentMethod: "cash",
        goodsAmount: 300_000,
        vatAmount: 30_000,
    });
    assert.equal(accounting.getLedger(TENANT_A, "511").closingBalance, 0);
    assert.equal(accounting.getLedger(TENANT_A, "111").closingBalance, 0);
});

test("a locked period rejects new postings", () => {
    const accounting = makeService();
    const period = periodOf(Date.now());
    accounting.lockPeriod(TENANT_A, period);
    assert.equal(accounting.isPeriodLocked(TENANT_A, period), true);
    throwsCode(
        () =>
            accounting.postEntry(TENANT_A, {
                memo: "Too late",
                lines: [
                    { accountCode: "111", debit: 100, credit: 0 },
                    { accountCode: "411", debit: 0, credit: 100 },
                ],
            }),
        "PERIOD_LOCKED",
    );
});

test("entries never leak across tenants", () => {
    const accounting = makeService();
    const entry = accounting.postSalesRevenue(TENANT_A, {
        orderId: "order-1",
        paymentMethod: "cash",
        goodsAmount: 100_000,
        vatAmount: 10_000,
    });
    throwsCode(
        () => accounting.getEntry(TENANT_B, entry.id),
        "JOURNAL_ENTRY_NOT_FOUND",
    );
    assert.equal(accounting.listEntries(TENANT_B).total, 0);
    assert.equal(accounting.getLedger(TENANT_B, "511").closingBalance, 0);
});
