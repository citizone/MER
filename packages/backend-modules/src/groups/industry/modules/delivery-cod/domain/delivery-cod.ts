/**
 * Delivery & COD domain model (LOG).
 *
 * A delivery is the last mile of a sale that already exists: it
 * references a POS, B2B or omnichannel order by id and owns only the
 * transport state — assignment, pickup, transit, and the proof of
 * delivery. When the order is cash-on-delivery, the module also owns
 * the money trail: how much the shipper collected, how much they have
 * remitted back, and the difference the reconciliation must explain.
 */

export type DeliverySourceType = "pos-order" | "b2b-order" | "omni-order";

export type DeliveryStatus =
    "created" | "picked" | "in-transit" | "delivered" | "failed" | "returned";

export type CodStatus = "none" | "pending" | "collected" | "remitted";

export interface DeliveryProof {
    receiverName: string;
    /** Epoch milliseconds the goods were handed over. */
    receivedAt: number;
    note?: string;
}

export interface Delivery {
    id: string;
    tenantId: string;
    /** Human-facing delivery number, e.g. DL-0001. */
    number: string;
    sourceType: DeliverySourceType;
    /** Id of the POS / B2B / omnichannel order being delivered. */
    sourceId: string;
    /** HRM employee delivering, for in-house shippers. */
    shipperId?: string;
    /** External partner name, for outsourced delivery. */
    shipperName?: string;
    address: string;
    /** Shipping fee charged, integer VND. */
    shippingFee: number;
    /** Cash to collect from the receiver, integer VND (0 = prepaid). */
    codAmount: number;
    status: DeliveryStatus;
    codStatus: CodStatus;
    pickedAt?: number;
    deliveredAt?: number;
    proof?: DeliveryProof;
    failureReason?: string;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

/**
 * One reconciliation act: a shipper hands back the COD cash for a set
 * of delivered orders. `difference` is remitted minus expected —
 * zero is a clean reconciliation.
 */
export interface CodRemittance {
    id: string;
    tenantId: string;
    shipperId?: string;
    shipperName?: string;
    deliveryIds: string[];
    expectedAmount: number;
    remittedAmount: number;
    difference: number;
    createdAt: number;
}

export interface CodSummary {
    shipperId?: string;
    shipperName?: string;
    /** COD cash collected from receivers and not yet reversed. */
    collected: number;
    /** Portion of the collected cash already remitted back. */
    remitted: number;
    /** collected - remitted: cash still in the shipper's hands. */
    outstanding: number;
    deliveryCount: number;
}
