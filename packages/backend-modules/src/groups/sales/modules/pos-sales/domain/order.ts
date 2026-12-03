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
