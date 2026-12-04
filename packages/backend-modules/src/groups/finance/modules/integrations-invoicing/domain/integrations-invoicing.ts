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
