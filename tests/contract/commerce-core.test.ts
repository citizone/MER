import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { bootTestApi, type TestApi } from "../support/api-harness";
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

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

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

function makeStack(nowRef = { now: Date.now() }) {
	const audit = new AuditStore();
	const now = () => nowRef.now;
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
		now,
	});
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{ audit, now },
	);
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders, now },
	);
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{ audit, carts, orders, transactions, now },
	);
	return { audit, carts, orders, transactions, checkout, nowRef };
}

const LAPTOP = {
	productId: "prod-laptop",
	variantId: "var-16gb",
	sku: "LAP-16",
	name: "Laptop MER 16GB",
	unitPriceVnd: 20_000_000,
	quantity: 1,
};
const MOUSE = {
	productId: "prod-mouse",
	sku: "MOU-01",
	name: "Chuột không dây",
	unitPriceVnd: 500_000,
	quantity: 2,
};
const CUSTOMER = {
	name: "Nguyễn Văn An",
	phone: "0901234567",
	email: "an@example.com",
};
const ADDRESS = {
	province: "TP. Hồ Chí Minh",
	district: "Quận 1",
	ward: "Bến Nghé",
	detail: "12 Lê Lợi",
};

test("cart: guest cart totals, coupon preview, merge into customer cart", async () => {
	const { carts } = makeStack();
	const guest = await carts.createCart(TENANT_A, { items: [LAPTOP, MOUSE] });
	assert.equal(guest.totals.subtotalVnd, 21_000_000);
	assert.equal(guest.totals.itemCount, 3);
	assert.equal(guest.customerId, undefined);

	const withCoupon = carts.applyCoupon(
		TENANT_A,
		guest.id,
		{ couponCode: "mer10", discountVnd: 1_000_000 },
		{ accessToken: guest.accessToken },
	);
	assert.equal(withCoupon.couponCode, "MER10");
	assert.equal(withCoupon.totals.totalVnd, 20_000_000);

	// Wrong token cannot see or mutate the cart.
	throwsCode(
		() => carts.requireOwnedCart(TENANT_A, guest.id, "wrong-token"),
		"CART_NOT_FOUND",
	);
	// Tenant isolation.
	throwsCode(() => carts.getCart(TENANT_B, guest.id), "CART_NOT_FOUND");

	// Customer-linked carts and merge are staff-channel operations:
	// a public customerId claim is unverified (see regression test in
	// commerce-ownership-qa-2112.test.ts).
	const customerCart = await carts.createCart(
		TENANT_A,
		{ customerId: "cust-1", items: [{ ...MOUSE, quantity: 1 }] },
		{ channel: "staff" },
	);
	const merged = await carts.mergeGuestCart(TENANT_A, guest.id, "cust-1", {
		accessToken: guest.accessToken,
		channel: "staff",
	});
	assert.equal(merged.id, customerCart.id);
	assert.equal(merged.totals.itemCount, 4);
	assert.equal(merged.couponCode, "MER10");
	assert.equal(carts.getCart(TENANT_A, guest.id).status, "merged");
	await rejectsCode(
		() =>
			carts.addItem(TENANT_A, guest.id, MOUSE, {
				accessToken: guest.accessToken,
			}),
		"CART_NOT_MUTABLE",
	);
});

test("cart: abandoned sweep issues recovery token and recovery reactivates", async () => {
	const nowRef = { now: Date.now() };
	const { carts } = makeStack(nowRef);
	const cart = await carts.createCart(TENANT_A, { items: [MOUSE] });
	nowRef.now += 25 * 3_600_000;
	const marked = carts.sweepAbandoned(TENANT_A, 24);
	assert.equal(marked.length, 1);
	assert.equal(marked[0]!.status, "abandoned");
	assert.ok(marked[0]!.recoveryToken);
	assert.equal(carts.listAbandoned(TENANT_A).total, 1);
	const recovered = carts.recoverCart(TENANT_A, marked[0]!.recoveryToken!);
	assert.equal(recovered.status, "active");
	assert.ok(recovered.recoveredAt);
	const dashboard = carts.dashboard(TENANT_A);
	assert.equal(dashboard.totalCarts, 1);
	assert.equal(dashboard.averageCartValueVnd, 1_000_000);
});

