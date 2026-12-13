import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEnum,
	assertNumber,
	assertPhoneVN,
	assertString,
	assertUrl,
	isValidEmail,
	matchesSearch,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { CommerceCartService } from "../../commerce-cart/application/commerce-cart.service";
import { CommerceOrdersService } from "../../commerce-orders/application/commerce-orders.service";
import type { CommerceOrder } from "../../commerce-orders/domain/commerce-orders";
import { CommerceTransactionsService } from "../../commerce-transactions/application/commerce-transactions.service";
import {
	CHECKOUT_PAYMENT_METHODS,
	CHECKOUT_SESSION_STATUSES,
	DEFAULT_SESSION_TTL_MINUTES,
	computeCheckoutTotals,
} from "../domain/commerce-checkout";
import type {
	CheckoutAddress,
	CheckoutCustomer,
	CheckoutDashboard,
	CheckoutItem,
	CheckoutPaymentMethod,
	CheckoutSession,
	CheckoutSessionStatus,
} from "../domain/commerce-checkout";
import type { CommerceCheckoutStore } from "./commerce-checkout-store";

export interface CommerceCheckoutServiceDeps {
	audit?: AuditStore;
	carts: CommerceCartService;
	orders: CommerceOrdersService;
	transactions: CommerceTransactionsService;
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
}

export interface CheckoutItemInput {
	productId: string;
	variantId?: string;
	sku: string;
	name: string;
	unitPriceVnd: number;
	quantity: number;
	imageUrl?: string;
}

export interface CheckoutDetailsInput {
	customer?: {
		customerId?: string;
		name: string;
		phone: string;
		email?: string;
	};
	address?: CheckoutAddress;
	shippingMethod?: string;
	shippingFeeVnd?: number;
	paymentMethod?: CheckoutPaymentMethod;
	taxVnd?: number;
	/** Overrides the cart coupon preview when explicitly provided. */
	discountVnd?: number;
	couponCode?: string;
	customerNote?: string;
}

export interface CreateSessionInput extends CheckoutDetailsInput {
	/** Checkout from an existing cart (requires its access token). */
	cartId?: string;
	cartAccessToken?: string;
	/** Buy-now lines when there is no cart. */
	items?: CheckoutItemInput[];
	ttlMinutes?: number;
}

export interface PlaceOrderResult {
	session: CheckoutSession;
	order: CommerceOrder;
	/** True when an idempotent replay returned the original order. */
	replayed: boolean;
}

export interface ListSessionsQuery {
	status?: CheckoutSessionStatus;
	search?: string;
}

const MAX_MONEY_VND = 1_000_000_000_000;

function tenantKey(tenantId: string): string {
	if (typeof tenantId !== "string" || tenantId.trim().length === 0) {
		throw new ApiError("VALIDATION_FAILED", "orgId is required", 400, {
			fields: [
				{
					field: "orgId",
					code: "REQUIRED",
					message: "orgId is required",
				},
			],
		});
	}
	return tenantId.trim().toLowerCase();
}

function notFound(): ApiError {
	return new ApiError(
		"CHECKOUT_SESSION_NOT_FOUND",
		"Checkout session not found",
		404,
	);
}

/**
 * Commerce Checkout service: one-step checkout sessions built from a
 * cart or buy-now lines. Totals are always recomputed server-side;
 * placing an order is idempotent per idempotencyKey, creates the
 * order through commerce-orders, opens the first ledger row through
 * commerce-transactions (pending charge, or pending COD collection)
 * and converts the source cart.
 */
