import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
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
import type { CommercePromotionsService } from "../../commerce-promotions/application/commerce-promotions.service";
import type { CommerceShippingTaxService } from "../../commerce-shipping-tax/application/commerce-shipping-tax.service";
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
import { applyResolvedPrice } from "../../../shared/commerce-price-authority";
import type { CommercePriceAuthority } from "../../../shared/commerce-price-authority";

export interface CommerceCheckoutServiceDeps {
	audit?: AuditStore;
	carts: CommerceCartService;
	orders: CommerceOrdersService;
	transactions: CommerceTransactionsService;
	/**
	 * Coupon authority. When wired (production module), the discount is
	 * recomputed from the coupon at place-order time and redeemed
	 * exactly once per order; a client-claimed discountVnd without a
	 * coupon is refused.
	 */
	promotions?: CommercePromotionsService;
	/**
	 * Shipping/tax authority. When wired and the tenant has configured
	 * methods/tax classes, the shipping fee must match a live quote and
	 * tax is recomputed from the named tax class.
	 */
	shippingTax?: CommerceShippingTaxService;
	/**
	 * Price authority. When wired (production module), session lines
	 * are repriced from the catalog/storefront at creation and again
	 * at place-order; a line no authority can price (including a cart
	 * line flagged manual) is refused — public checkout never sells
	 * at a client-declared price.
	 */
	priceAuthority?: CommercePriceAuthority;
	/**
	 * Platform P0 admin alert port: a placed (non-replayed) order
	 * notifies the tenant's owner/admin accounts in-app.
	 */
	notify?: {
		notifyAdmins(
			orgId: string,
			input: {
				category: "order";
				severity?: "info" | "success" | "warning" | "critical";
				title: string;
				body: string;
				actionUrl?: string;
				dedupeKey: string;
				metadata?: Record<string, unknown>;
			},
		): { created: number; deduped: number; total: number };
	};
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/**
	 * Internal staff/seed flow only (never set by public controllers):
	 * prices lines from the admin catalogue, including seed/demo rows
	 * that public shoppers must never buy.
	 */
	channel?: "public" | "staff";
}

export interface CheckoutItemInput {
	productId: string;
	variantId?: string;
	sku: string;
	slug?: string;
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
	taxClassId?: string;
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
	/**
	 * In-flight placements serialized per cart (or per session for
	 * buy-now). One process only: multi-instance deployments still
	 * need a DB unique constraint on (tenant, idempotencyKey) /
	 * (tenant, cartId) — see the MER-003-004 report.
	 */
	private readonly inFlight = new Map<string, Promise<PlaceOrderResult>>();