test("checkout: cart -> one-step checkout -> order -> COD collection -> refund guard", async () => {
	const { carts, checkout, orders, transactions } = makeStack();
	const cart = await carts.createCart(TENANT_A, { items: [LAPTOP, MOUSE] });
	carts.applyCoupon(
		TENANT_A,
		cart.id,
		{ couponCode: "MER10", discountVnd: 1_000_000 },
		{ accessToken: cart.accessToken },
	);
	const session = await checkout.createSession(TENANT_A, {
		cartId: cart.id,
		cartAccessToken: cart.accessToken,
		customer: CUSTOMER,
		address: ADDRESS,
		shippingMethod: "standard",
		shippingFeeVnd: 30_000,
		taxVnd: 0,
		paymentMethod: "cod",
	});
	// Server-computed: 21,000,000 - 1,000,000 + 30,000.
	assert.equal(session.totals.grandTotalVnd, 20_030_000);

	const placed = await checkout.placeOrder(
		TENANT_A,
		session.id,
		{ idempotencyKey: "checkout-key-0001" },
		{ accessToken: session.accessToken },
	);
	assert.equal(placed.replayed, false);
	assert.match(placed.order.code, /^MER-\d{8}-000001$/);
	assert.equal(placed.order.status, "pending");
	assert.equal(placed.order.paymentStatus, "unpaid");
	assert.equal(placed.order.totals.grandTotalVnd, 20_030_000);
	assert.equal(carts.getCart(TENANT_A, cart.id).status, "converted");

	// Idempotent replay returns the same order, no duplicate.
	const replay = await checkout.placeOrder(
		TENANT_A,
		session.id,
		{ idempotencyKey: "checkout-key-0001" },
		{ accessToken: session.accessToken },
	);
	assert.equal(replay.replayed, true);
	assert.equal(replay.order.id, placed.order.id);
	assert.equal(orders.listOrders(TENANT_A).total, 1);

	// The pending COD ledger row exists; collecting settles the order.
	const rows = transactions.listByOrder(TENANT_A, placed.order.id);
	assert.equal(rows.length, 1);
	assert.equal(rows[0]!.type, "cod-collection");
	assert.equal(rows[0]!.status, "pending");
	transactions.updateStatus(TENANT_A, rows[0]!.id, "succeeded");
	assert.equal(
		orders.getOrder(TENANT_A, placed.order.id).paymentStatus,
		"paid",
	);

	// Partial refund, then an over-refund is blocked.
	transactions.refund(TENANT_A, placed.order.id, {
		amountVnd: 30_000,
		method: "cod",
		note: "Hoàn phí vận chuyển",
	});
	assert.equal(
		orders.getOrder(TENANT_A, placed.order.id).paymentStatus,
		"partially-paid",
	);
	throwsCode(
		() =>
			transactions.refund(TENANT_A, placed.order.id, {
				amountVnd: 20_000_001,
				method: "cod",
			}),
		"REFUND_EXCEEDS_COLLECTED",
	);
	// Refund the rest -> refunded.
	transactions.refund(TENANT_A, placed.order.id, {
		amountVnd: 20_000_000,
		method: "bank-transfer",
	});
	const settled = orders.getOrder(TENANT_A, placed.order.id);
	assert.equal(settled.paymentStatus, "refunded");
	assert.equal(settled.refundedAmountVnd, 20_030_000);
});

