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
	/**
	 * HR-SHIFT-01: HRM employee id behind this shift, when the caller
	 * supplied one at opening. Opening validates the employee's HR
	 * shift eligibility (active contract, not on approved leave).
	 */
	employeeId?: string;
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
	/**
	 * GAP-19: HRM employee id of the salesperson who made the sale.
	 * Drives commission accrual in the performance module; a plain ID
	 * reference — the employee record stays in HRM.
	 */
	salespersonId?: string;
	/**
	 * Phase-2: finance-receivables installment contract this order is
	 * settled under (ID reference only; FIN owns the contract, POS
	 * never copies its terms).
	 */
	installmentContractId?: string;
	/** Loyalty points the customer spent at this checkout (GAP-06 ledger). */
	pointsSpent?: number;
	/** VND value of the points spend, already inside discountTotal. */
	pointsDiscount?: number;
	/**
	 * Tier-benefit discount (VND) applied from the customer's CRM
	 * effective tier, already inside discountTotal; the tier itself is
	 * snapshotted so the receipt can explain the benefit later.
	 */
	tierDiscount?: number;
	tierApplied?: string;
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

/**
 * POS-UPSELL-01: one deterministic upsell suggestion for a product,
 * derived from catalog master data (shared category and/or brand).
 * `available` is present only when the caller asked for a warehouse.
 */
export interface UpsellSuggestion {
	productId: string;
	sku: string;
	name: string;
	reason: "same-category" | "same-brand" | "same-category-and-brand";
	available?: number;
}

/**
 * POS-DEVICE-01: the customer-facing display state of an order — what
 * a second screen polls while the cashier works. Amounts are exactly
 * the order's own totals, never recomputed.
 */
export interface OrderDisplayState {
	orderId: string;
	status: OrderStatus;
	lines: OrderLine[];
	/** VAT base after order-level loyalty/tier discounts. */
	subtotal: number;
	discountTotal: number;
	vatAmount: number;
	total: number;
	paymentMethod: PaymentMethod;
	pointsSpent?: number;
	pointsDiscount?: number;
	tierDiscount?: number;
	/** Epoch milliseconds of the order (the display's freshness stamp). */
	updatedAt: number;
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
