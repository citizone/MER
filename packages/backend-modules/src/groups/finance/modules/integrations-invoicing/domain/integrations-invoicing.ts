/**
 * Integrations & invoicing domain model (INT) — payment-gateway
 * transactions, provider reconciliation and electronic invoices.
 *
 * This module closes GAP-14 from the retail gap analysis: POS and the
 * sales channels could record that a payment happened, but nothing
 * modelled the gateway transaction behind it or the electronic invoice
 * the law requires on top of the sale.
 *
 * Both integrations sit behind provider abstractions. A payment
 * transaction is a ledger of what the gateway said (pending ->
 * succeeded / failed, refunds against it), keyed by the provider
 * reference so a retried callback can never double-book, and provider
 * statements reconcile against it line by line. An e-invoice is drafted
 * from a source document (a B2B invoice, a POS order, a finance
 * document) and issued through an `EInvoiceProviderAdapter`; the
 * bundled adapter is a mock that behaves exactly like a real provider
 * boundary — it allocates the invoice number and returns the provider's
 * own invoice id — so swapping in a real tax-authority provider later
 * changes the adapter, not the module.
 *
 * No real gateway or tax authority is called from this module.
 * Money is integer VND everywhere.
 */

export type ProviderKind = "payment" | "einvoice";

export interface ProviderConfig {
	id: string;
	tenantId: string;
	kind: ProviderKind;
	/** Provider key, e.g. "mock-card", "momo-qr", "mock-einvoice". */
	provider: string;
	displayName: string;
	/** Free-form provider settings (merchant ids, endpoints...). */
	settings: Record<string, unknown>;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

export type PaymentMethodKind = "card" | "qr" | "wallet" | "bank-transfer";

export type PaymentTransactionStatus =
	"pending" | "succeeded" | "failed" | "refunded";

export interface PaymentTransaction {
	id: string;
	tenantId: string;
	/** Human-facing transaction number, e.g. PT-0001. */
	number: string;
	provider: string;
	method: PaymentMethodKind;
	amount: number;
	/** Reference the provider knows this transaction by; unique per provider. */
	providerReference: string;
	/** Business document the payment settles (order, invoice...). */
	referenceType?: string;
	referenceId?: string;
	status: PaymentTransactionStatus;
	failureReason?: string;
	/** Cumulative refunded amount, VND. */
	refundedAmount: number;
	createdAt: number;
	updatedAt: number;
	settledAt?: number;
}

export interface ProviderStatementLine {
	providerReference: string;
	amount: number;
	status: "succeeded" | "failed";
}

export interface ReconciliationReport {
	provider: string;
	matched: number;
	/** In the statement but unknown to the module. */
	missingInSystem: string[];
	/** Succeeded in the module but absent from the statement. */
	missingAtProvider: string[];
	amountMismatches: {
		providerReference: string;
		systemAmount: number;
		providerAmount: number;
	}[];
}

export type EInvoiceStatus = "draft" | "issued" | "cancelled" | "replaced";

export type EInvoiceSourceType =
	"b2b-invoice" | "pos-order" | "finance-document";

export interface EInvoice {
	id: string;
	tenantId: string;
	/** Allocated at issuance, unique per tenant (e.g. "0000001"). */
	invoiceNumber?: string;
	/** Invoice series/symbol printed on the document. */
	series: string;
	sourceType: EInvoiceSourceType;
	sourceId: string;
	buyerName?: string;
	buyerTaxCode?: string;
	subtotal: number;
	vatAmount: number;
	/** subtotal + vatAmount (VND). */
	total: number;
	status: EInvoiceStatus;
	provider: string;
	/** The provider's own id for the issued invoice. */
	providerInvoiceId?: string;
	issuedAt?: number;
	/** Set on the replacement when this invoice was replaced. */
	replacedById?: string;
	createdAt: number;
	updatedAt: number;
}

/**
 * The provider boundary for e-invoice issuance. A real adapter calls
 * the tax-authority-licensed provider; the mock adapter allocates the
 * provider id locally with the same contract.
 */
export interface EInvoiceProviderAdapter {
	issue(input: { invoiceNumber: string; series: string; total: number }): {
		providerInvoiceId: string;
	};
}

/** Deterministic in-module adapter used until a real provider is wired. */
export class MockEInvoiceProviderAdapter implements EInvoiceProviderAdapter {
	issue(input: { invoiceNumber: string; series: string; total: number }): {
		providerInvoiceId: string;
	} {
		return {
			providerInvoiceId: `MOCK-${input.series}-${input.invoiceNumber}`,
		};
	}
}

// ── EINV-CASHREG-01: cash registers (Phase-2 Batch 10) ──────────────

/**
 * A cash register (máy tính tiền) whose sales must be reported to
 * the tax authority — the household-business flow of Decree 70/2025:
 * the register is connected, sales are aggregated per period, and
 * the totals are transmitted as one batch. A register sits in one
 * warehouse (the point of sale); POS owns the orders themselves and
 * this module only ever reads their aggregates through the
 * `CashRegisterSalesSource` port, wired at composition time.
 */
export interface CashRegister {
	id: string;
	tenantId: string;
	/** Register code, unique per tenant (e.g. REG-01). */
	code: string;
	name: string;
	/** Warehouse whose POS sales this register reports. */
	warehouseId: string;
	/** Tax-reporting provider key (matches an einvoice ProviderConfig). */
	provider: string;
	/** Invoice series the register issues under. */
	series: string;
	status: "active" | "inactive";
	createdAt: number;
	updatedAt: number;
}

/** Aggregated POS sales for one register over one period. */
export interface CashRegisterSalesSummary {
	orderCount: number;
	/** Sum of order subtotals (before VAT), VND. */
	subtotal: number;
	vatAmount: number;
	/** Sum of order totals (subtotal + VAT), VND. */
	total: number;
	orderIds: string[];
}

/**
 * The read port over POS sales. Implementations aggregate the
 * register warehouse's completed orders inside the period; the
 * module never reaches into the POS store itself.
 */
export interface CashRegisterSalesSource {
	summarizeRegisterSales(
		tenantId: string,
		warehouseId: string,
		periodStartMs: number,
		periodEndMs: number,
	): CashRegisterSalesSummary;
}

/** The tax-report payload transmitted for one batch. */
export interface CashRegisterBatchPayload {
	registerCode: string;
	series: string;
	/** 'YYYY-MM-DD', inclusive. */
	periodStart: string;
	/** 'YYYY-MM-DD', inclusive. */
	periodEnd: string;
	orderCount: number;
	subtotal: number;
	vatAmount: number;
	total: number;
	currency: "VND";
	orderIds: string[];
}

export type CashRegisterBatchStatus = "transmitted" | "failed";

/**
 * One transmission batch = one register + one period, exactly once.
 * The (registerId, periodStart, periodEnd) triple is the idempotency
 * key: re-creating a batch for an already-transmitted period returns
 * the original batch, and a retry re-sends the original payload
 * under the original idempotency key, so the tax authority can never
 * receive the same period twice.
 */
export interface CashRegisterBatch {
	id: string;
	tenantId: string;
	registerId: string;
	/** Human-facing batch number, e.g. CRB-0001. */
	number: string;
	/** 'YYYY-MM-DD', inclusive. */
	periodStart: string;
	/** 'YYYY-MM-DD', inclusive. */
	periodEnd: string;
	orderCount: number;
	subtotal: number;
	vatAmount: number;
	total: number;
	payload: CashRegisterBatchPayload;
	status: CashRegisterBatchStatus;
	/** Provider reference of the successful transmission. */
	providerReference?: string;
	/** Transmission attempts so far (create = 1, each retry + 1). */
	attempts: number;
	lastError?: string;
	/** Epoch milliseconds of the latest attempt. */
	lastAttemptAt: number;
	transmittedAt?: number;
	createdAt: number;
	updatedAt: number;
}

/** The provider boundary for cash-register tax transmissions. */
export interface CashRegisterTaxAdapter {
	transmit(input: {
		idempotencyKey: string;
		payload: CashRegisterBatchPayload;
	}): { providerReference: string };
}

/** Deterministic mock adapter — the reference echoes the idempotency key. */
export class MockCashRegisterTaxAdapter implements CashRegisterTaxAdapter {
	transmit(input: {
		idempotencyKey: string;
		payload: CashRegisterBatchPayload;
	}): { providerReference: string } {
		return { providerReference: `MOCK-CR-${input.idempotencyKey}` };
	}
}

// ── INT-UP26: integration health ─────────────────────────────────────

/** A draft e-invoice not issued within this window needs action. */
export const DRAFT_EINVOICE_OVERDUE_MS = 24 * 60 * 60 * 1000;
/** A gateway payment still pending after this window needs action. */
export const PENDING_PAYMENT_OVERDUE_MS = 30 * 60 * 1000;

export interface FailedBatchHealth {
	batchId: string;
	number: string;
	registerId: string;
	registerCode?: string;
	periodStart: string;
	periodEnd: string;
	attempts: number;
	lastError?: string;
	lastAttemptAt: number;
}

export interface OverdueDraftInvoiceHealth {
	einvoiceId: string;
	series: string;
	sourceType: EInvoiceSourceType;
	sourceId: string;
	total: number;
	createdAt: number;
	ageHours: number;
}

export interface OverduePendingPaymentHealth {
	transactionId: string;
	number: string;
	amount: number;
	providerReference: string;
	createdAt: number;
	ageMinutes: number;
}

/** Health of one provider (and its cash registers, when it has any). */
export interface ProviderHealth {
	provider: string;
	kinds: ProviderKind[];
	/** False when no active ProviderConfig exists for this provider. */
	configured: boolean;
	registers: { registerId: string; code: string; status: string }[];
	failedBatches: FailedBatchHealth[];
	failedBatchCount: number;
	/** Sum of transmission attempts across the failed batches. */
	failedBatchAttempts: number;
	/** Most recent transmission error among the failed batches. */
	lastError?: string;
	overdueDraftInvoices: OverdueDraftInvoiceHealth[];
	overdueDraftCount: number;
	overduePendingPayments: OverduePendingPaymentHealth[];
	overduePendingCount: number;
	needsAction: boolean;
	suggestedActions: string[];
}

export interface IntegrationHealthReport {
	/** Epoch milliseconds the report was generated at. */
	generatedAt: number;
	thresholds: {
		draftInvoiceOverdueHours: number;
		pendingPaymentOverdueMinutes: number;
	};
	needsAction: boolean;
	totals: {
		failedBatches: number;
		overdueDraftInvoices: number;
		overduePendingPayments: number;
		providersNeedingAction: number;
	};
	providers: ProviderHealth[];
}
