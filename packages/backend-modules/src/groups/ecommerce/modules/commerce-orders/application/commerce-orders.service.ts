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
import {
	ORDER_PAYMENT_METHODS,
	ORDER_STATUSES,
	ORDER_TRANSITIONS,
	PAYMENT_STATUSES,
	RETURN_REQUEST_STATUSES,
} from "../domain/commerce-orders";
import type {
	CommerceOrder,
	OrderAddress,
	OrderCustomer,
	OrderDashboard,
	OrderItem,
	OrderPaymentMethod,
	OrderStatus,
	OrderTimelineEntry,
	PaymentStatus,
	ReturnRequest,
	ReturnRequestStatus,
} from "../domain/commerce-orders";
import type { CommerceOrdersStore } from "./commerce-orders-store";
import { applyResolvedPrice } from "../../../shared/commerce-price-authority";
import type { CommercePriceAuthority } from "../../../shared/commerce-price-authority";

/**
 * Stock slice of catalog-inventory: reserve on order creation,
 * release on cancel/return. Only SKUs the tenant tracks there (a
 * balance record exists) are reserved; untracked SKUs sell without a
 * reservation, mirroring the shipping/tax authority pattern where
 * unconfigured tenants keep the manual behaviour.
 */
export interface OrderStockPort {
	listBalances(
		tenantId: string,
		filter: { sku?: string },
		pageInput?: { page?: unknown; pageSize?: unknown },
	): {
		items: Array<{ warehouseId: string; sku: string; available: number }>;
		total: number;
	};
	reserveStock(
		tenantId: string,
		input: {
			warehouseId: string;
			sku: string;
			quantity: number;
			referenceType?: string;
			referenceId?: string;
			reason?: string;
			actorId?: string;
		},
	): unknown;
	releaseStock(
		tenantId: string,
		input: {
			warehouseId: string;
			sku: string;
			quantity: number;
			referenceType?: string;
			referenceId?: string;
			reason?: string;
			actorId?: string;
		},
	): unknown;
}

/** Flash-sale claim + coupon release slice (CommercePromotionsService). */
export interface OrderFlashSalePort {
	releaseFlashSaleClaim(
		tenantId: string,
		flashSaleId: string,
		input: { orderId: string },
		options?: { actorId?: string },
	): unknown;
	/** Coupon un-redeem on cancel/return; idempotent per order. */
	unredeemCouponForOrder?(
		tenantId: string,
		orderId: string,
		options?: { actorId?: string },
	): unknown;
}

/** Combo definition slice (catalog ManageProducts.resolveComboBySku). */
export interface OrderComboCatalogPort {
	resolveComboBySku(
		tenantId: string,
		sku: string,
	): Promise<
		| {
				comboSpec: {
					components: Array<{ sku: string; quantity: number }>;
				};
				active: boolean;
		  }
		| undefined
	>;
}

export interface CommerceOrdersServiceDeps {
	audit?: AuditStore;
	/**
	 * Price authority. When wired (production module), every line is
	 * repriced from the catalog/storefront record; a client-claimed
	 * unitPriceVnd for a known product never survives. Unknown lines
	 * are refused unless the caller is a staff flow passing
	 * allowManualPrice (admin/manual orders).
	 */
	priceAuthority?: CommercePriceAuthority;
	/** Catalog-inventory stock reservation (see OrderStockPort). */
	inventory?: OrderStockPort;
	/** Releases flash-sale claims + coupon when an order is cancelled. */
	promotions?: OrderFlashSalePort;
	/**
	 * Combo definitions: a combo line reserves its components, not
	 * the combo SKU (which holds no stock), mirroring POS checkout.
	 */
	comboCatalog?: OrderComboCatalogPort;
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/**
	 * Staff/manual order flow: lines no price authority can price keep
	 * their declared price, flagged priceSource "manual". Public
	 * checkout never sets this.
	 */
	allowManualPrice?: boolean;
}

export interface CreateOrderItemInput {
	productId: string;
	variantId?: string;
	sku: string;
	slug?: string;
	name: string;
	unitPriceVnd: number;
	quantity: number;
	imageUrl?: string;
	/**
	 * Internal carry-through from checkout's resolved lines. Ignored
	 * when parsing raw input: the price authority re-decides both
	 * fields on every order, so a client cannot forge them.
	 */
	priceSource?: "catalog" | "storefront" | "flash-sale" | "manual";
	flashSaleId?: string;
}

export interface CreateOrderInput {
	customer: {
		customerId?: string;
		name: string;
		phone: string;
		email?: string;
	};
	address: OrderAddress;
	items: CreateOrderItemInput[];
	paymentMethod: OrderPaymentMethod;
	shippingMethod?: string;
	shippingFeeVnd?: number;
	taxVnd?: number;
	discountVnd?: number;
	couponCode?: string;
	customerNote?: string;
	cartId?: string;
	checkoutSessionId?: string;
	idempotencyKey?: string;
}

