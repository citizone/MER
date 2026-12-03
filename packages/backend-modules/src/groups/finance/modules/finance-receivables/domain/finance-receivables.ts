/**
 * Finance receivables/payables domain model (FIN): the AR/AP subledger.
 *
 * A finance document is one amount owed — by a customer (receivable,
 * AR) or to a supplier (payable, AP) — created from a source event in
 * another module (a goods receipt, a B2B invoice) and settled by
 * payments that allocate across one or many documents. The general
 * ledger in the accounting module stays the book of record; this
 * subledger tracks *who* owes *what* until *when*.
 */

export type FinanceDirection = "receivable" | "payable";

export type FinanceDocumentStatus = "open" | "partially-paid" | "paid" | "void";

export interface FinanceDocument {
    id: string;
    tenantId: string;
    direction: FinanceDirection;
    /** Source document kind, e.g. 'goods-receipt' or 'b2b-invoice'. */
    sourceType: string;
    /** Id of the source document in its owning module. */
    sourceId: string;
    /** Customer id (receivable) or supplier id (payable). */
    counterpartyId: string;
    /** Epoch milliseconds. */
    issueDate: number;
    /** Epoch milliseconds; payment is due by end of this instant. */
    dueDate: number;
    subtotal: number;
    vatAmount: number;
    /** subtotal + vatAmount, integer VND. */
    total: number;
    paidAmount: number;
    status: FinanceDocumentStatus;
    /** Epoch milliseconds. */
    createdAt: number;
}

/** Amount still owed on a document. */
export function outstandingOf(document: FinanceDocument): number {
    return document.total - document.paidAmount;
}

export interface PaymentAllocation {
    documentId: string;
    amount: number;
}

/** 'in' settles receivables (money from customers); 'out' settles payables. */
export type PaymentDirection = "in" | "out";

export type PaymentMethod = "cash" | "bank-transfer";

export interface FinancePayment {
    id: string;
    tenantId: string;
    direction: PaymentDirection;
    counterpartyId: string;
    method: PaymentMethod;
    amount: number;
    allocations: PaymentAllocation[];
    /** Free-text reference (bank transaction code, receipt number...). */
    reference?: string;
    actorId?: string;
    correlationId: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export type BankLineStatus = "unmatched" | "matched";

/** One imported bank statement line, ready for reconciliation. */
export interface BankStatementLine {
    id: string;
    tenantId: string;
    /** Epoch milliseconds (statement date). */
    date: number;
    /** Signed amount: positive = money in, negative = money out. */
    amount: number;
    reference?: string;
    description?: string;
    status: BankLineStatus;
    matchedPaymentId?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export type AgingBucket = "current" | "1-30" | "31-60" | "61-90" | "90+";

export const AGING_BUCKETS: AgingBucket[] = [
    "current",
    "1-30",
    "31-60",
    "61-90",
    "90+",
];

export function bucketFor(dueDate: number, asOf: number): AgingBucket {
    const daysOverdue = Math.floor((asOf - dueDate) / 86_400_000);
    if (daysOverdue <= 0) return "current";
    if (daysOverdue <= 30) return "1-30";
    if (daysOverdue <= 60) return "31-60";
    if (daysOverdue <= 90) return "61-90";
    return "90+";
}
