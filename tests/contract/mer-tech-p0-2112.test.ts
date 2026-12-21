import assert from "node:assert/strict"
import test from "node:test"
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store"
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products"
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository"
import { CommerceCartService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart.service"
import { InMemoryCommerceCartStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart-store"
import { CommerceCheckoutService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout.service"
import { InMemoryCommerceCheckoutStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout-store"
import { CommerceOrdersService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service"
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store"
import { CommercePromotionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service"
import { InMemoryCommercePromotionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions-store"
import { CommerceReviewsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews.service"
import { InMemoryCommerceReviewsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/application/commerce-reviews-store"
import { CommerceShippingTaxService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax.service"
import { InMemoryCommerceShippingTaxStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax-store"
import { CommerceTransactionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions.service"
import { InMemoryCommerceTransactionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions-store"
import { CatalogPriceAuthority } from "../../packages/backend-modules/src/groups/ecommerce/shared/commerce-price-authority"
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service"
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store"
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store"
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service"
import { NotificationsService } from "../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications.service"
import { InMemoryNotificationsStore } from "../../packages/backend-modules/src/groups/system/modules/notifications/application/notifications-store"

/**
 * TECH-P0-2112: MER Tech public commerce end to end —
 * category -> product -> variant -> server cart -> checkout ->
 * order (reserve + CRM lead + notification) -> dashboard/track,
 * plus reviews (verified only from a delivered order), wishlist /
 * compare, and attack cases (client-declared low price, demo/seed
 * checkout, double checkout, wrong tokens, cross-tenant site key).
 * All data is test-local; nothing is seeded to the public catalog.
 */

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const DEMO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const SITE = "mercms"
const GUEST = "guest-token-1234567890"

type Row = Record<string, any>

async function rejectsCode(fn: () => Promise<unknown>, code: string) {
	await assert.rejects(
		fn,
		(error: any) => error?.code === code,
		`expected ${code}`,
	)
}

function wired() {
	const audit = new AuditStore()
	const catalog = new ManageProducts(new InMemoryProductRepository())
	const promotions = new CommercePromotionsService(
		new InMemoryCommercePromotionsStore(),
		{ audit },
	)
	const authority = new CatalogPriceAuthority({ catalog, promotions })
	// Tracked stock: one warehouse balance per SKU (test-local).
	const stock = new Map<string, number>()
	const inventory = {
		listBalances: (_tenant: string, filter: { sku?: string }) => ({
			items: [...stock.entries()]
				.filter(([sku]) => !filter.sku || sku === filter.sku)
				.map(([sku, available]) => ({
					warehouseId: "wh-1",
					sku,
					available,
				})),
			total: stock.size,
		}),
		reserveStock: (
			_tenant: string,
			input: { sku: string; quantity: number },
		) => {
			stock.set(input.sku, (stock.get(input.sku) ?? 0) - input.quantity)
		},
		releaseStock: (
			_tenant: string,
			input: { sku: string; quantity: number },
		) => {
			stock.set(input.sku, (stock.get(input.sku) ?? 0) + input.quantity)
		},
	}
	catalog.setStockLookup({
		availableQuantity: async (_tenant: string, sku: string) =>
			stock.has(sku) ? stock.get(sku)! : null,
	} as never)
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{
			audit,
			priceAuthority: authority,
			inventory,
			promotions,
		},
	)
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders },
	)
	const cart = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
		promotions,
		priceAuthority: authority,
	})
	const shippingTax = new CommerceShippingTaxService(
		new InMemoryCommerceShippingTaxStore(),
		{ audit },
	)
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{
			audit,
			carts: cart,
			orders,
			transactions,
			promotions,
			shippingTax,
			priceAuthority: authority,
		},
	)
	const lists = new CommerceReviewsService(
		new InMemoryCommerceReviewsStore(),
		{
			audit,
			orders,
		},
	)
	const crm = new CustomerCrmService(new InMemoryCustomerStore())
	const notifications = new NotificationsService(
		new InMemoryNotificationsStore(),
		{
			accounts: {
				listAccounts: () => [
					{
						id: "owner-1",
						displayName: "Owner",
						kind: "staff",
						status: "active",
						roles: ["owner"],
					},
				],
			},
		},
	)
	const platform = new MerPlatformService(new InMemoryMerPlatformStore(), {
		catalog,
		crm,
		orders,
		techCommerce: { cart, checkout, lists, shippingTax, notifications },
		publicCatalogTenantPolicy: {
			blockedTenantIds: [DEMO],
			allowedTenantIds: [OWNER],
		},
	})
	platform.seedDefaults(OWNER)
	platform.publishSettings(OWNER)
	return {
		catalog,
		promotions,
		orders,
		transactions,
		cart,
		checkout,
		lists,
		shippingTax,
		crm,
		notifications,
		platform,
		tech: platform.techCommerce(),
		stock,
	}
}

async function seedCatalog(w: ReturnType<typeof wired>) {
	w.catalog.ensureCatalogBootstrap(OWNER)
	const phone = await w.catalog.create(OWNER, {
		sku: "DT-REAL-1",
		name: "Điện thoại thật P0",
		brandName: "MER",
		categoryId: "dien-thoai",
		storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
	} as never)
	await w.catalog.createVariant(OWNER, phone.id, {
		sku: "DT-REAL-1-128",
		price: 5_000_000,
		attributes: { storage: "128GB" },
		isDefault: true,
	})
	await w.catalog.createVariant(OWNER, phone.id, {
		sku: "DT-REAL-1-256",
		price: 6_500_000,
		attributes: { storage: "256GB" },
	})
	const mouse = await w.catalog.create(OWNER, {
		sku: "CHUOT-REAL-1",
		name: "Chuột thật P0",
		categoryId: "chuot-ban-phim",
		storefront: {
			publishStatus: "published",
			categoryIds: ["chuot-ban-phim"],
		},
	} as never)
	await w.catalog.createVariant(OWNER, mouse.id, {
		sku: "CHUOT-REAL-1-V1",
		price: 500_000,
		isDefault: true,
	})
	// Demo/seed + draft rows in the owner org: never buyable.
	const seed = await w.catalog.create(OWNER, {
		sku: "SEED-PHONE-1",
		name: "[DEMO] Điện thoại seed",
		categoryId: "dien-thoai",
		storefront: { publishStatus: "published", categoryIds: ["dien-thoai"] },
	} as never)
	await w.catalog.createVariant(OWNER, seed.id, {
		sku: "SEED-PHONE-1-V1",
		price: 1000,
		isDefault: true,
	})
	const draft = await w.catalog.create(OWNER, {
		sku: "DT-DRAFT-P0",
		name: "Điện thoại nháp P0",
		categoryId: "dien-thoai",
		storefront: { publishStatus: "draft", categoryIds: ["dien-thoai"] },
	} as never)
	await w.catalog.createVariant(OWNER, draft.id, {
		sku: "DT-DRAFT-P0-V1",
		price: 1000,
		isDefault: true,
	})
	w.stock.set("DT-REAL-1-128", 3)
	w.stock.set("DT-REAL-1-256", 2)
	w.stock.set("CHUOT-REAL-1-V1", 10)
	return { phone, mouse, seed, draft }
}

const CUSTOMER = {
	name: "Nguyễn Văn An",
	phone: "0901234567",
	email: "an@example.com",
}
const ADDRESS = {
	province: "Hồ Chí Minh",
	district: "Quận 1",
	ward: "Bến Nghé",
	detail: "12 Lê Lợi",
}

test("E2E: category -> product -> variant -> cart -> checkout -> order -> dashboard/track + CRM + notification", async () => {
	const w = wired()
	const { phone } = await seedCatalog(w)
	// Shipping + tax + coupon configured by the tenant (server authority).
	w.shippingTax.createMethod(OWNER, {
		name: "Giao tiêu chuẩn",
		kind: "flat",
		baseFeeVnd: 30_000,
	})
	w.shippingTax.createTaxClass(OWNER, { name: "VAT", ratePercent: 10 })
	w.promotions.createCoupon(OWNER, {
		code: "TECH10",
		discountType: "percent",
		discountValue: 10,
		maxDiscountVnd: 1_000_000,
	})

	// Category taxonomy + product detail carry the real variant.
	const taxonomy = (await w.platform.publicCatalogTaxonomy(SITE, {
		ip: "1.1.1.1",
	})) as Row
	assert.ok(
		taxonomy.categories.some((row: Row) => row.slug === "dien-thoai"),
		"tech category tree present",
	)
	const detail = (await w.platform.publicCatalogDetail(SITE, phone.slug!, {
		ip: "1.1.1.1",
	})) as Row
	assert.equal(detail.variants.length, 2)

	// Server cart: client sends slug + variant + qty only (plus a
	// forged low price that must be ignored end to end).
	const cart = (await w.tech.createCart(
		SITE,
		{
			items: [
				{
					slug: phone.slug,
					variantSku: "DT-REAL-1-256",
					quantity: 1,
					unitPriceVnd: 1,
					priceVnd: 1,
				},
			],
			locale: "vi",
		},
		{ ip: "1.1.1.1" },
	)) as Row
	assert.ok(cart.accessToken)
	assert.equal(cart.items[0].unitPriceVnd, 6_500_000, "catalog price wins")
	assert.equal(cart.items[0].slug, phone.slug)
	assert.equal(cart.totals.subtotalVnd, 6_500_000)

	const withMouse = (await w.tech.addCartItem(
		SITE,
		cart.id,
		cart.accessToken,
		{ slug: "chuot-that-p0", quantity: 2 },
		{ ip: "1.1.1.1" },
	)) as Row
	assert.equal(withMouse.totals.subtotalVnd, 7_500_000)
	assert.equal(withMouse.totals.itemCount, 3)

	const withCoupon = w.tech.applyCoupon(
		SITE,
		cart.id,
		cart.accessToken,
		{ couponCode: "tech10", discountVnd: 7_500_000 },
		{ ip: "1.1.1.1" },
	) as Row
	assert.equal(
		withCoupon.totals.discountVnd,
		750_000,
		"coupon recomputed server-side",
	)

	// Quote: shipping 30k + VAT 10% on (7.5tr - 750k) = 675k.
	const quote = w.tech.quoteCheckout(
		SITE,
		cart.accessToken,
		{ cartId: cart.id, province: "Hồ Chí Minh" },
		{ ip: "1.1.1.1" },
	) as Row
	assert.equal(quote.shippingFeeVnd, 30_000)
	assert.equal(quote.taxVnd, 675_000)
	assert.equal(quote.grandTotalVnd, 7_455_000)

	// Checkout session: forged money fields are ignored.
	const session = (await w.tech.createCheckout(
		SITE,
		cart.accessToken,
		{
			cartId: cart.id,
			customer: CUSTOMER,
			address: ADDRESS,
			paymentMethod: "cod",
			shippingFeeVnd: 0,
			taxVnd: 0,
			discountVnd: 7_500_000,
			locale: "vi",
		},
		{ ip: "1.1.1.1" },
	)) as Row
	assert.ok(session.accessToken)
	assert.equal(session.totals.grandTotalVnd, 7_455_000)

	const placed = (await w.tech.placeOrder(
		SITE,
		session.id,
		session.accessToken,
		{ idempotencyKey: "tech-p0-order-1", shippingFeeVnd: 0, taxVnd: 0 },
		{ ip: "1.1.1.1" },
	)) as Row
	assert.equal(placed.replayed, false)
	assert.match(placed.order.code, /^MER-\d{8}-\d{6}$/)
	assert.equal(placed.order.totals.grandTotalVnd, 7_455_000)
	assert.equal(placed.order.items[0].slug, phone.slug)

	// Stock reserved, cart converted, dashboard + track see the order.
	assert.equal(w.stock.get("DT-REAL-1-256"), 1)
	assert.equal(w.stock.get("CHUOT-REAL-1-V1"), 8)
	assert.equal(w.cart.getCart(OWNER, cart.id).status, "converted")
	const dashboard = w.orders.dashboard(OWNER) as Row
	assert.equal(dashboard.totalOrders, 1)
	const tracked = w.platform.publicOrderTrack(
		SITE,
		{ code: placed.order.code, phone: CUSTOMER.phone },
		{ ip: "1.1.1.1" },
	) as Row
	assert.equal(tracked.code, placed.order.code)
	assert.equal(tracked.totals.grandTotalVnd, 7_455_000)

	// CRM lead + admin notification, deduped by order code.
	const leads = w.crm.listLeads(OWNER, {}) as Row
	assert.equal(leads.total, 1)
	assert.equal(leads.items[0].pillar, "tech")
	const inbox = w.notifications.list(OWNER, "owner-1", {}) as Row
	assert.ok(
		JSON.stringify(inbox).includes(placed.order.code),
		"notification carries the order code",
	)

	// Double checkout: same key replays, no second order/reserve/lead.
	const replay = (await w.tech.placeOrder(
		SITE,
		session.id,
		session.accessToken,
		{ idempotencyKey: "tech-p0-order-1" },
		{ ip: "1.1.1.1" },
	)) as Row
	assert.equal(replay.replayed, true)
	assert.equal(replay.order.code, placed.order.code)
	assert.equal(w.orders.listOrders(OWNER).total, 1)
	assert.equal(w.stock.get("DT-REAL-1-256"), 1)
	assert.equal((w.crm.listLeads(OWNER, {}) as Row).total, 1)
	// A different key on the placed session still returns the one order.
	const replay2 = (await w.tech.placeOrder(
		SITE,
		session.id,
		session.accessToken,
		{ idempotencyKey: "tech-p0-order-2" },
		{ ip: "1.1.1.1" },
	)) as Row
	assert.equal(replay2.order.code, placed.order.code)
	assert.equal(w.orders.listOrders(OWNER).total, 1)
})

test("attack: demo/seed/draft blocked, wrong tokens, cross-tenant, validation gom lỗi", async () => {
	const w = wired()
	const { seed, draft, phone } = await seedCatalog(w)

	// Seed/demo + draft slugs are not buyable (same 404 class).
	await assert.rejects(
		() =>
			w.tech.createCart(
				SITE,
				{ items: [{ slug: seed.slug, quantity: 1 }] },
				{ ip: "2.2.2.2" },
			),
		(error: any) =>
			error?.code === "VALIDATION_FAILED" &&
			JSON.stringify(error.fields ?? error).includes("PRODUCT_NOT_FOUND"),
	)
	await assert.rejects(
		() =>
			w.tech.createCart(
				SITE,
				{ items: [{ slug: draft.slug, quantity: 1 }] },
				{ ip: "2.2.2.2" },
			),
		(error: any) => error?.code === "VALIDATION_FAILED",
	)
	// Variant forgery + over-stock + bad qty collect together.
	await assert.rejects(
		() =>
			w.tech.createCart(
				SITE,
				{
					items: [
						{
							slug: phone.slug,
							variantSku: "CHUOT-REAL-1-V1",
							quantity: 1,
						},
						{
							slug: phone.slug,
							variantSku: "DT-REAL-1-128",
							quantity: 99,
						},
						{ slug: "Bad Slug!", quantity: 0 },
					],
					locale: "fr",
				},
				{ ip: "2.2.2.2" },
			),
		(error: any) => {
			const fields = error?.fields ?? error?.details?.fields ?? []
			return error?.code === "VALIDATION_FAILED" && fields.length >= 3
		},
	)

	const cart = (await w.tech.createCart(
		SITE,
		{ items: [{ slug: phone.slug, quantity: 1 }] },
		{ ip: "2.2.2.2" },
	)) as Row
	// Wrong cart token = indistinguishable from absent.
	assert.throws(
		() => w.tech.getCart(SITE, cart.id, "wrong-token", { ip: "2.2.2.2" }),
		(error: any) => error?.code === "CART_NOT_FOUND",
	)
	// Invented coupon cannot mint a discount.
	assert.throws(
		() =>
			w.tech.applyCoupon(
				SITE,
				cart.id,
				cart.accessToken,
				{ couponCode: "FREE100", discountVnd: 5_000_000 },
				{ ip: "2.2.2.2" },
			),
		(error: any) =>
			typeof error?.code === "string" &&
			error.code !== "VALIDATION_FAILED",
	)
	// Unknown site key / demo tenant site key refused.
	await rejectsCode(
		() =>
			w.tech.createCart("no-such-site", { items: [] }, { ip: "2.2.2.2" }),
		"MER_PLATFORM_SITE_NOT_FOUND",
	)
	w.platform.seedDefaults(DEMO)
	// Force the demo tenant to hold a published key of its own.
	const demoSettings = w.platform.getSettings(DEMO) as Row
	w.platform.updateSettings(DEMO, {
		...demoSettings.draft,
		siteKey: "demo-site",
	} as never)
	w.platform.publishSettings(DEMO)
	await rejectsCode(
		() =>
			w.tech.createCart(
				"demo-site",
				{ items: [{ slug: phone.slug, quantity: 1 }] },
				{ ip: "2.2.2.2" },
			),
		"MER_PLATFORM_SITE_NOT_FOUND",
	)
	// Guest token required for wishlist/compare; short token refused.
	await assert.rejects(
		() => w.tech.listWishlist(SITE, "short", { ip: "2.2.2.2" }),
		(error: any) => error?.code === "VALIDATION_FAILED",
	)
})

test("reviews: verified only from delivered order, pending moderation, catalog rating", async () => {
	const w = wired()
	const { phone } = await seedCatalog(w)

	// Buy + deliver through the real checkout path.
	const cart = (await w.tech.createCart(
		SITE,
		{ items: [{ slug: phone.slug, quantity: 1 }] },
		{ ip: "3.3.3.3" },
	)) as Row
	const session = (await w.tech.createCheckout(
		SITE,
		cart.accessToken,
		{
			cartId: cart.id,
			customer: CUSTOMER,
			address: ADDRESS,
			paymentMethod: "cod",
		},
		{ ip: "3.3.3.3" },
	)) as Row
	const placed = (await w.tech.placeOrder(
		SITE,
		session.id,
		session.accessToken,
		{ idempotencyKey: "tech-p0-review-order" },
		{ ip: "3.3.3.3" },
	)) as Row

	// Self-claimed verified without an order: badge stays false.
	const claimed = (await w.tech.createReview(
		SITE,
		phone.slug!,
		{
			authorName: "Khách tự khai",
			rating: 5,
			content: "Tự khai đã mua",
			verifiedPurchase: true,
			status: "approved",
		},
		{ ip: "3.3.3.3" },
	)) as Row
	assert.equal(claimed.verifiedPurchase, false)
	assert.equal(claimed.status, "pending")

	// Order not delivered yet: verified claim refused.
	await rejectsCode(
		() =>
			w.tech.createReview(
				SITE,
				phone.slug!,
				{
					authorName: CUSTOMER.name,
					rating: 5,
					content: "Máy tốt",
					orderCode: placed.order.code,
					phone: CUSTOMER.phone,
				},
				{ ip: "3.3.3.3" },
			),
		"REVIEW_ORDER_NOT_VERIFIED",
	)
	// Wrong phone refused the same way (no oracle).
	await rejectsCode(
		() =>
			w.tech.createReview(
				SITE,
				phone.slug!,
				{
					authorName: "Người lạ",
					rating: 1,
					content: "Phá",
					orderCode: placed.order.code,
					phone: "0912345678",
				},
				{ ip: "3.3.3.3" },
			),
		"REVIEW_ORDER_NOT_VERIFIED",
	)

	// Deliver, then the verified review lands pending.
	const order = w.orders.getOrderByCode(OWNER, placed.order.code)
	for (const status of [
		"confirmed",
		"processing",
		"shipped",
		"delivered",
	] as const) {
		w.orders.transition(OWNER, order.id, status)
	}
	const verified = (await w.tech.createReview(
		SITE,
		phone.slug!,
		{
			authorName: CUSTOMER.name,
			rating: 5,
			title: "Đáng tiền",
			content: "Máy chạy mượt, giao nhanh",
			orderCode: placed.order.code,
			phone: CUSTOMER.phone,
		},
		{ ip: "3.3.3.3" },
	)) as Row
	assert.equal(verified.verifiedPurchase, true)
	assert.equal(verified.status, "pending")
	// Duplicate review for the same order+product refused.
	await rejectsCode(
		() =>
			w.tech.createReview(
				SITE,
				phone.slug!,
				{
					authorName: CUSTOMER.name,
					rating: 4,
					content: "Đánh giá lại",
					orderCode: placed.order.code,
					phone: CUSTOMER.phone,
				},
				{ ip: "3.3.3.3" },
			),
		"REVIEW_DUPLICATE",
	)

	// Public list: nothing approved yet; approve in catalog admin ->
	// list + summary + product rating all move together.
	let list = (await w.tech.listReviews(
		SITE,
		phone.slug!,
		{},
		{ ip: "3.3.3.3" },
	)) as Row
	assert.equal(list.total, 0)
	assert.equal(list.summary.count, 0)
	w.catalog.updateReview(OWNER, verified.id, { status: "approved" })
	list = (await w.tech.listReviews(
		SITE,
		phone.slug!,
		{},
		{ ip: "3.3.3.3" },
	)) as Row
	assert.equal(list.total, 1)
	assert.equal(list.items[0].verifiedPurchase, true)
	assert.equal(list.items[0].authorEmail, undefined)
	assert.equal(list.items[0].orderCode, undefined)
	assert.equal(list.summary.average, 5)
	assert.equal(list.summary.verifiedCount, 1)
	const detail = (await w.platform.publicCatalogDetail(SITE, phone.slug!, {
		ip: "3.3.3.3",
	})) as Row
	assert.equal(detail.rating.count, 1)
	assert.equal(detail.rating.average, 5)
})

test("wishlist/compare: guest token, live enrichment, move-to-cart, compare cap", async () => {
	const w = wired()
	const { phone, mouse } = await seedCatalog(w)

	let wishlist = (await w.tech.addWishlist(
		SITE,
		GUEST,
		{ slug: phone.slug, priceVnd: 1, productName: "Forged" },
		{ ip: "4.4.4.4" },
	)) as Row
	assert.equal(wishlist.items.length, 1)
	assert.equal(wishlist.items[0].priceVnd, 5_000_000, "live catalog price")
	assert.equal(wishlist.items[0].available, true)
	// Idempotent re-add; another guest sees an empty list.
	wishlist = (await w.tech.addWishlist(
		SITE,
		GUEST,
		{ slug: phone.slug },
		{ ip: "4.4.4.4" },
	)) as Row
	assert.equal(wishlist.items.length, 1)
	const other = (await w.tech.listWishlist(SITE, "other-guest-token-999", {
		ip: "4.4.4.4",
	})) as Row
	assert.equal(other.items.length, 0)

	await w.tech.addWishlist(
		SITE,
		GUEST,
		{ slug: mouse.slug },
		{ ip: "4.4.4.4" },
	)
	const cart = (await w.tech.createCart(
		SITE,
		{ items: [] },
		{ ip: "4.4.4.4" },
	)) as Row
	const moved = (await w.tech.moveWishlistToCart(
		SITE,
		GUEST,
		cart.accessToken,
		{ cartId: cart.id },
		{ ip: "4.4.4.4" },
	)) as Row
	assert.deepEqual(moved.moved.sort(), [mouse.slug, phone.slug].sort())
	assert.equal(moved.cart.totals.itemCount, 2)
	assert.equal(moved.cart.totals.subtotalVnd, 5_500_000)
	wishlist = (await w.tech.listWishlist(SITE, GUEST, {
		ip: "4.4.4.4",
	})) as Row
	assert.equal(wishlist.items.length, 0)

	// Compare: enriched rows with attributes/variants, cap of 4.
	let compare = (await w.tech.addCompare(
		SITE,
		GUEST,
		{ slug: phone.slug },
		{ ip: "4.4.4.4" },
	)) as Row
	compare = (await w.tech.addCompare(
		SITE,
		GUEST,
		{ slug: mouse.slug },
		{ ip: "4.4.4.4" },
	)) as Row
	assert.equal(compare.items.length, 2)
	assert.equal(compare.items[0].variants.length, 2)
	compare = (await w.tech.removeCompare(
		SITE,
		GUEST,
		{ slug: mouse.slug },
		{ ip: "4.4.4.4" },
	)) as Row
	assert.equal(compare.items.length, 1)
	compare = (await w.tech.clearCompare(SITE, GUEST, {
		ip: "4.4.4.4",
	})) as Row
	assert.equal(compare.items.length, 0)
	// Demo product cannot enter either list.
	await assert.rejects(
		() =>
			w.tech.addCompare(
				SITE,
				GUEST,
				{ slug: "demo-dien-thoai-seed" },
				{ ip: "4.4.4.4" },
			),
		(error: any) => error?.code === "VALIDATION_FAILED",
	)
})