	constructor(
		private readonly store: CommerceCheckoutStore,
		private readonly deps: CommerceCheckoutServiceDeps,
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	/** Safe session snapshot: money/method fields, no customer PII. */
	private sessionSnapshot(
		session: CheckoutSession,
	): Record<string, unknown> {
		return {
			status: session.status,
			cartId: session.cartId ?? null,
			itemCount: session.totals.itemCount,
			shippingMethod: session.shippingMethod ?? null,
			shippingFeeVnd: session.shippingFeeVnd,
			taxVnd: session.taxVnd,
			discountVnd: session.discountVnd,
			couponCode: session.couponCode ?? null,
			paymentMethod: session.paymentMethod ?? null,
			grandTotalVnd: session.totals.grandTotalVnd,
			hasCustomer: session.customer !== undefined,
			hasAddress: session.address !== undefined,
		};
	}

	private audit(
		session: CheckoutSession,
		action: string,
		options: CallOptions,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		this.deps.audit?.append({
			tenantId: session.tenantId,
			actorId: options.actorId ?? "system",
			action,
			module: "commerce-checkout",
			objectType: "commerce-checkout-session",
			objectId: session.id,
			result: "allowed",
			correlationId: options.correlationId,
			before,
			after: after ?? this.sessionSnapshot(session),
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

	/**
	 * Resolve a session for a mutation. Public callers must present
	 * the checkout access token — omitting it is not a staff bypass
	 * (anyone who learned a session id could otherwise update, cancel
	 * or place the order). Only the internal staff/seed channel,
	 * which public controllers never set, acts without the token.
	 */
	private resolveSessionForMutation(
		tenantId: string,
		sessionId: string,
		options: CallOptions & { accessToken?: string },
	): CheckoutSession {
		return options.channel === "staff"
			? this.requireSession(tenantId, sessionId)
			: this.requireOwnedSession(tenantId, sessionId, options.accessToken);
	}

	private expireIfStale(session: CheckoutSession): CheckoutSession {
		if (session.status === "open" && this.now() > session.expiresAt) {
			const before = this.sessionSnapshot(session);
			session.status = "expired";
			session.updatedAt = this.now();
			this.store.update(session);
			this.audit(
				session,
				"commerce-checkout.session-expired",
				{},
				this.sessionSnapshot(session),
				before,
			);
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

	/**
	 * Reprice session lines through the authority. Public checkout:
	 * manual (unverifiable) lines are refused here.
	 */
	private async resolvePrices(
		tenant: string,
		items: CheckoutItem[],
		channel: "public" | "staff" = "public",
	): Promise<void> {
		if (!this.deps.priceAuthority) return;
		for (const item of items) {
			const resolved = await this.deps.priceAuthority.resolveItemPrice(
				tenant,
				item,
				{ allowManual: channel === "staff", channel },
			);
			applyResolvedPrice(item, resolved);
			item.lineTotalVnd = item.unitPriceVnd * item.quantity;
		}
	}

	// ── Session creation / update ──────────────────────────────────────

	async createSession(
		tenantId: string,
		input: CreateSessionInput,
		options: CallOptions = {},
	): Promise<CheckoutSession> {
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
				slug: item.slug,
				name: item.name,
				unitPriceVnd: item.unitPriceVnd,
				quantity: item.quantity,
				imageUrl: item.imageUrl,
				lineTotalVnd: item.lineTotalVnd,
				priceSource: item.priceSource,
				flashSaleId: item.flashSaleId,
			}));
			couponCode = cart.couponCode;
			discountVnd = cart.totals.discountVnd;
		} else {
			items = this.parseItems(input?.items, v);
		}

		let ttlMinutes = getNumberSetting(tenant, "checkout.sessionTtlMinutes", DEFAULT_SESSION_TTL_MINUTES);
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
		// Reprice before the session exists: a forged cart/buy-now price
		// is corrected (or the unverifiable line refused) up front, so
		// the shopper sees the real total before placing the order.
		await this.resolvePrices(tenant, items!, options.channel ?? "public");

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
		this.audit(session, "commerce-checkout.session-created", options, {
			...this.sessionSnapshot(session),
			cartId: cartId ?? null,
			grandTotalVnd: session.totals.grandTotalVnd,
		});
		if (input && this.hasDetails(input)) {
			return this.updateSession(tenant, session.id, input, {
				...options,
				accessToken: session.accessToken,
			});
		}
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
			input.taxClassId !== undefined ||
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
		const session = this.resolveSessionForMutation(tenantId, sessionId, options);
		if (session.status !== "open") {
			throw new ApiError(
				"CHECKOUT_SESSION_NOT_OPEN",
				`Checkout session is ${session.status}`,
				409,
				{ status: session.status },
			);
		}
		const before = this.sessionSnapshot(session);
		// Validation mutates the stored object in place; back it up so a
		// rejected update leaves no partial, unaudited change behind.
		const backup = { ...session };
		try {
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
			if (input?.taxClassId !== undefined) {
				v.check(() => {
					session.taxClassId = assertString(
						input.taxClassId,
						"taxClassId",
						{ maxLength: 128 },
					);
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
		} catch (error) {
			Object.assign(session, backup);
			throw error;
		}
		const saved = this.save(session);
		this.audit(
			saved,
			"commerce-checkout.session-updated",
			options,
			this.sessionSnapshot(saved),
			before,
		);
		return saved;
	}

	getSession(tenantId: string, sessionId: string): CheckoutSession {
		return this.requireSession(tenantId, sessionId);
	}

	cancelSession(
		tenantId: string,
		sessionId: string,
		options: CallOptions & { accessToken?: string } = {},
	): CheckoutSession {
		const session = this.resolveSessionForMutation(tenantId, sessionId, options);
		if (session.status === "open") {
			const before = this.sessionSnapshot(session);
			session.status = "cancelled";
			this.save(session);
			this.audit(
				session,
				"commerce-checkout.session-cancelled",
				options,
				this.sessionSnapshot(session),
				before,
			);
		}
		return session;
	}

	// ── Place order (idempotent) ───────────────────────────────────────

	async placeOrder(
		tenantId: string,
		sessionId: string,
		input: { idempotencyKey: string } & CheckoutDetailsInput,
		options: CallOptions & { accessToken?: string } = {},
	): Promise<PlaceOrderResult> {
		const tenant = tenantKey(tenantId);
		// Serialize placements per cart (buy-now: per session), not
		// per idempotency key: a double-submit that regenerates its
		// key, or two checkout sessions opened from the same cart,
		// must not race the async price re-check into two orders
		// reserving the last unit twice. The queued placement runs
		// after the first settles and then replays (placed session)
		// or is refused (cart already converted) instead of placing
		// a second order. The cart id is peeked only to pick the
		// queue; ownership is still enforced inside placeOrderOnce.
		const cartId = this.store.get(tenant, sessionId)?.cartId;
		const flightKey = cartId
			? `${tenant}:cart:${cartId}`
			: `${tenant}:session:${sessionId}`;
		const prior = this.inFlight.get(flightKey);
		const flight = (async () => {
			if (prior) await prior.catch(() => undefined);
			return this.placeOrderOnce(tenant, sessionId, input, options);
		})().finally(() => {
			if (this.inFlight.get(flightKey) === flight) {
				this.inFlight.delete(flightKey);
			}
		});
		this.inFlight.set(flightKey, flight);
		return flight;
	}

	private async placeOrderOnce(
		tenant: string,
		sessionId: string,
		input: { idempotencyKey: string } & CheckoutDetailsInput,
		options: CallOptions & { accessToken?: string },
	): Promise<PlaceOrderResult> {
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

		// Replay: same key anywhere in the tenant returns its order —
		// but only to the session owner (or staff). The key is
		// client-generated, so knowing/guessing it must not leak
		// another shopper's session and order.
		const prior = this.store.findByIdempotencyKey(tenant, idempotencyKey!);
		if (prior?.orderId) {
			if (
				options.channel !== "staff" &&
				(!options.accessToken || options.accessToken !== prior.accessToken)
			) {
				throw notFound();
			}
			return {
				session: prior,
				order: this.deps.orders.getOrder(tenant, prior.orderId),
				replayed: true,
			};
		}

		let session = this.resolveSessionForMutation(tenant, sessionId, options);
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
		// Final price authority pass at the moment of sale: catalog
		// prices may have moved since the session was created, and a
		// manual/unverifiable line is refused here even if it entered
		// through the cart.
		await this.resolvePrices(
			tenant,
			session.items,
			options.channel ?? "public",
		);
		// Another placement may have completed while prices resolved.
		if (session.status !== "open") {
			if (session.status === "placed" && session.orderId) {
				return {
					session,
					order: this.deps.orders.getOrder(tenant, session.orderId),
					replayed: true,
				};
			}
			throw new ApiError(
				"CHECKOUT_SESSION_NOT_OPEN",
				`Checkout session is ${session.status}`,
				409,
				{ status: session.status },
			);
		}
		this.refresh(session);
		this.assertTotalsIntegrity(tenant, session);
		this.refresh(session);
		// A second session opened from the same cart must not place
		// a duplicate order once the cart has been converted (or
		// merged away) by the first placement.
		if (session.cartId) {
			const cart = this.deps.carts.getCart(tenant, session.cartId);
			if (cart.status === "converted" || cart.status === "merged") {
				throw new ApiError(
					"CART_NOT_CHECKOUTABLE",
					`Cart is ${cart.status} and cannot be checked out`,
					409,
					{ status: cart.status },
				);
			}
		}

		const order = await this.deps.orders.createOrder(
			tenant,
			{
				customer: session.customer!,
				address: session.address!,
				items: session.items.map((item) => ({
					productId: item.productId,
					variantId: item.variantId,
					sku: item.sku,
					slug: item.slug,
					name: item.name,
					unitPriceVnd: item.unitPriceVnd,
					quantity: item.quantity,
					imageUrl: item.imageUrl,
					priceSource: item.priceSource,
					flashSaleId: item.flashSaleId,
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
			{
				actorId: options.actorId,
				correlationId: options.correlationId,
				allowManualPrice: options.channel === "staff",
			},
		);

		// Post-order steps, rolled back as a unit on failure: flash
		// claims first (releasable), then the ledger row, then the
		// coupon last — a ledger failure must never burn the coupon.
		// Cancelling the order releases its stock reservation, flash
		// claims and coupon slot (un-redeem); the pending ledger row
		// is failed explicitly so a cancelled order carries no
		// collectible expectation.
		let ledgerTransactionId: string | undefined;
		try {
			if (this.deps.promotions) {
				const flashQuantities = new Map<string, number>();
				for (const item of order.items) {
					if (item.priceSource === "flash-sale" && item.flashSaleId) {
						flashQuantities.set(
							item.flashSaleId,
							(flashQuantities.get(item.flashSaleId) ?? 0) +
								item.quantity,
						);
					}
				}
				for (const [flashSaleId, quantity] of flashQuantities) {
					this.deps.promotions.claimFlashSale(
						tenant,
						flashSaleId,
						{ orderId: order.id, quantity },
						options,
					);
				}
			}

			// Open the first ledger row: COD waits for delivery collection,
			// every other method waits for provider confirmation. A zero
			// grand total (fully discounted) needs no ledger row.
			if (order.totals.grandTotalVnd > 0) {
				ledgerTransactionId = this.deps.transactions.record(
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
				).id;
			}
			// Consume the coupon exactly once for this order (idempotent
			// per order id, so a retried place-order never double-counts).
			if (this.deps.promotions && session.couponCode) {
				this.deps.promotions.redeemCoupon(
					tenant,
					{
						code: session.couponCode,
						orderId: order.id,
						customerKey:
							session.customer!.customerId ??
							session.customer!.phone,
						subtotalVnd: session.totals.subtotalVnd,
					},
					options,
				);
			}
		} catch (error) {
			// Roll back: cancel releases stock + flash claims + the
			// coupon slot; the pending ledger row is failed and the
			// coupon un-redeemed directly as a belt-and-braces step
			// (both idempotent). The session stays open for retry.
			try {
				this.deps.orders.cancelOrder(
					tenant,
					order.id,
					"Checkout rollback: a post-order step failed",
					options,
				);
			} catch {
				// Surface the original failure, not the rollback's.
			}
			if (ledgerTransactionId) {
				try {
					this.deps.transactions.updateStatus(
						tenant,
						ledgerTransactionId,
						"failed",
						options,
					);
				} catch {
					// Already final / settled: nothing to fail.
				}
			}
			try {
				this.deps.promotions?.unredeemCouponForOrder(
					tenant,
					order.id,
					options,
				);
			} catch {
				// Best effort; the original error is the one to surface.
			}
			throw error;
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
		// Platform P0: alert tenant owner/admins (dedupe by order id;
		// replays return earlier and never re-notify). A notification
		// failure must never fail a placed order.
		try {
			this.deps.notify?.notifyAdmins(tenant, {
				category: "order",
				severity: "success",
				title: "Đơn hàng mới / New order",
				body: `${order.code} — ${session.customer?.name ?? ""} — ${order.totals.grandTotalVnd.toLocaleString("vi-VN")}₫ (${session.paymentMethod ?? ""})`.slice(
					0,
					500,
				),
				actionUrl: "/modules/commerce-orders/orders",
				dedupeKey: `order:${order.id}`,
				metadata: {
					orderId: order.id,
					orderCode: order.code,
					grandTotalVnd: order.totals.grandTotalVnd,
				},
			});
		} catch {
			// In-app alert is best-effort; the order is already placed.
		}
		return { session, order, replayed: false };
	}

	/**
	 * Money integrity at the moment the order is placed: discount,
	 * shipping fee and tax are recomputed from their authorities
	 * (promotions / shipping-tax) instead of trusting the amounts the
	 * public storefront client posted. Tenants that have not configured
	 * shipping methods / tax classes keep the manual amounts (the
	 * pre-configuration behaviour), but once configured, a fee below
	 * the quoted fee for the chosen method, a discount with no coupon,
	 * or tax with no tax class is refused.
	 */
	private assertTotalsIntegrity(
		tenant: string,
		session: CheckoutSession,
	): void {
		const subtotalVnd = session.totals.subtotalVnd;
		if (this.deps.promotions) {
			if (session.couponCode) {
				const validation = this.deps.promotions.validateCoupon(tenant, {
					code: session.couponCode,
					subtotalVnd,
					customerKey:
						session.customer?.customerId ?? session.customer?.phone,
				});
				session.couponCode = validation.code;
				session.discountVnd = validation.discountVnd;
			} else if (session.discountVnd > 0) {
				throw new ApiError(
					"DISCOUNT_REQUIRES_COUPON",
					"A discount requires a valid coupon code",
					422,
					{ discountVnd: session.discountVnd },
				);
			}
		}
		if (this.deps.shippingTax) {
			const activeMethods = this.deps.shippingTax
				.listMethods(tenant)
				.filter((method) => method.active);
			if (activeMethods.length > 0) {
				const quote = this.deps.shippingTax.quoteShipping(tenant, {
					subtotalVnd,
					province: session.address?.province,
				});
				const quoted = quote.options.filter(
					(option) => option.name === session.shippingMethod,
				);
				const minQuotedFee =
					quoted.length > 0
						? Math.min(...quoted.map((option) => option.feeVnd))
						: undefined;
				if (
					minQuotedFee === undefined ||
					session.shippingFeeVnd < minQuotedFee
				) {
					throw new ApiError(
						"SHIPPING_FEE_MISMATCH",
						"Shipping fee does not match the quoted fee for the chosen method",
						422,
						{
							shippingMethod: session.shippingMethod ?? null,
							shippingFeeVnd: session.shippingFeeVnd,
							quotedFeeVnd: minQuotedFee ?? null,
						},
					);
				}
			}
			const taxableVnd = Math.max(0, subtotalVnd - session.discountVnd);
			if (session.taxClassId) {
				session.taxVnd = this.deps.shippingTax.calculateTax(tenant, {
					taxClassId: session.taxClassId,
					amountVnd: taxableVnd,
					province: session.address?.province,
				}).taxVnd;
			} else if (
				session.taxVnd > 0 &&
				this.deps.shippingTax
					.listTaxClasses(tenant)
					.some((taxClass) => taxClass.active)
			) {
				throw new ApiError(
					"TAX_CLASS_REQUIRED",
					"Tax amount requires a tax class to compute from",
					422,
					{ taxVnd: session.taxVnd },
				);
			}
		}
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
			let slug: string | undefined;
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
			if (raw.slug) {
				v.check(() => {
					slug = assertString(raw.slug, `${prefix}.slug`, {
						maxLength: 220,
					});
				});
			}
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
				slug,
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
