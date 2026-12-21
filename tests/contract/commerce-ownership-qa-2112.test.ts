import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CommerceCartService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart.service";
import { InMemoryCommerceCartStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart-store";
import { CommerceCheckoutService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout.service";
import { InMemoryCommerceCheckoutStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout-store";
import { CommerceOrdersService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store";
import { CommerceTransactionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions.service";
import { InMemoryCommerceTransactionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions-store";
import { sanitizeRichHtml } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/product-storefront";

/**
 * QA-2112 regression: guest ownership must never be optional.
 * Cart/checkout mutations used to treat a MISSING access token as a
 * staff bypass (`options.accessToken ? requireOwned : require`), so
 * anyone who learned a cart/session id could mutate it by omitting
 * the header. Same class: public createCart honouring a claimed
 * customerId (returned that customer's cart + token), public merge
 * into any customerId, reusable recovery tokens, idempotency replay
 * without ownership, and regex-sanitizer XSS bypasses.
 */
const TENANT = "11111111-1111-4111-8111-111111111111";
const ITEM = {
	productId: "prod-1",
	sku: "SKU-1",
	name: "Widget",
	unitPriceVnd: 100_000,
	quantity: 1,
};
const CUSTOMER = { name: "Nguyễn Văn An", phone: "0901234567" };
const ADDRESS = {
	province: "TP. Hồ Chí Minh",
	district: "Quận 1",
	ward: "Bến Nghé",
	detail: "12 Lê Lợi",
};

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
		`expected ApiError ${code}`,
	);
}
async function rejectsCode(fn: () => Promise<unknown>, code: string) {
	await assert.rejects(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
		`expected ApiError ${code}`,
	);
}

function makeStack() {
	const audit = new AuditStore();
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
	});
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{ audit },
	);
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders },
	);
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{ audit, carts, orders, transactions },
	);
	return { carts, checkout, orders };
}

test("qa2112 cart: missing/empty token cannot mutate a guest cart", async () => {
	const { carts } = makeStack();
	const cart = await carts.createCart(TENANT, { items: [ITEM] });
	for (const accessToken of [undefined, "", "wrong-token"]) {
		await rejectsCode(
			() => carts.addItem(TENANT, cart.id, ITEM, { accessToken }),
			"CART_NOT_FOUND",
		);
		throwsCode(
			() =>
				carts.updateItemQuantity(TENANT, cart.id, cart.items[0]!.id, 5, {
					accessToken,
				}),
			"CART_NOT_FOUND",
		);
		throwsCode(
			() => carts.clearCart(TENANT, cart.id, { accessToken }),
			"CART_NOT_FOUND",
		);
		throwsCode(
			() =>
				carts.applyCoupon(
					TENANT,
					cart.id,
					{ couponCode: "X", discountVnd: 1 },
					{ accessToken },
				),
			"CART_NOT_FOUND",
		);
		throwsCode(
			() => carts.removeCoupon(TENANT, cart.id, { accessToken }),
			"CART_NOT_FOUND",
		);
	}
	// Owner token and staff channel still work.
	const owned = await carts.addItem(TENANT, cart.id, ITEM, {
		accessToken: cart.accessToken,
	});
	assert.equal(owned.totals.itemCount, 2);
	const staff = carts.clearCart(TENANT, cart.id, { channel: "staff" });
	assert.equal(staff.items.length, 0);
});

test("qa2112 cart: public customerId claim never returns another cart", async () => {
	const { carts } = makeStack();
	const customerCart = await carts.createCart(
		TENANT,
		{ customerId: "cust-1", items: [ITEM] },
		{ channel: "staff" },
	);
	const claimed = await carts.createCart(TENANT, {
		customerId: "cust-1",
		items: [ITEM],
	});
	assert.notEqual(claimed.id, customerCart.id);
	assert.notEqual(claimed.accessToken, customerCart.accessToken);
	assert.equal(claimed.customerId, undefined);
	// Public merge into a claimed customer is refused outright.
	await rejectsCode(
		() =>
			carts.mergeGuestCart(TENANT, claimed.id, "cust-1", {
				accessToken: claimed.accessToken,
			}),
		"FORBIDDEN",
	);
});

