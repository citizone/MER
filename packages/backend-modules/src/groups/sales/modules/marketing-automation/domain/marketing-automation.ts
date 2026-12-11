/**
 * Marketing automation domain model (MKT) — promotion engine, vouchers
 * and flash sales.
 *
 * This module closes two gaps found against real Vietnamese retail
 * practice (seed-data/GAP-ANALYSIS.md):
 *
 * - GAP-04: POS could only discount by hand, line by line. The promotion
 *   engine evaluates a whole basket against every active campaign rule
 *   (percent / fixed / gift / bundle / payment-method), honouring each
 *   rule's discount cap, the campaign stacking rules and the validity
 *   window, and then applies a voucher on what remains. The evaluation
 *   is a pure function of the basket — POS and omnichannel call it
 *   in-process and stay in charge of the sale itself.
 * - GAP-07: flash sales are campaigns with a clock and a quota. A flash
 *   item carries a campaign price and a fixed number of "suất" (slots);
 *   reserving a slot holds it while the customer checks out, confirming
 *   consumes it, and the moment the last slot is sold the module emits
 *   `mkt.flash-sale-sold-out` so storefronts can flip the badge to
 *   "cháy suất".
 *
 * Money is integer VND everywhere.
 */

export type CampaignType = "promotion" | "flash-sale";

export type CampaignStatus = "draft" | "active" | "paused" | "ended";

export type PromoRuleKind =
	"percent" | "fixed" | "gift" | "bundle" | "payment-method";

export interface PromoRule {
	kind: PromoRuleKind;
	/** Percent off, 0..100 (kinds: percent, bundle, payment-method). */
	percentOff?: number;
	/** Fixed amount off, VND (kinds: fixed, payment-method). */
	fixedOff?: number;
	/** Hard cap for this rule's discount, VND. */
	maxDiscount?: number;
	/** Minimum basket subtotal (VND) for the rule to apply. */
	minSubtotal?: number;
	/** SKUs the rule applies to; empty/undefined means every line. */
	productSkus?: string[];
	/** Gift handed out when the rule matches (kind: gift). */
	giftSku?: string;
	giftQuantity?: number;
	/** All of these SKUs must be in the basket (kind: bundle). */
	bundleSkus?: string[];
	/** Payment method the rule is bound to (kind: payment-method). */
	paymentMethod?: string;
	/** CRM segment the customer must belong to, when set. */
	segmentId?: string;
}

export interface PromoCampaign {
	id: string;
	tenantId: string;
	name: string;
	type: CampaignType;
	/** Sales channels the campaign applies to; empty means all channels. */
	channels: string[];
	status: CampaignStatus;
	/** Epoch milliseconds; both bounds are inclusive. */
	startsAt: number;
	endsAt: number;
	/** Lower evaluates first when campaigns compete for the basket. */
	priority: number;
	/** Whether this campaign may combine with other campaigns. */
	stackable: boolean;
	/**
	 * Campaign budget cap, VND (MKT-PROMO-01): the total discount this
	 * campaign may grant across all sales. Undefined means uncapped.
	 * Evaluation never grants past the remaining budget, and once the
	 * recorded spend reaches the cap the campaign stops granting.
	 */
	budgetCap?: number;
	/** Discount actually granted so far, VND (recorded per sale). */
	budgetSpent: number;
	/** Set when the recorded spend first reached the cap (the stop log). */
	budgetExhaustedAt?: number;
	rules: PromoRule[];
	createdAt: number;
	updatedAt: number;
}

export type VoucherStatus = "active" | "disabled";

export interface Voucher {
	id: string;
	tenantId: string;
	/** Customer-facing code, stored upper-cased; unique per tenant. */
	code: string;
	campaignId?: string;
	discountKind: "percent" | "fixed";
	percentOff?: number;
	fixedOff?: number;
	/** Hard cap for one redemption, VND. */
	maxDiscount?: number;
	/** Minimum basket subtotal (VND) for the voucher to apply. */
	minSubtotal?: number;
	/** Total redemptions allowed across all customers. */
	maxUses: number;
	usedCount: number;
	/** Redemptions allowed for a single customer. */
	perCustomerLimit: number;
	startsAt?: number;
	endsAt?: number;
	status: VoucherStatus;
	createdAt: number;
	updatedAt: number;
}

