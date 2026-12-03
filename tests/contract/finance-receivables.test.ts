import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import type { DomainEventEnvelope } from "../../packages/backend-platform/src/events/event-registry";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { outstandingOf } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/domain/finance-receivables";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;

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
    const finance = new FinanceReceivablesService(
        new InMemoryFinanceReceivablesStore(),
        { audit, outbox, accounting },
    );
    finance.registerOutboxHandlers(outbox);
    return { audit, outbox, accounting, finance };
}

function goodsReceivedEnvelope(
    receiptId: string,
): DomainEventEnvelope<"pur.goods-received"> {
    const now = new Date();
    return {
        eventId: `pur.goods-received:${receiptId}`,
        type: "pur.goods-received",
        tenantId: TENANT_A,
        correlationId: "corr-fin-1",
        occurredAt: now.toISOString(),
        payload: {
            purchaseOrderId: "po-1",
            receiptId,
            supplierId: "supplier-1",
            warehouseId: "warehouse-1",
            paymentTermDays: 30,
            subtotal: 5_000_000,
            vatAmount: 500_000,
            total: 5_500_000,
            lines: [
                {
                    sku: "SKU-TEE",
                    quantity: 100,
                    unitCost: 50_000,
                    vatRate: 0.1,
                },
            ],
        },
    };
}

test("goods-received builds a payable due by supplier terms and a balanced Dr156/Dr133/Cr331 journal", () => {
    const { accounting, finance } = makeStack();
    const envelope = goodsReceivedEnvelope("receipt-1");
    const document = finance.handleGoodsReceived(envelope);
    assert.equal(document.direction, "payable");
    assert.equal(document.total, 5_500_000);
    assert.equal(document.dueDate - document.issueDate, 30 * DAY);
    assert.equal(document.status, "open");

    const entries = accounting.listEntries(TENANT_A, {
        referenceType: "goods-received",
        referenceId: "receipt-1",
    });
    assert.equal(entries.total, 1);
    const lines = entries.items[0]!.lines;
    const debit = (code: string) =>
        lines.find((line) => line.accountCode === code)?.debit ?? 0;
    const credit = (code: string) =>
        lines.find((line) => line.accountCode === code)?.credit ?? 0;
    assert.equal(debit("156"), 5_000_000);
    assert.equal(
        debit("133"),
        500_000,
        "input VAT is separated into account 133",
    );
    assert.equal(credit("331"), 5_500_000);
    // Account 133 was ensured through the accounting module's own createAccount.
    assert.equal(
        accounting.getAccount(TENANT_A, "133").name,
        "VAT deductible (input VAT)",
    );
    const trial = accounting.getTrialBalance(TENANT_A);
    assert.equal(trial.totalDebit, trial.totalCredit);
});

test("re-delivering goods-received creates neither a second payable nor a second journal", () => {
    const { accounting, finance } = makeStack();
    const envelope = goodsReceivedEnvelope("receipt-dup");
    finance.handleGoodsReceived(envelope);
    finance.handleGoodsReceived(envelope);
    assert.equal(finance.listPayables(TENANT_A).total, 1);
    assert.equal(
        accounting.listEntries(TENANT_A, {
            referenceType: "goods-received",
            referenceId: "receipt-dup",
        }).total,
        1,
    );
});

test("payments allocate across documents, never beyond outstanding, and journal the cash movement", () => {
    const { accounting, finance } = makeStack();
    const now = Date.now();
    const docA = finance.createReceivable(TENANT_A, {
        sourceType: "b2b-invoice",
        sourceId: "inv-a",
        counterpartyId: "cust-1",
        dueDate: now + 30 * DAY,
        subtotal: 1_000_000,
        vatAmount: 100_000,
    });
    const docB = finance.createReceivable(TENANT_A, {
        sourceType: "b2b-invoice",
        sourceId: "inv-b",
        counterpartyId: "cust-1",
        dueDate: now + 30 * DAY,
        subtotal: 500_000,
        vatAmount: 50_000,
    });
    // Allocation beyond a document's outstanding balance is blocked.
    throwsCode(
        () =>
            finance.recordPayment(TENANT_A, {
                direction: "in",
                counterpartyId: "cust-1",
                method: "cash",
                amount: 1_200_000,
                allocations: [{ documentId: docA.id, amount: 1_200_000 }],
            }),
        "ALLOCATION_EXCEEDS_OUTSTANDING",
    );
    // Allocations must sum to the payment amount.
    throwsCode(
        () =>
            finance.recordPayment(TENANT_A, {
                direction: "in",
                counterpartyId: "cust-1",
                method: "cash",
                amount: 900_000,
                allocations: [{ documentId: docA.id, amount: 800_000 }],
            }),
        "PAYMENT_ALLOCATION_MISMATCH",
    );
    const payment = finance.recordPayment(TENANT_A, {
        direction: "in",
        counterpartyId: "cust-1",
        method: "cash",
        amount: 1_300_000,
        allocations: [
            { documentId: docA.id, amount: 1_100_000 },
            { documentId: docB.id, amount: 200_000 },
        ],
    });
    assert.equal(finance.getDocument(TENANT_A, docA.id).status, "paid");
    const refreshedB = finance.getDocument(TENANT_A, docB.id);
    assert.equal(refreshedB.status, "partially-paid");
    assert.equal(outstandingOf(refreshedB), 350_000);
    const journal = accounting.listEntries(TENANT_A, {
        referenceType: "fin-payment",
        referenceId: payment.id,
    });
    assert.equal(journal.total, 1);
    const lines = journal.items[0]!.lines;
    assert.equal(
        lines.find((line) => line.accountCode === "111")?.debit,
        1_300_000,
    );
    assert.equal(
        lines.find((line) => line.accountCode === "131")?.credit,
        1_300_000,
    );
});

