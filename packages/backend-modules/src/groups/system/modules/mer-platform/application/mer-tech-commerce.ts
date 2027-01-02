import { createHash } from "node:crypto"
import {
	ApiError,
	FieldValidator,
	parseIdempotencyKey,
	roundTo,
} from "@mer/backend-platform"

/**
 * MER Tech public commerce facade (TECH-P0-2112).
 *
 * The public website never talks to the org-scoped commerce APIs and
 * never sends an org id, a customer id or a price: every call is
 * scoped by the published site key (resolved to the owner tenant by
 * MerPlatformService, demo/non-owner tenants refused), products are
 * resolved by slug through the public catalog gate (explicitly
 * published MER Tech only — seed/demo/draft rows are the same 404 as
 * a missing product), and lines are built from the catalog record so
 * the cart/checkout price authority reprices them again server-side.
 *
 * Guest ownership is bearer-token based, exactly like the commerce
 * modules: cart token, checkout token, and a guest token for
 * wishlist/compare (only its SHA-256 hash is stored as customerKey).
 * Shipping/tax are computed here from the shipping-tax authority when
 * the tenant configured methods/tax classes; when nothing is
 * configured the fee/tax stay 0 and the quote says so honestly
 * (MER confirms delivery before payment — no invented fee).
 * Placing an order captures a CRM lead and an admin notification
 * (both best-effort, deduped by order code; a hook failure never
 * rolls back a placed order).
 */

type Record_ = Record<string, unknown>

export interface TechCatalogPort {
	publicCatalogDetail(tenantId: string, slug: string): Promise<unknown>
	createReview(
		tenantId: string,
		productId: string,
		input: Record_,
		options?: {
			verifiedPurchase?: boolean
			orderId?: string
			orderCode?: string
			forcePending?: boolean
			idempotencyKey?: string
		},
	): Promise<unknown>
	publicProductReviews(
		tenantId: string,
		productId: string,
		page?: { page?: unknown; pageSize?: unknown },
	): Promise<unknown>
}

export interface TechLineInput {
	productId: string
	variantId?: string
	sku: string
	slug?: string
	name: string
	unitPriceVnd: number
	quantity: number
	imageUrl?: string
}

export interface TechCartPort {
	createCart(
		tenantId: string,
		input: { items?: TechLineInput[] },
	): Promise<unknown>
	requireOwnedCart(
		tenantId: string,
		cartId: string,
		accessToken: string | undefined,
	): unknown
	addItem(
		tenantId: string,
		cartId: string,
		input: TechLineInput,
		options: { accessToken?: string },
	): Promise<unknown>
	updateItemQuantity(
		tenantId: string,
		cartId: string,
		itemId: string,
		quantity: number,
		options: { accessToken?: string },
	): unknown
	removeItem(
		tenantId: string,
		cartId: string,
		itemId: string,
		options: { accessToken?: string },
	): unknown
	clearCart(
		tenantId: string,
		cartId: string,
		options: { accessToken?: string },
	): unknown
	applyCoupon(
		tenantId: string,
		cartId: string,
		input: { couponCode: string; discountVnd: number },
		options: { accessToken?: string },
	): unknown
	removeCoupon(
		tenantId: string,
		cartId: string,
		options: { accessToken?: string },
	): unknown
}

export interface TechCheckoutDetails {
	customer?: { name: string; phone: string; email?: string }
	address?: {
		province: string
		district: string
		ward: string
		detail: string
		note?: string
	}
	shippingMethod?: string
	shippingFeeVnd?: number
	paymentMethod?: (typeof PAYMENT_METHODS)[number]
	taxVnd?: number
	taxClassId?: string
	couponCode?: string
	customerNote?: string
}

export interface TechCheckoutPort {
	createSession(
		tenantId: string,
		input: TechCheckoutDetails & {
			cartId?: string
			cartAccessToken?: string
			items?: TechLineInput[]
		},
	): Promise<unknown>
	requireOwnedSession(
		tenantId: string,
		sessionId: string,
		accessToken: string | undefined,
	): unknown
	updateSession(
		tenantId: string,
		sessionId: string,
		input: TechCheckoutDetails,
		options: { accessToken?: string },
	): unknown
	placeOrder(
		tenantId: string,
		sessionId: string,
		input: TechCheckoutDetails & { idempotencyKey: string },
		options: { accessToken?: string },
	): Promise<unknown>
	cancelSession(
		tenantId: string,
		sessionId: string,
		options: { accessToken?: string },
	): unknown
}

export interface TechListItemInput {
	customerKey: string
	productId: string
	slug?: string | null
	imageUrl?: string | null
	productName?: string | null
	priceVnd?: number | null
}

export interface TechListsPort {
	addToWishlist(tenantId: string, input: TechListItemInput): unknown
	listWishlist(tenantId: string, customerKey: string): unknown[]
	removeFromWishlist(
		tenantId: string,
		input: { customerKey: string; productId: string },
	): unknown
	addToCompare(tenantId: string, input: TechListItemInput): unknown
	listCompare(tenantId: string, customerKey: string): unknown[]
	removeFromCompare(
		tenantId: string,
		input: { customerKey: string; productId: string },
	): unknown
	clearCompare(tenantId: string, customerKey: string): unknown
}

export interface TechShippingTaxPort {
	listMethods(tenantId: string): { name: string; active: boolean }[]
	quoteShipping(
		tenantId: string,
		input: { subtotalVnd: number; province?: string },
	): {
		options: {
			methodId: string
			name: string
			feeVnd: number
			freeApplied: boolean
			estimatedDaysMin: number | null
			estimatedDaysMax: number | null
		}[]
	}
	listTaxClasses(
		tenantId: string,
	): { id: string; name: string; ratePercent?: number; active: boolean }[]
	calculateTax(
		tenantId: string,
		input: { taxClassId: string; amountVnd: number; province?: string },
	): { taxVnd: number }
}

export interface TechOrdersPort {
	trackOrder(tenantId: string, code: string, phone: string): unknown
}

