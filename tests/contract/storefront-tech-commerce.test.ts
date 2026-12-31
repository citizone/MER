import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

/**
 * Storefront <-> backend connection (31/12/2026): the Nuxt storefront
 * places real orders through the MER Tech public commerce API
 * (server cart -> checkout session -> place-order) instead of the
 * submission inbox. The client sends slug + quantity + shopper
 * details only; prices/shipping/tax/discounts stay server-computed,
 * guest tokens travel in headers, and place-order is idempotent.
 */

const read = (path: string) => readFileSync(path, "utf8")
const api = read("apps/storefront/app/composables/useMerApi.ts")
const cartPage = read("apps/storefront/app/pages/gio-hang.vue")
const productPage = read("apps/storefront/app/pages/mer-tech/[slug].vue")

test("storefront api client wires tech cart/checkout/reviews/wishlist", () => {
	for (const path of [
		"/tech/cart",
		"/coupon",
		"/tech/checkout/quote",
		"/tech/checkout",
		"/place-order",
		"/reviews",
		"/tech/wishlist",
	]) {
		assert.ok(api.includes(path), `useMerApi must call ${path}`)
	}
	for (const header of ["x-cart-token", "x-checkout-token", "x-guest-token"]) {
		assert.ok(api.includes(header), `guest token header ${header}`)
	}
})

test("cart page places a real server order, never a client-priced one", () => {
	assert.match(cartPage, /createServerCart/)
	assert.match(cartPage, /createCheckout/)
	assert.match(cartPage, /placeOrder/)
	assert.match(cartPage, /idempotencyKey/)
	// No submission-inbox order and no client-declared totals/prices.
	assert.doesNotMatch(cartPage, /submitOrder/)
	assert.doesNotMatch(cartPage, /totalVnd:\s*total/)
	assert.doesNotMatch(cartPage, /unitPrice|priceVnd:\s*i\.gia/)
	// Payment select is seeded with a valid server enum default.
	assert.match(cartPage, /payment: "cod"/)
	assert.match(cartPage, /value="bank-qr"/)
	// Full structured address the checkout API validates.
	for (const field of ["province", "district", "ward", "detail"]) {
		assert.ok(cartPage.includes(field), `address field ${field}`)
	}
})

test("product page shows approved reviews and can submit/wishlist", () => {
	assert.match(productPage, /fetchReviews/)
	assert.match(productPage, /submitReview/)
	assert.match(productPage, /addWishlist/)
	assert.match(productPage, /verifiedPurchase/)
	// Rating select seeded at 5, never empty.
	assert.match(productPage, /rating: 5/)
})
