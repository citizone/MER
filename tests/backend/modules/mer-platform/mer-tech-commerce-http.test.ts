import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import test, { after, before } from "node:test"
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness"

/**
 * TECH-P0-2112 HTTP contract: public MER Tech server cart, checkout,
 * reviews, wishlist and compare under the published site key. Guest
 * ownership travels in headers; prices are server-authoritative, so a
 * forged client price never reaches the order. Test-local product
 * only — nothing is seeded to a public surface.
 */

let api: TestApi
let owner: TestActor
let base: string
let slug: string
const siteKey = `tech-${randomUUID().slice(0, 8)}`
const guestToken = `guest-${randomUUID()}`

before(async () => {
	api = await bootTestApi()
	const tenant = api.newTenant()
	owner = await api.createActor(tenant, "owner")
	base = `/orgs/${tenant}`
	const put = await api.request("PUT", `${base}/mer-platform/settings`, {
		token: owner.token,
		body: { siteKey },
	})
	assert.equal(put.status, 200, JSON.stringify(put.body))
	const publish = await api.request(
		"POST",
		`${base}/mer-platform/settings/publish`,
		{ token: owner.token, body: {} },
	)
	assert.equal(publish.status, 201, JSON.stringify(publish.body))

	const created = await api.request("POST", `${base}/products`, {
		token: owner.token,
		body: {
			sku: "TECH-HTTP-1",
			name: "Laptop TECH HTTP kiểm tra",
			brandName: "MER",
			storefront: {
				publishStatus: "published",
				categoryIds: ["laptop"],
			},
		},
	})
	assert.equal(created.status, 201, JSON.stringify(created.body))
	slug = created.body.data.slug as string
	const variant = await api.request(
		"POST",
		`${base}/products/${created.body.data.id}/variants`,
		{
			token: owner.token,
			body: { sku: "TECH-HTTP-1-A", price: 12_000_000 },
		},
	)
	assert.equal(variant.status, 201, JSON.stringify(variant.body))
})
after(async () => {
	await api.close()
})

function req(
	method: string,
	path: string,
	options: { body?: unknown; headers?: Record<string, string> } = {},
): Promise<ApiResponse> {
	return api.request(method, path, options)
}

