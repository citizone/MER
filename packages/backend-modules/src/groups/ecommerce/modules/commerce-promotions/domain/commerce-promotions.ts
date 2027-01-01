/**
 * Commerce promotions domain (Botble-style coupons, automatic
 * promotions and flash sales).
 *
 * A coupon is redeemed by code at checkout: percent or fixed discount,
 * minimum subtotal, discount cap, total + per-customer usage limits
 * and a validity window. Validation is a pure check; redemption is
 * recorded once per order (idempotent by orderId) and is what moves
 * the usage counters. Automatic promotions apply without a code when
 * the subtotal reaches their threshold (percent/fixed discount or
 * free shipping). A flash sale pins a sale price and a unit limit for
 * one product in a time window; claims are idempotent per order and
 * can never oversell the limit.
 *
 * All money is integer VND. Timestamps are epoch milliseconds;
 * startsAt/endsAt null means unbounded on that side.
 */

export const DISCOUNT_TYPES = ["percent", "fixed"] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const PROMOTION_KINDS = ["percent", "fixed", "free-shipping"] as const;
export type PromotionKind = (typeof PROMOTION_KINDS)[number];

export interface Coupon {
	id: string;
	tenantId: string;
	/** Normalized upper-case, unique per tenant. */
	code: string;
	name: string | null;
	discountType: DiscountType;
	/** Percent (1-100) or fixed VND, per discountType. */
	discountValue: number;
	minSubtotalVnd: number;
	/** Cap for percent discounts; null = uncapped. */
	maxDiscountVnd: number | null;
	usageLimit: number | null;
	perCustomerLimit: number | null;
	usedCount: number;
	startsAt: number | null;
	endsAt: number | null;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

export interface CouponRedemption {
	id: string;
	tenantId: string;
	couponId: string;
	code: string;
	orderId: string;
	customerKey: string;
	subtotalVnd: number;
	discountVnd: number;
	createdAt: number;
}

export interface CouponValidation {
	valid: true;
	couponId: string;
	code: string;
	discountType: DiscountType;
	subtotalVnd: number;
	discountVnd: number;
	totalAfterDiscountVnd: number;
}

export interface CouponRedeemResult {
	redemption: CouponRedemption;
	/** True when this order had already redeemed the coupon. */
	alreadyRedeemed: boolean;
}

export interface CouponUnredeemResult {
	/** Redemptions removed for the order (0 when already un-redeemed). */
	removed: number;
	redemptions: CouponRedemption[];
}

/** CATALOG-FIX-2012 promotion scope: whole order or catalog refs. */
export type PromotionScopeType = "all" | "product" | "category" | "brand" | "variant";
export interface PromotionScope {
	type: PromotionScopeType;
	/** Product ids / category slugs / brand slugs / variant SKUs. */
	refs: string[];
}

export interface Promotion {
	id: string;
	tenantId: string;
	name: string;
	kind: PromotionKind;
	/** Percent (1-100) or fixed VND; 0 for free-shipping. */
	value: number;
	minSubtotalVnd: number;
	maxDiscountVnd: number | null;
	startsAt: number | null;
	endsAt: number | null;
	active: boolean;
	sortOrder: number;
	scope?: PromotionScope;
	createdAt: number;
	updatedAt: number;
}

export interface PromotionEvaluation {
	subtotalVnd: number;
	/** Applicable promotions, best discount first. */
	applicable: Array<{
		promotionId: string;
		name: string;
		kind: PromotionKind;
		discountVnd: number;
		freeShipping: boolean;
	}>;
	/** Largest single discount among applicable promotions. */
	bestDiscountVnd: number;
	freeShipping: boolean;
}

export interface FlashSale {
	id: string;
	tenantId: string;
	productId: string;
	productName: string | null;
	/** Variant SKU the flash sale prices (CATALOG-FIX-2012). */
	variantSku?: string | null;
	salePriceVnd: number;
	originalPriceVnd: number | null;
	quantityLimit: number;
	soldCount: number;
	startsAt: number | null;
	endsAt: number | null;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

export interface FlashSaleClaim {
	id: string;
	tenantId: string;
	flashSaleId: string;
	orderId: string;
	quantity: number;
	unitPriceVnd: number;
	createdAt: number;
}

export interface FlashSaleClaimResult {
	claim: FlashSaleClaim;
	flashSale: FlashSale;
	remainingQuantity: number;
	/** True when this order had already claimed from the flash sale. */
	alreadyClaimed: boolean;
}

export interface PromotionsDashboard {
	coupons: number;
	activeCoupons: number;
	redemptions: number;
	totalDiscountVnd: number;
	promotions: number;
	activePromotions: number;
	flashSales: number;
	activeFlashSales: number;
	flashSaleUnitsRemaining: number;
	/** Active flash sales ending within 24 hours. */
	flashSalesEndingSoon: number;
}
