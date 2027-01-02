import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	FieldValidator,
	assertEnum,
	assertNumber,
	assertString,
	assertUrl,
	matchesSearch,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	CART_LIMITS,
	CART_STATUSES,
	DEFAULT_ABANDON_AFTER_HOURS,
	computeCartTotals,
} from "../domain/commerce-cart";
import type {
	Cart,
	CartDashboard,
	CartItem,
	CartStatus,
} from "../domain/commerce-cart";
import type { CommerceCartStore } from "./commerce-cart-store";
import type { CommercePromotionsService } from "../../commerce-promotions/application/commerce-promotions.service";
import { applyResolvedPrice } from "../../../shared/commerce-price-authority";
import type { CommercePriceAuthority } from "../../../shared/commerce-price-authority";

export interface CommerceCartServiceDeps {
	audit?: AuditStore;
	/**
	 * Coupon authority. When wired (production module), applyCoupon
	 * recomputes the discount from the coupon itself and ignores any
	 * client-claimed discountVnd — a storefront caller cannot mint a
	 * discount by posting a large preview amount or an invented code.
	 */
	promotions?: CommercePromotionsService;
	/**
	 * Price authority. When wired (production module), every line is
	 * repriced from the catalog/storefront record — a client-claimed
	 * unitPriceVnd never survives for a product the tenant sells.
	 * Lines no authority can price stay in the cart flagged
	 * priceSource "manual" and are refused at public checkout.
	 */
	priceAuthority?: CommercePriceAuthority;
	/** Clock seam for tests; defaults to Date.now. */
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

export interface CreateCartInput {
	/** Omit for a guest cart; the returned accessToken owns the cart. */
	customerId?: string;
	items?: CartItemInput[];
}

export interface CartItemInput {
	productId: string;
	variantId?: string;
	sku: string;
	/** Public permalink slug snapshot (display link only). */
	slug?: string;
	name: string;
	unitPriceVnd: number;
	quantity: number;
	imageUrl?: string;
}

export interface ApplyCouponInput {
	couponCode: string;
	/**
	 * Discount preview in integer VND, resolved by the caller's coupon
	 * engine (promotions module) before applying. The cart only stores
	 * the code + preview; checkout re-validates and caps it again.
	 */
	discountVnd: number;
}

export interface ListCartsQuery {
	status?: CartStatus;
	customerId?: string;
	search?: string;
}

const HOUR_MS = 3_600_000;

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
	return new ApiError("CART_NOT_FOUND", "Cart not found", 404);
}

/** Parse one cart line, collecting every field error at once. */
function parseItemInput(
	input: unknown,
	fieldPrefix: string,
	v: FieldValidator,
): Omit<CartItem, "id" | "lineTotalVnd" | "addedAt" | "updatedAt"> | undefined {
	if (!input || typeof input !== "object" || Array.isArray(input)) {
		v.add(
			fieldPrefix,
			"INVALID_OBJECT",
			`${fieldPrefix} must be an object`,
		);
		return undefined;
	}
	const raw = input as Record<string, unknown>;
	let productId: string | undefined;
	let variantId: string | undefined;
	let sku: string | undefined;
	let slug: string | undefined;
	let name: string | undefined;
	let unitPriceVnd: number | undefined;
	let quantity: number | undefined;
	let imageUrl: string | undefined;
	v.check(() => {
		productId = assertString(raw.productId, `${fieldPrefix}.productId`, {
			maxLength: 128,
		});
	});
	if (
		raw.variantId !== undefined &&
		raw.variantId !== null &&
		raw.variantId !== ""
	) {
		v.check(() => {
			variantId = assertString(
				raw.variantId,
				`${fieldPrefix}.variantId`,
				{
					maxLength: 128,
				},
			);
		});
	}
	v.check(() => {
		sku = assertString(raw.sku, `${fieldPrefix}.sku`, { maxLength: 128 });
	});
	if (raw.slug !== undefined && raw.slug !== null && raw.slug !== "") {
		v.check(() => {
			slug = assertString(raw.slug, `${fieldPrefix}.slug`, {
				maxLength: 220,
			});
		});
	}
	v.check(() => {
		name = assertString(raw.name, `${fieldPrefix}.name`, {
			maxLength: 500,
		});
	});
	v.check(() => {
		unitPriceVnd = assertNumber(
			raw.unitPriceVnd,
			`${fieldPrefix}.unitPriceVnd`,
			{
				integer: true,
				min: 0,
				max: CART_LIMITS.maxUnitPriceVnd,
			},
		);
	});
	v.check(() => {
		quantity = assertNumber(raw.quantity, `${fieldPrefix}.quantity`, {
			integer: true,
			min: 1,
			max: CART_LIMITS.maxQuantityPerLine,
		});
	});
	if (
		raw.imageUrl !== undefined &&
		raw.imageUrl !== null &&
		raw.imageUrl !== ""
	) {
		v.check(() => {
			imageUrl = assertUrl(raw.imageUrl, `${fieldPrefix}.imageUrl`);
		});
	}
	if (
		productId === undefined ||
		sku === undefined ||
		name === undefined ||
		unitPriceVnd === undefined ||
		quantity === undefined
	) {
		return undefined;
	}
	return {
		productId,
		variantId,
		sku,
		slug,
		name,
		unitPriceVnd,
		quantity,
		imageUrl,
	};
}