export class CommerceCheckoutService {
	constructor(
		private readonly store: CommerceCheckoutStore,
		private readonly deps: CommerceCheckoutServiceDeps,
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private audit(
		session: CheckoutSession,
		action: string,
		options: CallOptions,
		after?: Record<string, unknown>,
	): void {
		this.deps.audit?.append({
			tenantId: session.tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "commerce-checkout-session",
			objectId: session.id,
			correlationId: options.correlationId,
			after,
		});
	}

	private requireSession(
		tenantId: string,
		sessionId: string,
	): CheckoutSession {
		const session = this.store.get(tenantKey(tenantId), sessionId);
		if (!session) throw notFound();
		return this.expireIfStale(session);
	}

	requireOwnedSession(
		tenantId: string,
		sessionId: string,
		accessToken: string | undefined,
	): CheckoutSession {
		const session = this.requireSession(tenantId, sessionId);
		if (!accessToken || accessToken !== session.accessToken) {
			throw notFound();
		}
		return session;
	}

	private expireIfStale(session: CheckoutSession): CheckoutSession {
		if (session.status === "open" && this.now() > session.expiresAt) {
			session.status = "expired";
			session.updatedAt = this.now();
			this.store.update(session);
		}
		return session;
	}

	private refresh(session: CheckoutSession): CheckoutSession {
		for (const item of session.items) {
			item.lineTotalVnd = item.unitPriceVnd * item.quantity;
		}
		session.totals = computeCheckoutTotals(session);
		// Keep the stored discount capped at the subtotal.
		session.discountVnd = session.totals.discountVnd;
		return session;
	}

	private save(session: CheckoutSession): CheckoutSession {
		this.refresh(session);
		session.updatedAt = this.now();
		this.store.update(session);
		return session;
	}

	// ── Session creation / update ──────────────────────────────────────

	createSession(
		tenantId: string,
		input: CreateSessionInput,
		options: CallOptions = {},
	): CheckoutSession {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let items: CheckoutItem[] | undefined;
		let cartId: string | undefined;
		let couponCode: string | undefined;
		let discountVnd: number | undefined;

		if (input?.cartId) {
			const cart = this.deps.carts.requireOwnedCart(
				tenant,
				input.cartId,
				input.cartAccessToken,
			);
			if (cart.status === "converted" || cart.status === "merged") {
				throw new ApiError(
					"CART_NOT_CHECKOUTABLE",
					`Cart is ${cart.status} and cannot be checked out`,
					409,
					{ status: cart.status },
				);
			}
			if (cart.items.length === 0) {
				v.add("cartId", "CART_EMPTY", "Cannot check out an empty cart");
			}
			cartId = cart.id;
			items = cart.items.map((item) => ({
				productId: item.productId,
				variantId: item.variantId,
				sku: item.sku,
				name: item.name,
				unitPriceVnd: item.unitPriceVnd,
				quantity: item.quantity,
				imageUrl: item.imageUrl,
				lineTotalVnd: item.lineTotalVnd,
			}));
			couponCode = cart.couponCode;
			discountVnd = cart.totals.discountVnd;
		} else {
			items = this.parseItems(input?.items, v);
		}

		let ttlMinutes = DEFAULT_SESSION_TTL_MINUTES;
		if (input?.ttlMinutes !== undefined) {
			v.check(() => {
				ttlMinutes = assertNumber(input.ttlMinutes, "ttlMinutes", {
					integer: true,
					min: 1,
					max: 24 * 60,
				});
			});
		}
		v.throwIfInvalid();

		const now = this.now();
		const session: CheckoutSession = {
			id: randomUUID(),
			tenantId: tenant,
			accessToken: randomUUID(),
			status: "open",
			cartId,
			items: items!,
			couponCode,
			shippingFeeVnd: 0,
			taxVnd: 0,
			discountVnd: discountVnd ?? 0,
			totals: computeCheckoutTotals({
				items: items!,
				discountVnd: discountVnd ?? 0,
				shippingFeeVnd: 0,
				taxVnd: 0,
			}),
			expiresAt: now + ttlMinutes * 60_000,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insert(session);
		if (input && this.hasDetails(input)) {
			return this.updateSession(tenant, session.id, input, {
				...options,
				accessToken: session.accessToken,
			});
		}
		this.audit(session, "commerce-checkout.session-created", options, {
			cartId: cartId ?? null,
			grandTotalVnd: session.totals.grandTotalVnd,
		});
		return session;
	}

	private hasDetails(input: CheckoutDetailsInput): boolean {
		return Boolean(
			input.customer ||
			input.address ||
			input.shippingMethod ||
			input.shippingFeeVnd !== undefined ||
			input.paymentMethod ||
			input.taxVnd !== undefined ||
			input.discountVnd !== undefined ||
			input.couponCode ||
			input.customerNote,
		);
	}

	/** One-step update: any subset of customer/address/shipping/payment. */
	updateSession(
		tenantId: string,
		sessionId: string,
		input: CheckoutDetailsInput,
		options: CallOptions & { accessToken?: string } = {},
	): CheckoutSession {
		const session = options.accessToken
			? this.requireOwnedSession(tenantId, sessionId, options.accessToken)
			: this.requireSession(tenantId, sessionId);
		if (session.status !== "open") {
			throw new ApiError(
				"CHECKOUT_SESSION_NOT_OPEN",
				`Checkout session is ${session.status}`,
				409,
				{ status: session.status },
			);
		}
		const v = new FieldValidator();
		if (input?.customer) {
			const customer = this.parseCustomer(input.customer, v);
			if (customer) session.customer = customer;
		}
		if (input?.address) {
			const address = this.parseAddress(input.address, v);
			if (address) session.address = address;
		}
		if (input?.shippingMethod !== undefined) {
			v.check(() => {
				session.shippingMethod = assertString(
					input.shippingMethod,
					"shippingMethod",
					{ maxLength: 128 },
				);
			});
		}
		if (input?.shippingFeeVnd !== undefined) {
			v.check(() => {
				session.shippingFeeVnd = assertNumber(
					input.shippingFeeVnd,
					"shippingFeeVnd",
					{ integer: true, min: 0, max: MAX_MONEY_VND },
				);
			});
		}
		if (input?.taxVnd !== undefined) {
			v.check(() => {
				session.taxVnd = assertNumber(input.taxVnd, "taxVnd", {
					integer: true,
					min: 0,
					max: MAX_MONEY_VND,
				});
			});
		}
		if (input?.discountVnd !== undefined) {
			v.check(() => {
				session.discountVnd = assertNumber(
					input.discountVnd,
					"discountVnd",
					{
						integer: true,
						min: 0,
						max: MAX_MONEY_VND,
					},
				);
			});
		}
		if (input?.couponCode !== undefined) {
			v.check(() => {
				session.couponCode = assertString(
					input.couponCode,
					"couponCode",
					{
						maxLength: 64,
					},
				).toUpperCase();
			});
		}
		if (input?.paymentMethod !== undefined) {
			v.check(() => {
				session.paymentMethod = assertEnum(
					input.paymentMethod,
					"paymentMethod",
					CHECKOUT_PAYMENT_METHODS,
				);
			});
		}
		if (input?.customerNote !== undefined) {
			v.check(() => {
				session.customerNote = assertString(
					input.customerNote,
					"customerNote",
					{ maxLength: 2_000 },
				);
			});
		}
		v.throwIfInvalid();
		return this.save(session);
	}

	getSession(tenantId: string, sessionId: string): CheckoutSession {
		return this.requireSession(tenantId, sessionId);
	}

	cancelSession(
		tenantId: string,
		sessionId: string,
		options: CallOptions & { accessToken?: string } = {},
	): CheckoutSession {
		const session = options.accessToken
			? this.requireOwnedSession(tenantId, sessionId, options.accessToken)
			: this.requireSession(tenantId, sessionId);
		if (session.status === "open") {
			session.status = "cancelled";
			this.save(session);
			this.audit(
				session,
				"commerce-checkout.session-cancelled",
				options,
				{},
			);
		}
		return session;
	}

	// ── Place order (idempotent) ───────────────────────────────────────

	placeOrder(
		tenantId: string,
		sessionId: string,
		input: { idempotencyKey: string } & CheckoutDetailsInput,
		options: CallOptions & { accessToken?: string } = {},
	): PlaceOrderResult {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let idempotencyKey: string | undefined;
		v.check(() => {
			idempotencyKey = assertString(
				input?.idempotencyKey,
				"idempotencyKey",
				{
					maxLength: 128,
				},
			);
		});
		v.throwIfInvalid();

		// Replay: same key anywhere in the tenant returns its order.
		const prior = this.store.findByIdempotencyKey(tenant, idempotencyKey!);
		if (prior?.orderId) {
			return {
				session: prior,
				order: this.deps.orders.getOrder(tenant, prior.orderId),
				replayed: true,
			};
		}

		let session = options.accessToken
			? this.requireOwnedSession(tenant, sessionId, options.accessToken)
			: this.requireSession(tenant, sessionId);
		if (session.status === "placed" && session.orderId) {
			return {
				session,
				order: this.deps.orders.getOrder(tenant, session.orderId),
				replayed: true,
			};
		}
		if (session.status !== "open") {
			throw new ApiError(
				"CHECKOUT_SESSION_NOT_OPEN",
				`Checkout session is ${session.status}`,
				409,
				{ status: session.status },
			);
		}
		if (this.hasDetails(input)) {
			session = this.updateSession(tenant, session.id, input, {
				...options,
				accessToken: session.accessToken,
			});
		}

		const missing = new FieldValidator();
		if (!session.customer) {
			missing.add(
				"customer",
				"REQUIRED",
				"customer is required to place an order",
			);
		}
		if (!session.address) {
			missing.add(
				"address",
				"REQUIRED",
				"address is required to place an order",
			);
		}
		if (!session.paymentMethod) {
			missing.add(
				"paymentMethod",
				"REQUIRED",
				"paymentMethod is required to place an order",
			);
		}
		if (session.items.length === 0) {
			missing.add(
				"items",
				"REQUIRED",
				"items must contain at least one line",
			);
		}
		missing.throwIfInvalid();
		this.refresh(session);

		const order = this.deps.orders.createOrder(
			tenant,
			{
				customer: session.customer!,
				address: session.address!,
				items: session.items.map((item) => ({
					productId: item.productId,
					variantId: item.variantId,
					sku: item.sku,
					name: item.name,
					unitPriceVnd: item.unitPriceVnd,
					quantity: item.quantity,
					imageUrl: item.imageUrl,
				})),
				paymentMethod: session.paymentMethod!,
				shippingMethod: session.shippingMethod,
				shippingFeeVnd: session.shippingFeeVnd,
				taxVnd: session.taxVnd,
				discountVnd: session.discountVnd,
				couponCode: session.couponCode,
				customerNote: session.customerNote,
				cartId: session.cartId,
				checkoutSessionId: session.id,
				idempotencyKey: idempotencyKey!,
			},
			options,
		);

		// Open the first ledger row: COD waits for delivery collection,
		// every other method waits for provider confirmation. A zero
		// grand total (fully discounted) needs no ledger row.
		if (order.totals.grandTotalVnd > 0) {
			this.deps.transactions.record(
				tenant,
				{
					orderId: order.id,
					type:
						session.paymentMethod === "cod"
							? "cod-collection"
							: "charge",
					method: session.paymentMethod!,
					amountVnd: order.totals.grandTotalVnd,
					status: "pending",
					note:
						session.paymentMethod === "cod"
							? "COD collection pending delivery"
							: "Charge pending provider confirmation",
					idempotencyKey: `checkout:${idempotencyKey}`,
				},
				options,
			);
		}

		session.status = "placed";
		session.orderId = order.id;
		session.orderCode = order.code;
		session.idempotencyKey = idempotencyKey;
		session.placedAt = this.now();
		this.save(session);
		if (session.cartId) {
			this.deps.carts.markConverted(
				tenant,
				session.cartId,
				order.id,
				options,
			);
		}
		this.audit(session, "commerce-checkout.order-placed", options, {
			orderId: order.id,
			orderCode: order.code,
			grandTotalVnd: order.totals.grandTotalVnd,
			paymentMethod: session.paymentMethod,
		});
		return { session, order, replayed: false };
	}

	// ── Parsing helpers ────────────────────────────────────────────────

	private parseCustomer(
		input: CheckoutDetailsInput["customer"],
		v: FieldValidator,
	): CheckoutCustomer | undefined {
		if (!input || typeof input !== "object") {
			v.add("customer", "REQUIRED", "customer is required");
			return undefined;
		}
		let name: string | undefined;
		let phone: string | undefined;
		let email: string | undefined;
		let customerId: string | undefined;
		v.check(() => {
			name = assertString(input.name, "customer.name", {
				maxLength: 255,
			});
		});
		v.check(() => {
			phone = assertPhoneVN(input.phone, "customer.phone");
		});
		if (input.email) {
			if (isValidEmail(input.email)) {
				email = input.email.trim().toLowerCase();
			} else {
				v.add(
					"customer.email",
					"INVALID_EMAIL",
					"customer.email is not a valid email format",
				);
			}
		}
		if (input.customerId) {
			v.check(() => {
				customerId = assertString(
					input.customerId,
					"customer.customerId",
					{
						maxLength: 128,
					},
				);
			});
		}
		if (!name || !phone) return undefined;
		return { customerId, name, phone, email };
	}

	private parseAddress(
		input: CheckoutAddress | undefined,
		v: FieldValidator,
	): CheckoutAddress | undefined {
		if (!input || typeof input !== "object") {
			v.add("address", "REQUIRED", "address is required");
			return undefined;
		}
		const fields = ["province", "district", "ward", "detail"] as const;
		const parsed: Partial<CheckoutAddress> = {};
		for (const field of fields) {
			v.check(() => {
				parsed[field] = assertString(input[field], `address.${field}`, {
					maxLength: 255,
				});
			});
		}
		if (input.note) {
			v.check(() => {
				parsed.note = assertString(input.note, "address.note", {
					maxLength: 1_000,
				});
			});
		}
		if (fields.some((field) => !parsed[field])) return undefined;
		return parsed as CheckoutAddress;
	}

	private parseItems(
		input: CheckoutItemInput[] | undefined,
		v: FieldValidator,
	): CheckoutItem[] | undefined {
		if (!Array.isArray(input) || input.length === 0) {
			v.add(
				"items",
				"REQUIRED",
				"items must contain at least one line when no cartId is given",
			);
			return undefined;
		}
		if (input.length > 200) {
			v.add("items", "TOO_MANY_ITEMS", "items at most 200 lines");
			return undefined;
		}
		const items: CheckoutItem[] = [];
		let valid = true;
		input.forEach((raw, index) => {
			const prefix = `items[${index}]`;
			if (!raw || typeof raw !== "object") {
				v.add(prefix, "INVALID_OBJECT", `${prefix} must be an object`);
				valid = false;
				return;
			}
			let productId: string | undefined;
			let variantId: string | undefined;
			let sku: string | undefined;
			let name: string | undefined;
			let unitPriceVnd: number | undefined;
			let quantity: number | undefined;
			let imageUrl: string | undefined;
			v.check(() => {
				productId = assertString(raw.productId, `${prefix}.productId`, {
					maxLength: 128,
				});
			});
			if (raw.variantId) {
				v.check(() => {
					variantId = assertString(
						raw.variantId,
						`${prefix}.variantId`,
						{
							maxLength: 128,
						},
					);
				});
			}
			v.check(() => {
				sku = assertString(raw.sku, `${prefix}.sku`, {
					maxLength: 128,
				});
			});
			v.check(() => {
				name = assertString(raw.name, `${prefix}.name`, {
					maxLength: 500,
				});
			});
			v.check(() => {
				unitPriceVnd = assertNumber(
					raw.unitPriceVnd,
					`${prefix}.unitPriceVnd`,
					{
						integer: true,
						min: 0,
						max: MAX_MONEY_VND,
					},
				);
			});
			v.check(() => {
				quantity = assertNumber(raw.quantity, `${prefix}.quantity`, {
					integer: true,
					min: 1,
					max: 10_000,
				});
			});
			if (raw.imageUrl) {
				v.check(() => {
					imageUrl = assertUrl(raw.imageUrl, `${prefix}.imageUrl`);
				});
			}
			if (
				!productId ||
				!sku ||
				!name ||
				unitPriceVnd === undefined ||
				quantity === undefined
			) {
				valid = false;
				return;
			}
			items.push({
				productId,
				variantId,
				sku,
				name,
				unitPriceVnd,
				quantity,
				imageUrl,
				lineTotalVnd: unitPriceVnd * quantity,
			});
		});
		return valid ? items : undefined;
	}

	// ── Admin reporting ────────────────────────────────────────────────

	listSessions(
		tenantId: string,
		query: ListSessionsQuery = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CheckoutSession> {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let status: CheckoutSessionStatus | undefined;
		if (query.status !== undefined) {
			v.check(() => {
				status = assertEnum(
					query.status,
					"status",
					CHECKOUT_SESSION_STATUSES,
				);
			});
		}
		v.throwIfInvalid();
		const matched = this.store
			.listByTenant(tenant)
			.map((session) => this.expireIfStale(session))
			.filter((session) => !status || session.status === status)
			.filter((session) =>
				matchesSearch(
					query.search?.slice(0, 100),
					session.id,
					session.orderCode,
					session.customer?.name,
					session.customer?.phone,
					...session.items.map((item) => `${item.name} ${item.sku}`),
				),
			)
			.sort((a, b) => b.updatedAt - a.updatedAt);
		const page = parsePageQuery(pageInput ?? {});
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			matched.slice(start, start + page.pageSize),
			matched.length,
			page,
		);
	}

	dashboard(tenantId: string): CheckoutDashboard {
		const sessions = this.store
			.listByTenant(tenantKey(tenantId))
			.map((session) => this.expireIfStale(session));
		const placed = sessions.filter(
			(session) => session.status === "placed",
		);
		return {
			totalSessions: sessions.length,
			openSessions: sessions.filter(
				(session) => session.status === "open",
			).length,
			placedSessions: placed.length,
			expiredSessions: sessions.filter(
				(session) => session.status === "expired",
			).length,
			conversionRate:
				sessions.length === 0
					? 0
					: Math.round((placed.length / sessions.length) * 10_000) /
						10_000,
			placedValueVnd: placed.reduce(
				(sum, session) => sum + session.totals.grandTotalVnd,
				0,
			),
		};
	}
}