test("aging buckets open balances by days overdue and tenants stay isolated", () => {
    const { finance } = makeStack();
    const now = Date.now();
    finance.createReceivable(TENANT_A, {
        sourceType: "manual",
        sourceId: "current",
        counterpartyId: "c1",
        dueDate: now + 5 * DAY,
        subtotal: 100,
        vatAmount: 0,
    });
    finance.createReceivable(TENANT_A, {
        sourceType: "manual",
        sourceId: "late-45",
        counterpartyId: "c1",
        dueDate: now - 45 * DAY,
        subtotal: 200,
        vatAmount: 0,
    });
    finance.createPayable(TENANT_A, {
        sourceType: "manual",
        sourceId: "ap-late-100",
        counterpartyId: "s1",
        dueDate: now - 100 * DAY,
        subtotal: 300,
        vatAmount: 0,
    });
    const report = finance.getAging(TENANT_A, { asOf: now });
    assert.equal(report.receivables.current, 100);
    assert.equal(report.receivables["31-60"], 200);
    assert.equal(report.receivables.total, 300);
    assert.equal(report.payables["90+"], 300);
    assert.equal(
        finance.getAging(TENANT_B, { asOf: now }).receivables.total,
        0,
    );
    assert.equal(finance.listDocuments(TENANT_B).total, 0);
});

test("bank reconciliation matches by amount and reference, manually and automatically", () => {
    const { finance } = makeStack();
    const now = Date.now();
    const doc = finance.createReceivable(TENANT_A, {
        sourceType: "b2b-invoice",
        sourceId: "inv-bank-1",
        counterpartyId: "cust-9",
        dueDate: now + 10 * DAY,
        subtotal: 700_000,
        vatAmount: 70_000,
    });
    const payment = finance.recordPayment(TENANT_A, {
        direction: "in",
        counterpartyId: "cust-9",
        method: "bank-transfer",
        amount: 770_000,
        allocations: [{ documentId: doc.id, amount: 770_000 }],
    });
    const [autoLine] = finance.importStatementLines(TENANT_A, [
        {
            date: now,
            amount: 770_000,
            reference: `TT inv-bank-1 ${payment.id}`,
        },
    ]);
    const result = finance.autoMatchStatement(TENANT_A);
    assert.deepEqual(result.matched, [
        { lineId: autoLine!.id, paymentId: payment.id },
    ]);
    assert.equal(result.unmatchedCount, 0);

    const doc2 = finance.createReceivable(TENANT_A, {
        sourceType: "b2b-invoice",
        sourceId: "inv-bank-2",
        counterpartyId: "cust-9",
        dueDate: now + 10 * DAY,
        subtotal: 100_000,
        vatAmount: 0,
    });
    const payment2 = finance.recordPayment(TENANT_A, {
        direction: "in",
        counterpartyId: "cust-9",
        method: "bank-transfer",
        amount: 100_000,
        allocations: [{ documentId: doc2.id, amount: 100_000 }],
    });
    const [manualLine] = finance.importStatementLines(TENANT_A, [
        { date: now, amount: 100_000 },
    ]);
    throwsCode(
        () => finance.matchStatementLine(TENANT_A, manualLine!.id, payment.id),
        "STATEMENT_AMOUNT_MISMATCH",
    );
    const matched = finance.matchStatementLine(
        TENANT_A,
        manualLine!.id,
        payment2.id,
    );
    assert.equal(matched.status, "matched");
    assert.equal(matched.matchedPaymentId, payment2.id);
});
