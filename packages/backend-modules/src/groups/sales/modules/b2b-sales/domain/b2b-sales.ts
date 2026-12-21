/**
 * B2B sales domain model (SAL): quotations, orders and credit
 * invoices for business customers.
 *
 * The B2B flow is the deliberate, negotiated counterpart of the POS
 * flow: a quotation is priced (from the CRM segment price list when
 * no explicit price is given), accepted, turned into an order,
 * delivered out of the inventory ledger, and only then invoiced on
 * credit — the receivable lives in finance (FIN) and the revenue in
 * accounting (ACC); this module tracks the commercial documents and
 * mirrors their payment status from FIN events.
 */

/**
 * One row of the price list. Resolution order for a customer:
 * customer-specific price (customerId set) beats segment price
 * (segmentId set) beats the default price (both null).
 */
export interface PriceListEntry {
	id: string;
	tenantId: string;
	segmentId: string | null;
	/** SAL-UP26: price negotiated for one customer; null/absent = not customer-specific. */
	customerId?: string | null;
	sku: string;
	unitPrice: number;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export interface B2bLine {
	sku: string;
	quantity: number;
	unitPrice: number;
	vatRate: number;
	subtotal: number;
	vatAmount: number;
	total: number;
}

export type QuotationStatus =
	"draft" | "sent" | "accepted" | "rejected" | "expired";

export interface Quotation {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. QT-0001. */
	number: string;
	customerId: string;
	warehouseId: string;
	status: QuotationStatus;
	lines: B2bLine[];
	subtotal: number;
	vatAmount: number;
	total: number;
	/** Epoch milliseconds; acceptance after this instant is refused. */
	validUntil: number;
	createdBy?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
	sentAt?: number;
	acceptedAt?: number;
	rejectedAt?: number;
	/** SAL-UP26: the customer's own online decision, when recorded. */
	customerDecision?: QuotationCustomerDecision;
	/** SAL-UP26: digital-signature state (provider seam, see below). */
	signature?: QuotationSignature;
}

/** Interactive quotation: what the customer clicked, and who clicked it. */
export interface QuotationCustomerDecision {
	decision: "approved" | "rejected";
	/** Name/identifier of the person at the customer who decided. */
	decidedBy: string;
	comment?: string;
	decidedAt: number;
}

export type QuotationSignatureStatus =
	"not-requested" | "awaiting-provider" | "signed";

/**
 * Digital signature seam: no signing provider is integrated yet, so a
 * requested signature stays explicitly "awaiting-provider" with no
 * signedAt/evidenceRef — this module never fabricates signing proof.
 * A provider integration later fills provider/signedAt/evidenceRef
 * from its own callback and flips the status to "signed".
 */
export interface QuotationSignature {
	status: QuotationSignatureStatus;
	/** Signing provider key once one is contracted; null until then. */
	provider: string | null;
	requestedAt?: number;
	signedAt?: number;
	evidenceRef?: string;
}

export type B2bOrderStatus =
	| "confirmed"
	| "delivered"
	| "invoiced"
	| "partially-paid"
	| "paid"
	| "cancelled";

export interface B2bOrder {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. SO-0001. */
	number: string;
	/** Empty string for dealer-portal self-orders (no quotation); see source. */
	quotationId: string;
	/** SAL-UP26: where the order came from. */
	source?: "quotation" | "dealer-portal";
	/** SAL-UP26: dealer-supplied idempotency key for portal orders. */
	clientOrderId?: string;
	customerId: string;
	warehouseId: string;
	status: B2bOrderStatus;
	lines: B2bLine[];
	subtotal: number;
	vatAmount: number;
	total: number;
	invoiceId?: string;
	/** The FIN receivable document settling this order, once invoiced. */
	financeDocumentId?: string;
	/** Epoch milliseconds. */
	createdAt: number;
	deliveredAt?: number;
	invoicedAt?: number;
}

export type B2bInvoiceStatus = "issued" | "partially-paid" | "paid";

export interface B2bInvoice {
	id: string;
	tenantId: string;
	/** Human-readable per-tenant sequence, e.g. INV-0001. */
	number: string;
	orderId: string;
	customerId: string;
	status: B2bInvoiceStatus;
	subtotal: number;
	vatAmount: number;
	total: number;
	/** Epoch milliseconds. */
	dueDate: number;
	financeDocumentId?: string;
	/** Epoch milliseconds. */
	issuedAt: number;
}

/** SAL-UP26: per-customer credit terms (hạn mức tín dụng). */
export interface CustomerCreditTerms {
	id: string;
	tenantId: string;
	customerId: string;
	/** Maximum outstanding exposure in VND; 0 = no credit allowed. */
	creditLimit: number;
	/** Default payment term in days applied to new invoices. */
	paymentTermDays: number;
	status: "active" | "suspended";
	note?: string;
	createdAt: number;
	updatedAt: number;
}

/** Live credit picture for one customer, computed from real documents. */
export interface CustomerCreditSummary {
	customerId: string;
	terms: CustomerCreditTerms | null;
	/** null when no terms are set (unlimited / not governed). */
	creditLimit: number | null;
	/** Unpaid invoice outstanding (FIN subledger truth when available). */
	invoiceOutstanding: number;
	/** Confirmed/delivered orders not yet invoiced. */
	openOrderTotal: number;
	/** invoiceOutstanding + openOrderTotal. */
	exposure: number;
	/** creditLimit - exposure; null when unlimited. */
	availableCredit: number | null;
	overLimit: boolean;
}

/** One row of the dealer-portal catalog: resolved price for a customer. */
export interface DealerCatalogEntry {
	sku: string;
	unitPrice: number;
	priceSource: "customer" | "segment" | "default";
}
