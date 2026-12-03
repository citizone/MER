/**
 * Omnichannel domain model (OMNI): external sales channels and the
 * orders imported from them.
 *
 * A channel is a storefront the business does not operate inside MER —
 * its own web store, a generic marketplace, a social shop. MER is the
 * system of record: channel availability is derived live from the
 * inventory ledger minus a per-channel safety buffer, and an imported
 * external order becomes a first-class internal order exactly once,
 * however many times the channel retries the import.
 */

export type ChannelType = "web-storefront" | "marketplace" | "social";

export const CHANNEL_TYPES: ChannelType[] = [
    "web-storefront",
    "marketplace",
    "social",
];

export interface SalesChannel {
    id: string;
    tenantId: string;
    type: ChannelType;
    name: string;
    /** Warehouse whose stock this channel sells from. */
    warehouseId: string;
    /** Units held back from the channel on top of INV reservations. */
    stockBuffer: number;
    active: boolean;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

export interface ImportedOrderLine {
    sku: string;
    quantity: number;
    unitPrice: number;
    vatRate: number;
    subtotal: number;
    vatAmount: number;
    total: number;
}

export interface ImportedOrder {
    id: string;
    tenantId: string;
    channelId: string;
    /** The channel's own order id — unique per (channel, externalOrderId). */
    externalOrderId: string;
    customerId: string;
    warehouseId: string;
    lines: ImportedOrderLine[];
    subtotal: number;
    vatAmount: number;
    total: number;
    status: "imported";
    /** Epoch milliseconds. */
    createdAt: number;
}

/** Live availability of one SKU on one channel. */
export interface ChannelAvailability {
    sku: string;
    onHand: number;
    available: number;
    buffer: number;
    /** max(0, available - buffer): what the channel may still sell. */
    channelAvailable: number;
}
