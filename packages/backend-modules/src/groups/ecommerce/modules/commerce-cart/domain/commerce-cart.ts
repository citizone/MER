/**
 * Commerce Cart domain (Botble-style storefront cart): a guest cart is
 * held by an opaque token, a customer cart by customerId; both carry
 * price/name snapshots per line so the storefront renders exactly what
 * the shopper saw. Totals are always recomputed server-side from the
 * lines — client-sent totals are never trusted. Money is integer VND.
 */

export const CART_STATUSES = [
	"active",
	"abandoned",
	"converted",
	"merged",
	"expired",
] as const;
export type CartStatus = (typeof CART_STATUSES)[number];

export interface CartItem {
	id: string;
	productId: string;
	variantId?: string;
	sku: string;
	/** Public permalink slug snapshot (storefront link); display only. */
	slug?: string;
	/** Display-name snapshot at add-to-cart time. */
	name: string;
	/** Integer VND snapshot of the unit price (server-resolved). */
	unitPriceVnd: number;
	/**
	 * Where the price came from: catalog/storefront/flash-sale are
	 * server authorities; "manual" is a client-declared price no
	 * authority could verify (flagged here, refused at public
	 * checkout). Absent on lines created before price authority.
	 */
	priceSource?: "catalog" | "storefront" | "flash-sale" | "manual";
	/** Flash sale the price was taken from, when priceSource is flash-sale. */
	flashSaleId?: string;
	quantity: number;
	imageUrl?: string;
	/** unitPriceVnd * quantity, recomputed on every change. */
	lineTotalVnd: number;
	addedAt: number;
	updatedAt: number;
}

export interface CartTotals {
	/** Sum of line totals before discount (integer VND). */
	subtotalVnd: number;
	/** Coupon discount preview, never above the subtotal. */
	discountVnd: number;
	/** subtotalVnd - discountVnd. */
	totalVnd: number;
	/** Total units across lines. */
	itemCount: number;
	lineCount: number;
}

export interface Cart {
	id: string;
	tenantId: string;
	/** Set for a signed-in customer cart; absent for guest carts. */
	customerId?: string;
	/**
	 * Opaque bearer token proving ownership of the cart on public
	 * storefront routes (guest and customer carts alike). Rotated into
	 * `recoveryToken` when the cart is marked abandoned.
	 */
	accessToken: string;
	status: CartStatus;
	items: CartItem[];
	couponCode?: string;
	/** Discount preview (integer VND) resolved when the coupon applied. */
	couponDiscountVnd: number;
	totals: CartTotals;
	/** Epoch ms of the last shopper activity; drives abandonment. */
	lastActivityAt: number;
	abandonedAt?: number;
	/** Token a recovery link (email/Zalo) uses to restore the cart. */
	recoveryToken?: string;
	recoveredAt?: number;
	/** Order created from this cart, once converted at checkout. */
	convertedOrderId?: string;
	mergedIntoCartId?: string;
	createdAt: number;
	updatedAt: number;
}

export interface CartDashboard {
	totalCarts: number;
	activeCarts: number;
	abandonedCarts: number;
	convertedCarts: number;
	guestCarts: number;
	customerCarts: number;
	/** Mean totalVnd over carts that hold at least one item. */
	averageCartValueVnd: number;
	/** Sum of totalVnd over active + abandoned carts. */
	openCartValueVnd: number;
}

/** Default idle window before an active cart counts as abandoned. */
export const DEFAULT_ABANDON_AFTER_HOURS = 24;
/** Hard ceilings so one cart cannot grow unboundedly. */
export const CART_LIMITS = {
	maxLines: 200,
	maxQuantityPerLine: 10_000,
	maxUnitPriceVnd: 1_000_000_000_000,
} as const;

export function computeCartTotals(
	items: readonly CartItem[],
	couponDiscountVnd: number,
): CartTotals {
	const subtotalVnd = items.reduce((sum, item) => sum + item.lineTotalVnd, 0);
	const discountVnd = Math.min(
		Math.max(0, Math.trunc(couponDiscountVnd) || 0),
		subtotalVnd,
	);
	return {
		subtotalVnd,
		discountVnd,
		totalVnd: subtotalVnd - discountVnd,
		itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
		lineCount: items.length,
	};
}
