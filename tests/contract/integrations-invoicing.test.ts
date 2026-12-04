import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { FinanceReceivablesService } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryFinanceReceivablesStore } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/finance-receivables-store";
import { IntegrationsInvoicingService } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing.service";
import { InMemoryIntegrationsInvoicingStore } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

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
    const fin = new FinanceReceivablesService(
        new InMemoryFinanceReceivablesStore(),
        { audit, outbox, accounting },
    );
    const int = new IntegrationsInvoicingService(
        new InMemoryIntegrationsInvoicingStore(),
        { audit, outbox, fin },
    );
    return { audit, outbox, accounting, fin, int };
}

test("providers: one config per kind+provider per tenant", () => {
    const s = makeStack();
    const provider = s.int.createProvider(TENANT_A, {
        kind: "payment",
        provider: "momo-qr",
        displayName: "MoMo QR",
    });
    assert.equal(provider.active, true);
    throwsCode(
        () =>
            s.int.createProvider(TENANT_A, {
                kind: "payment",
                provider: "momo-qr",
                displayName: "Duplicate",
            }),
        "PROVIDER_ALREADY_CONFIGURED",
    );
    // The same provider key is free for the einvoice kind and other tenants.
    s.int.createProvider(TENANT_A, {
        kind: "einvoice",
        provider: "momo-qr",
        displayName: "Same key, other kind",
    });
    s.int.createProvider(TENANT_B, {
        kind: "payment",
        provider: "momo-qr",
        displayName: "Other tenant",
    });
    assert.equal(s.int.listProviders(TENANT_A).total, 2);
    assert.equal(s.int.listProviders(TENANT_B).total, 1);
});

test("payments: idempotent by provider reference, success emits once", () => {
    const s = makeStack();
    const payment = s.int.createPayment(TENANT_A, {
        provider: "momo-qr",
        method: "qr",
        amount: 800_000,
        providerReference: "MOMO-TXN-1",
        referenceType: "pos-order",
        referenceId: "ORD-1",
    });
    assert.equal(payment.status, "pending");
    const replay = s.int.createPayment(TENANT_A, {
        provider: "momo-qr",
        method: "qr",
        amount: 800_000,
        providerReference: "MOMO-TXN-1",
    });
    assert.equal(replay.id, payment.id);
    assert.equal(s.int.listPayments(TENANT_A).total, 1);
    const succeeded = s.int.markPaymentSucceeded(TENANT_A, payment.id);
    assert.equal(succeeded.status, "succeeded");
    s.int.markPaymentSucceeded(TENANT_A, payment.id);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "int.payment-succeeded" }).length,
        1,
    );
    // Partial then full refund; over-refunding is refused.
    const partial = s.int.refundPayment(TENANT_A, payment.id, {
        amount: 300_000,
    });
    assert.equal(partial.refundedAmount, 300_000);
    assert.equal(partial.status, "succeeded");
    throwsCode(
        () => s.int.refundPayment(TENANT_A, payment.id, { amount: 600_000 }),
        "REFUND_EXCEEDS_AMOUNT",
    );
    const full = s.int.refundPayment(TENANT_A, payment.id, {
        amount: 500_000,
    });
    assert.equal(full.status, "refunded");
    assert.equal(s.int.listPayments(TENANT_B).total, 0);
});

test("reconciliation: statement lines sort into matched and missing", () => {
    const s = makeStack();
    const kept = s.int.createPayment(TENANT_A, {
        provider: "vnpay-card",
        method: "card",
        amount: 500_000,
        providerReference: "REF-OK",
    });
    s.int.markPaymentSucceeded(TENANT_A, kept.id);
    const drifted = s.int.createPayment(TENANT_A, {
        provider: "vnpay-card",
        method: "card",
        amount: 700_000,
        providerReference: "REF-DRIFT",
    });
    s.int.markPaymentSucceeded(TENANT_A, drifted.id);
    const report = s.int.reconcileProvider(TENANT_A, "vnpay-card", [
        { providerReference: "REF-OK", amount: 500_000, status: "succeeded" },
        {
            providerReference: "REF-DRIFT",
            amount: 690_000,
            status: "succeeded",
        },
        {
            providerReference: "REF-GHOST",
            amount: 100_000,
            status: "succeeded",
        },
    ]);
    assert.equal(report.matched, 1);
    assert.deepEqual(report.missingInSystem, ["REF-GHOST"]);
    assert.deepEqual(report.missingAtProvider, []);
    assert.equal(report.amountMismatches.length, 1);
    assert.equal(report.amountMismatches[0]?.providerReference, "REF-DRIFT");
});

test("e-invoices: totals come from the finance document, numbers are unique", () => {
    const s = makeStack();
    const document = s.fin.createReceivable(TENANT_A, {
        sourceType: "b2b-order",
        sourceId: "B2B-INV-1",
        counterpartyId: "cust-b2b-1",
        dueDate: T0 + 30 * DAY,
        subtotal: 10_000_000,
        vatAmount: 1_000_000,
    });
    const draft = s.int.createEInvoiceDraft(TENANT_A, {
        sourceType: "finance-document",
        sourceId: document.id,
        buyerName: "Cong ty TNHH ABC",
        buyerTaxCode: "0312345678",
    });
    assert.equal(draft.subtotal, 10_000_000);
    assert.equal(draft.vatAmount, 1_000_000);
    assert.equal(draft.total, 11_000_000);
    // One live e-invoice per source document.
    const redraft = s.int.createEInvoiceDraft(TENANT_A, {
        sourceType: "finance-document",
        sourceId: document.id,
    });
    assert.equal(redraft.id, draft.id);
    const issued = s.int.issueEInvoice(TENANT_A, draft.id);
    assert.equal(issued.status, "issued");
    assert.equal(issued.invoiceNumber, "0000001");
    assert.equal(issued.providerInvoiceId, "MOCK-1C26TAA-0000001");
    // Re-issuing returns the same invoice and burns no new number.
    const reissued = s.int.issueEInvoice(TENANT_A, draft.id);
    assert.equal(reissued.invoiceNumber, "0000001");
    assert.equal(
        s.outbox.list(TENANT_A, { type: "int.einvoice-issued" }).length,
        1,
    );
    const second = s.int.createEInvoiceDraft(TENANT_A, {
        sourceType: "pos-order",
        sourceId: "ORD-9",
        subtotal: 500_000,
        vatAmount: 50_000,
    });
    const secondIssued = s.int.issueEInvoice(TENANT_A, second.id);
    assert.equal(secondIssued.invoiceNumber, "0000002");
    const cancelled = s.int.cancelEInvoice(TENANT_A, second.id);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(
        s.int.getEInvoiceByNumber(TENANT_A, "0000002").status,
        "cancelled",
    );
    assert.equal(s.int.listEInvoices(TENANT_B).total, 0);
});