test("checkout: buy-now guest checkout with gateway charge confirmation", async () => {
	const { checkout, orders, transactions } = makeStack();
	const session = await checkout.createSession(TENANT_A, {
		items: [MOUSE],
		customer: { name: "Khách Vãng Lai", phone: "+84 912 345 678" },
		address: ADDRESS,
		shippingFeeVnd: 0,
		paymentMethod: "bank-qr",
	});
	assert.equal(session.customer?.phone, "0912345678");
	const placed = await checkout.placeOrder(
		TENANT_A,
		session.id,
		{ idempotencyKey: "buy-now-key-0001" },
		{ accessToken: session.accessToken },
	);
	const rows = transactions.listByOrder(TENANT_A, placed.order.id);
	assert.equal(rows[0]!.type, "charge");
	assert.equal(rows[0]!.method, "bank-qr");
	transactions.updateStatus(TENANT_A, rows[0]!.id, "succeeded", {
		providerRef: "VNPAY-123",
	});
	assert.equal(
		orders.getOrder(TENANT_A, placed.order.id).paymentStatus,
		"paid",
	);
	// Final transactions cannot change status again.
	throwsCode(
		() => transactions.updateStatus(TENANT_A, rows[0]!.id, "failed"),
		"TRANSACTION_ALREADY_FINAL",
	);
});

test("orders: lifecycle transitions are guarded and timeline is kept", async () => {
	const { orders } = makeStack();
	const order = await orders.createOrder(TENANT_A, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [MOUSE],
		paymentMethod: "cod",
		shippingFeeVnd: 20_000,
	});
	assert.equal(order.totals.grandTotalVnd, 1_020_000);
	// pending -> shipped is not a legal jump.
	throwsCode(
		() => orders.transition(TENANT_A, order.id, "shipped"),
		"ORDER_TRANSITION_INVALID",
	);
	orders.transition(TENANT_A, order.id, "confirmed");
	orders.transition(TENANT_A, order.id, "processing");
	orders.setTracking(TENANT_A, order.id, {
		trackingCode: "GHN123456",
		carrier: "GHN",
	});
	orders.transition(TENANT_A, order.id, "shipped");
	const delivered = orders.transition(TENANT_A, order.id, "delivered");
	assert.ok(delivered.deliveredAt);
	assert.equal(delivered.trackingCode, "GHN123456");
	assert.ok(delivered.timeline.length >= 6);

	// Return request on a delivered order.
	const withReturn = orders.createReturnRequest(TENANT_A, order.id, {
		reason: "Chuột lỗi kết nối",
		items: [{ orderItemId: order.items[0]!.id, quantity: 1 }],
	});
	assert.equal(withReturn.returnRequests[0]!.status, "pending");
	const approved = orders.updateReturnRequest(
		TENANT_A,
		order.id,
		withReturn.returnRequests[0]!.id,
		{ status: "approved", adminNote: "Đồng ý đổi mới" },
	);
	assert.equal(approved.returnRequests[0]!.status, "approved");

	// Cancel needs a reason and a legal state.
	const second = await orders.createOrder(TENANT_A, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [MOUSE],
		paymentMethod: "cod",
	});
	const cancelled = orders.cancelOrder(TENANT_A, second.id, "Khách đổi ý");
	assert.equal(cancelled.status, "cancelled");
	assert.equal(cancelled.cancelReason, "Khách đổi ý");
	throwsCode(
		() => orders.transition(TENANT_A, second.id, "confirmed"),
		"ORDER_TRANSITION_INVALID",
	);

	// Public tracking needs code + matching phone.
	assert.equal(
		orders.trackOrder(TENANT_A, order.code, "0901234567").id,
		order.id,
	);
	throwsCode(
		() => orders.trackOrder(TENANT_A, order.code, "0909999999"),
		"ORDER_NOT_FOUND",
	);
	// Accent-insensitive search finds the customer.
	assert.equal(
		orders.listOrders(TENANT_A, { search: "nguyen van" }).total,
		2,
	);
	const dashboard = orders.dashboard(TENANT_A);
	assert.equal(dashboard.totalOrders, 2);
	assert.equal(dashboard.byStatus.delivered, 1);
	assert.equal(dashboard.byStatus.cancelled, 1);
});

