/**
 * POS domain model (POS): shifts, sale orders and returns.
 *
 * Money is integer VND. Order totals follow one rule everywhere:
 * lineTotal = quantity * unitPrice - discountAmount; subtotal is the
 * sum of line totals; VAT is charged on top at the order's vatRate
 * (default 10%); total = subtotal + vatAmount.
 */

export type PaymentMethod = "cash" | "bank-transfer" | "card";

export type ShiftStatus = "open" | "closed";

export interface Shift {
    id: string;
    tenantId: string;
    cashierId: string;
    status: ShiftStatus;
    openingCash: number;
    openedAt: number;
    closedAt?: number;
    closingCash?: number;
    /** openingCash + cash payments - cash refunds over the shift. */
    expectedCash?: number;
}

export interface OrderLineInput {
    sku: string;
    name?: string;
    quantity: number;
    unitPrice: number;
    discountAmount?: number;
}

export interface OrderLine extends OrderLineInput {
    discountAmount: number;
    lineTotal: number;
}

export type OrderStatus = "completed" | "partially-returned" | "returned";

export interface PosOrder {
    id: string;
    tenantId: string;
    shiftId: string;
    customerId: string;
    warehouseId: string;
    lines: OrderLine[];
    subtotal: number;
    discountTotal: number;
    vatRate: number;
    vatAmount: number;
    total: number;
    paymentMethod: PaymentMethod;
    status: OrderStatus;
    correlationId: string;
    createdBy?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export interface PosReturn {
    id: string;
    tenantId: string;
    orderId: string;
    lines: { sku: string; quantity: number }[];
    /** Goods amount refunded before VAT (VND). */
    refundSubtotal: number;
    vatRefund: number;
    /** refundSubtotal + vatRefund (VND). */
    refundTotal: number;
    reason: string;
    correlationId: string;
    createdBy?: string;
    createdAt: number;
}

export interface OrderTotals {
    lines: OrderLine[];
    subtotal: number;
    discountTotal: number;
    vatAmount: number;
    total: number;
}

/** How an exchange settles financially: positive difference is paid by the customer, negative is refunded. */
export type ExchangeSettlement = "customer-pays" | "refund-due" | "even";

/**
 * GAP-12: a policy-checked exchange against a completed order. The
 * exchange window comes from the support-warranty policy (tenant
 * default + per-category override), snapshotted onto the record. The
 * record is the link between the two existing pipelines that settle
 * it — the return pipeline for the goods coming back and a new sale
 * for the goods going out — so no journal logic lives here; the
 * price difference states who owes whom.
 */
export interface PosExchange {
    id: string;
    tenantId: string;
    orderId: string;
    /** Policy category the window was resolved with, when supplied. */
    category?: string;
    /** Exchange window (days) read from the SUP policy at creation. */
    policyWindowDays: number;
    returnedLines: { sku: string; quantity: number }[];
    newLines: OrderLine[];
    returnedSubtotal: number;
    returnedVat: number;
    /** returnedSubtotal + returnedVat (VND). */
    returnedTotal: number;
    newSubtotal: number;
    newVat: number;
    /** newSubtotal + newVat (VND). */
    newTotal: number;
    /** newTotal - returnedTotal (VND). */
    priceDifference: number;
    settlement: ExchangeSettlement;
    reason: string;
    correlationId: string;
    createdBy?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

/**
 * GAP-12: a policy buy-back — the store purchases a used device from
 * a walk-in customer (optionally tied to the original sale and/or a
 * trade-in valuation from GAP-03) and the unit is received into INV
 * stock under the buy-back id as the movement reference.
 */
export interface PosBuyBack {
    id: string;
    tenantId: string;
    orderId?: string;
    /** Optional link to a GAP-03 trade-in valuation. */
    tradeInValuationId?: string;
    customerId?: string;
    warehouseId: string;
    sku: string;
    quantity: number;
    /** Total amount the store pays the customer (integer VND). */
    amount: number;
    correlationId: string;
    createdBy?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}
