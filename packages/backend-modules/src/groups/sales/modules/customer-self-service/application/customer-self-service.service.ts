import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	assertOptionalEmail,
	createCorrelationId,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { OmnichannelService } from "../../../../ecommerce/modules/omnichannel/public";
import { ServicesBookingService } from "../../../../industry/modules/services-booking/public";
import type { Booking } from "../../../../industry/modules/services-booking/public";
import { SupportWarrantyService } from "../../../../operations/modules/support-warranty/public";
import { LogisticsService } from "../../../../supply/modules/logistics-fulfilment/public";
import { B2bSalesService } from "../../b2b-sales/public";
import { CustomerCrmService } from "../../customer-crm/public";
import { PosSalesService } from "../../pos-sales/public";
import type {
	CustomerAccount,
	NotificationChannel,
	NotificationTopic,
	ReturnRequest,
	SelfServiceLoyalty,
	SelfServiceOrder,
	SelfServiceOrderLine,
	SelfServiceOrderSource,
	SelfServiceOrderTracking,
	SelfServiceWarrantyItem,
} from "../domain/customer-self-service";
import type { CustomerSelfServiceStore } from "./customer-self-service-store";

export interface CustomerSelfServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Customer master record, points and tiers are owned by CRM. */
	crm: CustomerCrmService;
	/** Point-of-sale orders are owned by pos-sales. */
	pos: PosSalesService;
	/** Imported channel orders are owned by omnichannel. */
	omni: OmnichannelService;
	/** B2B orders are owned by b2b-sales. */
	b2b: B2bSalesService;
	/** Shipments and tracking are owned by logistics-fulfilment. */
	logistics: LogisticsService;
	/** Serials, claims and the return policy are owned by support-warranty. */
	support: SupportWarrantyService;
	/** Service bookings are owned by services-booking. */
	bookings: ServicesBookingService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface CreateReturnRequestInput {
	source: SelfServiceOrderSource;
	orderId: string;
	lines?: SelfServiceOrderLine[];
	reason: string;
}

export interface CreateSelfServiceBookingInput {
	serviceId: string;
	employeeId: string;
	startsAt: number;
	resourceId?: string;
	notes?: string;
}

const DAY_MS = 86_400_000;

const NOTIFICATION_TOPICS: NotificationTopic[] = [
	"order",
	"promotion",
	"warranty",
	"loyalty",
];
const NOTIFICATION_CHANNELS: NotificationChannel[] = [
	"push",
	"sms",
	"email",
	"zalo",
];

const ORDER_SOURCES: SelfServiceOrderSource[] = ["pos", "omnichannel", "b2b"];

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function assertOrderSource(value: unknown): SelfServiceOrderSource {
	if (
		typeof value !== "string" ||
		!(ORDER_SOURCES as string[]).includes(value)
	) {
		throw new ApiError(
			"INVALID_ORDER_SOURCE",
			`source must be one of ${ORDER_SOURCES.join(", ")}`,
			400,
		);
	}
	return value as SelfServiceOrderSource;
}

/**
 * Customer self-service application service (CSS). Every
 * customer-facing method first resolves the caller's self-service
 * account from the authenticated user id and then scopes all reads
 * and writes to that account's CRM customer id (CSS-01) — there is no
 * code path by which a self-service caller can name another customer.
 * Orders, shipments, loyalty, warranty records and bookings are read
 * through the owning modules' public services; this service never
 * touches another module's store.
 */
export class CustomerSelfServiceService {
	constructor(
		private readonly store: CustomerSelfServiceStore,
		private readonly deps: CustomerSelfServiceDeps,
	) {}

	// ── Accounts (tenant admin side) ────────────────────────────────────