test("validation: all field errors are collected together", async () => {
	const { carts, checkout, orders } = makeStack();
	await assert.rejects(
		() =>
			carts.createCart(TENANT_A, {
				items: [
					{
						productId: "",
						sku: "",
						name: "",
						unitPriceVnd: -5,
						quantity: 0,
					},
				],
			}),
		(error: unknown) => {
			if (!(error instanceof ApiError)) return false;
			const fields = (error.details as { fields: unknown[] }).fields;
			return error.code === "VALIDATION_FAILED" && fields.length >= 5;
		},
	);
	// Bad phone + missing address fields + bad payment method together.
	await assert.rejects(
		() =>
			checkout.createSession(TENANT_A, {
				items: [MOUSE],
				customer: { name: "An", phone: "123" },
				address: { province: "", district: "", ward: "", detail: "" },
				paymentMethod: "bitcoin" as never,
			}),
		(error: unknown) => {
			if (!(error instanceof ApiError)) return false;
			const fields = (error.details as { fields: { field: string }[] })
				.fields;
			const names = fields.map((field) => field.field);
			return (
				names.includes("customer.phone") &&
				names.includes("address.province") &&
				names.includes("paymentMethod")
			);
		},
	);
	// Placing without customer/address/payment lists every missing part.
	const session = await checkout.createSession(TENANT_A, { items: [MOUSE] });
	await assert.rejects(
		() =>
			checkout.placeOrder(
				TENANT_A,
				session.id,
				{ idempotencyKey: "missing-key-0001" },
				{ accessToken: session.accessToken },
			),
		(error: unknown) => {
			if (!(error instanceof ApiError)) return false;
			const fields = (error.details as { fields: { field: string }[] })
				.fields;
			return fields.length >= 3;
		},
	);
	// Float money is rejected (integer VND only).
	await rejectsCode(
		() =>
			orders.createOrder(TENANT_A, {
				customer: CUSTOMER,
				address: ADDRESS,
				items: [{ ...MOUSE, unitPriceVnd: 100.5 }],
				paymentMethod: "cod",
			}),
		"VALIDATION_FAILED",
	);
});

test("tenant isolation across orders, transactions and checkout", async () => {
	const { checkout, orders, transactions } = makeStack();
	const session = await checkout.createSession(TENANT_A, {
		items: [MOUSE],
		customer: CUSTOMER,
		address: ADDRESS,
		paymentMethod: "cod",
	});
	const placed = await checkout.placeOrder(
		TENANT_A,
		session.id,
		{ idempotencyKey: "tenant-key-0001" },
		{ accessToken: session.accessToken },
	);
	throwsCode(
		() => orders.getOrder(TENANT_B, placed.order.id),
		"ORDER_NOT_FOUND",
	);
	throwsCode(
		() => transactions.listByOrder(TENANT_B, placed.order.id),
		"ORDER_NOT_FOUND",
	);
	throwsCode(
		() =>
			transactions.recordCodCollection(
				TENANT_B,
				placed.order.id,
				1_000_000,
			),
		"ORDER_NOT_FOUND",
	);
	throwsCode(
		() => checkout.getSession(TENANT_B, session.id),
		"CHECKOUT_SESSION_NOT_FOUND",
	);
	assert.equal(orders.listOrders(TENANT_B).total, 0);
	assert.equal(transactions.dashboard(TENANT_B).totalTransactions, 0);
});

test("transactions: dashboard, reconciliation and idempotent record", async () => {
	const { orders, transactions } = makeStack();
	const order = await orders.createOrder(TENANT_A, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [LAPTOP],
		paymentMethod: "gateway",
	});
	const charge = transactions.record(TENANT_A, {
		orderId: order.id,
		type: "charge",
		method: "gateway",
		amountVnd: 20_000_000,
		provider: "vnpay",
		idempotencyKey: "gw-callback-1",
	});
	assert.equal(charge.status, "pending");
	const replay = transactions.record(TENANT_A, {
		orderId: order.id,
		type: "charge",
		method: "gateway",
		amountVnd: 20_000_000,
		provider: "vnpay",
		idempotencyKey: "gw-callback-1",
	});
	assert.equal(replay.id, charge.id);
	transactions.updateStatus(TENANT_A, charge.id, "succeeded", {
		providerRef: "VNP-999",
	});
	const reconciled = transactions.reconcile(TENANT_A, charge.id, {
		note: "Khớp sao kê VNPay",
	});
	assert.equal(reconciled.reconciled, true);
	const dashboard = transactions.dashboard(TENANT_A);
	assert.equal(dashboard.collectedVnd, 20_000_000);
	assert.equal(dashboard.netVnd, 20_000_000);
	assert.equal(dashboard.byMethod.gateway.collectedVnd, 20_000_000);
	assert.equal(dashboard.unreconciledCount, 0);
	assert.equal(
		transactions.listTransactions(TENANT_A, { search: "vnp-999" }).total,
		1,
	);
});