export interface VoucherRedemption {
	id: string;
	tenantId: string;
	voucherId: string;
	customerId?: string;
	/** Business reference of the sale (order id); unique per voucher. */
	orderReference: string;
	/** Discount actually granted, VND. */
	discount: number;
	redeemedAt: number;
}

export type FlashReservationStatus = "reserved" | "confirmed" | "released";

export interface FlashSaleItem {
	id: string;
	tenantId: string;
	campaignId: string;
	sku: string;
	/** Campaign price per unit, VND (informational for the storefront). */
	campaignPrice: number;
	/** Total number of slots ("suất") in the campaign. */
	quota: number;
	/** Slots currently held by in-flight checkouts. */
	reserved: number;
	/** Slots sold for good. */
	sold: number;
	/** Set once `mkt.flash-sale-sold-out` has been emitted. */
	soldOutNotified: boolean;
	createdAt: number;
	updatedAt: number;
}

export interface FlashReservation {
	id: string;
	tenantId: string;
	itemId: string;
	quantity: number;
	/** Business reference of the checkout holding the slots. */
	orderReference: string;
	status: FlashReservationStatus;
	createdAt: number;
	updatedAt: number;
}

/** One basket line handed to the promotion engine. */
export interface BasketLine {
	sku: string;
	quantity: number;
	/** Unit price before any promotion, VND. */
	unitPrice: number;
}

export interface DiscountLine {
	source: "campaign" | "voucher";
	campaignId?: string;
	voucherId?: string;
	ruleKind: PromoRuleKind | "voucher";
	description: string;
	/** Locale key (mer.system.marketing.*) for `description`; raw rule
	 *  kind travels as descriptionRuleKindKey for client translation. */
	descriptionKey?: string;
	descriptionParams?: Record<string, string | number>;
	descriptionRuleKindKey?: string;
	/** Discount granted by this line, VND. */
	amount: number;
}

export interface GiftLine {
	campaignId: string;
	sku: string;
	quantity: number;
}

/**
 * One recorded grant of a campaign's discount on a finished sale
 * (MKT-PROMO-01). The promotion engine itself stays a pure calculator;
 * the caller records the grant with `recordPromotionUsage` once the
 * sale is final, exactly like voucher redemptions. Idempotent per
 * campaign + order reference.
 */
export interface PromotionUsage {
	id: string;
	tenantId: string;
	campaignId: string;
	/** Business reference of the sale (order id). */
	orderReference: string;
	/** Discount granted by this campaign on that sale, VND. */
	amount: number;
	recordedAt: number;
}

export type CartSessionStatus = "open" | "converted" | "expired";

/**
 * A tracked shopping cart for the abandoned-cart journey
 * (MKT-ABANDON-01). Channels report cart activity; the journey sweep
 * reminds the customer while the cart is open, at most a configured
 * number of times and never twice inside the minimum interval, and a
 * purchase — reported directly or through the order events — converts
 * the cart and stops the journey for good.
 */
export interface CartSession {
	id: string;
	tenantId: string;
	customerId?: string;
	/** Sales channel the cart lives on (web, facebook, shopee, ...). */
	channel: string;
	/** The channel's own cart id, when it has one. */
	externalCartId?: string;
	lines: BasketLine[];
	/** Cart total, VND. */
	total: number;
	status: CartSessionStatus;
	reminderCount: number;
	lastActivityAt: number;
	lastReminderAt?: number;
	convertedOrderReference?: string;
	createdAt: number;
	updatedAt: number;
}

/** One abandoned-cart reminder actually sent (MKT-ABANDON-01 log). */
export interface CartReminder {
	id: string;
	tenantId: string;
	cartId: string;
	customerId?: string;
	channel: string;
	sentAt: number;
}

export interface PromotionEvaluation {
	/** Basket total before promotions, VND. */
	subtotal: number;
	discounts: DiscountLine[];
	gifts: GiftLine[];
	totalDiscount: number;
	/** subtotal - totalDiscount, never negative. */
	payable: number;
}
