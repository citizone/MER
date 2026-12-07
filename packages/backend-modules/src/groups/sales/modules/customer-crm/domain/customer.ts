/**
 * Customer domain model (CRM). One customer record per tenant, shared by
 * every sales channel: POS, B2B and omnichannel all reference the same
 * customer id, so purchase history and loyalty points accumulate in one
 * place instead of per channel.
 */

export type CustomerType = "individual" | "business"

export type MembershipTier = "standard" | "silver" | "gold" | "platinum"

/** Loyalty points earned per VND of completed purchases: 1 point / 10,000 VND. */
export const POINTS_PER_VND = 10_000

export const TIER_THRESHOLDS: Record<MembershipTier, number> = {
	standard: 0,
	silver: 1_000,
	gold: 5_000,
	platinum: 20_000,
}

export function tierForPoints(points: number): MembershipTier {
	if (points >= TIER_THRESHOLDS.platinum) return "platinum"
	if (points >= TIER_THRESHOLDS.gold) return "gold"
	if (points >= TIER_THRESHOLDS.silver) return "silver"
	return "standard"
}

const TIER_RANK: Record<MembershipTier, number> = {
	standard: 0,
	silver: 1,
	gold: 2,
	platinum: 3,
}

/** The higher of two tiers (GAP-05 effective-tier rule). */
export function higherTier(
	a: MembershipTier,
	b: MembershipTier,
): MembershipTier {
	return TIER_RANK[a] >= TIER_RANK[b] ? a : b
}

/**
 * GAP-05: cumulative-spend thresholds (VND) over the rolling window of
 * the current + previous calendar year, mirroring the Smember-style
 * model in seed-data. The top tier is "platinum" in this codebase's
 * vocabulary (the retailers call it diamond). Tenants may override the
 * whole table through LoyaltyConfig.
 */
export const SPEND_TIER_THRESHOLDS: Record<MembershipTier, number> = {
	standard: 0,
	silver: 3_000_000,
	gold: 15_000_000,
	platinum: 50_000_000,
}

export function tierForSpend(
	totalSpend: number,
	thresholds: Record<MembershipTier, number> = SPEND_TIER_THRESHOLDS,
): MembershipTier {
	if (totalSpend >= thresholds.platinum) return "platinum"
	if (totalSpend >= thresholds.gold) return "gold"
	if (totalSpend >= thresholds.silver) return "silver"
	return "standard"
}

/**
 * Default per-category discount percentages by tier (GAP-05 automatic
 * benefits). POS / marketing query these through the CRM benefit API;
 * tenants override the table through LoyaltyConfig.
 */
export const DEFAULT_TIER_CATEGORY_DISCOUNTS: Record<
	string,
	Record<MembershipTier, number>
> = {
	default: { standard: 0, silver: 1, gold: 2, platinum: 3 },
	phones: { standard: 0, silver: 2, gold: 3, platinum: 5 },
	accessories: { standard: 0, silver: 5, gold: 10, platinum: 15 },
}

/** Tenant-tunable loyalty parameters (GAP-05/GAP-06). */
export interface LoyaltyConfig {
	spendThresholds?: Record<MembershipTier, number>
	/** VND value of one point when spending points (default 1). */
	pointsToVnd?: number
	/** Months an earned point lot stays spendable (default 12). */
	pointExpiryMonths?: number
	categoryDiscounts?: Record<string, Record<MembershipTier, number>>
}

/** Verified audience segment used by retailer benefit programmes. */
export interface CustomerAudience {
	kind: "student" | "teacher"
	verified: boolean
}

export type CustomerStatus = "active" | "merged"

export interface Customer {
	id: string
	tenantId: string
	type: CustomerType
	name: string
	phone?: string
	email?: string
	/** Required for business customers that need VAT invoices. */
	taxCode?: string
	address?: string
	segmentIds: string[]
	loyaltyPoints: number
	/**
	 * Tier derived from loyalty points (the original mechanism). The
	 * benefit-facing effective tier is the higher of this and spendTier;
	 * see CustomerBenefits and docs/modules/customer-crm.md (GAP-05).
	 */
	tier: MembershipTier
	/** GAP-05: completed-purchase totals (VND) per calendar year. */
	spendCurrentYear: number
	spendPreviousYear: number
	/** Tier derived from spendCurrentYear + spendPreviousYear. */
	spendTier: MembershipTier
	/** ISO date (yyyy-mm-dd); drives birthday-voucher eligibility. */
	birthDate?: string
	/** Student/teacher segment flag with verification state (GAP-05). */
	audience?: CustomerAudience
	status: CustomerStatus
	/** Set when this record was merged into another customer. */
	mergedIntoId?: string
	/** The shared walk-in pseudo customer used for anonymous POS sales. */
	isWalkIn: boolean
	/** Epoch milliseconds. */
	createdAt: number
	updatedAt: number
}

export interface CustomerSegment {
	id: string
	tenantId: string
	name: string
	description?: string
	createdAt: number
}

/**
 * One purchase (or return, with negative amounts) in a customer's
 * history. Written by sales modules through the CRM service — never
 * edited afterwards; corrections are new records.
 */
export interface PurchaseRecord {
	id: string
	tenantId: string
	customerId: string
	/** The sale order id, or the return id for negative records. */
	orderId: string
	/** VND; negative for returns. */
	total: number
	/** Points granted (positive) or clawed back (negative). */
	pointsEarned: number
	occurredAt: number
	correlationId?: string
}