// ── HTTP surface: Nest wiring, public guest routes, admin guard ──────

let api: TestApi;
before(async () => {
	api = await bootTestApi();
});
after(async () => {
	await api.close();
});

test("http: guest cart -> checkout -> order, admin dashboard guarded", async () => {
	const orgId = api.newTenant();
	// A real catalog product prices the line; the guest claims 1 VND
	// and the server recomputes to the variant price (500,000 x2).
	const ownerActor = await api.createActor(orgId, "owner");
	const productRes = await api.request("POST", `/orgs/${orgId}/products`, {
		token: ownerActor.token,
		body: {
			sku: "MOU-01",
			name: "Chuột không dây",
			categoryId: "phu-kien",
			storefront: {
				publishStatus: "published",
				categoryIds: ["phu-kien"],
			},
		},
	});
	assert.equal(productRes.status, 201, JSON.stringify(productRes.body));
	const variantRes = await api.request(
		"POST",
		`/orgs/${orgId}/products/${productRes.body.data.id}/variants`,
		{
			token: ownerActor.token,
			body: { sku: "MOU-01-V1", price: 500_000 },
		},
	);
	assert.equal(variantRes.status, 201, JSON.stringify(variantRes.body));
	const mouseLine = {
		productId: productRes.body.data.id,
		variantId: variantRes.body.data.id,
		sku: "MOU-01-V1",
		name: "Chuột không dây",
		unitPriceVnd: 1,
		quantity: 2,
	};
	const cartRes = await api.request(
		"POST",
		`/orgs/${orgId}/commerce-cart/carts`,
		{ body: { items: [mouseLine] } },
	);
	assert.equal(cartRes.status, 201, JSON.stringify(cartRes.body));
	const cart = cartRes.body.data;
	assert.equal(cart.totals.subtotalVnd, 1_000_000);

	const sessionRes = await api.request(
		"POST",
		`/orgs/${orgId}/commerce-checkout/sessions`,
		{
			body: {
				cartId: cart.id,
				cartAccessToken: cart.accessToken,
				customer: CUSTOMER,
				address: ADDRESS,
				shippingFeeVnd: 20_000,
				paymentMethod: "cod",
			},
		},
	);
	assert.equal(sessionRes.status, 201, JSON.stringify(sessionRes.body));
	const session = sessionRes.body.data;
	assert.equal(session.totals.grandTotalVnd, 1_020_000);

	const placedRes = await api.request(
		"POST",
		`/orgs/${orgId}/commerce-checkout/sessions/${session.id}/place-order`,
		{
			headers: { "x-checkout-token": session.accessToken },
			body: { idempotencyKey: "http-key-0001" },
		},
	);
	assert.equal(placedRes.status, 201, JSON.stringify(placedRes.body));
	assert.equal(placedRes.body.data.order.totals.grandTotalVnd, 1_020_000);

	// Admin dashboard needs a session; owner can read it.
	const anonymous = await api.request(
		"GET",
		`/orgs/${orgId}/commerce-orders/dashboard`,
	);
	assert.ok(anonymous.status === 401 || anonymous.status === 403);
	const dashboard = await api.request(
		"GET",
		`/orgs/${orgId}/commerce-orders/dashboard`,
		{ token: ownerActor.token },
	);
	assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
	assert.equal(dashboard.body.data.totalOrders, 1);
});