/**
 * Commerce Cart service: guest carts owned by an opaque access token,
 * customer carts by customerId, line snapshots with server-recomputed
 * totals, coupon code + discount preview, guest→customer merge,
 * abandoned-cart marking with a recovery token, and admin reporting.
 */
export class CommerceCartService {
	constructor(
		private readonly store: CommerceCartStore,
		private readonly deps: CommerceCartServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	/** Safe cart snapshot: totals/status only, never the access token. */
	private cartSnapshot(cart: Cart): Record<string, unknown> {
		return {
			status: cart.status,
			customerId: cart.customerId ?? null,
			itemCount: cart.totals.itemCount,
			lineCount: cart.items.length,
			couponCode: cart.couponCode ?? null,
			subtotalVnd: cart.totals.subtotalVnd,
			discountVnd: cart.totals.discountVnd,
			totalVnd: cart.totals.totalVnd,
		};
	}

	private audit(
		cart: Cart,
		action: string,
		options: CallOptions,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		this.deps.audit?.append({
			tenantId: cart.tenantId,
			actorId: options.actorId ?? "system",
			action,
			module: "commerce-cart",
			objectType: "commerce-cart",
			objectId: cart.id,
			result: "allowed",
			correlationId: options.correlationId,
			before,
			after: after ?? this.cartSnapshot(cart),
		});
	}

	private refresh(cart: Cart): Cart {
		for (const item of cart.items) {
			item.lineTotalVnd = item.unitPriceVnd * item.quantity;
		}
		if (this.deps.promotions && cart.couponCode) {
			// Keep the preview honest as lines change: a percent coupon
			// tracks the new subtotal, and a coupon that no longer
			// applies (min subtotal, exhausted, expired) drops off
			// instead of discounting at its stale amount.
			const subtotalVnd = cart.items.reduce(
				(sum, item) => sum + item.lineTotalVnd,
				0,
			);
			try {
				cart.couponDiscountVnd =
					subtotalVnd === 0
						? 0
						: this.deps.promotions.validateCoupon(cart.tenantId, {
								code: cart.couponCode,
								subtotalVnd,
								customerKey: cart.customerId,
							}).discountVnd;
			} catch {
				cart.couponCode = undefined;
				cart.couponDiscountVnd = 0;
			}
		}
		cart.totals = computeCartTotals(cart.items, cart.couponDiscountVnd);
		return cart;
	}

	private touch(cart: Cart): void {
		const now = this.now();
		cart.lastActivityAt = now;
		cart.updatedAt = now;
		this.refresh(cart);
		this.store.update(cart);
	}

	/**
	 * Reprice parsed lines through the authority (manual allowed in
	 * the cart, flagged). No authority wired = legacy snapshot.
	 */
	private async resolvePrices(
		tenant: string,
		lines: Array<NonNullable<ReturnType<typeof parseItemInput>>>,
		channel: "public" | "staff" = "public",
	): Promise<void> {
		if (!this.deps.priceAuthority) return;
		for (const line of lines) {
			const resolved = await this.deps.priceAuthority.resolveItemPrice(
				tenant,
				line,
				{ allowManual: true, channel },
			);
			applyResolvedPrice(line, resolved);
		}
	}

	private requireCart(tenantId: string, cartId: string): Cart {
		const cart = this.store.get(tenantKey(tenantId), cartId);
		if (!cart) throw notFound();
		return cart;
	}

	/**
	 * Resolve a cart for a storefront caller: the access token must
	 * match, otherwise the cart is indistinguishable from absent (404).
	 */
	requireOwnedCart(
		tenantId: string,
		cartId: string,
		accessToken: string | undefined,
	): Cart {
		const cart = this.requireCart(tenantId, cartId);
		if (!accessToken || accessToken !== cart.accessToken) throw notFound();
		return cart;
	}

	/**
	 * Resolve a cart for a mutation. Public/storefront callers must
	 * present the cart access token — a missing token is NOT a staff
	 * bypass (that was an ownership hole: anyone who learned a cart id
	 * could mutate it by simply omitting the header). Only the
	 * internal staff/seed channel, which public controllers never set,
	 * may act without the guest token.
	 */
	private resolveCartForMutation(
		tenantId: string,
		cartId: string,
		options: CallOptions & { accessToken?: string },
	): Cart {
		return options.channel === "staff"
			? this.requireCart(tenantId, cartId)
			: this.requireOwnedCart(tenantId, cartId, options.accessToken);
	}

	private requireMutable(cart: Cart): void {
		if (cart.status === "converted" || cart.status === "merged") {
			throw new ApiError(
				"CART_NOT_MUTABLE",
				`Cart is ${cart.status} and can no longer be changed`,
				409,
				{ status: cart.status },
			);
		}
		if (cart.status === "expired") {
			throw new ApiError("CART_EXPIRED", "Cart has expired", 410);
		}
	}

	// ── Lifecycle ──────────────────────────────────────────────────────

	async createCart(
		tenantId: string,
		input: CreateCartInput = {},
		options: CallOptions = {},
	): Promise<Cart> {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let customerId: string | undefined;
		if (input?.customerId !== undefined && input.customerId !== "") {
			v.check(() => {
				customerId = assertString(input.customerId, "customerId", {
					maxLength: 128,
				});
			});
		}
		const parsedItems: ReturnType<typeof parseItemInput>[] = [];
		if (input?.items !== undefined) {
			if (!Array.isArray(input.items)) {
				v.add("items", "INVALID_ARRAY", "items must be an array");
			} else if (input.items.length > CART_LIMITS.maxLines) {
				v.add(
					"items",
					"TOO_MANY_ITEMS",
					`items at most ${CART_LIMITS.maxLines} lines`,
				);
			} else {
				input.items.forEach((item, index) => {
					parsedItems.push(
						parseItemInput(item, `items[${index}]`, v),
					);
				});
			}
		}
		v.throwIfInvalid();
		// A customerId claim is only honoured on the internal staff/seed
		// channel. On the public route it is unverified: honouring it
		// returned the customer's existing active cart — access token
		// included — to anyone who knew or guessed the customer id.
		if (options.channel !== "staff") customerId = undefined;
		await this.resolvePrices(
			tenant,
			parsedItems.filter(
				(item): item is NonNullable<typeof item> => item !== undefined,
			),
			options.channel ?? "public",
		);

		// A signed-in customer keeps one active cart: reuse it instead of
		// scattering lines across duplicates (Botble behaviour).
		if (customerId) {
			const existing = this.store.findActiveByCustomer(
				tenant,
				customerId,
			);
			if (existing) {
				const before = this.cartSnapshot(existing);
				for (const parsed of parsedItems) {
					if (parsed) this.mergeLine(existing, parsed);
				}
				this.touch(existing);
				if (parsedItems.some(Boolean)) {
					this.audit(
						existing,
						"commerce-cart.item-added",
						options,
						this.cartSnapshot(existing),
						before,
					);
				}
				return existing;
			}
		}

		const now = this.now();
		const cart: Cart = {
			id: randomUUID(),
			tenantId: tenant,
			customerId,
			accessToken: randomUUID(),
			status: "active",
			items: [],
			couponDiscountVnd: 0,
			totals: computeCartTotals([], 0),
			lastActivityAt: now,
			createdAt: now,
			updatedAt: now,
		};
		for (const parsed of parsedItems) {
			if (parsed) this.mergeLine(cart, parsed);
		}
		this.refresh(cart);
		this.store.insert(cart);
		this.audit(cart, "commerce-cart.created", options, {
			customerId: cart.customerId ?? null,
			itemCount: cart.totals.itemCount,
		});
		return cart;
	}

	getCart(tenantId: string, cartId: string): Cart {
		return this.requireCart(tenantId, cartId);
	}

	getCartByToken(tenantId: string, accessToken: string): Cart {
		const cart = this.store.findByAccessToken(
			tenantKey(tenantId),
			accessToken,
		);
		if (!cart) throw notFound();
		return cart;
	}

	/** The customer's active cart, creating an empty one when absent. */
	getOrCreateCustomerCart(
		tenantId: string,
		customerId: string,
		options: CallOptions = {},
	): Promise<Cart> {
		return this.createCart(tenantId, { customerId }, options);
	}

	// ── Lines ──────────────────────────────────────────────────────────

	private mergeLine(
		cart: Cart,
		parsed: NonNullable<ReturnType<typeof parseItemInput>>,
	): CartItem {
		const now = this.now();
		const existing = cart.items.find(
			(item) =>
				item.productId === parsed.productId &&
				(item.variantId ?? "") === (parsed.variantId ?? ""),
		);
		if (existing) {
			existing.quantity = Math.min(
				existing.quantity + parsed.quantity,
				CART_LIMITS.maxQuantityPerLine,
			);
			// Refresh the snapshot to what the shopper last saw.
			existing.sku = parsed.sku;
			existing.slug = parsed.slug ?? existing.slug;
			existing.name = parsed.name;
			existing.unitPriceVnd = parsed.unitPriceVnd;
			existing.priceSource = parsed.priceSource;
			existing.flashSaleId = parsed.flashSaleId;
			existing.imageUrl = parsed.imageUrl ?? existing.imageUrl;
			existing.updatedAt = now;
			return existing;
		}
		if (cart.items.length >= CART_LIMITS.maxLines) {
			throw new ApiError(
				"CART_LINE_LIMIT",
				`Cart holds at most ${CART_LIMITS.maxLines} lines`,
				409,
			);
		}
		const item: CartItem = {
			id: randomUUID(),
			...parsed,
			lineTotalVnd: parsed.unitPriceVnd * parsed.quantity,
			addedAt: now,
			updatedAt: now,
		};
		cart.items.push(item);
		return item;
	}

	async addItem(
		tenantId: string,
		cartId: string,
		input: CartItemInput,
		options: CallOptions & { accessToken?: string } = {},
	): Promise<Cart> {
		const cart = this.resolveCartForMutation(tenantId, cartId, options);
		this.requireMutable(cart);
		const v = new FieldValidator();
		const parsed = parseItemInput(input, "item", v);
		v.throwIfInvalid();
		await this.resolvePrices(
			cart.tenantId,
			[parsed!],
			options.channel ?? "public",
		);
		const before = this.cartSnapshot(cart);
		this.mergeLine(cart, parsed!);
		if (cart.status === "abandoned") this.reactivate(cart);
		this.touch(cart);
		this.audit(
			cart,
			"commerce-cart.item-added",
			options,
			{
				...this.cartSnapshot(cart),
				sku: parsed!.sku,
				quantity: parsed!.quantity,
			},
			before,
		);
		return cart;
	}

	updateItemQuantity(
		tenantId: string,
		cartId: string,
		itemId: string,
		quantity: number,
		options: CallOptions & { accessToken?: string } = {},
	): Cart {
		const cart = this.resolveCartForMutation(tenantId, cartId, options);
		this.requireMutable(cart);
		const v = new FieldValidator();
		let parsedQuantity: number | undefined;
		v.check(() => {
			parsedQuantity = assertNumber(quantity, "quantity", {
				integer: true,
				min: 0,
				max: CART_LIMITS.maxQuantityPerLine,
			});
		});
		v.throwIfInvalid();
		const item = cart.items.find((line) => line.id === itemId);
		if (!item) {
			throw new ApiError(
				"CART_ITEM_NOT_FOUND",
				"Cart item not found",
				404,
			);
		}
		const before = {
			...this.cartSnapshot(cart),
			sku: item.sku,
			quantity: item.quantity,
		};
		if (parsedQuantity === 0) {
			cart.items = cart.items.filter((line) => line.id !== itemId);
		} else {
			item.quantity = parsedQuantity!;
			item.updatedAt = this.now();
		}
		if (cart.status === "abandoned") this.reactivate(cart);
		this.touch(cart);
		this.audit(
			cart,
			parsedQuantity === 0
				? "commerce-cart.item-removed"
				: "commerce-cart.item-quantity-updated",
			options,
			{
				...this.cartSnapshot(cart),
				sku: item.sku,
				quantity: parsedQuantity,
			},
			before,
		);
		return cart;
	}

	removeItem(
		tenantId: string,
		cartId: string,
		itemId: string,
		options: CallOptions & { accessToken?: string } = {},
	): Cart {
		return this.updateItemQuantity(tenantId, cartId, itemId, 0, options);
	}

	clearCart(
		tenantId: string,
		cartId: string,
		options: CallOptions & { accessToken?: string } = {},
	): Cart {
		const cart = this.resolveCartForMutation(tenantId, cartId, options);
		this.requireMutable(cart);
		const before = this.cartSnapshot(cart);
		cart.items = [];
		cart.couponCode = undefined;
		cart.couponDiscountVnd = 0;
		this.touch(cart);
		this.audit(
			cart,
			"commerce-cart.cleared",
			options,
			this.cartSnapshot(cart),
			before,
		);
		return cart;
	}

	// ── Coupon ─────────────────────────────────────────────────────────

	applyCoupon(
		tenantId: string,
		cartId: string,
		input: ApplyCouponInput,
		options: CallOptions & { accessToken?: string } = {},
	): Cart {
		const cart = this.resolveCartForMutation(tenantId, cartId, options);
		this.requireMutable(cart);
		const v = new FieldValidator();
		let couponCode: string | undefined;
		let discountVnd: number | undefined;
		v.check(() => {
			couponCode = assertString(input?.couponCode, "couponCode", {
				maxLength: 64,
			}).toUpperCase();
		});
		v.check(() => {
			discountVnd = assertNumber(input?.discountVnd, "discountVnd", {
				integer: true,
				min: 0,
				max: CART_LIMITS.maxUnitPriceVnd,
			});
		});
		if (cart.items.length === 0) {
			v.add(
				"couponCode",
				"CART_EMPTY",
				"Cannot apply a coupon to an empty cart",
			);
		}
		v.throwIfInvalid();
		if (this.deps.promotions) {
			// The coupon engine is the authority: unknown/expired/
			// exhausted codes throw, and the stored preview is the
			// recomputed discount, never the client's claim.
			this.refresh(cart);
			const validation = this.deps.promotions.validateCoupon(
				tenantKey(tenantId),
				{
					code: couponCode!,
					subtotalVnd: cart.totals.subtotalVnd,
					customerKey: cart.customerId,
				},
			);
			discountVnd = validation.discountVnd;
			couponCode = validation.code;
		}
		const before = this.cartSnapshot(cart);
		cart.couponCode = couponCode;
		// Preview is capped at the subtotal by computeCartTotals.
		cart.couponDiscountVnd = discountVnd!;
		this.touch(cart);
		this.audit(
			cart,
			"commerce-cart.coupon-applied",
			options,
			{
				...this.cartSnapshot(cart),
				couponCode,
				discountVnd: cart.totals.discountVnd,
			},
			before,
		);
		return cart;
	}

	removeCoupon(
		tenantId: string,
		cartId: string,
		options: CallOptions & { accessToken?: string } = {},
	): Cart {
		const cart = this.resolveCartForMutation(tenantId, cartId, options);
		this.requireMutable(cart);
		const before = this.cartSnapshot(cart);
		const hadCoupon = cart.couponCode !== undefined;
		cart.couponCode = undefined;
		cart.couponDiscountVnd = 0;
		this.touch(cart);
		if (hadCoupon) {
			this.audit(
				cart,
				"commerce-cart.coupon-removed",
				options,
				this.cartSnapshot(cart),
				before,
			);
		}
		return cart;
	}

	// ── Merge / abandonment / recovery ─────────────────────────────────

	/**
	 * Merge a guest cart into the customer's cart at sign-in. Lines for
	 * the same product+variant sum quantities; the guest cart is closed
	 * as `merged` and can no longer be mutated.
	 */
	async mergeGuestCart(
		tenantId: string,
		guestCartId: string,
		customerId: string,
		options: CallOptions & { accessToken?: string } = {},
	): Promise<Cart> {
		// Merging into a customer's cart needs a verified customer
		// identity, which the public guest-token route cannot provide:
		// a public caller could merge into any customerId and receive
		// that cart (and its access token) back. Staff/seed only; the
		// HTTP route requires commerce-cart.manage.
		if (options.channel !== "staff") {
			throw new ApiError(
				"FORBIDDEN",
				"Cart merge requires a verified customer session",
				403,
			);
		}
		const guest = this.resolveCartForMutation(
			tenantId,
			guestCartId,
			options,
		);
		const v = new FieldValidator();
		let parsedCustomerId: string | undefined;
		v.check(() => {
			parsedCustomerId = assertString(customerId, "customerId", {
				maxLength: 128,
			});
		});
		v.throwIfInvalid();
		if (guest.customerId && guest.customerId !== parsedCustomerId) {
			throw new ApiError(
				"CART_OWNER_MISMATCH",
				"Cart already belongs to another customer",
				409,
			);
		}
		const target = await this.createCart(
			tenantId,
			{ customerId: parsedCustomerId },
			options,
		);
		if (target.id === guest.id) return target;
		// Reprice on merge: a guest line priced before a catalog change
		// (or flagged manual) is re-resolved, never carried stale.
		const guestLines = guest.items.map((item) => ({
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
		}));
		await this.resolvePrices(
			guest.tenantId,
			guestLines,
			options.channel ?? "public",
		);
		for (const line of guestLines) {
			this.mergeLine(target, line);
		}
		if (!target.couponCode && guest.couponCode) {
			target.couponCode = guest.couponCode;
			target.couponDiscountVnd = guest.couponDiscountVnd;
		}
		this.touch(target);
		guest.status = "merged";
		guest.mergedIntoCartId = target.id;
		guest.updatedAt = this.now();
		this.store.update(guest);
		this.audit(target, "commerce-cart.merged", options, {
			guestCartId: guest.id,
			customerId: parsedCustomerId,
		});
		return target;
	}

	private reactivate(cart: Cart): void {
		cart.status = "active";
		cart.recoveredAt = this.now();
	}

	/**
	 * Mark active carts idle longer than `abandonAfterHours` (with at
	 * least one line) as abandoned and issue each a recovery token.
	 * Returns the carts marked in this sweep.
	 */
	sweepAbandoned(
		tenantId: string,
		abandonAfterHours?: number,
		options: CallOptions = {},
	): Cart[] {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let hours: number | undefined;
		v.check(() => {
			hours = assertNumber(abandonAfterHours ?? getNumberSetting(tenantId, "cart.abandonedAfterHours", DEFAULT_ABANDON_AFTER_HOURS), "abandonAfterHours", {
				min: 0,
				max: 24 * 365,
			});
		});
		v.throwIfInvalid();
		const cutoff = this.now() - hours! * HOUR_MS;
		const marked: Cart[] = [];
		for (const cart of this.store.listByTenant(tenant)) {
			if (
				cart.status === "active" &&
				cart.items.length > 0 &&
				cart.lastActivityAt <= cutoff
			) {
				cart.status = "abandoned";
				cart.abandonedAt = this.now();
				cart.recoveryToken = randomUUID();
				cart.updatedAt = this.now();
				this.store.update(cart);
				this.audit(cart, "commerce-cart.abandoned", options, {
					totalVnd: cart.totals.totalVnd,
					itemCount: cart.totals.itemCount,
				});
				marked.push(cart);
			}
		}
		return marked;
	}

	/** Restore an abandoned cart from its recovery token (email/Zalo link). */
	recoverCart(
		tenantId: string,
		recoveryToken: string,
		options: CallOptions = {},
	): Cart {
		const cart = this.store.findByRecoveryToken(
			tenantKey(tenantId),
			recoveryToken,
		);
		// Only an abandoned cart is recoverable, and the token is
		// one-time: it is cleared on use so a leaked recovery link
		// cannot be replayed forever to re-read the cart (and its
		// access token) after the shopper has recovered it.
		if (!cart || cart.status !== "abandoned") throw notFound();
		cart.recoveryToken = undefined;
		this.reactivate(cart);
		this.touch(cart);
		this.audit(cart, "commerce-cart.recovered", options, {});
		return cart;
	}

	/** Close a cart after checkout placed its order. */
	markConverted(
		tenantId: string,
		cartId: string,
		orderId: string,
		options: CallOptions = {},
	): Cart {
		const cart = this.requireCart(tenantId, cartId);
		cart.status = "converted";
		cart.convertedOrderId = orderId;
		cart.updatedAt = this.now();
		this.store.update(cart);
		this.audit(cart, "commerce-cart.converted", options, { orderId });
		return cart;
	}

	/**
	 * Staff soft-delete (DELETE admin/carts/:cartId): an open cart is
	 * expired, never hard-deleted, so order/audit history stays intact.
	 * Converted/merged carts are already closed and stay untouched.
	 * Idempotent for an already-expired cart.
	 */
	deleteCart(
		tenantId: string,
		cartId: string,
		options: CallOptions = {},
	): Cart {
		const cart = this.requireCart(tenantId, cartId);
		if (cart.status === "active" || cart.status === "abandoned") {
			cart.status = "expired";
			cart.recoveryToken = undefined;
			cart.updatedAt = this.now();
			this.store.update(cart);
			this.audit(cart, "commerce-cart.deleted", options, {});
		}
		return cart;
	}

	// ── Admin reporting ────────────────────────────────────────────────

	listCarts(
		tenantId: string,
		query: ListCartsQuery = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Cart> {
		const tenant = tenantKey(tenantId);
		const v = new FieldValidator();
		let status: CartStatus | undefined;
		if (query.status !== undefined) {
			v.check(() => {
				status = assertEnum(query.status, "status", CART_STATUSES);
			});
		}
		v.throwIfInvalid();
		const matched = this.store
			.listByTenant(tenant)
			.filter((cart) => !status || cart.status === status)
			.filter(
				(cart) =>
					!query.customerId || cart.customerId === query.customerId,
			)
			.filter((cart) =>
				matchesSearch(
					query.search?.slice(0, 100),
					cart.id,
					cart.customerId,
					cart.couponCode,
					...cart.items.map((item) => `${item.name} ${item.sku}`),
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

	listAbandoned(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Cart> {
		return this.listCarts(tenantId, { status: "abandoned" }, pageInput);
	}

	dashboard(tenantId: string): CartDashboard {
		const carts = this.store.listByTenant(tenantKey(tenantId));
		const withItems = carts.filter((cart) => cart.items.length > 0);
		const open = carts.filter(
			(cart) => cart.status === "active" || cart.status === "abandoned",
		);
		return {
			totalCarts: carts.length,
			activeCarts: carts.filter((cart) => cart.status === "active")
				.length,
			abandonedCarts: carts.filter((cart) => cart.status === "abandoned")
				.length,
			convertedCarts: carts.filter((cart) => cart.status === "converted")
				.length,
			guestCarts: carts.filter((cart) => !cart.customerId).length,
			customerCarts: carts.filter((cart) => cart.customerId).length,
			averageCartValueVnd:
				withItems.length === 0
					? 0
					: Math.round(
							withItems.reduce(
								(sum, cart) => sum + cart.totals.totalVnd,
								0,
							) / withItems.length,
						),
			openCartValueVnd: open.reduce(
				(sum, cart) => sum + cart.totals.totalVnd,
				0,
			),
		};
	}
}