/**
 * GAP-06: one batch of earned points with its own expiry. Spending
 * consumes lots FIFO by earliest expiry, so the balance is always the
 * sum of lot remainings and expiry is a sweep over lots, never a guess.
 */
export interface PointLot {
	id: string
	tenantId: string
	customerId: string
	/** Idempotency reference of the earning event (usually the order id). */
	reference: string
	pointsGranted: number
	pointsRemaining: number
	earnedAt: number
	expiresAt: number
}

export type PointTransactionType = "earn" | "spend" | "expire" | "adjust"

/**
 * GAP-06: one entry in the two-way points ledger. Idempotent by
 * (customerId, type, reference): replaying the same earn/spend/adjust
 * returns the original entry and never moves points twice.
 */
export interface PointTransaction {
	id: string
	tenantId: string
	customerId: string
	type: PointTransactionType
	/** Signed: positive for earn/adjust-up, negative otherwise. */
	points: number
	reference: string
	/** FIFO breakdown for spend/adjust-down/expire entries. */
	lotAllocations?: { lotId: string; points: number }[]
	/** VND value of a spend at the configured pointsToVnd rate. */
	vndValue?: number
	reason?: string
	createdAt: number
	correlationId?: string
}

/** GAP-05: a claimed automatic benefit (e.g. the birthday voucher). */
export interface BenefitClaim {
	id: string
	tenantId: string
	customerId: string
	kind: "birthday-voucher"
	/** Calendar year the claim belongs to (one claim per year). */
	year: number
	status: "issued"
	createdAt: number
}

/**
 * CRM-CLV-01: customer lifetime value, computed deterministically
 * from the purchase history (the same records recordPurchase /
 * recordReturn append — returns are negative records, so the
 * historical value is already net):
 *
 *   historicalValue   = Σ record.total over all purchase records
 *   orderCount        = number of records with total > 0
 *   averageOrderValue = Σ positive totals / orderCount
 *   monthsObserved    = max(1, ceil((lastPurchaseAt − firstPurchaseAt
 *                        in days + 1) / 30))
 *   ordersPerMonth    = orderCount / monthsObserved
 *   retentionFactor   = 1 when the last purchase is ≤ 90 days old,
 *                        0.75 at ≤ 180 days, 0.5 at ≤ 365 days,
 *                        otherwise 0.25
 *   projectedNext12MonthsValue = round(averageOrderValue ×
 *                        ordersPerMonth × 12 × retentionFactor)
 *   clv               = historicalValue + projectedNext12MonthsValue
 *
 * A customer with no purchases has clv 0 and null date fields.
 */
export interface CustomerClv {
	customerId: string
	/** Net lifetime spend (purchases minus returns), VND. */
	historicalValue: number
	/** Gross positive spend (returns excluded), VND. */
	grossValue: number
	orderCount: number
	returnCount: number
	averageOrderValue: number
	firstPurchaseAt: number | null
	lastPurchaseAt: number | null
	monthsObserved: number
	ordersPerMonth: number
	retentionFactor: number
	projectedNext12MonthsValue: number
	/** historicalValue + projectedNext12MonthsValue, VND. */
	clv: number
	/** Epoch milliseconds the value was computed at. */
	computedAt: number
}

export type WinbackChannel = "sms" | "email" | "zalo" | "in-app"

/**
 * CRM-WINBACK-01: a winback campaign targets customers whose last
 * purchase is at least `inactiveDays` old. A hard floor always
 * applies on top of the configured threshold: a customer who bought
 * within the last WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS days is
 * never targeted, whatever the campaign says.
 */
export const WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS = 7

export interface WinbackCampaign {
	id: string
	tenantId: string
	name: string
	/** Days without a purchase before a customer becomes a target. */
	inactiveDays: number
	channel: WinbackChannel
	/** Message template; {name} and {days} placeholders are rendered per customer. */
	messageTemplate: string
	active: boolean
	/** Epoch milliseconds. */
	createdAt: number
	updatedAt: number
}

export type WinbackOutreachStatus = "sent" | "reactivated"

/**
 * One winback message sent to one customer under one campaign. A
 * customer is contacted at most once per campaign until they buy
 * again: when an order event for the customer arrives, every open
 * outreach flips to `reactivated` and the customer leaves the target
 * set (the campaign stops for them).
 */
export interface WinbackOutreach {
	id: string
	tenantId: string
	campaignId: string
	customerId: string
	channel: WinbackChannel
	message: string
	daysSinceLastPurchase: number
	status: WinbackOutreachStatus
	/** Epoch milliseconds. */
	sentAt: number
	/** Set when a later purchase reactivated the customer. */
	reactivatedAt?: number
	correlationId: string
}

/** GAP-05: the benefit view POS and marketing consume at checkout. */
export interface CustomerBenefits {
	customerId: string
	pointsTier: MembershipTier
	spendTier: MembershipTier
	/** The higher of pointsTier and spendTier — benefits price off this. */
	effectiveTier: MembershipTier
	spendCurrentYear: number
	spendPreviousYear: number
	spendTotal: number
	/** Discount percent of the effective tier for every known category. */
	discountPercentByCategory: Record<string, number>
	/** Present when the caller asked about one specific category. */
	discountPercent?: number
	birthdayVoucherEligible: boolean
	birthdayVoucherClaimedThisYear: boolean
	audience?: CustomerAudience
}
