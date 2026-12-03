/**
 * Customer domain model (CRM). One customer record per tenant, shared by
 * every sales channel: POS, B2B and omnichannel all reference the same
 * customer id, so purchase history and loyalty points accumulate in one
 * place instead of per channel.
 */

export type CustomerType = "individual" | "business";

export type MembershipTier = "standard" | "silver" | "gold" | "platinum";

/** Loyalty points earned per VND of completed purchases: 1 point / 10,000 VND. */
export const POINTS_PER_VND = 10_000;

export const TIER_THRESHOLDS: Record<MembershipTier, number> = {
    standard: 0,
    silver: 1_000,
    gold: 5_000,
    platinum: 20_000,
};

export function tierForPoints(points: number): MembershipTier {
    if (points >= TIER_THRESHOLDS.platinum) return "platinum";
    if (points >= TIER_THRESHOLDS.gold) return "gold";
    if (points >= TIER_THRESHOLDS.silver) return "silver";
    return "standard";
}

export type CustomerStatus = "active" | "merged";

export interface Customer {
    id: string;
    tenantId: string;
    type: CustomerType;
    name: string;
    phone?: string;
    email?: string;
    /** Required for business customers that need VAT invoices. */
    taxCode?: string;
    address?: string;
    segmentIds: string[];
    loyaltyPoints: number;
    tier: MembershipTier;
    status: CustomerStatus;
    /** Set when this record was merged into another customer. */
    mergedIntoId?: string;
    /** The shared walk-in pseudo customer used for anonymous POS sales. */
    isWalkIn: boolean;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

export interface CustomerSegment {
    id: string;
    tenantId: string;
    name: string;
    description?: string;
    createdAt: number;
}

/**
 * One purchase (or return, with negative amounts) in a customer's
 * history. Written by sales modules through the CRM service — never
 * edited afterwards; corrections are new records.
 */
export interface PurchaseRecord {
    id: string;
    tenantId: string;
    customerId: string;
    /** The sale order id, or the return id for negative records. */
    orderId: string;
    /** VND; negative for returns. */
    total: number;
    /** Points granted (positive) or clawed back (negative). */
    pointsEarned: number;
    occurredAt: number;
    correlationId?: string;
}
