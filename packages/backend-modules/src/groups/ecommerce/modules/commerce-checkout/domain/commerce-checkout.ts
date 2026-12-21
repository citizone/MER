/**
 * Commerce Checkout domain (Botble-style one-step checkout): a session
 * snapshots the cart (or buy-now lines) plus customer, address,
 * shipping and payment choices, computes the grand total server-side
 * and places exactly one order per idempotency key. Guest checkout is
 * owned by the session access token. Money is integer VND.
 */

export const CHECKOUT_SESSION_STATUSES = [
	"open",
	"placed",
	"expired",
	"cancelled",
] as const;
export type CheckoutSessionStatus = (typeof CHECKOUT_SESSION_STATUSES)[number];

export const CHECKOUT_PAYMENT_METHODS = [
	"cod",
	"bank-qr",
	"wallet",
	"gateway",
	"card",
	"bank-transfer",
	"cash",
] as const;
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number];

export interface CheckoutItem {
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
}

export interface CheckoutCustomer {
	customerId?: string;
	name: string;
	phone: string;
	email?: string;
}

export interface CheckoutAddress {
	province: string;
	district: string;
	ward: string;
	detail: string;
	note?: string;
}

export interface CheckoutTotals {
	subtotalVnd: number;
	discountVnd: number;
	shippingFeeVnd: number;
	taxVnd: number;
	/** subtotal - discount + shipping + tax, server-computed. */
	grandTotalVnd: number;
	itemCount: number;
}

export interface CheckoutSession {
	id: string;
	tenantId: string;
	/** Bearer token owning the session on public storefront routes. */
	accessToken: string;
	status: CheckoutSessionStatus;
	/** Source cart when the session came from a cart; absent = buy-now. */
	cartId?: string;
	customer?: CheckoutCustomer;
	address?: CheckoutAddress;
	items: CheckoutItem[];
	couponCode?: string;
	shippingMethod?: string;
	shippingFeeVnd: number;
	paymentMethod?: CheckoutPaymentMethod;
	taxVnd: number;
	/** Tax class the tax amount was computed from, when configured. */
	taxClassId?: string;
	discountVnd: number;
	totals: CheckoutTotals;
	customerNote?: string;
	/** Set once the order is placed; replay returns the same order. */
	orderId?: string;
	orderCode?: string;
	idempotencyKey?: string;
	expiresAt: number;
	placedAt?: number;
	createdAt: number;
	updatedAt: number;
}

export interface CheckoutDashboard {
	totalSessions: number;
	openSessions: number;
	placedSessions: number;
	expiredSessions: number;
	/** placed / total, 0..1 rounded to 4 decimals. */
	conversionRate: number;
	/** Grand total of placed sessions (integer VND). */
	placedValueVnd: number;
}

/** Default checkout session lifetime. */
export const DEFAULT_SESSION_TTL_MINUTES = 60;

export function computeCheckoutTotals(session: {
	items: readonly CheckoutItem[];
	discountVnd: number;
	shippingFeeVnd: number;
	taxVnd: number;
}): CheckoutTotals {
	const subtotalVnd = session.items.reduce(
		(sum, item) => sum + item.lineTotalVnd,
		0,
	);
	const discountVnd = Math.min(
		Math.max(0, Math.trunc(session.discountVnd) || 0),
		subtotalVnd,
	);
	return {
		subtotalVnd,
		discountVnd,
		shippingFeeVnd: session.shippingFeeVnd,
		taxVnd: session.taxVnd,
		grandTotalVnd:
			subtotalVnd - discountVnd + session.shippingFeeVnd + session.taxVnd,
		itemCount: session.items.reduce((sum, item) => sum + item.quantity, 0),
	};
}