test("qa2112 cart: recovery token is one-time and abandoned-only", async () => {
	const { carts } = makeStack();
	const cart = await carts.createCart(TENANT, { items: [ITEM] });
	const marked = carts.sweepAbandoned(TENANT, 0);
	const token = marked.find((c) => c.id === cart.id)?.recoveryToken;
	assert.ok(token);
	const recovered = carts.recoverCart(TENANT, token);
	assert.equal(recovered.status, "active");
	assert.equal(recovered.recoveryToken, undefined);
	throwsCode(() => carts.recoverCart(TENANT, token), "CART_NOT_FOUND");
});

test("qa2112 checkout: missing token cannot update/cancel/place/replay", async () => {
	const { checkout } = makeStack();
	const session = await checkout.createSession(TENANT, {
		items: [ITEM],
		customer: CUSTOMER,
		address: ADDRESS,
		paymentMethod: "cod",
	});
	throwsCode(
		() => checkout.updateSession(TENANT, session.id, { customerNote: "x" }),
		"CHECKOUT_SESSION_NOT_FOUND",
	);
	throwsCode(
		() => checkout.cancelSession(TENANT, session.id, {}),
		"CHECKOUT_SESSION_NOT_FOUND",
	);
	await rejectsCode(
		() =>
			checkout.placeOrder(TENANT, session.id, {
				idempotencyKey: "qa2112-key-1",
			}),
		"CHECKOUT_SESSION_NOT_FOUND",
	);
	const placed = await checkout.placeOrder(
		TENANT,
		session.id,
		{ idempotencyKey: "qa2112-key-1" },
		{ accessToken: session.accessToken },
	);
	assert.equal(placed.replayed, false);
	// Knowing the idempotency key alone must not replay/leak the order.
	await rejectsCode(
		() =>
			checkout.placeOrder(TENANT, session.id, {
				idempotencyKey: "qa2112-key-1",
			}),
		"CHECKOUT_SESSION_NOT_FOUND",
	);
	const replay = await checkout.placeOrder(
		TENANT,
		session.id,
		{ idempotencyKey: "qa2112-key-1" },
		{ accessToken: session.accessToken },
	);
	assert.equal(replay.replayed, true);
	assert.equal(replay.order.id, placed.order.id);
});

test("qa2112 sanitizeRichHtml: dangerous URL bypasses are stripped", () => {
	const vectors = [
		'<a href=javascript:alert(1)>x</a>',
		'<a href="&#106;avascript:alert(1)">x</a>',
		'<a href="java&#9;script:alert(1)">x</a>',
		"<a href=' javascript:alert(1)'>x</a>",
		'<button formaction="javascript:alert(1)">x</button>',
		'<form action="javascript:alert(1)"><input></form>',
		'<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">x</a>',
		'<img src=x onerror=alert(1)>',
		"<style>body{display:none}</style><p>ok</p>",
		'<p style="x:expression(alert(1))">ok</p>',
		'<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>',
	];
	for (const vector of vectors) {
		const cleaned = sanitizeRichHtml(vector).toLowerCase();
		assert.ok(
			!/javascript:|data:text\/html|onerror|expression\(|<style|<svg|formaction/.test(
				cleaned,
			),
			`vector survived: ${vector} -> ${cleaned}`,
		);
	}
	// Legitimate rich text survives.
	const ok = sanitizeRichHtml(
		'<p><strong>Giá</strong> <a href="https://example.com/sp">xem</a></p>',
	);
	assert.match(ok, /<strong>Giá<\/strong>/);
	assert.match(ok, /href="https:\/\/example\.com\/sp"/);
});