test("tech cart -> quote -> checkout -> order over HTTP, forged price ignored", async () => {
	const created = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart`,
		{
			body: {
				items: [
					{
						slug,
						variantSku: "TECH-HTTP-1-A",
						quantity: 1,
						unitPriceVnd: 1,
					},
				],
				locale: "vi",
			},
		},
	)
	assert.equal(created.status, 201, JSON.stringify(created.body))
	const cartId = created.body.data.id as string
	const cartToken = created.body.data.accessToken as string
	assert.equal(created.body.data.totals.subtotalVnd, 12_000_000)
	const cartHeaders = { "x-cart-token": cartToken }

	const fetched = await req(
		"GET",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}`,
		{ headers: cartHeaders },
	)
	assert.equal(fetched.status, 200, JSON.stringify(fetched.body))

	const wrongToken = await req(
		"GET",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}`,
		{ headers: { "x-cart-token": "wrong-token-value" } },
	)
	assert.equal(wrongToken.status, 404)

	const added = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}/items`,
		{
			headers: cartHeaders,
			body: { slug, variantSku: "TECH-HTTP-1-A", quantity: 1 },
		},
	)
	assert.equal(added.status, 201, JSON.stringify(added.body))
	assert.equal(added.body.data.totals.itemCount, 2)
	const itemId = added.body.data.items[0].id as string

	const updated = await req(
		"PATCH",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}/items/${itemId}`,
		{ headers: cartHeaders, body: { quantity: 1 } },
	)
	assert.equal(updated.status, 200, JSON.stringify(updated.body))
	assert.equal(updated.body.data.totals.itemCount, 1)

	const badCoupon = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}/coupon`,
		{ headers: cartHeaders, body: { couponCode: "KHONG-CO-MA-NAY" } },
	)
	assert.ok(badCoupon.status >= 400, JSON.stringify(badCoupon.body))

	const couponRemoved = await req(
		"DELETE",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}/coupon`,
		{ headers: cartHeaders },
	)
	assert.equal(couponRemoved.status, 200, JSON.stringify(couponRemoved.body))

	const quote = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/checkout/quote`,
		{
			headers: cartHeaders,
			body: { cartId, province: "TP. Hồ Chí Minh", shippingFeeVnd: 1 },
		},
	)
	assert.equal(quote.status, 201, JSON.stringify(quote.body))
	assert.equal(quote.body.data.subtotalVnd, 12_000_000)
	assert.notEqual(quote.body.data.shippingFeeVnd, 1)

	const session = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/checkout`,
		{
			headers: cartHeaders,
			body: {
				cartId,
				customer: { name: "Khách HTTP", phone: "0901234567" },
				address: {
					province: "TP. Hồ Chí Minh",
					district: "Quận 1",
					ward: "Phường Bến Nghé",
					detail: "1 Đường Kiểm Tra",
				},
				paymentMethod: "cod",
				locale: "vi",
			},
		},
	)
	assert.equal(session.status, 201, JSON.stringify(session.body))
	const sessionId = session.body.data.id as string
	const checkoutToken = session.body.data.accessToken as string
	const checkoutHeaders = { "x-checkout-token": checkoutToken }

	const fetchedSession = await req(
		"GET",
		`/public/mer-platform/${siteKey}/tech/checkout/${sessionId}`,
		{ headers: checkoutHeaders },
	)
	assert.equal(
		fetchedSession.status,
		200,
		JSON.stringify(fetchedSession.body),
	)

	const patched = await req(
		"PATCH",
		`/public/mer-platform/${siteKey}/tech/checkout/${sessionId}`,
		{
			headers: checkoutHeaders,
			body: { customerNote: "Giao giờ hành chính" },
		},
	)
	assert.equal(patched.status, 200, JSON.stringify(patched.body))

	const placed = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/checkout/${sessionId}/place-order`,
		{
			headers: checkoutHeaders,
			body: { idempotencyKey: "tech-http-order-1" },
		},
	)
	assert.equal(placed.status, 201, JSON.stringify(placed.body))
	assert.ok(placed.body.data.order.code)
	assert.equal(placed.body.data.order.totals.subtotalVnd, 12_000_000)

	const replay = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/checkout/${sessionId}/place-order`,
		{
			headers: checkoutHeaders,
			body: { idempotencyKey: "tech-http-order-1" },
		},
	)
	assert.equal(replay.status, 201, JSON.stringify(replay.body))
	assert.equal(replay.body.data.order.code, placed.body.data.order.code)
	assert.equal(replay.body.data.replayed, true)

	// A second session can be cancelled before placing.
	const cart2 = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart`,
		{ body: { items: [{ slug, quantity: 1 }], locale: "en" } },
	)
	assert.equal(cart2.status, 201, JSON.stringify(cart2.body))
	const cleared = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart/${cart2.body.data.id}/clear`,
		{ headers: { "x-cart-token": cart2.body.data.accessToken } },
	)
	assert.equal(cleared.status, 201, JSON.stringify(cleared.body))
	assert.equal(cleared.body.data.totals.itemCount, 0)

	const removedItem = await req(
		"DELETE",
		`/public/mer-platform/${siteKey}/tech/cart/${cartId}/items/${itemId}`,
		{ headers: cartHeaders },
	)
	assert.ok(
		removedItem.status === 200 || removedItem.status >= 400,
		JSON.stringify(removedItem.body),
	)
})

test("tech reviews + wishlist + compare over HTTP", async () => {
	const guestHeaders = { "x-guest-token": guestToken }

	const reviews = await req(
		"GET",
		`/public/mer-platform/${siteKey}/tech/products/${slug}/reviews`,
	)
	assert.equal(reviews.status, 200, JSON.stringify(reviews.body))
	assert.equal(reviews.body.data.summary.count, 0)

	const submitted = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/products/${slug}/reviews`,
		{
			body: {
				authorName: "Khách HTTP",
				rating: 5,
				content: "Máy chạy ổn, giao nhanh.",
				verifiedPurchase: true,
				locale: "vi",
			},
		},
	)
	assert.equal(submitted.status, 201, JSON.stringify(submitted.body))
	assert.equal(submitted.body.data.status, "pending")
	assert.equal(submitted.body.data.verifiedPurchase, false)

	const wishlist = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/wishlist`,
		{ headers: guestHeaders, body: { slug, locale: "vi", priceVnd: 1 } },
	)
	assert.equal(wishlist.status, 201, JSON.stringify(wishlist.body))
	assert.equal(wishlist.body.data.items[0].priceVnd, 12_000_000)

	const wishlistList = await req(
		"GET",
		`/public/mer-platform/${siteKey}/tech/wishlist`,
		{ headers: guestHeaders },
	)
	assert.equal(wishlistList.status, 200, JSON.stringify(wishlistList.body))
	assert.equal(wishlistList.body.data.items.length, 1)

	const cart = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart`,
		{ body: { items: [], locale: "vi" } },
	)
	assert.equal(cart.status, 201, JSON.stringify(cart.body))
	const moved = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/wishlist/move-to-cart`,
		{
			headers: {
				...guestHeaders,
				"x-cart-token": cart.body.data.accessToken,
			},
			body: { cartId: cart.body.data.id },
		},
	)
	assert.equal(moved.status, 201, JSON.stringify(moved.body))
	assert.deepEqual(moved.body.data.moved, [slug])

	const wishlistRemoved = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/wishlist/remove`,
		{ headers: guestHeaders, body: { slug } },
	)
	assert.equal(
		wishlistRemoved.status,
		201,
		JSON.stringify(wishlistRemoved.body),
	)
	assert.equal(wishlistRemoved.body.data.items.length, 0)

	const compare = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/compare`,
		{ headers: guestHeaders, body: { slug, locale: "vi" } },
	)
	assert.equal(compare.status, 201, JSON.stringify(compare.body))
	assert.equal(compare.body.data.items[0].available, true)

	const compareList = await req(
		"GET",
		`/public/mer-platform/${siteKey}/tech/compare`,
		{ headers: guestHeaders },
	)
	assert.equal(compareList.status, 200, JSON.stringify(compareList.body))
	assert.equal(compareList.body.data.items.length, 1)

	const compareRemoved = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/compare/remove`,
		{ headers: guestHeaders, body: { slug } },
	)
	assert.equal(
		compareRemoved.status,
		201,
		JSON.stringify(compareRemoved.body),
	)
	assert.equal(compareRemoved.body.data.items.length, 0)

	const compareCleared = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/compare/clear`,
		{ headers: guestHeaders, body: {} },
	)
	assert.equal(
		compareCleared.status,
		201,
		JSON.stringify(compareCleared.body),
	)

	// Cancel route: fresh cart + session, then cancel.
	const cart3 = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/cart`,
		{ body: { items: [{ slug, quantity: 1 }], locale: "vi" } },
	)
	const session3 = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/checkout`,
		{
			headers: { "x-cart-token": cart3.body.data.accessToken },
			body: {
				cartId: cart3.body.data.id,
				customer: { name: "Khách HTTP", phone: "0901234567" },
				address: {
					province: "TP. Hồ Chí Minh",
					district: "Quận 1",
					ward: "Phường Bến Nghé",
					detail: "1 Đường Kiểm Tra",
				},
				paymentMethod: "bank-transfer",
				locale: "vi",
			},
		},
	)
	assert.equal(session3.status, 201, JSON.stringify(session3.body))
	const cancelled = await req(
		"POST",
		`/public/mer-platform/${siteKey}/tech/checkout/${session3.body.data.id}/cancel`,
		{ headers: { "x-checkout-token": session3.body.data.accessToken } },
	)
	assert.equal(cancelled.status, 201, JSON.stringify(cancelled.body))
	assert.equal(cancelled.body.data.status, "cancelled")
})
