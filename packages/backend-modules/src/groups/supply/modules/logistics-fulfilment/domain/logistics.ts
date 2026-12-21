/**
 * Logistics & Fulfilment domain model (LOG-01).
 *
 * One shipment model for every carrier: a shipment references the
 * sale that caused it (a POS or omnichannel order) by id only, picks
 * a carrier + service through a deterministic rate quote over the
 * rate tables, and then follows a standardized journey — the carrier's
 * own status vocabulary is translated once, at the webhook edge, into
 * the statuses below. Money follows the same split as delivery-cod:
 * the shipping fee is quoted before dispatch and settled after, and
 * COD cash is reconciled per carrier against what the delivered
 * shipments say was collected.
 */

export type ShipmentSourceType = "pos-order" | "omni-order" | "manual";

export type ShipmentStatus =
	| "created"
	| "dispatched"
	| "in-transit"
	| "out-for-delivery"
	| "delivered"
	| "failed"
	| "returned"
	| "cancelled";

export interface Carrier {
	id: string;
	tenantId: string;
	/** Short carrier code used in webhook URLs, e.g. "ghn". */
	code: string;
	name: string;
	active: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

export interface CarrierService {
	id: string;
	tenantId: string;
	carrierId: string;
	code: string;
	name: string;
	/** Advertised transit time for the service, hours. */
	estimatedTransitHours: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/**
 * One fee row of a carrier rate table. A row matches a quote request
 * when the zone matches (or the row is the "*" wildcard), the distance
 * falls inside [minDistanceKm, maxDistanceKm] and the parcel weight
 * inside [minWeightGrams, maxWeightGrams]. The fee is deterministic:
 * baseFee + perKmFee * distanceKm + perKgFee * ceil(weightKg), plus
 * bulkySurcharge when the parcel is flagged bulky.
 */
export interface RateTable {
	id: string;
	tenantId: string;
	carrierId: string;
	/** Null = every service of the carrier. */
	serviceId?: string;
	zone: string;
	minDistanceKm: number;
	maxDistanceKm: number;
	minWeightGrams: number;
	maxWeightGrams: number;
	baseFee: number;
	perKmFee: number;
	perKgFee: number;
	bulkySurcharge: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/** SLA promise a carrier makes for a zone (LOG-01 DeliveryPromise). */
export interface DeliveryPromise {
	id: string;
	tenantId: string;
	carrierId: string;
	zone: string;
	/** Promised delivery window, hours from dispatch. */
	minHours: number;
	maxHours: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

export interface ShipmentLine {
	sku: string;
	quantity: number;
}

export interface Shipment {
	id: string;
	tenantId: string;
	/** Human-facing shipment number, e.g. SH-0001. */
	number: string;
	sourceType: ShipmentSourceType;
	/** Id of the POS / omnichannel order, when the shipment has one. */
	sourceId?: string;
	/** Unassigned drafts (created from order events) have no carrier yet. */
	carrierId?: string;
	serviceId?: string;
	/** Source warehouse chosen by the routing rules (LOG-06). */
	warehouseId?: string;
	zone: string;
	distanceKm: number;
	weightGrams: number;
	bulky: boolean;
	lines: ShipmentLine[];
	address: string;
	/** Shipping fee quoted at creation, integer VND. */
	shippingFee: number;
	/** Fee the carrier actually charged, once known, integer VND. */
	actualFee?: number;
	/** Cash to collect on delivery, integer VND (0 = prepaid). */
	codAmount: number;
	status: ShipmentStatus;
	trackingCode?: string;
	labelBatchId?: string;
	exceptionReason?: string;
	dispatchedAt?: number;
	deliveredAt?: number;
	createdAt: number;
	updatedAt: number;
}

export type ShipmentEventSource = "api" | "webhook" | "event" | "system";

/** One entry of a shipment's standardized journey (LOG-05). */
export interface ShipmentEvent {
	id: string;
	tenantId: string;
	shipmentId: string;
	status: ShipmentStatus;
	/** The carrier's own status string, kept for forensics on webhooks. */
	rawStatus?: string;
	note?: string;
	source: ShipmentEventSource;
	/** Carrier-side event id; webhook ingress dedupes on it. */
	externalEventId?: string;
	occurredAt: number;
}

/** A printed batch of shipping labels (LOG-04). */
export interface LabelBatch {
	id: string;
	tenantId: string;
	shipmentIds: string[];
	labels: {
		shipmentId: string;
		trackingCode: string;
		carrierCode?: string;
	}[];
	createdAt: number;
}

export type CodReconciliationStatus = "open" | "resolved";

/**
 * One COD reconciliation act against a carrier (LOG-07):
 * expectedAmount is what the delivered shipments say the carrier
 * collected, remittedAmount what the carrier handed back, and
 * difference (remitted - expected) is what must be explained before
 * the reconciliation can be resolved.
 */
export interface CodReconciliation {
	id: string;
	tenantId: string;
	carrierId: string;
	shipmentIds: string[];
	expectedAmount: number;
	remittedAmount: number;
	difference: number;
	status: CodReconciliationStatus;
	resolutionNote?: string;
	resolvedAt?: number;
	createdAt: number;
}

/**
 * Routing rule for one zone + warehouse pair (LOG-06). Candidates are
 * ordered by distance, then by the configured priority; the first
 * warehouse whose available stock covers the shipment lines wins.
 */
export interface WarehouseRoutingRule {
	id: string;
	tenantId: string;
	zone: string;
	warehouseId: string;
	distanceKm: number;
	/** Lower wins when distances tie. */
	priority: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/** One carrier quote inside a rate-quote response (LOG-03). */
export interface RateQuote {
	carrierId: string;
	carrierCode: string;
	serviceId?: string;
	serviceCode?: string;
	fee: number;
	estimatedTransitHours?: number;
	promiseMinHours?: number;
	promiseMaxHours?: number;
	rateTableId: string;
}