	createAccount(
		tenantId: string,
		input: {
			userId: string;
			customerId: string;
			displayName?: string;
			email?: string;
		},
		options: CallOptions = {},
	): CustomerAccount {
		const userId = assertNonEmptyString(input.userId, "userId");
		const displayName =
			input.displayName === undefined || input.displayName === null
				? undefined
				: assertNonEmptyString(input.displayName, "displayName");
		const email = assertOptionalEmail(input.email, "email");
		// The customer must exist in CRM, its owning module (CSS-01:
		// the self-service identity is unified with the CRM record).
		const customer = this.deps.crm.getCustomer(tenantId, input.customerId);
		const existing = this.store.findAccountByUser(tenantId, userId);
		const beforeAccount = existing
			? this.accountSnapshot(existing)
			: undefined;
		if (existing && existing.active) {
			this.audit(
				tenantId,
				options,
				"customer-self-service.account-created",
				"customer-account",
				existing.id,
				{
					userId,
					customerId: customer.id,
					reasonCode: "CUSTOMER_ACCOUNT_EXISTS",
				},
				beforeAccount,
				"denied",
			);
			throw new ApiError(
				"CUSTOMER_ACCOUNT_EXISTS",
				`User ${userId} already has an active self-service account`,
				409,
				{ accountId: existing.id },
			);
		}
		const now = Date.now();
		const account: CustomerAccount = existing ?? {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			userId,
			customerId: customer.id,
			displayName,
			email,
			notificationPreferences: {},
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		if (existing) {
			// Reactivating a deactivated account rebinds it to the
			// customer named in this request (CSS-08 recovery path).
			account.customerId = customer.id;
			account.displayName = displayName ?? account.displayName;
			account.email = email ?? account.email;
			account.active = true;
			account.updatedAt = now;
			this.store.updateAccount(account);
		} else {
			this.store.insertAccount(account);
		}
		this.audit(
			account.tenantId,
			options,
			"customer-self-service.account-created",
			"customer-account",
			account.id,
			this.accountSnapshot(account),
			beforeAccount,
		);
		return account;
	}

	/** Wallet issuance must reference a real CRM customer (CSS-UP26). */
	assertCustomerExists(tenantId: string, customerId: string): void {
		this.deps.crm.getCustomer(tenantId, customerId);
	}

	listAccounts(
		tenantId: string,
		filter: { customerId?: string; active?: boolean } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CustomerAccount> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listAccounts(tenantId)
			.map((account, index) => ({ account, index }))
			.filter(({ account }) => {
				if (
					filter.customerId !== undefined &&
					account.customerId !== filter.customerId
				)
					return false;
				if (
					filter.active !== undefined &&
					account.active !== filter.active
				)
					return false;
				return true;
			})
			.sort(
				(a, b) =>
					b.account.createdAt - a.account.createdAt ||
					b.index - a.index,
			)
			.map(({ account }) => account);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Deactivation takes effect immediately (CSS-08): a locked account
	 * fails every subsequent self-service call.
	 */
	deactivateAccount(
		tenantId: string,
		accountId: string,
		options: CallOptions = {},
	): CustomerAccount {
		const account = this.store.findAccount(tenantId, accountId);
		if (!account)
			throw new ApiError(
				"CUSTOMER_ACCOUNT_NOT_FOUND",
				"Self-service account not found",
				404,
			);
		const updated: CustomerAccount = {
			...account,
			active: false,
			updatedAt: Date.now(),
		};
		this.store.updateAccount(updated);
		this.audit(
			updated.tenantId,
			options,
			"customer-self-service.account-deactivated",
			"customer-account",
			updated.id,
			this.accountSnapshot(updated),
			this.accountSnapshot(account),
		);
		return updated;
	}

	/**
	 * CSS-07: the customer tunes which channels reach them per topic.
	 * Unknown topics or channels are rejected, so a typo can never
	 * silently mute a channel the customer relies on.
	 */
	setNotificationPreferences(
		tenantId: string,
		userId: string,
		preferences: Partial<Record<NotificationTopic, NotificationChannel[]>>,
		options: CallOptions = {},
	): CustomerAccount {
		const account = this.resolveAccount(tenantId, userId);
		if (
			!preferences ||
			typeof preferences !== "object" ||
			Array.isArray(preferences)
		) {
			throw new ApiError(
				"INVALID_NOTIFICATION_PREFERENCE",
				"preferences must be an object keyed by topic",
				400,
			);
		}
		const normalized: Partial<
			Record<NotificationTopic, NotificationChannel[]>
		> = {};
		for (const [topic, channels] of Object.entries(preferences)) {
			if (!NOTIFICATION_TOPICS.includes(topic as NotificationTopic)) {
				throw new ApiError(
					"INVALID_NOTIFICATION_PREFERENCE",
					`Unknown notification topic: ${topic}`,
					400,
					{ topic },
				);
			}
			if (!Array.isArray(channels)) {
				throw new ApiError(
					"INVALID_NOTIFICATION_PREFERENCE",
					`Channels for topic ${topic} must be an array`,
					400,
					{ topic },
				);
			}
			for (const channel of channels) {
				if (!NOTIFICATION_CHANNELS.includes(channel)) {
					throw new ApiError(
						"INVALID_NOTIFICATION_PREFERENCE",
						`Unknown notification channel: ${channel}`,
						400,
						{ channel },
					);
				}
			}
			normalized[topic as NotificationTopic] = [...new Set(channels)];
		}
		const updated: CustomerAccount = {
			...account,
			notificationPreferences: normalized,
			updatedAt: Date.now(),
		};
		this.store.updateAccount(updated);
		this.audit(
			tenantId,
			options,
			"customer-self-service.notification-preferences-updated",
			"customer-account",
			updated.id,
			this.accountSnapshot(updated),
			this.accountSnapshot(account),
			"allowed",
			options.actorId ?? userId,
		);
		return updated;
	}

	/**
	 * Resolves the self-service account for an authenticated user.
	 * This is the single gate every customer-facing method passes
	 * through: no account (or a deactivated one) means no access.
	 */
	resolveAccount(tenantId: string, userId: string): CustomerAccount {
		const account = this.store.findAccountByUser(
			tenantId,
			assertNonEmptyString(userId, "userId"),
		);
		if (!account) {
			throw new ApiError(
				"CUSTOMER_ACCESS_DENIED",
				"No self-service account is linked to this user",
				403,
			);
		}
		if (!account.active) {
			this.audit(
				tenantId,
				{},
				"customer-self-service.access",
				"customer-account",
				account.id,
				{
					...this.accountSnapshot(account),
					reasonCode: "CUSTOMER_ACCOUNT_INACTIVE",
				},
				this.accountSnapshot(account),
				"denied",
				userId,
			);
			throw new ApiError(
				"CUSTOMER_ACCOUNT_INACTIVE",
				"This self-service account has been deactivated",
				403,
			);
		}
		return account;
	}

	// ── Orders (CSS-03) ─────────────────────────────────────────────────

	/**
	 * Loads one order from its owning module and enforces the
	 * isolation scope: an order of another customer is reported as
	 * not found, so its existence never leaks across the boundary.
	 */
	private getOwnOrderRecord(
		tenantId: string,
		account: CustomerAccount,
		source: SelfServiceOrderSource,
		orderId: string,
	): SelfServiceOrder {
		if (source === "pos") {
			const order = this.deps.pos.getOrder(tenantId, orderId);
			if (order.customerId !== account.customerId) throwOrderNotFound();
			return {
				source,
				id: order.id,
				status: order.status,
				lines: order.lines.map((line) => ({
					sku: line.sku,
					quantity: line.quantity,
					unitPrice: line.unitPrice,
					total: line.lineTotal,
				})),
				total: order.total,
				createdAt: order.createdAt,
			};
		}
		if (source === "omnichannel") {
			const order = this.deps.omni.getOrder(tenantId, orderId);
			if (order.customerId !== account.customerId) throwOrderNotFound();
			return {
				source,
				id: order.id,
				number: order.externalOrderId,
				status: order.status,
				lines: order.lines.map((line) => ({
					sku: line.sku,
					quantity: line.quantity,
					unitPrice: line.unitPrice,
					total: line.total,
				})),
				total: order.total,
				createdAt: order.createdAt,
			};
		}
		const order = this.deps.b2b.getOrder(tenantId, orderId);
		if (order.customerId !== account.customerId) throwOrderNotFound();
		return {
			source,
			id: order.id,
			number: order.number,
			status: order.status,
			lines: order.lines.map((line) => ({
				sku: line.sku,
				quantity: line.quantity,
				unitPrice: line.unitPrice,
				total: line.total,
			})),
			total: order.total,
			createdAt: order.createdAt,
		};
	}

	/**
	 * CSS-03: the customer's unified purchase history — POS,
	 * omnichannel and B2B orders merged into one timeline, all read
	 * through the owning services filtered by the account's customer
	 * id and nothing else.
	 */
	listOwnOrders(
		tenantId: string,
		userId: string,
		filter: { source?: SelfServiceOrderSource } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SelfServiceOrder> {
		const account = this.resolveAccount(tenantId, userId);
		if (filter.source !== undefined) assertOrderSource(filter.source);
		const query = parsePageQuery(pageInput ?? {});
		const orders: SelfServiceOrder[] = [];
		const wants = (source: SelfServiceOrderSource) =>
			filter.source === undefined || filter.source === source;
		if (wants("pos")) {
			const page = this.deps.pos.listOrders(
				tenantId,
				{ customerId: account.customerId },
				{ page: 1, pageSize: 1000 },
			);
			for (const order of page.items) {
				orders.push({
					source: "pos",
					id: order.id,
					status: order.status,
					lines: order.lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
						unitPrice: line.unitPrice,
						total: line.lineTotal,
					})),
					total: order.total,
					createdAt: order.createdAt,
				});
			}
		}
		if (wants("omnichannel")) {
			const page = this.deps.omni.listOrders(
				tenantId,
				{ customerId: account.customerId },
				{ page: 1, pageSize: 1000 },
			);
			for (const order of page.items) {
				orders.push({
					source: "omnichannel",
					id: order.id,
					number: order.externalOrderId,
					status: order.status,
					lines: order.lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
						unitPrice: line.unitPrice,
						total: line.total,
					})),
					total: order.total,
					createdAt: order.createdAt,
				});
			}
		}
		if (wants("b2b")) {
			const page = this.deps.b2b.listOrders(
				tenantId,
				{ customerId: account.customerId },
				{ page: 1, pageSize: 1000 },
			);
			for (const order of page.items) {
				orders.push({
					source: "b2b",
					id: order.id,
					number: order.number,
					status: order.status,
					lines: order.lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
						unitPrice: line.unitPrice,
						total: line.total,
					})),
					total: order.total,
					createdAt: order.createdAt,
				});
			}
		}
		orders.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			orders.slice(start, start + query.pageSize),
			orders.length,
			query,
		);
	}

	getOwnOrder(
		tenantId: string,
		userId: string,
		source: SelfServiceOrderSource,
		orderId: string,
	): SelfServiceOrder {
		const account = this.resolveAccount(tenantId, userId);
		return this.getOwnOrderRecord(
			tenantId,
			account,
			assertOrderSource(source),
			orderId,
		);
	}

	/**
	 * CSS-05: delivery tracking of one own order. Shipments are found
	 * in logistics by their source reference (the order id); the
	 * journey events come from the logistics tracking read.
	 */
	getOwnOrderTracking(
		tenantId: string,
		userId: string,
		source: SelfServiceOrderSource,
		orderId: string,
	): SelfServiceOrderTracking {
		const account = this.resolveAccount(tenantId, userId);
		const order = this.getOwnOrderRecord(
			tenantId,
			account,
			assertOrderSource(source),
			orderId,
		);
		const shipments = this.deps.logistics.listShipments(
			tenantId,
			{ sourceId: order.id },
			{ page: 1, pageSize: 100 },
		);
		const shipment = shipments.items[0];
		if (!shipment) {
			return {
				source: order.source,
				orderId: order.id,
				shipmentId: null,
				events: [],
			};
		}
		const tracking = this.deps.logistics.getTracking(tenantId, shipment.id);
		return {
			source: order.source,
			orderId: order.id,
			shipmentId: tracking.shipment.id,
			shipmentNumber: tracking.shipment.number,
			shipmentStatus: tracking.shipment.status,
			trackingCode: tracking.shipment.trackingCode,
			events: tracking.events.map((event) => ({
				status: event.status,
				occurredAt: event.occurredAt,
				note: event.note,
			})),
		};
	}

	// ── Return requests ─────────────────────────────────────────────────

	/**
	 * Raises a return request against one of the customer's own
	 * orders. The request is validated against the tenant's return
	 * policy window from support-warranty (the same policy the POS
	 * exchange flow reads): a request after the window closes is
	 * rejected with the window end as the reason. The physical return
	 * is NOT executed here — the owning module's return flow does
	 * that; the request is recorded and announced on the backbone via
	 * `selfservice.return-requested`.
	 */
	createReturnRequest(
		tenantId: string,
		userId: string,
		input: CreateReturnRequestInput,
		options: CallOptions = {},
	): ReturnRequest {
		const account = this.resolveAccount(tenantId, userId);
		const source = assertOrderSource(input.source);
		const order = this.getOwnOrderRecord(
			tenantId,
			account,
			source,
			input.orderId,
		);
		const reason = assertNonEmptyString(input.reason, "reason");
		if (input.lines !== undefined && !Array.isArray(input.lines)) {
			throw new ApiError(
				"RETURN_LINE_INVALID",
				"lines must be an array of { sku, quantity }",
				400,
			);
		}
		const requested =
			input.lines ??
			order.lines.map((line) => ({
				sku: line.sku,
				quantity: line.quantity,
			}));
		if (requested.length === 0) {
			throw new ApiError(
				"RETURN_LINE_INVALID",
				"At least one return line is required",
				400,
			);
		}
		const lines: SelfServiceOrderLine[] = requested.map((line) => {
			if (!line || typeof line !== "object") {
				throw new ApiError(
					"RETURN_LINE_INVALID",
					"Each return line must be an object",
					400,
				);
			}
			const sku = assertNonEmptyString(line.sku, "sku").toUpperCase();
			const ordered = order.lines.filter((entry) => entry.sku === sku);
			const orderedQuantity = ordered.reduce(
				(sum, entry) => sum + entry.quantity,
				0,
			);
			if (
				!Number.isInteger(line.quantity) ||
				line.quantity <= 0 ||
				ordered.length === 0 ||
				line.quantity > orderedQuantity
			) {
				throw new ApiError(
					"RETURN_LINE_INVALID",
					`Return line is not part of the order or has an invalid quantity: ${sku}`,
					400,
					{ sku },
				);
			}
			// Prices come from the order itself, never from the client.
			const unitPrice = (ordered[0] as (typeof ordered)[number])
				.unitPrice;
			return {
				sku,
				quantity: line.quantity,
				unitPrice,
				total: unitPrice * line.quantity,
			};
		});
		const policy = this.deps.support.getPolicy(tenantId);
		const windowDays = policy.exchangeWindowDays;
		const windowEndsAt = order.createdAt + windowDays * DAY_MS;
		const now = Date.now();
		if (now > windowEndsAt) {
			this.audit(
				tenantId,
				options,
				"customer-self-service.return-requested",
				"return-request",
				order.id,
				{
					source,
					orderId: order.id,
					lines,
					reason,
					policyWindowDays: windowDays,
					policyWindowEndsAt: windowEndsAt,
					reasonCode: "RETURN_WINDOW_EXPIRED",
				},
				{
					source,
					orderId: order.id,
					status: order.status,
					total: order.total,
				},
				"denied",
				options.actorId ?? userId,
			);
			throw new ApiError(
				"RETURN_WINDOW_EXPIRED",
				`The return window for this order closed on ${new Date(windowEndsAt).toISOString()} (${windowDays} days after purchase)`,
				422,
				{
					orderId: order.id,
					policyWindowDays: windowDays,
					policyWindowEndsAt: windowEndsAt,
				},
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		const request: ReturnRequest = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			customerId: account.customerId,
			accountId: account.id,
			source,
			orderId: order.id,
			lines,
			reason,
			status: "requested",
			policyWindowDays: windowDays,
			policyWindowEndsAt: windowEndsAt,
			correlationId,
			createdAt: now,
		};
		this.store.insertReturnRequest(request);
		if (options.emitSideEffects !== false) {
			this.audit(
				request.tenantId,
				options,
				"customer-self-service.return-requested",
				"return-request",
				request.id,
				{
					source,
					orderId: order.id,
					customerId: account.customerId,
					lines,
					reason,
					status: request.status,
					policyWindowDays: windowDays,
					policyWindowEndsAt: windowEndsAt,
				},
				{
					source,
					orderId: order.id,
					status: order.status,
					total: order.total,
				},
				"allowed",
				options.actorId ?? userId,
				correlationId,
			);
			this.deps.outbox?.append({
				eventId: `selfservice.return-requested:${request.id}`,
				type: "selfservice.return-requested",
				tenantId: request.tenantId,
				correlationId,
				actorId: options.actorId ?? userId,
				payload: {
					returnRequestId: request.id,
					customerId: account.customerId,
					source,
					orderId: order.id,
					lines: lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
					})),
					reason,
				},
			});
		}
		return request;
	}

	listOwnReturnRequests(
		tenantId: string,
		userId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ReturnRequest> {
		const account = this.resolveAccount(tenantId, userId);
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listReturnRequests(tenantId)
			.filter((request) => request.customerId === account.customerId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Loyalty (CSS-02) ────────────────────────────────────────────────

	/**
	 * CSS-02: the customer's loyalty dashboard — points balance and
	 * spendable points from the GAP-06 ledger, tiers and category
	 * discounts from the GAP-05 benefit view, all read from CRM.
	 */
	getOwnLoyalty(tenantId: string, userId: string): SelfServiceLoyalty {
		const account = this.resolveAccount(tenantId, userId);
		const balance = this.deps.crm.getPointsBalance(
			tenantId,
			account.customerId,
		);
		const benefits = this.deps.crm.getCustomerBenefits(
			tenantId,
			account.customerId,
		);
		return {
			customerId: account.customerId,
			pointsBalance: balance.balance,
			pointsSpendable: balance.spendable,
			pointsToVnd: balance.pointsToVnd,
			pointsTier: benefits.pointsTier,
			spendTier: benefits.spendTier,
			effectiveTier: benefits.effectiveTier,
			discountPercentByCategory: benefits.discountPercentByCategory,
		};
	}

	// ── Warranty (CSS-06) ───────────────────────────────────────────────

	/**
	 * CSS-06: warranty lookup. With a serial, the serial is resolved
	 * through support-warranty and only returned when it belongs to
	 * the account's customer — a serial registered to someone else is
	 * reported as not found (isolation). Without a serial, all of the
	 * customer's serials are listed with coverage and claim status.
	 */
	getOwnWarranty(
		tenantId: string,
		userId: string,
		serialValue?: string,
	): SelfServiceWarrantyItem[] {
		const account = this.resolveAccount(tenantId, userId);
		if (serialValue) {
			const lookup = this.deps.support.lookupSerial(
				tenantId,
				serialValue,
			);
			if (lookup.serial.customerId !== account.customerId) {
				throw new ApiError(
					"SERIAL_NOT_FOUND",
					"Serial is not registered for this customer",
					404,
					{ serial: serialValue },
				);
			}
			return [toWarrantyItem(lookup)];
		}
		const serials = this.deps.support.listSerials(
			tenantId,
			{ customerId: account.customerId },
			{ page: 1, pageSize: 1000 },
		);
		return serials.items.map((record) =>
			toWarrantyItem(
				this.deps.support.lookupSerial(tenantId, record.serial),
			),
		);
	}

	// ── Service bookings ────────────────────────────────────────────────

	/**
	 * Books a service appointment for the account's customer through
	 * services-booking (which owns the slot guard and the offering);
	 * the module keeps only the link record.
	 */
	createOwnBooking(
		tenantId: string,
		userId: string,
		input: CreateSelfServiceBookingInput,
		options: CallOptions = {},
	): Booking {
		const account = this.resolveAccount(tenantId, userId);
		let booking: Booking;
		try {
			booking = this.deps.bookings.createBooking(
				tenantId,
				{
					serviceId: input.serviceId,
					employeeId: input.employeeId,
					customerId: account.customerId,
					resourceId: input.resourceId,
					startsAt: input.startsAt,
					notes: input.notes,
				},
				{
					actorId: options.actorId ?? userId,
					correlationId: options.correlationId,
				},
			);
		} catch (error) {
			this.audit(
				tenantId,
				options,
				"customer-self-service.booking-created",
				"booking",
				account.id,
				{
					serviceId: input.serviceId,
					employeeId: input.employeeId,
					startsAt: input.startsAt,
					reasonCode:
						error instanceof ApiError
							? error.code
							: "BOOKING_FAILED",
				},
				this.accountSnapshot(account),
				"denied",
				options.actorId ?? userId,
			);
			throw error;
		}
		this.store.insertBookingLink({
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			customerId: account.customerId,
			accountId: account.id,
			bookingId: booking.id,
			createdAt: Date.now(),
		});
		this.audit(
			tenantId,
			options,
			"customer-self-service.booking-created",
			"booking",
			booking.id,
			{
				serviceId: booking.serviceId,
				employeeId: booking.employeeId,
				customerId: booking.customerId,
				startsAt: booking.startsAt,
				endsAt: booking.endsAt,
				status: booking.status,
				price: booking.price,
			},
			this.accountSnapshot(account),
			"allowed",
			options.actorId ?? userId,
		);
		return booking;
	}

	/** Allowlist snapshot: never the email address itself. */
	private accountSnapshot(account: CustomerAccount) {
		return {
			userId: account.userId,
			customerId: account.customerId,
			displayName: account.displayName,
			hasEmail: Boolean(account.email),
			notificationPreferences: account.notificationPreferences,
			active: account.active,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
		correlationId?: string,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: normalizeTenant(tenantId),
			actorId: actorId ?? options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "customer-self-service",
			result,
			correlationId: correlationId ?? options.correlationId,
			before,
			after,
		});
	}

	listOwnBookings(
		tenantId: string,
		userId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Booking> {
		const account = this.resolveAccount(tenantId, userId);
		return this.deps.bookings.listBookings(
			tenantId,
			{ customerId: account.customerId },
			pageInput,
		);
	}
}

function throwOrderNotFound(): never {
	throw new ApiError("ORDER_NOT_FOUND", "Order not found", 404);
}

function toWarrantyItem(lookup: {
	serial: {
		id: string;
		serial: string;
		sku: string;
		warrantyExpiresAt: number;
	};
	coverage: string;
	claims: { id: string; number: string; status: string; issue: string }[];
}): SelfServiceWarrantyItem {
	return {
		serialId: lookup.serial.id,
		serial: lookup.serial.serial,
		sku: lookup.serial.sku,
		coverage: lookup.coverage,
		warrantyExpiresAt: lookup.serial.warrantyExpiresAt,
		claims: lookup.claims.map((claim) => ({
			id: claim.id,
			number: claim.number,
			status: claim.status,
			issue: claim.issue,
		})),
	};
}