export interface TechCrmPort {
	captureLead(
		tenantId: string,
		input: {
			submissionId: string
			kind: string
			pillar: "tech"
			sourcePath?: string
			channel?: string
			name: string
			phone: string
			email?: string
			subject?: string
			message?: string
		},
	): { id: string; customerId: string }
}

export interface TechNotificationsPort {
	compose(
		orgId: string,
		input: Record_,
		actorId: string,
	): { created: number; deduped: number }
}

export interface MerTechCommerceDeps {
	catalog?: TechCatalogPort
	cart?: TechCartPort
	checkout?: TechCheckoutPort
	lists?: TechListsPort
	shippingTax?: TechShippingTaxPort
	orders?: TechOrdersPort
	crm?: TechCrmPort
	notifications?: TechNotificationsPort
}

export interface MerTechCommerceContext {
	/** Published site key -> owner tenant (throws 404 when unknown). */
	resolveTenant(siteKey: string): string
	/** False for demo / non-owner tenants: Tech commerce is refused. */
	tenantAllowed(tenant: string): boolean
	rateLimit(
		tenant: string,
		ip: string,
		bucket: string,
		max: number,
		windowMs?: number,
	): void
}

const PAYMENT_METHODS = [
	"cod",
	"bank-transfer",
	"bank-qr",
	"wallet",
	"gateway",
	"card",
	"cash",
] as const
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const GUEST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/
const MAX_QTY = 999

function isRecord(value: unknown): value is Record_ {
	return typeof value === "object" && value !== null && !Array.isArray(value)
}
function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : ""
}
function num(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? value : 0
}
function record(value: unknown): Record_ {
	return isRecord(value) ? value : {}
}
function rows(value: unknown): Record_[] {
	return Array.isArray(value) ? value.filter(isRecord) : []
}

interface ResolvedLine {
	productId: string
	variantId?: string
	sku: string
	slug: string
	name: string
	unitPriceVnd: number
	quantity: number
	imageUrl?: string
	availableQuantity: number | null
}

export class MerTechCommerceFacade {
	constructor(
		private readonly deps: MerTechCommerceDeps,
		private readonly ctx: MerTechCommerceContext,
	) {}

	/* ── shared guards ─────────────────────────────────────────────── */

	private tenant(
		siteKey: string,
		ip: string,
		bucket: string,
		max: number,
		windowMs?: number,
	): string {
		const tenant = this.ctx.resolveTenant(siteKey)
		this.ctx.rateLimit(tenant, ip, bucket, max, windowMs)
		if (!this.ctx.tenantAllowed(tenant)) {
			// Demo / non-owner tenant: indistinguishable from no site.
			throw new ApiError(
				"MER_PLATFORM_SITE_NOT_FOUND",
				"Published site not found",
				404,
				{},
			)
		}
		return tenant
	}

	private require<T>(port: T | undefined, surface: string): T {
		if (!port) {
			throw new ApiError(
				"MER_PLATFORM_SURFACE_UNAVAILABLE",
				`The ${surface} surface is not available on this site yet`,
				503,
				{ surface },
			)
		}
		return port
	}

