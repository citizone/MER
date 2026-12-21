/**
 * Customer engagement intelligence (GRW-03 inbox, GRW-09 CDP,
 * GRW-13 social/video commerce).
 *
 * GRW-03: inbound omnichannel messages are classified by intent over
 * the classifier seam; sensitive messages (complaints, discount
 * demands) always require a human, and the tenant automation level
 * decides whether a reply is only suggested, queued as a pending
 * action, or — for low-risk intents at high confidence — auto-sent.
 * Zalo OA is the primary channel for Vietnamese SMEs, but the model
 * is channel-neutral.
 *
 * GRW-09: customer insights are computed from CRM master data plus
 * POS order history (both read through the owning modules' services)
 * with a documented deterministic RFM-style model — recency,
 * frequency and monetary value drive the churn risk and CLV
 * estimates, the segment and the next-best-action. Care actions are
 * always human-approved; the module only computes and flags.
 *
 * GRW-13: products are attached to live/video sessions, the content
 * seam drafts variants, and nothing is published before a human
 * approves the variant. Effectiveness is measured from attributed
 * orders the host reports back, so performance ties to real orders.
 */

export type InboxChannel = "zalo" | "facebook" | "tiktok" | "web";

export type InboxIntent =
	| "price-ask"
	| "order-intent"
	| "complaint"
	| "shipping-ask"
	| "greeting"
	| "other";

export type InboxMessageStatus =
	"drafted" | "queued" | "auto-sent" | "replied" | "ignored";

/** One classified inbound message (GRW-03). */
export interface InboxMessage {
	id: string;
	tenantId: string;
	channel: InboxChannel;
	conversationId: string;
	/** CRM customer id when the sender is known (ID reference only). */
	customerId?: string;
	text: string;
	intent: InboxIntent;
	/** 0..1 classifier confidence (deterministic seam). */
	confidence: number;
	/**
	 * True for complaints and price/discount demands: a human must
	 * approve the reply regardless of the automation level.
	 */
	sensitive: boolean;
	/** Draft reply produced by the content seam. */
	draftReply: string;
	status: InboxMessageStatus;
	/** Pending action carrying the reply, when queued for approval. */
	actionId?: string;
	/** Set when the reply was approved/sent: the final text used. */
	sentReply?: string;
	createdAt: number;
	updatedAt: number;
}

/** Acceptance statistics for AI inbox drafts (GRW-03 acceptance). */
export interface InboxStats {
	tenantId: string;
	total: number;
	byIntent: Record<string, number>;
	byStatus: Record<string, number>;
	autoSent: number;
	/** approved-or-sent / decided, 0 when nothing was decided yet. */
	acceptanceRate: number;
}

export type CustomerSegment =
	"champion" | "loyal" | "new" | "regular" | "at-risk" | "churn-risk";

export type NextBestAction =
	| "upsell-bundle"
	| "care-call"
	| "winback-offer"
	| "onboarding-offer"
	| "cross-sell"
	| "none";

/**
 * One customer's computed insight (GRW-09). The feature snapshot is
 * stored with the score so later backtests can judge the model
 * against what the customer actually did (GRW-NC04).
 */
export interface CustomerInsight {
	id: string;
	tenantId: string;
	customerId: string;
	/** Days since the customer's last completed order (null = never). */
	recencyDays: number | null;
	/** Completed orders inside the analysis window. */
	frequency: number;
	/** Spend inside the analysis window, integer VND. */
	monetary: number;
	/** monetary / frequency (0 when the customer never ordered). */
	averageOrderValue: number;
	/** 0..1 churn risk from the documented RFM model. */
	churnRisk: number;
	/** Estimated 12-month value, integer VND (documented formula). */
	clvEstimate: number;
	segment: CustomerSegment;
	nextBestAction: NextBestAction;
	/** Human-readable factors behind the score. */
	explanation: string[];
	computedAt: number;
}

/**
 * A drafted winback offer for one at-risk customer (GRW-UP26),
 * sized from the customer's CLV estimate and churn risk. It is only
 * ever a draft inside a pending action: nothing is sent to the
 * customer until a human approves that action.
 */
export interface WinbackOffer {
	customerId: string;
	segment: CustomerSegment;
	churnRisk: number;
	clvEstimate: number;
	/** Discount percentage offered, 5..25 by risk/CLV tier. */
	discountPercent: number;
	/** Cap on the discount value, integer VND. */
	maxDiscountAmount: number;
	voucherCode: string;
	channel: "zalo" | "sms" | "email";
	/** Draft message for the approver to review; not sent yet. */
	messageDraft: string;
	/** YYYY-MM-DD the offer stops being valid. */
	expiresAt: string;
	explanation: string[];
}

/** One product attached to a live/video session (GRW-13). */
export interface SocialListing {
	id: string;
	tenantId: string;
	/** Live session or video id in the host module (ID reference). */
	sessionId: string;
	channel: string;
	sku: string;
	title: string;
	createdAt: number;
}

export type SocialVariantStatus = "draft" | "approved" | "published";

/** One AI-drafted content variant for a listing (GRW-13). */
export interface SocialContentVariant {
	id: string;
	tenantId: string;
	listingId: string;
	title: string;
	caption: string;
	status: SocialVariantStatus;
	createdAt: number;
	updatedAt: number;
}

/** One attributed order reported by the host (GRW-13). */
export interface SocialAttribution {
	id: string;
	tenantId: string;
	listingId: string;
	/** POS/omnichannel order id (ID reference only). */
	orderId: string;
	amount: number;
	createdAt: number;
}

/** Per-listing effectiveness roll-up (GRW-13). */
export interface SocialPerformanceRow {
	listingId: string;
	sessionId: string;
	channel: string;
	sku: string;
	attributedOrders: number;
	attributedRevenue: number;
	publishedVariants: number;
}
