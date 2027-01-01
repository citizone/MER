/**
 * Commerce Orders domain (Botble-style online orders): an order is an
 * immutable snapshot of what was bought (lines, customer, address,
 * totals) plus a guarded fulfilment lifecycle. Status changes only
 * follow ORDER_TRANSITIONS and every change lands on the timeline.
 * Money is integer VND; totals are recomputed server-side.
 */

export const ORDER_STATUSES = [
	"pending",
	"confirmed",
	"processing",
	"shipped",
	"delivered",
	"cancelled",
	"returned",
	"refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Legal fulfilment transitions; anything else is rejected with 409. */
export const ORDER_TRANSITIONS: Readonly<
	Record<OrderStatus, readonly OrderStatus[]>
> = {
	pending: ["confirmed", "cancelled"],
	confirmed: ["processing", "cancelled"],
	processing: ["shipped", "cancelled"],
	shipped: ["delivered", "returned"],
	delivered: ["returned", "refunded"],
	cancelled: [],
	returned: ["refunded"],
	refunded: [],
};

export const PAYMENT_STATUSES = [
	"unpaid",
	"paid",
	"partially-paid",
	"refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ORDER_PAYMENT_METHODS = [
	"cod",
	"bank-qr",
	"wallet",
	"gateway",
	"card",
	"bank-transfer",
	"cash",
] as const;
export type OrderPaymentMethod = (typeof ORDER_PAYMENT_METHODS)[number];

export interface OrderItem {
	id: string;
	productId: string;
	variantId?: string;
	sku: string;
	/** Public permalink slug snapshot (storefront link); display only. */
	slug?: string;
	name: string;
	unitPriceVnd: number;
	quantity: number;
	imageUrl?: string;
	lineTotalVnd: number;
	/** Server price authority that priced this line (see commerce-cart). */
	priceSource?: "catalog" | "storefront" | "flash-sale" | "manual";
	flashSaleId?: string;
	/**
	 * Server-resolved combo components (PIM-02): a combo line holds
	 * no stock of its own, so reservation/release run against these
	 * component SKUs (quantity per combo), never the combo SKU.
	 * Set only by the orders service from the catalog definition;
	 * client input cannot forge it.
	 */
	comboComponents?: Array<{ sku: string; quantity: number }>;
}

/** One warehouse slice of the stock reserved for an order. */
export interface OrderStockReservation {
	warehouseId: string;
	sku: string;
	quantity: number;
}

export interface OrderCustomer {
	customerId?: string;
	name: string;
	/** Normalized Vietnamese mobile (0xxxxxxxxx). */
	phone: string;
	email?: string;
}

export interface OrderAddress {
	province: string;
	district: string;
	ward: string;
	detail: string;
	note?: string;
}

export interface OrderTotals {
	subtotalVnd: number;
	discountVnd: number;
	shippingFeeVnd: number;
	taxVnd: number;
	/** subtotal - discount + shipping + tax, server-computed. */
	grandTotalVnd: number;
	itemCount: number;
}

export interface OrderTimelineEntry {
	id: string;
	type:
		| "created"
		| "status"
		| "payment"
		| "note"
		| "tracking"
		| "return"
		| "cancelled";
	message: string;
	fromStatus?: OrderStatus;
	toStatus?: OrderStatus;
	actorId?: string;
	createdAt: number;
}

export const RETURN_REQUEST_STATUSES = [
	"pending",
	"approved",
	"rejected",
	"received",
	"completed",
] as const;
export type ReturnRequestStatus = (typeof RETURN_REQUEST_STATUSES)[number];

export interface ReturnRequestItem {
	orderItemId: string;
	sku: string;
	quantity: number;
}

export interface ReturnRequest {
	id: string;
	reason: string;
	items: ReturnRequestItem[];
	status: ReturnRequestStatus;
	adminNote?: string;
	createdAt: number;
	updatedAt: number;
}

export interface CommerceOrder {
	id: string;
	tenantId: string;
	/** Human order code, e.g. MER-20261213-000001. Unique per tenant. */
	code: string;
	status: OrderStatus;
	paymentStatus: PaymentStatus;
	paymentMethod: OrderPaymentMethod;
	customer: OrderCustomer;
	address: OrderAddress;
	items: OrderItem[];
	totals: OrderTotals;
	couponCode?: string;
	shippingMethod?: string;
	trackingCode?: string;
	carrier?: string;
	customerNote?: string;
	adminNote?: string;
	cancelReason?: string;
	/** Amount collected so far (from commerce-transactions), integer VND. */
	paidAmountVnd: number;
	/** Amount refunded so far (from commerce-transactions), integer VND. */
	refundedAmountVnd: number;
	/**
	 * Stock reserved in catalog-inventory for this order (only SKUs the
	 * tenant tracks there; untracked SKUs reserve nothing). Released
	 * back on cancel/return; stockReleasedAt marks that release.
	 */
	stockReservations?: OrderStockReservation[];
	stockReleasedAt?: number;
	/** Source cart / checkout session, when placed through checkout. */
	cartId?: string;
	checkoutSessionId?: string;
	idempotencyKey?: string;
	timeline: OrderTimelineEntry[];
	returnRequests: ReturnRequest[];
	createdAt: number;
	updatedAt: number;
	confirmedAt?: number;
	shippedAt?: number;
	deliveredAt?: number;
	cancelledAt?: number;
}

export interface OrderDashboard {
	totalOrders: number;
	ordersToday: number;
	/** Grand total of non-cancelled orders created today (integer VND). */
	revenueTodayVnd: number;
	/** Grand total of non-cancelled orders (integer VND). */
	revenueVnd: number;
	/** Collected minus refunded across all orders (integer VND). */
	collectedVnd: number;
	byStatus: Record<OrderStatus, number>;
	byPaymentStatus: Record<PaymentStatus, number>;
	pendingReturnRequests: number;
}