	private body(input: unknown): Record_ {
		if (!isRecord(input)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"request body must be an object",
				400,
				{
					fields: [
						{
							field: "body",
							code: "INVALID_TYPE",
							message: "request body must be an object",
						},
					],
				},
			)
		}
		return input
	}

	private locale(v: FieldValidator, body: Record_): "vi" | "en" {
		const raw = text(body.locale)
		if (!raw) return "vi"
		if (raw !== "vi" && raw !== "en") {
			v.add("locale", "INVALID_ENUM", "locale must be vi or en")
			return "vi"
		}
		return raw
	}

	private honeypot(body: Record_): boolean {
		return text(body.website) !== ""
	}

	private guestKey(v: FieldValidator, token: string | undefined): string {
		const raw = text(token)
		if (!GUEST_TOKEN_PATTERN.test(raw)) {
			v.add(
				"guestToken",
				"INVALID_TOKEN",
				"a guest token (16-128 chars) is required",
			)
			return ""
		}
		return `guest:${createHash("sha256").update(raw).digest("hex")}`
	}

	/**
	 * Resolve one shopper line through the public catalog gate. The
	 * client sends slug (+ optional variant SKU/id) and quantity only;
	 * identity, name and price come from the catalog record, and the
	 * cart/checkout price authority reprices again downstream.
	 */
	private async resolveLine(
		tenant: string,
		raw: unknown,
		v: FieldValidator,
		prefix: string,
	): Promise<ResolvedLine | undefined> {
		const input = record(raw)
		const slug = text(input.slug).toLowerCase()
		const variantRef = text(input.variantSku ?? input.variantId)
		let quantity = 1
		if (input.quantity !== undefined) {
			const parsed = Number(input.quantity)
			if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_QTY) {
				v.add(
					`${prefix}.quantity`,
					"INVALID_QUANTITY",
					`quantity must be an integer between 1 and ${MAX_QTY}`,
				)
			} else {
				quantity = parsed
			}
		}
		if (!SLUG_PATTERN.test(slug) || slug.length > 220) {
			v.add(
				`${prefix}.slug`,
				"INVALID_SLUG",
				"slug must be a product permalink",
			)
			return undefined
		}
		const catalog = this.require(this.deps.catalog, "catalog")
		let product: Record_
		try {
			product = record(await catalog.publicCatalogDetail(tenant, slug))
		} catch (error) {
			if (error instanceof ApiError && error.status === 404) {
				v.add(
					`${prefix}.slug`,
					"PRODUCT_NOT_FOUND",
					"product is not published for MER Tech sale",
				)
				return undefined
			}
			throw error
		}
		const variants = rows(product.variants)
		const variant = variantRef
			? variants.find(
					(row) =>
						text(row.sku).toUpperCase() ===
							variantRef.toUpperCase() ||
						text(row.id) === variantRef,
				)
			: (variants.find((row) => row.isDefault === true) ?? variants[0])
		if (!variant || num(variant.priceVnd) <= 0) {
			v.add(
				`${prefix}.variantSku`,
				"VARIANT_NOT_FOUND",
				"variant is not available for this product",
			)
			return undefined
		}
		const available =
			typeof variant.availableQuantity === "number" &&
			Number.isFinite(variant.availableQuantity)
				? variant.availableQuantity
				: null
		if (available !== null && available < quantity) {
			v.add(
				`${prefix}.quantity`,
				"STOCK_INSUFFICIENT",
				available <= 0
					? "product is out of stock"
					: `only ${available} available`,
			)
			return undefined
		}
		const image = text(variant.image) || text(product.featuredImage)
		return {
			productId: text(product.id),
			variantId: text(variant.id) || undefined,
			sku: text(variant.sku),
			slug: text(product.slug) || slug,
			name: text(product.name),
			unitPriceVnd: roundTo(num(variant.priceVnd)),
			quantity,
			imageUrl: /^https?:\/\//i.test(image) ? image : undefined,
			availableQuantity: available,
		}
	}

	private async resolveProduct(
		tenant: string,
		slugRaw: unknown,
		v: FieldValidator,
		field = "slug",
	): Promise<Record_ | undefined> {
		const slug = text(slugRaw).toLowerCase()
		if (!SLUG_PATTERN.test(slug) || slug.length > 220) {
			v.add(field, "INVALID_SLUG", "slug must be a product permalink")
			return undefined
		}
		const catalog = this.require(this.deps.catalog, "catalog")
		try {
			return record(await catalog.publicCatalogDetail(tenant, slug))
		} catch (error) {
			if (error instanceof ApiError && error.status === 404) {
				v.add(
					field,
					"PRODUCT_NOT_FOUND",
					"product is not published for MER Tech sale",
				)
				return undefined
			}
			throw error
		}
	}

	/* ── sanitised views ───────────────────────────────────────────── */

	private cartView(cartRaw: unknown, includeToken = false): Record_ {
		const cart = record(cartRaw)
		const totals = record(cart.totals)
		return {
			id: text(cart.id),
			...(includeToken ? { accessToken: text(cart.accessToken) } : {}),
			status: text(cart.status),
			items: rows(cart.items).map((item) => ({
				id: text(item.id),
				productId: text(item.productId),
				variantId: text(item.variantId) || null,
				sku: text(item.sku),
				slug: text(item.slug) || null,
				name: text(item.name),
				unitPriceVnd: num(item.unitPriceVnd),
				quantity: num(item.quantity),
				imageUrl: text(item.imageUrl) || null,
				lineTotalVnd: num(item.lineTotalVnd),
			})),
			couponCode: text(cart.couponCode) || null,
			totals: {
				subtotalVnd: num(totals.subtotalVnd),
				discountVnd: num(totals.discountVnd),
				totalVnd: num(totals.totalVnd),
				itemCount: num(totals.itemCount),
				lineCount: num(totals.lineCount),
			},
			updatedAt: num(cart.updatedAt) || null,
		}
	}

	private sessionView(sessionRaw: unknown, includeToken = false): Record_ {
		const session = record(sessionRaw)
		const totals = record(session.totals)
		const customer = record(session.customer)
		const address = record(session.address)
		return {
			id: text(session.id),
			...(includeToken ? { accessToken: text(session.accessToken) } : {}),
			status: text(session.status),
			cartId: text(session.cartId) || null,
			items: rows(session.items).map((item) => ({
				productId: text(item.productId),
				variantId: text(item.variantId) || null,
				sku: text(item.sku),
				slug: text(item.slug) || null,
				name: text(item.name),
				unitPriceVnd: num(item.unitPriceVnd),
				quantity: num(item.quantity),
				imageUrl: text(item.imageUrl) || null,
				lineTotalVnd: num(item.lineTotalVnd),
			})),
			customer: text(customer.name)
				? {
						name: text(customer.name),
						phone: text(customer.phone),
						email: text(customer.email) || null,
					}
				: null,
			address: text(address.province)
				? {
						province: text(address.province),
						district: text(address.district),
						ward: text(address.ward),
						detail: text(address.detail),
						note: text(address.note) || null,
					}
				: null,
			couponCode: text(session.couponCode) || null,
			shippingMethod: text(session.shippingMethod) || null,
			paymentMethod: text(session.paymentMethod) || null,
			taxClassId: text(session.taxClassId) || null,
			totals: {
				subtotalVnd: num(totals.subtotalVnd),
				discountVnd: num(totals.discountVnd),
				shippingFeeVnd: num(totals.shippingFeeVnd),
				taxVnd: num(totals.taxVnd),
				grandTotalVnd: num(totals.grandTotalVnd),
				itemCount: num(totals.itemCount),
			},
			orderCode: text(session.orderCode) || null,
			expiresAt: num(session.expiresAt) || null,
		}
	}

	private orderView(orderRaw: unknown): Record_ {
		const order = record(orderRaw)
		const totals = record(order.totals)
		return {
			code: text(order.code),
			status: text(order.status),
			paymentStatus: text(order.paymentStatus),
			paymentMethod: text(order.paymentMethod),
			shippingMethod: text(order.shippingMethod) || null,
			couponCode: text(order.couponCode) || null,
			items: rows(order.items).map((item) => ({
				sku: text(item.sku),
				slug: text(item.slug) || null,
				name: text(item.name),
				quantity: num(item.quantity),
				unitPriceVnd: num(item.unitPriceVnd),
				lineTotalVnd: num(item.lineTotalVnd),
			})),
			totals: {
				subtotalVnd: num(totals.subtotalVnd),
				discountVnd: num(totals.discountVnd),
				shippingFeeVnd: num(totals.shippingFeeVnd),
				taxVnd: num(totals.taxVnd),
				grandTotalVnd: num(totals.grandTotalVnd),
			},
			createdAt: num(order.createdAt) || null,
		}
	}

	/* ── cart ──────────────────────────────────────────────────────── */

	async createCart(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			120,
		)
		const body = isRecord(input) ? input : {}
		const v = new FieldValidator()
		this.locale(v, body)
		const lines: ResolvedLine[] = []
		if (body.items !== undefined) {
			if (!Array.isArray(body.items) || body.items.length > 50) {
				v.add(
					"items",
					"INVALID_ITEMS",
					"items must be an array of at most 50 lines",
				)
			} else {
				for (const [index, raw] of body.items.entries()) {
					const line = await this.resolveLine(
						tenant,
						raw,
						v,
						`items[${index}]`,
					)
					if (line) lines.push(line)
				}
			}
		}
		v.throwIfInvalid()
		const cart = await this.require(this.deps.cart, "cart").createCart(
			tenant,
			{
				items: lines.map(
					({ availableQuantity: _available, ...line }) => line,
				),
			},
		)
		return this.cartView(cart, true)
	}

	getCart(
		siteKey: string,
		cartId: string,
		token: string | undefined,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			240,
		)
		return this.cartView(
			this.require(this.deps.cart, "cart").requireOwnedCart(
				tenant,
				text(cartId),
				token,
			),
		)
	}

	async addCartItem(
		siteKey: string,
		cartId: string,
		token: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			120,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		const line = await this.resolveLine(tenant, body, v, "item")
		v.throwIfInvalid()
		const { availableQuantity: _available, ...item } = line!
		const cart = await this.require(this.deps.cart, "cart").addItem(
			tenant,
			text(cartId),
			item,
			{ accessToken: token },
		)
		return this.cartView(cart)
	}

	updateCartItem(
		siteKey: string,
		cartId: string,
		itemId: string,
		token: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			120,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		const quantity = Number(body.quantity)
		if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
			v.add(
				"quantity",
				"INVALID_QUANTITY",
				`quantity must be an integer between 1 and ${MAX_QTY}`,
			)
		}
		v.throwIfInvalid()
		return this.cartView(
			this.require(this.deps.cart, "cart").updateItemQuantity(
				tenant,
				text(cartId),
				text(itemId),
				quantity,
				{ accessToken: token },
			),
		)
	}

	removeCartItem(
		siteKey: string,
		cartId: string,
		itemId: string,
		token: string | undefined,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			120,
		)
		return this.cartView(
			this.require(this.deps.cart, "cart").removeItem(
				tenant,
				text(cartId),
				text(itemId),
				{
					accessToken: token,
				},
			),
		)
	}

	clearCart(
		siteKey: string,
		cartId: string,
		token: string | undefined,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			60,
		)
		return this.cartView(
			this.require(this.deps.cart, "cart").clearCart(
				tenant,
				text(cartId),
				{
					accessToken: token,
				},
			),
		)
	}

	applyCoupon(
		siteKey: string,
		cartId: string,
		token: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			60,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		const couponCode = text(body.couponCode).toUpperCase()
		if (!couponCode || couponCode.length > 64) {
			v.add("couponCode", "REQUIRED", "couponCode is required")
		}
		v.throwIfInvalid()
		// discountVnd is a client claim the cart authority recomputes
		// from the coupon itself; pass 0 so nothing is ever minted here.
		return this.cartView(
			this.require(this.deps.cart, "cart").applyCoupon(
				tenant,
				text(cartId),
				{ couponCode, discountVnd: 0 },
				{ accessToken: token },
			),
		)
	}

	removeCoupon(
		siteKey: string,
		cartId: string,
		token: string | undefined,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-cart",
			60,
		)
		return this.cartView(
			this.require(this.deps.cart, "cart").removeCoupon(
				tenant,
				text(cartId),
				{
					accessToken: token,
				},
			),
		)
	}

	/* ── shipping / tax quote (server-computed) ────────────────────── */

	private quote(
		tenant: string,
		input: {
			subtotalVnd: number
			discountVnd: number
			province?: string
			shippingMethod?: string
			taxClassId?: string
		},
	): {
		subtotalVnd: number
		discountVnd: number
		shippingConfigured: boolean
		shippingOptions: {
			name: string
			feeVnd: number
			freeApplied: boolean
			estimatedDaysMin: number | null
			estimatedDaysMax: number | null
		}[]
		shippingMethod: string | null
		shippingFeeVnd: number
		taxConfigured: boolean
		taxClassId: string | null
		taxClassName: string | null
		taxVnd: number
		grandTotalVnd: number
	} {
		const shippingTax = this.deps.shippingTax
		const activeMethods = shippingTax
			? shippingTax.listMethods(tenant).filter((method) => method.active)
			: []
		const options =
			shippingTax && activeMethods.length > 0
				? shippingTax.quoteShipping(tenant, {
						subtotalVnd: input.subtotalVnd,
						province: input.province || undefined,
					}).options
				: []
		const selected = input.shippingMethod
			? options.find((option) => option.name === input.shippingMethod)
			: options[0]
		if (activeMethods.length > 0 && input.shippingMethod && !selected) {
			throw new ApiError(
				"SHIPPING_METHOD_UNAVAILABLE",
				"Shipping method is not available for this order",
				422,
				{ shippingMethod: input.shippingMethod },
			)
		}
		const activeTaxClasses = shippingTax
			? shippingTax
					.listTaxClasses(tenant)
					.filter((taxClass) => taxClass.active)
			: []
		// Tax is server-chosen: the named class when given, otherwise
		// the tenant's single/default active class. Never a client amount.
		const taxClass = input.taxClassId
			? activeTaxClasses.find((entry) => entry.id === input.taxClassId)
			: activeTaxClasses[0]
		if (input.taxClassId && !taxClass) {
			throw new ApiError(
				"TAX_CLASS_NOT_FOUND",
				"Tax class is not available",
				422,
				{
					taxClassId: input.taxClassId,
				},
			)
		}
		const taxableVnd = Math.max(0, input.subtotalVnd - input.discountVnd)
		const taxVnd =
			shippingTax && taxClass
				? shippingTax.calculateTax(tenant, {
						taxClassId: taxClass.id,
						amountVnd: taxableVnd,
						province: input.province || undefined,
					}).taxVnd
				: 0
		const shippingFeeVnd = selected?.feeVnd ?? 0
		return {
			subtotalVnd: input.subtotalVnd,
			discountVnd: input.discountVnd,
			shippingConfigured: activeMethods.length > 0,
			shippingOptions: options.map((option) => ({
				name: option.name,
				feeVnd: option.feeVnd,
				freeApplied: option.freeApplied,
				estimatedDaysMin: option.estimatedDaysMin,
				estimatedDaysMax: option.estimatedDaysMax,
			})),
			shippingMethod: selected?.name ?? null,
			shippingFeeVnd,
			taxConfigured: activeTaxClasses.length > 0,
			taxClassId: taxClass?.id ?? null,
			taxClassName: taxClass?.name ?? null,
			taxVnd,
			grandTotalVnd: taxableVnd + shippingFeeVnd + taxVnd,
		}
	}

	quoteCheckout(
		siteKey: string,
		token: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-checkout",
			120,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		const cartId = text(body.cartId)
		if (!cartId) v.add("cartId", "REQUIRED", "cartId is required")
		v.throwIfInvalid()
		const cart = record(
			this.require(this.deps.cart, "cart").requireOwnedCart(
				tenant,
				cartId,
				token,
			),
		)
		const totals = record(cart.totals)
		return this.quote(tenant, {
			subtotalVnd: num(totals.subtotalVnd),
			discountVnd: num(totals.discountVnd),
			province: text(body.province) || undefined,
			shippingMethod: text(body.shippingMethod) || undefined,
			taxClassId: text(body.taxClassId) || undefined,
		})
	}

	/* ── checkout ──────────────────────────────────────────────────── */

	/**
	 * Parse shopper details, collecting every field error at once.
	 * Money fields (shippingFeeVnd/taxVnd/discountVnd/unitPriceVnd)
	 * are deliberately not read: the server computes them.
	 */
	private parseDetails(
		body: Record_,
		v: FieldValidator,
		options: { requireAll: boolean },
	): TechCheckoutDetails {
		const details: TechCheckoutDetails = {}
		const customer = record(body.customer)
		if (options.requireAll || isRecord(body.customer)) {
			const name = text(customer.name)
			const phone = text(customer.phone)
			const email = text(customer.email)
			if (name.length < 2 || name.length > 255) {
				v.add("customer.name", "REQUIRED", "customer.name is required")
			}
			if (!phone || phone.length > 32) {
				v.add(
					"customer.phone",
					"REQUIRED",
					"customer.phone is required",
				)
			}
			if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
				v.add(
					"customer.email",
					"INVALID_EMAIL",
					"customer.email is not a valid email",
				)
			}
			details.customer = { name, phone, ...(email ? { email } : {}) }
		}
		const address = record(body.address)
		if (options.requireAll || isRecord(body.address)) {
			const parsed: NonNullable<TechCheckoutDetails["address"]> = {
				province: "",
				district: "",
				ward: "",
				detail: "",
			}
			for (const field of [
				"province",
				"district",
				"ward",
				"detail",
			] as const) {
				const value = text(address[field])
				if (!value || value.length > 255) {
					v.add(
						`address.${field}`,
						"REQUIRED",
						`address.${field} is required`,
					)
				}
				parsed[field] = value
			}
			if (text(address.note))
				parsed.note = text(address.note).slice(0, 1000)
			details.address = parsed
		}
		if (options.requireAll || body.paymentMethod !== undefined) {
			const paymentMethod = text(body.paymentMethod)
			if (
				!PAYMENT_METHODS.includes(
					paymentMethod as (typeof PAYMENT_METHODS)[number],
				)
			) {
				v.add(
					"paymentMethod",
					"INVALID_ENUM",
					`paymentMethod must be one of: ${PAYMENT_METHODS.join(", ")}`,
				)
			} else {
				details.paymentMethod =
					paymentMethod as (typeof PAYMENT_METHODS)[number]
			}
		}
		if (text(body.couponCode)) {
			details.couponCode = text(body.couponCode)
				.toUpperCase()
				.slice(0, 64)
		}
		if (text(body.customerNote)) {
			details.customerNote = text(body.customerNote).slice(0, 2000)
		}
		return details
	}

	async createCheckout(
		siteKey: string,
		cartToken: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-checkout",
			60,
			10 * 60_000,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		this.locale(v, body)
		const cartId = text(body.cartId)
		if (!cartId) v.add("cartId", "REQUIRED", "cartId is required")
		const details = this.parseDetails(body, v, { requireAll: true })
		v.throwIfInvalid()
		const cartPort = this.require(this.deps.cart, "cart")
		let cart = record(cartPort.requireOwnedCart(tenant, cartId, cartToken))
		if (
			text(details.couponCode) &&
			text(details.couponCode) !== text(cart.couponCode)
		) {
			// Validate + price the coupon through the cart authority now,
			// so an invented code fails before a session exists.
			cart = record(
				cartPort.applyCoupon(
					tenant,
					cartId,
					{ couponCode: text(details.couponCode), discountVnd: 0 },
					{ accessToken: cartToken },
				),
			)
		}
		const totals = record(cart.totals)
		const address = record(details.address)
		const quote = this.quote(tenant, {
			subtotalVnd: num(totals.subtotalVnd),
			discountVnd: num(totals.discountVnd),
			province: text(address.province) || undefined,
			shippingMethod: text(body.shippingMethod) || undefined,
			taxClassId: text(body.taxClassId) || undefined,
		})
		const session = await this.require(
			this.deps.checkout,
			"checkout",
		).createSession(tenant, {
			cartId,
			cartAccessToken: cartToken,
			...details,
			shippingMethod: quote.shippingMethod ?? undefined,
			shippingFeeVnd: quote.shippingFeeVnd,
			taxClassId: quote.taxClassId ?? undefined,
			taxVnd: quote.taxVnd,
		})
		return { ...this.sessionView(session, true), quote }
	}

	getCheckout(
		siteKey: string,
		sessionId: string,
		token: string | undefined,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-checkout",
			240,
		)
		return this.sessionView(
			this.require(this.deps.checkout, "checkout").requireOwnedSession(
				tenant,
				text(sessionId),
				token,
			),
		)
	}

	updateCheckout(
		siteKey: string,
		sessionId: string,
		token: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-checkout",
			120,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		this.locale(v, body)
		const details = this.parseDetails(body, v, { requireAll: false })
		v.throwIfInvalid()
		const checkout = this.require(this.deps.checkout, "checkout")
		const current = record(
			checkout.requireOwnedSession(tenant, text(sessionId), token),
		)
		const totals = record(current.totals)
		const address = isRecord(details.address)
			? record(details.address)
			: record(current.address)
		const quote = this.quote(tenant, {
			subtotalVnd: num(totals.subtotalVnd),
			discountVnd: num(totals.discountVnd),
			province: text(address.province) || undefined,
			shippingMethod:
				text(body.shippingMethod) ||
				text(current.shippingMethod) ||
				undefined,
			taxClassId:
				text(body.taxClassId) || text(current.taxClassId) || undefined,
		})
		const session = checkout.updateSession(
			tenant,
			text(sessionId),
			{
				...details,
				shippingMethod: quote.shippingMethod ?? undefined,
				shippingFeeVnd: quote.shippingFeeVnd,
				taxClassId: quote.taxClassId ?? undefined,
				taxVnd: quote.taxVnd,
			},
			{ accessToken: token },
		)
		return { ...this.sessionView(session), quote }
	}

	async placeOrder(
		siteKey: string,
		sessionId: string,
		token: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-checkout",
			30,
			10 * 60_000,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		this.locale(v, body)
		const idempotencyKey = text(body.idempotencyKey)
		if (!idempotencyKey || idempotencyKey.length > 128) {
			v.add("idempotencyKey", "REQUIRED", "idempotencyKey is required")
		}
		const hasDetails =
			isRecord(body.customer) ||
			isRecord(body.address) ||
			body.paymentMethod !== undefined ||
			body.shippingMethod !== undefined ||
			body.taxClassId !== undefined ||
			body.couponCode !== undefined
		const details = hasDetails
			? this.parseDetails(body, v, { requireAll: false })
			: {}
		v.throwIfInvalid()
		if (this.honeypot(body)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"request could not be accepted",
				400,
				{
					fields: [
						{
							field: "website",
							code: "REJECTED",
							message: "request could not be accepted",
						},
					],
				},
			)
		}
		const checkout = this.require(this.deps.checkout, "checkout")
		// Recompute shipping/tax server-side at the moment of sale so a
		// stale session fee can never undercharge (or overcharge).
		const current = record(
			checkout.requireOwnedSession(tenant, text(sessionId), token),
		)
		let placement: TechCheckoutDetails & { idempotencyKey: string } = {
			idempotencyKey,
			...details,
		}
		if (text(current.status) === "open") {
			const totals = record(current.totals)
			const address = isRecord(details.address)
				? record(details.address)
				: record(current.address)
			const quote = this.quote(tenant, {
				subtotalVnd: num(totals.subtotalVnd),
				discountVnd: num(totals.discountVnd),
				province: text(address.province) || undefined,
				shippingMethod:
					text(body.shippingMethod) ||
					text(current.shippingMethod) ||
					undefined,
				taxClassId:
					text(body.taxClassId) ||
					text(current.taxClassId) ||
					undefined,
			})
			placement = {
				...placement,
				shippingMethod: quote.shippingMethod ?? undefined,
				shippingFeeVnd: quote.shippingFeeVnd,
				taxClassId: quote.taxClassId ?? undefined,
				taxVnd: quote.taxVnd,
			}
		}
		const result = record(
			await checkout.placeOrder(tenant, text(sessionId), placement, {
				accessToken: token,
			}),
		)
		const order = record(result.order)
		const replayed = result.replayed === true
		if (!replayed && text(order.code)) {
			this.afterOrderPlaced(tenant, order)
		}
		return {
			order: this.orderView(order),
			session: this.sessionView(result.session),
			replayed,
		}
	}

	/** CRM lead + admin notification, deduped by order code. */
	private afterOrderPlaced(tenant: string, order: Record_): void {
		const customer = record(order.customer)
		const totals = record(order.totals)
		const code = text(order.code)
		try {
			this.deps.crm?.captureLead(tenant, {
				submissionId: `tech-order:${code}`,
				kind: "order",
				pillar: "tech",
				sourcePath: "/mer-tech/thanh-toan",
				channel: "web",
				name: text(customer.name),
				phone: text(customer.phone),
				email: text(customer.email) || undefined,
				subject: `Đơn MER Tech ${code}`,
				message: rows(order.items)
					.map(
						(item) =>
							`- ${text(item.name)} (${text(item.sku)}) × ${num(item.quantity)} = ${num(item.lineTotalVnd)} VND`,
					)
					.concat([`Tổng: ${num(totals.grandTotalVnd)} VND`])
					.join("\n"),
			})
		} catch {
			// Lead capture must never fail a placed order.
		}
		try {
			this.deps.notifications?.compose(
				tenant,
				{
					recipientRoles: ["owner", "admin"],
					tab: "alerts",
					category: "order",
					severity: "info",
					title: `Đơn MER Tech mới ${code}`,
					body: `${text(customer.name)} · ${text(customer.phone)} · ${num(totals.grandTotalVnd)} VND`,
					dedupeKey: `tech-order:${code}`,
					metadata: { orderCode: code, source: "mer-tech-checkout" },
				},
				"system",
			)
		} catch {
			// Notification hook is best-effort by design.
		}
	}

	cancelCheckout(
		siteKey: string,
		sessionId: string,
		token: string | undefined,
		meta: { ip?: string } = {},
	): Record_ {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-checkout",
			60,
		)
		return this.sessionView(
			this.require(this.deps.checkout, "checkout").cancelSession(
				tenant,
				text(sessionId),
				{ accessToken: token },
			),
		)
	}

	/* ── reviews (catalog store, verified by real order) ───────────── */

	async listReviews(
		siteKey: string,
		slug: string,
		query: { page?: unknown; pageSize?: unknown },
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-reviews",
			240,
		)
		const v = new FieldValidator()
		const product = await this.resolveProduct(tenant, slug, v)
		v.throwIfInvalid()
		const result = record(
			await this.require(
				this.deps.catalog,
				"catalog",
			).publicProductReviews(tenant, text(product!.id), query),
		)
		return { slug: text(product!.slug), ...result }
	}

	async createReview(
		siteKey: string,
		slug: string,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-reviews",
			20,
			10 * 60_000,
		)
		const body = this.body(input)
		if (this.honeypot(body)) {
			return { id: "", status: "pending", verifiedPurchase: false }
		}
		const v = new FieldValidator()
		this.locale(v, body)
		const authorName = text(body.authorName)
		const authorEmail = text(body.authorEmail)
		const rating = Number(body.rating)
		const title = text(body.title)
		const content = text(body.content)
		if (authorName.length < 2 || authorName.length > 150) {
			v.add("authorName", "REQUIRED", "authorName is required")
		}
		if (authorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorEmail)) {
			v.add(
				"authorEmail",
				"INVALID_EMAIL",
				"authorEmail is not a valid email",
			)
		}
		if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
			v.add(
				"rating",
				"INVALID_RATING",
				"rating must be an integer between 1 and 5",
			)
		}
		if (title.length > 255) v.add("title", "TOO_LONG", "title is too long")
		if (!content || content.length > 5000) {
			v.add(
				"content",
				"REQUIRED",
				"content is required (max 5000 characters)",
			)
		}
		const idempotencyKey = parseIdempotencyKey(body.idempotencyKey)
		if (idempotencyKey === null)
			v.add(
				"idempotencyKey",
				"INVALID",
				"idempotencyKey must be 8-128 characters of [A-Za-z0-9._:-]",
			)
		const orderCode = text(body.orderCode)
		const phone = text(body.phone)
		if ((orderCode && !phone) || (!orderCode && phone)) {
			v.add(
				"orderCode",
				"ORDER_PHONE_PAIR",
				"orderCode and phone must be provided together to verify a purchase",
			)
		}
		const product = await this.resolveProduct(tenant, slug, v)
		v.throwIfInvalid()

		// Verified badge: only a delivered order (code + checkout
		// phone) containing this product earns it. Any client-sent
		// verifiedPurchase flag is ignored entirely.
		let verifiedPurchase = false
		let orderId: string | undefined
		if (orderCode && phone) {
			let order: Record_
			try {
				order = record(
					this.require(this.deps.orders, "orders").trackOrder(
						tenant,
						orderCode,
						phone,
					),
				)
			} catch {
				throw new ApiError(
					"REVIEW_ORDER_NOT_VERIFIED",
					"Order code and phone do not match a delivered order for this product",
					422,
					{},
				)
			}
			const contains = rows(order.items).some(
				(item) => text(item.productId) === text(product!.id),
			)
			if (!contains || text(order.status) !== "delivered") {
				throw new ApiError(
					"REVIEW_ORDER_NOT_VERIFIED",
					"Order code and phone do not match a delivered order for this product",
					422,
					{},
				)
			}
			verifiedPurchase = true
			orderId = text(order.id) || undefined
		}
		const review = record(
			await this.require(this.deps.catalog, "catalog").createReview(
				tenant,
				text(product!.id),
				{
					authorName,
					authorEmail: authorEmail || undefined,
					rating,
					title: title || undefined,
					content,
				},
				{
					verifiedPurchase,
					orderId,
					orderCode: verifiedPurchase ? orderCode : undefined,
					forcePending: true,
					...(idempotencyKey ? { idempotencyKey } : {}),
				},
			),
		)
		return {
			id: text(review.id),
			status: text(review.status) || "pending",
			verifiedPurchase,
			slug: text(product!.slug),
		}
	}

	/* ── wishlist / compare (guest token) ──────────────────────────── */

	private listView(items: unknown[]): Record_[] {
		return items.map((raw) => {
			const item = record(raw)
			return {
				id: text(item.id),
				productId: text(item.productId),
				slug: text(item.slug) || null,
				imageUrl: text(item.imageUrl) || null,
				productName: text(item.productName) || null,
				priceVnd:
					typeof item.priceVnd === "number" && item.priceVnd > 0
						? item.priceVnd
						: null,
				createdAt: num(item.createdAt) || null,
			}
		})
	}

	/**
	 * Enrich stored list rows with the live public catalog record so a
	 * price/name change (or an unpublish) is reflected honestly:
	 * unpublished rows stay listed but flagged unavailable, never
	 * priced from the stale snapshot.
	 */
	private async enrichList(
		tenant: string,
		items: unknown[],
	): Promise<Record_[]> {
		const views = this.listView(items)
		return Promise.all(
			views.map(async (view) => {
				const slug = text(view.slug)
				if (!slug) return { ...view, available: false }
				try {
					const product = record(
						await this.require(
							this.deps.catalog,
							"catalog",
						).publicCatalogDetail(tenant, slug),
					)
					const variants = rows(product.variants)
					return {
						...view,
						productName: text(product.name) || view.productName,
						priceVnd:
							typeof product.priceVnd === "number" &&
							product.priceVnd > 0
								? product.priceVnd
								: view.priceVnd,
						imageUrl: text(product.featuredImage) || view.imageUrl,
						available: variants.length > 0,
						stockStatus: text(product.stockStatus) || null,
						brand: text(product.brandName) || null,
						categorySlug: text(product.categorySlug) || null,
						attributes: isRecord(product.attributes)
							? product.attributes
							: {},
						rating: isRecord(product.rating)
							? product.rating
							: null,
						variants: variants.map((variant) => ({
							sku: text(variant.sku),
							priceVnd: num(variant.priceVnd),
							attributes: isRecord(variant.attributes)
								? variant.attributes
								: {},
						})),
					}
				} catch {
					return { ...view, available: false, priceVnd: null }
				}
			}),
		)
	}

	private async addToList(
		kind: "wishlist" | "compare",
		siteKey: string,
		guestToken: string | undefined,
		input: unknown,
		meta: { ip?: string },
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-lists",
			120,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		this.locale(v, body)
		const customerKey = this.guestKey(v, guestToken)
		const product = await this.resolveProduct(tenant, body.slug, v)
		v.throwIfInvalid()
		const image = text(product!.featuredImage)
		const payload = {
			customerKey,
			productId: text(product!.id),
			slug: text(product!.slug),
			imageUrl: /^https?:\/\//i.test(image) ? image : null,
			productName: text(product!.name),
			priceVnd:
				typeof product!.priceVnd === "number" && product!.priceVnd > 0
					? roundTo(product!.priceVnd)
					: null,
		}
		const lists = this.require(this.deps.lists, "wishlist")
		if (kind === "wishlist") lists.addToWishlist(tenant, payload)
		else lists.addToCompare(tenant, payload)
		const items =
			kind === "wishlist"
				? lists.listWishlist(tenant, customerKey)
				: lists.listCompare(tenant, customerKey)
		return { items: await this.enrichList(tenant, items) }
	}

	private async removeFromList(
		kind: "wishlist" | "compare",
		siteKey: string,
		guestToken: string | undefined,
		input: unknown,
		meta: { ip?: string },
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-lists",
			120,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		const customerKey = this.guestKey(v, guestToken)
		const slug = text(body.slug).toLowerCase()
		const productId = text(body.productId)
		if (!slug && !productId) {
			v.add("slug", "REQUIRED", "slug is required")
		}
		v.throwIfInvalid()
		const lists = this.require(this.deps.lists, "wishlist")
		const current =
			kind === "wishlist"
				? lists.listWishlist(tenant, customerKey)
				: lists.listCompare(tenant, customerKey)
		const target = current
			.map(record)
			.find(
				(item) =>
					(productId && text(item.productId) === productId) ||
					(slug && text(item.slug).toLowerCase() === slug),
			)
		if (target) {
			const removal = { customerKey, productId: text(target.productId) }
			if (kind === "wishlist") lists.removeFromWishlist(tenant, removal)
			else lists.removeFromCompare(tenant, removal)
		}
		const items =
			kind === "wishlist"
				? lists.listWishlist(tenant, customerKey)
				: lists.listCompare(tenant, customerKey)
		return { items: await this.enrichList(tenant, items) }
	}

	async listWishlist(
		siteKey: string,
		guestToken: string | undefined,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-lists",
			240,
		)
		const v = new FieldValidator()
		const customerKey = this.guestKey(v, guestToken)
		v.throwIfInvalid()
		const items = this.require(this.deps.lists, "wishlist").listWishlist(
			tenant,
			customerKey,
		)
		return { items: await this.enrichList(tenant, items) }
	}

	addWishlist(
		siteKey: string,
		guestToken: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		return this.addToList("wishlist", siteKey, guestToken, input, meta)
	}

	removeWishlist(
		siteKey: string,
		guestToken: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		return this.removeFromList("wishlist", siteKey, guestToken, input, meta)
	}

	async listCompare(
		siteKey: string,
		guestToken: string | undefined,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-lists",
			240,
		)
		const v = new FieldValidator()
		const customerKey = this.guestKey(v, guestToken)
		v.throwIfInvalid()
		const items = this.require(this.deps.lists, "compare").listCompare(
			tenant,
			customerKey,
		)
		return { items: await this.enrichList(tenant, items) }
	}

	addCompare(
		siteKey: string,
		guestToken: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		return this.addToList("compare", siteKey, guestToken, input, meta)
	}

	removeCompare(
		siteKey: string,
		guestToken: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		return this.removeFromList("compare", siteKey, guestToken, input, meta)
	}

	async clearCompare(
		siteKey: string,
		guestToken: string | undefined,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-lists",
			60,
		)
		const v = new FieldValidator()
		const customerKey = this.guestKey(v, guestToken)
		v.throwIfInvalid()
		this.require(this.deps.lists, "compare").clearCompare(
			tenant,
			customerKey,
		)
		return { items: [] }
	}

	/** Move available wishlist rows into the guest cart (server-priced). */
	async moveWishlistToCart(
		siteKey: string,
		guestToken: string | undefined,
		cartToken: string | undefined,
		input: unknown,
		meta: { ip?: string } = {},
	): Promise<Record_> {
		const tenant = this.tenant(
			siteKey,
			meta.ip ?? "unknown",
			"tech-lists",
			60,
		)
		const body = this.body(input)
		const v = new FieldValidator()
		const customerKey = this.guestKey(v, guestToken)
		const cartId = text(body.cartId)
		if (!cartId) v.add("cartId", "REQUIRED", "cartId is required")
		v.throwIfInvalid()
		const lists = this.require(this.deps.lists, "wishlist")
		const cartPort = this.require(this.deps.cart, "cart")
		// Ownership first: a wrong cart token moves nothing.
		cartPort.requireOwnedCart(tenant, cartId, cartToken)
		const wanted = Array.isArray(body.slugs)
			? new Set(
					body.slugs
						.map((entry) => text(entry).toLowerCase())
						.filter(Boolean),
				)
			: null
		const moved: string[] = []
		const skipped: string[] = []
		for (const raw of lists.listWishlist(tenant, customerKey)) {
			const item = record(raw)
			const slug = text(item.slug).toLowerCase()
			if (!slug || (wanted && !wanted.has(slug))) continue
			const lineV = new FieldValidator()
			const line = await this.resolveLine(
				tenant,
				{ slug, quantity: 1 },
				lineV,
				"item",
			)
			if (!line) {
				skipped.push(slug)
				continue
			}
			const { availableQuantity: _available, ...cartItem } = line
			await cartPort.addItem(tenant, cartId, cartItem, {
				accessToken: cartToken,
			})
			lists.removeFromWishlist(tenant, {
				customerKey,
				productId: text(item.productId),
			})
			moved.push(slug)
		}
		const cart = cartPort.requireOwnedCart(tenant, cartId, cartToken)
		return { cart: this.cartView(cart), moved, skipped }
	}
}
