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

/**
 * GAP-08: a pre-order reserves stock ahead of the sale. The customer
 * reserves one SKU at one store (warehouse), optionally paying a
 * deposit; when the INV ledger has enough available stock the units
 * are held through the ledger's own reserve mechanism (reference =
 * the pre-order id), so the hold is visible in the same availability
 * math every other module reads.
 *
 * GAP-11: a pre-order with `store-pickup` fulfilment is the
 * click & collect flow — once the hold is in place the order is
 * ready-for-pickup, and confirming pickup (the customer presents the
 * pickup code) releases the hold and issues the stock exactly once.
 */
export type PreOrderFulfillment = "store-pickup" | "delivery";

export type PreOrderStatus =
	| "pending"
	| "reserved"
	| "ready-for-pickup"
	| "picked-up"
	| "cancelled"
	| "expired";

export interface PreOrder {
	id: string;
	tenantId: string;
	customerId: string;
	/** Warehouse (store) whose stock is held for this pre-order. */
	warehouseId: string;
	/** Channel the pre-order came through, when it came via one. */
	channelId?: string;
	sku: string;
	quantity: number;
	unitPrice: number;
	/** Deposit already taken from the customer (integer VND, >= 0). */
	depositAmount: number;
	fulfillment: PreOrderFulfillment;
	status: PreOrderStatus;
	/** Epoch milliseconds: the stock hold lapses after this instant. */
	holdUntil: number;
	/** Code the customer presents at pickup to prove the order is theirs. */
	pickupCode: string;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
	reservedAt?: number;
	readyAt?: number;
	pickedUpAt?: number;
	cancelledAt?: number;
}

/**
 * OMNI-PRICE-01: the price one channel currently sells one SKU at.
 * Channel prices are channel data, so they live here; the MASTER
 * price they are compared against stays in the catalog module
 * (variant prices) and is only ever read through the
 * MasterPriceLookup seam — never copied into this module.
 */
export interface ChannelPrice {
	id: string;
	tenantId: string;
	channelId: string;
	sku: string;
	/** Integer VND. */
	price: number;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export type PriceSyncMode = "report-only" | "apply-master";

/**
 * OMNI-PRICE-01 policy: `report-only` runs only measure and report
 * drift; `apply-master` runs additionally rewrite every drifted
 * channel price to the master price. A price counts as drifted when
 * it differs from the master price by more than
 * `driftThresholdPercent` percent (0 = any difference counts).
 */
export interface PriceSyncPolicy {
	mode: PriceSyncMode;
	driftThresholdPercent: number;
}

export type PriceDriftStatus =
	"in-sync" | "drifted" | "corrected" | "no-master-price";

/** One compared price of a drift report or a sync run. */
export interface PriceDriftEntry {
	channelId: string;
	sku: string;
	channelPrice: number;
	/** Undefined when the catalog has no master price for the SKU. */
	masterPrice?: number;
	/** |channel − master| / master × 100, when a master price exists. */
	driftPercent?: number;
	status: PriceDriftStatus;
}

/** One executed price-sync run (OMNI-PRICE-01), kept for audit. */
export interface PriceSyncRun {
	id: string;
	tenantId: string;
	policy: PriceSyncPolicy;
	/** Channel the run was scoped to, when it was. */
	channelId?: string;
	checked: number;
	drifted: number;
	corrected: number;
	entries: PriceDriftEntry[];
	correlationId: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/**
 * OMNI-PRICE-01 change log: every channel-price change — manual or
 * by a sync run — is recorded with its before/after values, so a
 * price on a channel can always be traced back to who or what set it.
 */
export interface PriceChangeLogEntry {
	id: string;
	tenantId: string;
	channelId: string;
	sku: string;
	/** Undefined when the price was created by this change. */
	oldPrice?: number;
	newPrice: number;
	source: "manual" | "price-sync";
	/** The sync run that made the change, for source = "price-sync". */
	runId?: string;
	correlationId: string;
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

/** OMNI-UP26: reconciliation outcome of one marketplace fee row. */
export type ChannelFeeStatus = "matched" | "discrepancy" | "unmatched";

/**
 * OMNI-UP26: one row of a marketplace fee/payout statement, matched
 * against the imported order with the same (channelId,
 * externalOrderId). Expected payout = order total - feeAmount;
 * discrepancyAmount = payoutAmount - expectedPayout.
 */
export interface ChannelFeeStatement {
	id: string;
	tenantId: string;
	channelId: string;
	externalOrderId: string;
	/** Imported order matched by externalOrderId, when found. */
	orderId?: string;
	orderTotal?: number;
	feeAmount: number;
	payoutAmount: number;
	expectedPayout?: number;
	discrepancyAmount?: number;
	status: ChannelFeeStatus;
	importedAt: number;
}

/** OMNI-UP26: aggregate fee reconciliation report. */
export interface ChannelFeeReport {
	channelId?: string;
	statementCount: number;
	matchedCount: number;
	discrepancyCount: number;
	unmatchedCount: number;
	totalFees: number;
	totalPayout: number;
	totalExpectedPayout: number;
	/** Sum of signed discrepancyAmount over matched/discrepancy rows. */
	totalDiscrepancy: number;
	/** Sum of |discrepancyAmount| — the amount needing follow-up. */
	totalAbsoluteDiscrepancy: number;
}
