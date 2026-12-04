/**
 * Trade-in domain model (GAP-03): the old-device buy-back that rides
 * along with a new-device sale in electronics retail.
 *
 * A valuation grades the customer's old device (A like-new → D poor),
 * prices it off a human-supplied base price times the grade factor,
 * adds a loyalty-tier bonus on the buy-back price and a subsidy for
 * the target model being bought, and produces one deduction figure:
 *
 *   amountDue = salePrice − (tradeInValue + tierBonus + subsidy)
 *
 * The flow is buy-first-collect-later: a quote is accepted against a
 * sale, and the device itself is collected within a short window
 * (default 3 days), at which point it enters stock as a used unit
 * through the inventory ledger.
 */

export type TradeInConditionGrade = "A" | "B" | "C" | "D";

export const TRADE_IN_CONDITION_GRADES: TradeInConditionGrade[] = [
    "A",
    "B",
    "C",
    "D",
];

/** Default share of the base price paid per condition grade. */
export const DEFAULT_CONDITION_FACTORS: Record<TradeInConditionGrade, number> =
    {
        A: 0.85,
        B: 0.7,
        C: 0.5,
        D: 0.3,
    };

/**
 * Extra percent on the buy-back price by effective CRM membership
 * tier (GAP-05 tiers). Standard and silver get nothing; the bonus is
 * capped per valuation (see DEFAULT_TIER_BONUS_CAP).
 */
export const DEFAULT_TIER_BONUS_PERCENT: Record<string, number> = {
    standard: 0,
    silver: 0,
    gold: 3,
    platinum: 5,
};

/** Cap on the tier bonus, integer VND. */
export const DEFAULT_TIER_BONUS_CAP = 500_000;

/** Days the customer has to hand over the old device after accepting. */
export const DEFAULT_COLLECTION_WINDOW_DAYS = 3;

export type TradeInValuationStatus =
    | "quoted"
    | "accepted"
    | "collected"
    | "expired"
    | "cancelled";

/** Per-tenant trade-in configuration (grade factors + windows). */
export interface TradeInConfig {
    tenantId: string;
    conditionFactors: Record<TradeInConditionGrade, number>;
    tierBonusCap: number;
    collectionWindowDays: number;
    /** Epoch milliseconds. */
    updatedAt: number;
}

/** A subsidy paid on top of the buy-back when the customer buys a
 * target model whose name contains `targetModelPattern`
 * (case-insensitive). */
export interface TradeInSubsidyRule {
    id: string;
    tenantId: string;
    targetModelPattern: string;
    /** Integer VND. */
    subsidyAmount: number;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

export interface TradeInValuation {
    id: string;
    tenantId: string;
    /** CRM customer trading in, when known. */
    customerId?: string;
    deviceModel: string;
    deviceSerial?: string;
    conditionGrade: TradeInConditionGrade;
    /** Grade factor applied, snapshotted from the tenant config. */
    conditionFactor: number;
    /** Appraiser-supplied market base price, integer VND. */
    basePrice: number;
    /** round(basePrice × conditionFactor), integer VND. */
    tradeInValue: number;
    /** Effective CRM tier at valuation time, when a customer is set. */
    tier?: string;
    tierBonusPercent: number;
    /** min(round(tradeInValue × tierBonusPercent%), cap), integer VND. */
    tierBonusAmount: number;
    subsidyRuleId?: string;
    /** Integer VND. */
    subsidyAmount: number;
    /** tradeInValue + tierBonusAmount + subsidyAmount. */
    totalDeduction: number;
    /** The new-device model the subsidy was matched against. */
    targetModel?: string;
    /** Reference of the linked new sale (POS/B2B order), once accepted. */
    orderReference?: string;
    /** Price of the new device, integer VND, when known. */
    salePrice?: number;
    /** max(0, salePrice − totalDeduction) when salePrice is known. */
    amountDue?: number;
    /** SKU the collected device is stocked under (used-goods line). */
    usedSkuCode: string;
    /** Warehouse the device will be collected into, when pre-set. */
    warehouseId?: string;
    status: TradeInValuationStatus;
    /** Epoch milliseconds; collection must happen by this instant. */
    collectionDeadline: number;
    /** Inventory movement id created by collection. */
    collectedMovementId?: string;
    actorId?: string;
    correlationId: string;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}
