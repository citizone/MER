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

test("INT-UP26 health: failed batches, overdue drafts and pending payments grouped by provider", () => {
	const store = new InMemoryIntegrationsInvoicingStore();
	const int = new IntegrationsInvoicingService(store);
	int.createProvider(TENANT_A, {
		kind: "einvoice",
		provider: "tax-provider",
		displayName: "Tax provider",
	});
	int.createProvider(TENANT_A, {
		kind: "payment",
		provider: "momo-qr",
		displayName: "MoMo QR",
	});
	const now = T0 + 3 * DAY;
	store.insertCashRegister({
		id: "reg-1",
		tenantId: TENANT_A,
		code: "REG-01",
		name: "Register 1",
		warehouseId: "warehouse-1",
		provider: "tax-provider",
		series: "1C26TAA",
		status: "active",
		createdAt: T0,
		updatedAt: T0,
	});
	store.insertCashRegisterBatch({
		id: "batch-1",
		tenantId: TENANT_A,
		registerId: "reg-1",
		number: "CRB-0001",
		periodStart: "2026-12-01",
		periodEnd: "2026-12-01",
		orderCount: 5,
		subtotal: 1_000_000,
		vatAmount: 100_000,
		total: 1_100_000,
		payload: {
			registerCode: "REG-01",
			series: "1C26TAA",
			periodStart: "2026-12-01",
			periodEnd: "2026-12-01",
			orderCount: 5,
			subtotal: 1_000_000,
			vatAmount: 100_000,
			total: 1_100_000,
			currency: "VND",
			orderIds: [],
		},
		status: "failed",
		attempts: 3,
		lastError: "provider timeout",
		lastAttemptAt: now - 60_000,
		createdAt: T0,
		updatedAt: now - 60_000,
	});
	// Draft older than 24h counts; a fresh draft does not.
	for (const [id, createdAt] of [
		["inv-old", now - 2 * DAY],
		["inv-fresh", now - 60_000],
	] as const) {
		store.insertEInvoice({
			id,
			tenantId: TENANT_A,
			series: "1C26TAA",
			sourceType: "pos-order",
			sourceId: `order-${id}`,
			subtotal: 100_000,
			vatAmount: 10_000,
			total: 110_000,
			status: "draft",
			provider: "tax-provider",
			createdAt,
			updatedAt: createdAt,
		});
	}
	// Pending longer than 30 minutes counts; a fresh one does not.
	for (const [id, createdAt] of [
		["tx-old", now - 2 * 60 * 60 * 1000],
		["tx-fresh", now - 60_000],
	] as const) {
		store.insertTransaction({
			id,
			tenantId: TENANT_A,
			number: `PT-${id}`,
			provider: "momo-qr",
			method: "qr",
			amount: 200_000,
			providerReference: `ref-${id}`,
			status: "pending",
			refundedAmount: 0,
			createdAt,
			updatedAt: createdAt,
		});
	}

	const report = int.getIntegrationHealth(TENANT_A, now);
	assert.equal(report.needsAction, true);
	assert.deepEqual(report.totals, {
		failedBatches: 1,
		overdueDraftInvoices: 1,
		overduePendingPayments: 1,
		providersNeedingAction: 2,
	});
	const tax = report.providers.find((h) => h.provider === "tax-provider");
	assert.ok(tax);
	assert.equal(tax.configured, true);
	assert.deepEqual(
		tax.registers.map((r) => r.code),
		["REG-01"],
	);
	assert.equal(tax.failedBatchCount, 1);
	assert.equal(tax.failedBatchAttempts, 3);
	assert.equal(tax.lastError, "provider timeout");
	assert.equal(tax.failedBatches[0]!.registerCode, "REG-01");
	assert.equal(tax.overdueDraftCount, 1);
	assert.equal(tax.overdueDraftInvoices[0]!.einvoiceId, "inv-old");
	assert.equal(tax.needsAction, true);
	assert.ok(
		tax.suggestedActions.some((action) => action.includes("trong hôm nay")),
	);
	const momo = report.providers.find((h) => h.provider === "momo-qr");
	assert.ok(momo);
	assert.equal(momo.overduePendingCount, 1);
	assert.equal(momo.overduePendingPayments[0]!.ageMinutes, 120);
	// Tenant isolation.
	assert.equal(int.getIntegrationHealth(TENANT_B, now).needsAction, false);
});

test("INT-UP26 health: a quiet tenant needs no action", () => {
	const s = makeStack();
	const report = s.int.getIntegrationHealth(TENANT_A, T0);
	assert.equal(report.needsAction, false);
	assert.deepEqual(report.providers, []);
	assert.equal(report.thresholds.draftInvoiceOverdueHours, 24);
	assert.equal(report.thresholds.pendingPaymentOverdueMinutes, 30);
});
