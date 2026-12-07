/**
 * Customer self-service domain model (CSS): the restricted surface a
 * retail customer uses to look at their own relationship with one
 * tenant — orders from every sales channel, delivery tracking,
 * loyalty, warranty and service bookings.
 *
 * Isolation is the core invariant of this module (CSS-01/CSS-09),
 * mirroring the supplier portal: a self-service account links exactly
 * one login user to exactly one CRM customer record, and every read or
 * write is scoped by that link — a customer can only ever see their
 * own orders, returns, warranty records and bookings. Business records
 * stay with their owning modules: orders belong to pos-sales /
 * omnichannel / b2b-sales, shipments to logistics-fulfilment, points
 * and tiers to customer-crm, serials and claims to support-warranty,
 * bookings to services-booking. This module keeps only the artefacts
 * created through it (accounts, return requests, booking links) and
 * read views assembled from the owning services.
 */

/** Channels a customer can be reached on (CSS-07). */
export type NotificationChannel = "push" | "sms" | "email" | "zalo";

/** Topics a customer can tune notification channels for (CSS-07). */
export type NotificationTopic = "order" | "promotion" | "warranty" | "loyalty";

export interface CustomerAccount {
	id: string;
	tenantId: string;
	/** Login user id (user-accounts) this self-service account belongs to. */
	userId: string;
	/** CRM customer id — the isolation scope of the account. */
	customerId: string;
	displayName?: string;
	email?: string;
	/**
	 * Per-topic channel choices (CSS-07); an absent topic means the
	 * tenant default (all channels) applies.
	 */
	notificationPreferences: Partial<
		Record<NotificationTopic, NotificationChannel[]>
	>;
	active: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	updatedAt: number;
}

/** The sales channel module that owns an order. */
export type SelfServiceOrderSource = "pos" | "omnichannel" | "b2b";

export interface SelfServiceOrderLine {
	sku: string;
	quantity: number;
	unitPrice: number;
	total: number;
}

/**
 * One order of the customer, normalised across the three sales
 * modules (CSS-03). `id` is the owning module's order id and `source`
 * says which module that is — the pair (source, id) is the order's
 * identity on this surface.
 */
export interface SelfServiceOrder {
	source: SelfServiceOrderSource;
	id: string;
	/** Human-facing order number, when the owning module assigns one. */
	number?: string;
	status: string;
	lines: SelfServiceOrderLine[];
	total: number;
	/** Epoch milliseconds. */
	createdAt: number;
}

/** Delivery tracking of one own order, read from logistics (CSS-05). */
export interface SelfServiceOrderTracking {
	source: SelfServiceOrderSource;
	orderId: string;
	/** Null when no shipment exists for the order yet. */
	shipmentId: string | null;
	shipmentNumber?: string;
	shipmentStatus?: string;
	trackingCode?: string;
	events: {
		status: string;
		/** Epoch milliseconds. */
		occurredAt: number;
		note?: string;
	}[];
}

export type ReturnRequestStatus = "requested" | "cancelled";

/**
 * A return request raised by the customer against one of their own
 * orders (CSS-06 companion flow). The request is validated against the
 * tenant's exchange/return policy window (support-warranty policy) at
 * creation; the physical return itself is executed by the owning
 * sales module's existing return flow — this module never rebuilds it,
 * it only records the customer's request and emits
 * `selfservice.return-requested` for the store team to pick up.
 */
export interface ReturnRequest {
	id: string;
	tenantId: string;
	customerId: string;
	accountId: string;
	source: SelfServiceOrderSource;
	orderId: string;
	lines: SelfServiceOrderLine[];
	reason: string;
	status: ReturnRequestStatus;
	/** Policy window (days) the request was validated against. */
	policyWindowDays: number;
	/** Epoch milliseconds: the last instant the policy allowed a return. */
	policyWindowEndsAt: number;
	correlationId: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/**
 * Link between a self-service account and a booking created for the
 * customer in services-booking (the booking itself stays there).
 */
export interface ServiceBookingLink {
	id: string;
	tenantId: string;
	customerId: string;
	accountId: string;
	bookingId: string;
	/** Epoch milliseconds. */
	createdAt: number;
}

/** Loyalty view of the customer, read from customer-crm (CSS-02). */
export interface SelfServiceLoyalty {
	customerId: string;
	/** Total points balance (sum of lot remainings). */
	pointsBalance: number;
	/** Points spendable right now (not expired). */
	pointsSpendable: number;
	/** VND value of one point at the tenant's configured rate. */
	pointsToVnd: number;
	pointsTier: string;
	spendTier: string;
	/** The tier benefits are priced off (higher of points / spend tier). */
	effectiveTier: string;
	discountPercentByCategory: Record<string, number>;
}

/** One warranty record of the customer, read from support-warranty (CSS-06). */
export interface SelfServiceWarrantyItem {
	serialId: string;
	serial: string;
	sku: string;
	/** in-warranty | expired | exchanged | retired */
	coverage: string;
	/** Epoch milliseconds. */
	warrantyExpiresAt: number;
	claims: {
		id: string;
		number: string;
		status: string;
		issue: string;
	}[];
}
