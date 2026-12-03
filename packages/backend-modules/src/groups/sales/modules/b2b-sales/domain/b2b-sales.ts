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

/** One row of the segment price list; segmentId null = default price. */
export interface PriceListEntry {
    id: string;
    tenantId: string;
    segmentId: string | null;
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

export type QuotationStatus = "draft" | "sent" | "accepted" | "expired";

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
    quotationId: string;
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