export interface ListOrdersQuery {
	status?: OrderStatus;
	paymentStatus?: PaymentStatus;
	paymentMethod?: OrderPaymentMethod;
	customerId?: string;
	phone?: string;
	search?: string;
	fromMs?: number;
	toMs?: number;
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
	return new ApiError("ORDER_NOT_FOUND", "Order not found", 404);
}

function parseMoney(
	v: FieldValidator,
	value: unknown,
	field: string,
): number | undefined {
	let parsed: number | undefined;
	v.check(() => {
		parsed = assertNumber(value ?? 0, field, {
			integer: true,
			min: 0,
			max: MAX_MONEY_VND,
		});
	});
	return parsed;
}

/**
 * Commerce Orders service: creates orders from validated snapshots
 * (checkout is the usual caller), guards the fulfilment lifecycle,
 * keeps the timeline, tracking, notes and return requests, and
 * reports the admin dashboard. Payment status is driven by
 * commerce-transactions through applyPaymentTotals.
 */
export class CommerceOrdersService {
	/** In-flight creations by tenant+idempotencyKey (async price checks). */
	private readonly inFlight = new Map<string, Promise<CommerceOrder>>();

	constructor(
		private readonly store: CommerceOrdersStore,
		private readonly deps: CommerceOrdersServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private audit(
		order: CommerceOrder,
		action: string,
		options: CallOptions,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		this.deps.audit?.append({
			tenantId: order.tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "commerce-order",
			objectId: order.id,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private timeline(
		order: CommerceOrder,
		entry: Omit<OrderTimelineEntry, "id" | "createdAt">,
	): void {
		order.timeline.push({
			...entry,
			id: randomUUID(),
			createdAt: this.now(),
		});
	}

	private requireOrder(tenantId: string, orderId: string): CommerceOrder {
		const order = this.store.get(tenantKey(tenantId), orderId);
		if (!order) throw notFound();
		return order;
	}

	private save(order: CommerceOrder): CommerceOrder {
		order.updatedAt = this.now();
		this.store.update(order);
		return order;
	}

	// ── Creation ───────────────────────────────────────────────────────

	async createOrder(
		tenantId: string,
		input: CreateOrderInput,
		options: CallOptions = {},
	): Promise<CommerceOrder> {
		const tenant = tenantKey(tenantId);
		// Idempotent replay: the same key returns the original order.
		// Concurrent replays join the in-flight creation instead of
		// racing the async price check into a duplicate order/reserve.
		if (input?.idempotencyKey) {
			const existing = this.store.findByIdempotencyKey(
				tenant,
				input.idempotencyKey,
			);
			// A rollback-cancelled order is not a completed placement:
			// the same key may be retried into a fresh order.
			if (
				existing &&
				!(
					existing.status === "cancelled" &&
					existing.cancelReason?.startsWith("Checkout rollback")
				)
			) {
				this.assertIdempotentReplayMatches(existing, input);
				return existing;
			}
			const flightKey = `${tenant}:${input.idempotencyKey}`;
			const inFlight = this.inFlight.get(flightKey);
			if (inFlight) return inFlight;
			const flight = this.createOrderOnce(tenant, input, options).finally(
				() => this.inFlight.delete(flightKey),
			);
			this.inFlight.set(flightKey, flight);
			return flight;
		}
		return this.createOrderOnce(tenant, input, options);
	}

	/**
	 * Same idempotency key, different order: a conflict, never a
	 * silent replay of an order the caller did not ask for (the
	 * transactions ledger already guards its keys this way). Only
	 * clearly-parsed fields are compared; malformed input falls
	 * through to normal validation on a fresh creation.
	 */
	private assertIdempotentReplayMatches(
		existing: CommerceOrder,
		input: CreateOrderInput,
	): void {
		const conflict = () =>
			new ApiError(
				"IDEMPOTENCY_KEY_CONFLICT",
				"Idempotency key was already used for a different order",
				409,
				{ idempotencyKey: input.idempotencyKey ?? null },
			);
		if (
			input?.paymentMethod &&
			input.paymentMethod !== existing.paymentMethod
		) {
			throw conflict();
		}
		try {
			const phone = assertPhoneVN(
				input?.customer?.phone,
				"customer.phone",
			);
			if (phone !== existing.customer.phone) throw conflict();
		} catch (error) {
			if (error instanceof ApiError) throw error;
			// Unparseable phone: validation decides on fresh creation.
		}
		if (Array.isArray(input?.items)) {
			const wanted = new Map<string, number>();
			for (const item of input.items) {
				if (!item || typeof item.sku !== "string") continue;
				const sku = item.sku.trim().toUpperCase();
				wanted.set(sku, (wanted.get(sku) ?? 0) + (item.quantity ?? 0));
			}
			const ordered = new Map<string, number>();
			for (const item of existing.items) {
				const sku = item.sku.trim().toUpperCase();
				ordered.set(sku, (ordered.get(sku) ?? 0) + item.quantity);
			}
			if (
				wanted.size !== ordered.size ||
				[...wanted].some(([sku, qty]) => ordered.get(sku) !== qty)
			) {
				throw conflict();
			}
		}
	}

	/**
	 * Resolve combo lines against the catalog definition and stamp
	 * the component snapshot the reservation is derived from. Runs
	 * after the price authority, so the SKU checked here is the
	 * server-canonical one, never a client claim.
	 */
	private async expandComboLines(
		tenant: string,
		items: OrderItem[],
	): Promise<void> {
		if (!this.deps.comboCatalog) return;
		const bySku = new Map<
			string,
			Array<{ sku: string; quantity: number }> | undefined
		>();
		for (const item of items) {
			const sku = item.sku.trim().toUpperCase();
			if (!bySku.has(sku)) {
				const combo = await this.deps.comboCatalog.resolveComboBySku(
					tenant,
					sku,
				);
				bySku.set(
					sku,
					combo?.comboSpec.components.map((component) => ({
						sku: component.sku.trim().toUpperCase(),
						quantity: component.quantity,
					})),
				);
			}
			const components = bySku.get(sku);
			if (components && components.length > 0) {
				item.comboComponents = components.map((component) => ({
					...component,
				}));
			}
		}
	}

	private async createOrderOnce(
		tenant: string,
		input: CreateOrderInput,
		options: CallOptions,
	): Promise<CommerceOrder> {
		const v = new FieldValidator();
		const customer = this.parseCustomer(input?.customer, v);
		const address = this.parseAddress(input?.address, v);
		const items = this.parseItems(input?.items, v);
		let paymentMethod: OrderPaymentMethod | undefined;
		v.check(() => {
			paymentMethod = assertEnum(
				input?.paymentMethod,
				"paymentMethod",
				ORDER_PAYMENT_METHODS,
			);
		});
		const shippingFeeVnd = parseMoney(
			v,
			input?.shippingFeeVnd,
			"shippingFeeVnd",
		);
		const taxVnd = parseMoney(v, input?.taxVnd, "taxVnd");
		const discountVnd = parseMoney(v, input?.discountVnd, "discountVnd");
		let shippingMethod: string | undefined;
		if (input?.shippingMethod) {
			v.check(() => {
				shippingMethod = assertString(
					input.shippingMethod,
					"shippingMethod",
					{
						maxLength: 128,
					},
				);
			});
		}
		let couponCode: string | undefined;
		if (input?.couponCode) {
			v.check(() => {
				couponCode = assertString(input.couponCode, "couponCode", {
					maxLength: 64,
				}).toUpperCase();
			});
		}
		let customerNote: string | undefined;
		if (input?.customerNote) {
			v.check(() => {
				customerNote = assertString(
					input.customerNote,
					"customerNote",
					{
						maxLength: 2_000,
					},
				);
			});
		}
		v.throwIfInvalid();

		// Price authority: server price wins for every line the tenant
		// actually sells; unknown lines are refused for public flows.
		if (this.deps.priceAuthority) {
			for (const item of items!) {
				const resolved =
					await this.deps.priceAuthority.resolveItemPrice(
						tenant,
						item,
						{
							allowManual: options.allowManualPrice === true,
							channel:
								options.allowManualPrice === true
									? "staff"
									: "public",
						},
					);
				applyResolvedPrice(item, resolved);
				item.lineTotalVnd = item.unitPriceVnd * item.quantity;
			}
		}

		await this.expandComboLines(tenant, items!);

		const subtotalVnd = items!.reduce(
			(sum, item) => sum + item.lineTotalVnd,
			0,
		);
		const cappedDiscount = Math.min(discountVnd!, subtotalVnd);
		const grandTotalVnd =
			subtotalVnd - cappedDiscount + shippingFeeVnd! + taxVnd!;
		const now = this.now();
		const datePart = new Date(now)
			.toISOString()
			.slice(0, 10)
			.replace(/-/g, "");
		const seq = this.store.nextOrderSeq(tenant);
		const order: CommerceOrder = {
			id: randomUUID(),
			tenantId: tenant,
			code: `MER-${datePart}-${String(seq).padStart(6, "0")}`,
			status: "pending",
			paymentStatus: "unpaid",
			paymentMethod: paymentMethod!,
			customer: customer!,
			address: address!,
			items: items!,
			totals: {
				subtotalVnd,
				discountVnd: cappedDiscount,
				shippingFeeVnd: shippingFeeVnd!,
				taxVnd: taxVnd!,
				grandTotalVnd,
				itemCount: items!.reduce((sum, item) => sum + item.quantity, 0),
			},
			couponCode,
			shippingMethod,
			customerNote,
			paidAmountVnd: 0,
			refundedAmountVnd: 0,
			cartId: input.cartId,
			checkoutSessionId: input.checkoutSessionId,
			idempotencyKey: input.idempotencyKey,
			timeline: [],
			returnRequests: [],
			createdAt: now,
			updatedAt: now,
		};
		this.timeline(order, {
			type: "created",
			message: `Order ${order.code} created`,
			toStatus: "pending",
			actorId: options.actorId,
		});
		// Reserve tracked stock atomically with creation: the check and
		// the reserves run in one synchronous section (no await between
		// them), so two concurrent checkouts for the last unit cannot
		// both pass — the second sees available already reduced.
		order.stockReservations = this.reserveStock(tenant, order, options);
		try {
			this.store.insert(order);
		} catch (error) {
			this.releaseReservations(tenant, order, options);
			throw error;
		}
		this.audit(order, "commerce-order.created", options, {
			code: order.code,
			grandTotalVnd,
			paymentMethod: order.paymentMethod,
		});
		return order;
	}

	/**
	 * Reserve every tracked SKU on the order across warehouses.
	 * Availability for ALL lines is checked before the first reserve,
	 * and a failure mid-reserve releases the slices already taken, so
	 * an order never leaves a partial reservation behind. SKUs with no
	 * balance record are untracked for this tenant and reserve nothing.
	 */
	private reserveStock(
		tenant: string,
		order: CommerceOrder,
		options: CallOptions,
	): CommerceOrder["stockReservations"] {
		if (!this.deps.inventory) return undefined;
		const wanted = new Map<string, number>();
		for (const item of order.items) {
			// Combo lines reserve every component (per-combo quantity
			// times combos ordered), never the combo SKU itself: the
			// combo holds no stock, so reserving its SKU would sell
			// components the warehouse does not have.
			if (item.comboComponents && item.comboComponents.length > 0) {
				for (const component of item.comboComponents) {
					const sku = component.sku.trim().toUpperCase();
					wanted.set(
						sku,
						(wanted.get(sku) ?? 0) +
							component.quantity * item.quantity,
					);
				}
				continue;
			}
			const sku = item.sku.trim().toUpperCase();
			wanted.set(sku, (wanted.get(sku) ?? 0) + item.quantity);
		}
		const plans: Array<{
			sku: string;
			slices: Array<{ warehouseId: string; quantity: number }>;
		}> = [];
		for (const [sku, quantity] of wanted) {
			const balances = this.deps.inventory.listBalances(
				tenant,
				{ sku },
				{ page: 1, pageSize: 200 },
			);
			if (balances.total === 0) continue; // untracked SKU
			const available = balances.items.reduce(
				(sum, balance) => sum + Math.max(0, balance.available),
				0,
			);
			if (available < quantity) {
				throw new ApiError(
					"INSUFFICIENT_STOCK",
					`Not enough available stock for SKU ${sku}`,
					409,
					{ sku, available, requested: quantity },
				);
			}
			const slices: Array<{ warehouseId: string; quantity: number }> = [];
			let remaining = quantity;
			for (const balance of [...balances.items].sort(
				(a, b) => b.available - a.available,
			)) {
				if (remaining === 0) break;
				const take = Math.min(
					remaining,
					Math.max(0, balance.available),
				);
				if (take > 0) {
					slices.push({
						warehouseId: balance.warehouseId,
						quantity: take,
					});
					remaining -= take;
				}
			}
			plans.push({ sku, slices });
		}
		const reservations: NonNullable<CommerceOrder["stockReservations"]> =
			[];
		try {
			for (const plan of plans) {
				for (const slice of plan.slices) {
					this.deps.inventory.reserveStock(tenant, {
						warehouseId: slice.warehouseId,
						sku: plan.sku,
						quantity: slice.quantity,
						referenceType: "commerce-order",
						referenceId: order.id,
						reason: `Reserve for order ${order.code}`,
						actorId: options.actorId,
					});
					reservations.push({
						warehouseId: slice.warehouseId,
						sku: plan.sku,
						quantity: slice.quantity,
					});
				}
			}
		} catch (error) {
			// Roll back the slices already reserved.
			for (const reservation of reservations) {
				try {
					this.deps.inventory.releaseStock(tenant, {
						warehouseId: reservation.warehouseId,
						sku: reservation.sku,
						quantity: reservation.quantity,
						referenceType: "commerce-order",
						referenceId: order.id,
						reason: `Rollback reserve for order ${order.code}`,
						actorId: options.actorId,
					});
				} catch {
					// Best effort: the original error is the one to surface.
				}
			}
			throw error;
		}
		return reservations.length > 0 ? reservations : undefined;
	}

	/** Release an order's reservations exactly once (cancel/return). */
	private releaseReservations(
		tenant: string,
		order: CommerceOrder,
		options: CallOptions,
	): void {
		if (!this.deps.inventory || !order.stockReservations) return;
		if (order.stockReleasedAt) return;
		for (const reservation of order.stockReservations) {
			try {
				this.deps.inventory.releaseStock(tenant, {
					warehouseId: reservation.warehouseId,
					sku: reservation.sku,
					quantity: reservation.quantity,
					referenceType: "commerce-order",
					referenceId: order.id,
					reason: `Release reserve for order ${order.code}`,
					actorId: options.actorId,
				});
			} catch (error) {
				// Already released by hand in inventory: nothing to undo.
				if (!(
					error instanceof ApiError &&
					error.code === "INVALID_RELEASE"
				)) {
					throw error;
				}
			}
		}
		order.stockReleasedAt = this.now();
	}

	/** Give flash-sale units back when an order is cancelled/returned. */
	private releaseFlashClaims(
		tenant: string,
		order: CommerceOrder,
		options: CallOptions,
	): void {
		if (!this.deps.promotions) return;
		const flashSaleIds = new Set(
			order.items
				.map((item) => item.flashSaleId)
				.filter((id): id is string => Boolean(id)),
		);
		for (const flashSaleId of flashSaleIds) {
			try {
				this.deps.promotions.releaseFlashSaleClaim(
					tenant,
					flashSaleId,
					{ orderId: order.id },
					{ actorId: options.actorId },
				);
			} catch (error) {
				if (!(
					error instanceof ApiError &&
					(error.code === "FLASH_SALE_CLAIM_NOT_FOUND" ||
						error.code === "FLASH_SALE_NOT_FOUND")
				)) {
					throw error;
				}
			}
		}
	}

	private parseCustomer(
		input: CreateOrderInput["customer"] | undefined,
		v: FieldValidator,
	): OrderCustomer | undefined {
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
		input: OrderAddress | undefined,
		v: FieldValidator,
	): OrderAddress | undefined {
		if (!input || typeof input !== "object") {
			v.add("address", "REQUIRED", "address is required");
			return undefined;
		}
		const fields = ["province", "district", "ward", "detail"] as const;
		const parsed: Partial<OrderAddress> = {};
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
		return parsed as OrderAddress;
	}

	private parseItems(
		input: CreateOrderItemInput[] | undefined,
		v: FieldValidator,
	): OrderItem[] | undefined {
		if (!Array.isArray(input) || input.length === 0) {
			v.add("items", "REQUIRED", "items must contain at least one line");
			return undefined;
		}
		if (input.length > 200) {
			v.add("items", "TOO_MANY_ITEMS", "items at most 200 lines");
			return undefined;
		}
		const items: OrderItem[] = [];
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
				id: randomUUID(),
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

	// ── Reads ──────────────────────────────────────────────────────────

	getOrder(tenantId: string, orderId: string): CommerceOrder {
		return this.requireOrder(tenantId, orderId);
	}

	getOrderByCode(tenantId: string, code: string): CommerceOrder {
		const order = this.store.findByCode(tenantKey(tenantId), code ?? "");
		if (!order) throw notFound();
		return order;
	}

	/**
	 * Public order tracking: code + the phone used at checkout must
	 * both match, otherwise the order is indistinguishable from absent.
	 */
	trackOrder(tenantId: string, code: string, phone: string): CommerceOrder {
		const order = this.getOrderByCode(tenantId, code);
		let normalized: string;
		try {
			normalized = assertPhoneVN(phone, "phone");
		} catch {
			throw notFound();
		}
		if (order.customer.phone !== normalized) throw notFound();
		return order;
	}

	listOrders(
		tenantId: string,
		query: ListOrdersQuery = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CommerceOrder> {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let status: OrderStatus | undefined;
		let paymentStatus: PaymentStatus | undefined;
		let paymentMethod: OrderPaymentMethod | undefined;
		if (query.status !== undefined) {
			v.check(() => {
				status = assertEnum(query.status, "status", ORDER_STATUSES);
			});
		}
		if (query.paymentStatus !== undefined) {
			v.check(() => {
				paymentStatus = assertEnum(
					query.paymentStatus,
					"paymentStatus",
					PAYMENT_STATUSES,
				);
			});
		}
		if (query.paymentMethod !== undefined) {
			v.check(() => {
				paymentMethod = assertEnum(
					query.paymentMethod,
					"paymentMethod",
					ORDER_PAYMENT_METHODS,
				);
			});
		}
		v.throwIfInvalid();
		const matched = this.store
			.listByTenant(tenant)
			.filter((order) => !status || order.status === status)
			.filter(
				(order) =>
					!paymentStatus || order.paymentStatus === paymentStatus,
			)
			.filter(
				(order) =>
					!paymentMethod || order.paymentMethod === paymentMethod,
			)
			.filter(
				(order) =>
					!query.customerId ||
					order.customer.customerId === query.customerId,
			)
			.filter(
				(order) => !query.phone || order.customer.phone === query.phone,
			)
			.filter(
				(order) =>
					query.fromMs === undefined ||
					order.createdAt >= query.fromMs,
			)
			.filter(
				(order) =>
					query.toMs === undefined || order.createdAt <= query.toMs,
			)
			.filter((order) =>
				matchesSearch(
					query.search?.slice(0, 100),
					order.code,
					order.customer.name,
					order.customer.phone,
					order.customer.email,
					order.trackingCode,
					...order.items.map((item) => `${item.name} ${item.sku}`),
				),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const page = parsePageQuery(pageInput ?? {});
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			matched.slice(start, start + page.pageSize),
			matched.length,
			page,
		);
	}

	// ── Lifecycle ──────────────────────────────────────────────────────

	transition(
		tenantId: string,
		orderId: string,
		toStatus: OrderStatus,
		options: CallOptions & { note?: string; cancelReason?: string } = {},
	): CommerceOrder {
		const order = this.requireOrder(tenantId, orderId);
		const v = new FieldValidator();
		let target: OrderStatus | undefined;
		v.check(() => {
			target = assertEnum(toStatus, "status", ORDER_STATUSES);
		});
		v.throwIfInvalid();
		if (target === order.status) return order;
		if (!ORDER_TRANSITIONS[order.status].includes(target!)) {
			throw new ApiError(
				"ORDER_TRANSITION_INVALID",
				`Order cannot move from ${order.status} to ${target}`,
				409,
				{
					fromStatus: order.status,
					toStatus: target,
					allowed: ORDER_TRANSITIONS[order.status],
				},
			);
		}
		const fromStatus = order.status;
		if (target === "cancelled" || target === "returned") {
			// Hoàn tồn + flash quota + coupon slot before the status
			// flips, so a release failure leaves the order in its
			// previous state. All three releases are idempotent, so
			// a retried transition never restores twice.
			this.deps.promotions?.unredeemCouponForOrder?.(
				order.tenantId,
				order.id,
				{ actorId: options.actorId },
			);
			this.releaseReservations(order.tenantId, order, options);
			this.releaseFlashClaims(order.tenantId, order, options);
		}
		order.status = target!;
		const now = this.now();
		if (target === "confirmed") order.confirmedAt = now;
		if (target === "shipped") order.shippedAt = now;
		if (target === "delivered") order.deliveredAt = now;
		if (target === "cancelled") {
			order.cancelledAt = now;
			if (options.cancelReason) order.cancelReason = options.cancelReason;
		}
		this.timeline(order, {
			type: target === "cancelled" ? "cancelled" : "status",
			message:
				options.note?.trim() ||
				`Order status changed from ${fromStatus} to ${target}`,
			fromStatus,
			toStatus: target,
			actorId: options.actorId,
		});
		this.save(order);
		this.audit(
			order,
			"commerce-order.status-changed",
			options,
			{
				status: target,
				fromStatus,
				toStatus: target,
				cancelReason: order.cancelReason ?? null,
			},
			{ status: fromStatus, cancelReason: null },
		);
		return order;
	}

	cancelOrder(
		tenantId: string,
		orderId: string,
		reason: string,
		options: CallOptions = {},
	): CommerceOrder {
		const v = new FieldValidator();
		let parsedReason: string | undefined;
		v.check(() => {
			parsedReason = assertString(reason, "reason", { maxLength: 1_000 });
		});
		v.throwIfInvalid();
		return this.transition(tenantId, orderId, "cancelled", {
			...options,
			note: `Order cancelled: ${parsedReason}`,
			cancelReason: parsedReason,
		});
	}

	setTracking(
		tenantId: string,
		orderId: string,
		input: { trackingCode: string; carrier?: string },
		options: CallOptions = {},
	): CommerceOrder {
		const order = this.requireOrder(tenantId, orderId);
		const v = new FieldValidator();
		let trackingCode: string | undefined;
		let carrier: string | undefined;
		v.check(() => {
			trackingCode = assertString(input?.trackingCode, "trackingCode", {
				maxLength: 128,
			});
		});
		if (input?.carrier) {
			v.check(() => {
				carrier = assertString(input.carrier, "carrier", {
					maxLength: 128,
				});
			});
		}
		v.throwIfInvalid();
		const beforeTracking = {
			trackingCode: order.trackingCode ?? null,
			carrier: order.carrier ?? null,
		};
		order.trackingCode = trackingCode;
		if (carrier) order.carrier = carrier;
		this.timeline(order, {
			type: "tracking",
			message: `Tracking ${trackingCode}${carrier ? ` via ${carrier}` : ""}`,
			actorId: options.actorId,
		});
		this.save(order);
		this.audit(
			order,
			"commerce-order.tracking-set",
			options,
			{ trackingCode, carrier: order.carrier ?? null },
			beforeTracking,
		);
		return order;
	}

	addNote(
		tenantId: string,
		orderId: string,
		input: { note: string; visibility?: "admin" | "customer" },
		options: CallOptions = {},
	): CommerceOrder {
		const order = this.requireOrder(tenantId, orderId);
		const v = new FieldValidator();
		let note: string | undefined;
		v.check(() => {
			note = assertString(input?.note, "note", { maxLength: 2_000 });
		});
		v.throwIfInvalid();
		if (input.visibility === "customer") {
			order.customerNote = note;
		} else {
			order.adminNote = note;
		}
		this.timeline(order, {
			type: "note",
			message: note!,
			actorId: options.actorId,
		});
		this.save(order);
		this.audit(
			order,
			"commerce-order.note-added",
			options,
			{ visibility: input.visibility ?? "admin" },
			undefined,
		);
		return order;
	}

	// ── Payment projection (driven by commerce-transactions) ───────────

	/**
	 * Recompute paymentStatus from collected/refunded totals reported
	 * by the transactions ledger. Refunded wins once everything
	 * collected has been returned.
	 */
	applyPaymentTotals(
		tenantId: string,
		orderId: string,
		paidAmountVnd: number,
		refundedAmountVnd: number,
		options: CallOptions = {},
	): CommerceOrder {
		const order = this.requireOrder(tenantId, orderId);
		const v = new FieldValidator();
		const paid = parseMoney(v, paidAmountVnd, "paidAmountVnd");
		const refunded = parseMoney(v, refundedAmountVnd, "refundedAmountVnd");
		v.throwIfInvalid();
		// Audit field names avoid "payment*": the redactor masks any
		// key matching /payment/i, which would hide the money trail.
		const beforePayment = {
			status: order.paymentStatus,
			collectedVnd: order.paidAmountVnd,
			refundedVnd: order.refundedAmountVnd,
		};
		order.paidAmountVnd = paid!;
		order.refundedAmountVnd = refunded!;
		const net = paid! - refunded!;
		let next: PaymentStatus;
		if (refunded! > 0 && net <= 0) next = "refunded";
		else if (net >= order.totals.grandTotalVnd) next = "paid";
		else if (net > 0) next = "partially-paid";
		else next = "unpaid";
		if (next !== order.paymentStatus) {
			order.paymentStatus = next;
			this.timeline(order, {
				type: "payment",
				message: `Payment status is now ${next} (collected ${paid} VND, refunded ${refunded} VND)`,
				actorId: options.actorId,
			});
		}
		this.save(order);
		if (
			next !== beforePayment.status ||
			paid !== beforePayment.collectedVnd ||
			refunded !== beforePayment.refundedVnd
		) {
			this.audit(
				order,
				"commerce-order.payment-status-changed",
				options,
				{
					status: next,
					collectedVnd: paid,
					refundedVnd: refunded,
				},
				beforePayment,
			);
		}
		return order;
	}

	// ── Return requests ────────────────────────────────────────────────

	createReturnRequest(
		tenantId: string,
		orderId: string,
		input: {
			reason: string;
			items: { orderItemId: string; quantity: number }[];
		},
		options: CallOptions = {},
	): CommerceOrder {
		const order = this.requireOrder(tenantId, orderId);
		if (order.status !== "delivered" && order.status !== "shipped") {
			throw new ApiError(
				"ORDER_NOT_RETURNABLE",
				`Order in status ${order.status} cannot be returned yet`,
				409,
				{ status: order.status },
			);
		}
		const v = new FieldValidator();
		let reason: string | undefined;
		v.check(() => {
			reason = assertString(input?.reason, "reason", {
				maxLength: 1_000,
			});
		});
		const items: ReturnRequest["items"] = [];
		if (!Array.isArray(input?.items) || input.items.length === 0) {
			v.add("items", "REQUIRED", "items must contain at least one line");
		} else {
			input.items.forEach((raw, index) => {
				const prefix = `items[${index}]`;
				const line = order.items.find(
					(item) => item.id === raw?.orderItemId,
				);
				if (!line) {
					v.add(
						`${prefix}.orderItemId`,
						"ORDER_ITEM_NOT_FOUND",
						`${prefix}.orderItemId does not belong to this order`,
					);
					return;
				}
				let quantity: number | undefined;
				v.check(() => {
					quantity = assertNumber(
						raw.quantity,
						`${prefix}.quantity`,
						{
							integer: true,
							min: 1,
							max: line.quantity,
						},
					);
				});
				if (quantity !== undefined) {
					// Duplicate lines for one order item aggregate into a
					// single return line, so splitting a return across
					// lines cannot exceed the ordered quantity.
					const existingLine = items.find(
						(entry) => entry.orderItemId === line.id,
					);
					if (existingLine) existingLine.quantity += quantity;
					else
						items.push({
							orderItemId: line.id,
							sku: line.sku,
							quantity,
						});
				}
			});
		}
		// Cumulative cap: quantities already claimed by live (non-
		// rejected) return requests count against the ordered quantity,
		// so repeated requests cannot return more than was delivered.
		for (const item of items) {
			const line = order.items.find(
				(entry) => entry.id === item.orderItemId,
			)!;
			const alreadyClaimed = order.returnRequests
				.filter((request) => request.status !== "rejected")
				.flatMap((request) => request.items)
				.filter((entry) => entry.orderItemId === item.orderItemId)
				.reduce((sum, entry) => sum + entry.quantity, 0);
			if (alreadyClaimed + item.quantity > line.quantity) {
				v.add(
					"items",
					"RETURN_EXCEEDS_ORDERED",
					`Return quantity for SKU ${line.sku} exceeds the ordered quantity`,
				);
			}
		}
		v.throwIfInvalid();
		const now = this.now();
		const request: ReturnRequest = {
			id: randomUUID(),
			reason: reason!,
			items,
			status: "pending",
			createdAt: now,
			updatedAt: now,
		};
		order.returnRequests.push(request);
		this.timeline(order, {
			type: "return",
			message: `Return requested: ${reason}`,
			actorId: options.actorId,
		});
		this.save(order);
		this.audit(order, "commerce-order.return-requested", options, {
			returnRequestId: request.id,
			status: request.status,
			reason: request.reason,
			itemCount: request.items.length,
		});
		return order;
	}

	updateReturnRequest(
		tenantId: string,
		orderId: string,
		returnRequestId: string,
		input: { status: ReturnRequestStatus; adminNote?: string },
		options: CallOptions = {},
	): CommerceOrder {
		const order = this.requireOrder(tenantId, orderId);
		const request = order.returnRequests.find(
			(entry) => entry.id === returnRequestId,
		);
		if (!request) {
			throw new ApiError(
				"RETURN_REQUEST_NOT_FOUND",
				"Return request not found",
				404,
			);
		}
		const v = new FieldValidator();
		let status: ReturnRequestStatus | undefined;
		v.check(() => {
			status = assertEnum(
				input?.status,
				"status",
				RETURN_REQUEST_STATUSES,
			);
		});
		v.throwIfInvalid();
		const RETURN_TRANSITIONS: Record<
			ReturnRequestStatus,
			readonly ReturnRequestStatus[]
		> = {
			pending: ["approved", "rejected"],
			approved: ["received", "rejected"],
			received: ["completed"],
			rejected: [],
			completed: [],
		};
		if (
			status !== request.status &&
			!RETURN_TRANSITIONS[request.status].includes(status!)
		) {
			throw new ApiError(
				"RETURN_TRANSITION_INVALID",
				`Return request cannot move from ${request.status} to ${status}`,
				409,
				{ fromStatus: request.status, toStatus: status },
			);
		}
		const beforeReturn = {
			status: request.status,
			adminNote: request.adminNote ?? null,
		};
		request.status = status!;
		if (input.adminNote)
			request.adminNote = input.adminNote.slice(0, 1_000);
		request.updatedAt = this.now();
		this.timeline(order, {
			type: "return",
			message: `Return request ${status}`,
			actorId: options.actorId,
		});
		this.save(order);
		this.audit(
			order,
			"commerce-order.return-updated",
			options,
			{ returnRequestId, status, adminNote: request.adminNote ?? null },
			beforeReturn,
		);
		return order;
	}

	// ── Dashboard ──────────────────────────────────────────────────────

	dashboard(tenantId: string): OrderDashboard {
		const orders = this.store.listByTenant(tenantKey(tenantId));
		const startOfToday = new Date(this.now());
		startOfToday.setHours(0, 0, 0, 0);
		const todayMs = startOfToday.getTime();
		const byStatus = Object.fromEntries(
			ORDER_STATUSES.map((status) => [status, 0]),
		) as Record<OrderStatus, number>;
		const byPaymentStatus = Object.fromEntries(
			PAYMENT_STATUSES.map((status) => [status, 0]),
		) as Record<PaymentStatus, number>;
		for (const order of orders) {
			byStatus[order.status] += 1;
			byPaymentStatus[order.paymentStatus] += 1;
		}
		const billable = orders.filter((order) => order.status !== "cancelled");
		return {
			totalOrders: orders.length,
			ordersToday: orders.filter((order) => order.createdAt >= todayMs)
				.length,
			revenueTodayVnd: billable
				.filter((order) => order.createdAt >= todayMs)
				.reduce((sum, order) => sum + order.totals.grandTotalVnd, 0),
			revenueVnd: billable.reduce(
				(sum, order) => sum + order.totals.grandTotalVnd,
				0,
			),
			collectedVnd: orders.reduce(
				(sum, order) =>
					sum + order.paidAmountVnd - order.refundedAmountVnd,
				0,
			),
			byStatus,
			byPaymentStatus,
			pendingReturnRequests: orders.reduce(
				(sum, order) =>
					sum +
					order.returnRequests.filter(
						(request) => request.status === "pending",
					).length,
				0,
			),
		};
	}
}
