import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CommerceCartService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart.service";
import { InMemoryCommerceCartStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/application/commerce-cart-store";
import { CommerceCheckoutService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout.service";
import { InMemoryCommerceCheckoutStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/application/commerce-checkout-store";
import {
	CommerceOrdersService,
	type OrderStockPort,
} from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceOrdersStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/application/commerce-orders-store";
import { CommercePromotionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions.service";
import { InMemoryCommercePromotionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/application/commerce-promotions-store";
import { CommerceTransactionsService } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions.service";
import { InMemoryCommerceTransactionsStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/application/commerce-transactions-store";

/**
 * MER-003-004 golden-flow blockers: COD collection settles the
 * pending expectation checkout opened, cancelling an order returns
 * its coupon slot, a combo line reserves its components, and
 * concurrent placements (regenerated key / two sessions, one cart)
 * create exactly one order.
 */

const TENANT = "11111111-1111-4111-8111-111111111111";
const ITEM = {
	productId: "prod-1",
	sku: "SKU-1",
	name: "Chuột không dây",
	unitPriceVnd: 1_000_000,
	quantity: 2,
};
const CUSTOMER = {
	customerId: "cust-1",
	name: "Nguyễn Văn An",
	phone: "0901234567",
};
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

function makeStack() {
	const audit = new AuditStore();
	const promotions = new CommercePromotionsService(
		new InMemoryCommercePromotionsStore(),
		{ audit },
	);
	const carts = new CommerceCartService(new InMemoryCommerceCartStore(), {
		audit,
		promotions,
	});
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{ audit, promotions },
	);
	const transactions = new CommerceTransactionsService(
		new InMemoryCommerceTransactionsStore(),
		{ audit, orders },
	);
	const checkout = new CommerceCheckoutService(
		new InMemoryCommerceCheckoutStore(),
		{ audit, carts, orders, transactions, promotions },
	);
	return { carts, checkout, orders, promotions, transactions };
}

async function placeCodOrder(
	stack: ReturnType<typeof makeStack>,
	key: string,
	extra: { couponCode?: string } = {},
) {
	const session = await stack.checkout.createSession(TENANT, {
		items: [ITEM],
		customer: CUSTOMER,
		address: ADDRESS,
		shippingFeeVnd: 20_000,
		paymentMethod: "cod",
		...extra,
	});
	return stack.checkout.placeOrder(
		TENANT,
		session.id,
		{ idempotencyKey: key },
		{ accessToken: session.accessToken },
	);
}

test("COD: collecting cash settles the pending expectation, never double-counts", async () => {
	const stack = makeStack();
	const placed = await placeCodOrder(stack, "cod-full-1");
	assert.equal(placed.order.totals.grandTotalVnd, 2_020_000);
	const pending = stack.transactions.listByOrder(TENANT, placed.order.id);
	assert.equal(pending.length, 1);
	assert.equal(pending[0]!.status, "pending");

	// The admin "thu COD" action: previously blocked as an
	// over-collection because the pending row counted on top.
	const collected = stack.transactions.recordCodCollection(
		TENANT,
		placed.order.id,
		2_020_000,
		{ idempotencyKey: "collect-1" },
	);
	assert.equal(collected.status, "succeeded");
	assert.equal(
		stack.orders.getOrder(TENANT, placed.order.id).paymentStatus,
		"paid",
	);
	const rows = stack.transactions.listByOrder(TENANT, placed.order.id);
	assert.equal(rows.filter((row) => row.status === "pending").length, 0);
	// Replay with the same key returns the same row; a second
	// collection over-collects and is refused.
	assert.equal(
		stack.transactions.recordCodCollection(
			TENANT,
			placed.order.id,
			2_020_000,
			{ idempotencyKey: "collect-1" },
		).id,
		collected.id,
	);
	throwsCode(
		() =>
			stack.transactions.recordCodCollection(
				TENANT,
				placed.order.id,
				1_000,
			),
		"COLLECTION_EXCEEDS_ORDER_TOTAL",
	);

	// Partial collection shrinks the pending expectation.
	const partial = await placeCodOrder(stack, "cod-partial-1");
	stack.transactions.recordCodCollection(TENANT, partial.order.id, 1_000_000);
	const partialRows = stack.transactions.listByOrder(
		TENANT,
		partial.order.id,
	);
	const expectation = partialRows.find((row) => row.status === "pending");
	assert.equal(expectation?.amountVnd, 1_020_000);
	assert.equal(
		stack.orders.getOrder(TENANT, partial.order.id).paymentStatus,
		"partially-paid",
	);
	stack.transactions.recordCodCollection(TENANT, partial.order.id, 1_020_000);
	assert.equal(
		stack.orders.getOrder(TENANT, partial.order.id).paymentStatus,
		"paid",
	);
});

test("coupon: cancelling the order un-redeems it exactly once", async () => {
	const stack = makeStack();
	const coupon = stack.promotions.createCoupon(TENANT, {
		code: "MER10",
		discountType: "percent",
		discountValue: 10,
		usageLimit: 1,
	});
	const placed = await placeCodOrder(stack, "coupon-1", {
		couponCode: "MER10",
	});
	assert.equal(stack.promotions.getCoupon(TENANT, coupon.id).usedCount, 1);

	stack.orders.cancelOrder(TENANT, placed.order.id, "Khách hủy");
	assert.equal(stack.promotions.getCoupon(TENANT, coupon.id).usedCount, 0);
	assert.equal(stack.promotions.listRedemptions(TENANT).length, 0);
	// Idempotent: a second un-redeem removes nothing.
	assert.equal(
		stack.promotions.unredeemCouponForOrder(TENANT, placed.order.id)
			.removed,
		0,
	);
	assert.equal(stack.promotions.getCoupon(TENANT, coupon.id).usedCount, 0);

	// The freed slot can be redeemed by the next order.
	const next = await placeCodOrder(stack, "coupon-2", {
		couponCode: "MER10",
	});
	assert.equal(next.order.totals.discountVnd, 200_000);
	assert.equal(stack.promotions.getCoupon(TENANT, coupon.id).usedCount, 1);
});

test("combo: online order reserves components, not the combo SKU", async () => {
	const balances = new Map([
		["COMP-A", 10],
		["COMP-B", 3],
	]);
	const reserved: Array<{ sku: string; quantity: number }> = [];
	const released: Array<{ sku: string; quantity: number }> = [];
	const inventory: OrderStockPort = {
		listBalances: (_tenant, filter) => {
			const sku = (filter.sku ?? "").toUpperCase();
			return balances.has(sku)
				? {
						items: [
							{
								warehouseId: "wh-1",
								sku,
								available: balances.get(sku)!,
							},
						],
						total: 1,
					}
				: { items: [], total: 0 };
		},
		reserveStock: (_tenant, input) => {
			reserved.push({ sku: input.sku, quantity: input.quantity });
			balances.set(
				input.sku,
				(balances.get(input.sku) ?? 0) - input.quantity,
			);
		},
		releaseStock: (_tenant, input) => {
			released.push({ sku: input.sku, quantity: input.quantity });
			balances.set(
				input.sku,
				(balances.get(input.sku) ?? 0) + input.quantity,
			);
		},
	};
	const orders = new CommerceOrdersService(
		new InMemoryCommerceOrdersStore(),
		{
			inventory,
			comboCatalog: {
				resolveComboBySku: async (_tenant, sku) =>
					sku === "COMBO-1"
						? {
								active: true,
								comboSpec: {
									components: [
										{ sku: "COMP-A", quantity: 2 },
										{ sku: "COMP-B", quantity: 1 },
									],
								},
							}
						: undefined,
			},
		},
	);
	const order = await orders.createOrder(TENANT, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [
			{
				productId: "combo-prod",
				sku: "COMBO-1",
				name: "Combo",
				unitPriceVnd: 1_500_000,
				quantity: 2,
			},
		],
		paymentMethod: "cod",
	});
	assert.deepEqual(
		reserved.sort((a, b) => a.sku.localeCompare(b.sku)),
		[
			{ sku: "COMP-A", quantity: 4 },
			{ sku: "COMP-B", quantity: 2 },
		],
	);
	assert.equal(order.items[0]!.comboComponents?.length, 2);

	// Not enough COMP-B for two more combos: refused, nothing held.
	await assert.rejects(
		orders.createOrder(TENANT, {
			customer: CUSTOMER,
			address: ADDRESS,
			items: [
				{
					productId: "combo-prod",
					sku: "COMBO-1",
					name: "Combo",
					unitPriceVnd: 1_500_000,
					quantity: 2,
				},
			],
			paymentMethod: "cod",
		}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "INSUFFICIENT_STOCK",
	);
	assert.equal(reserved.length, 2);

	// Cancel returns the components exactly once.
	orders.cancelOrder(TENANT, order.id, "Khách hủy");
	orders.cancelOrder(TENANT, order.id, "Khách hủy");
	assert.deepEqual(
		released.sort((a, b) => a.sku.localeCompare(b.sku)),
		[
			{ sku: "COMP-A", quantity: 4 },
			{ sku: "COMP-B", quantity: 2 },
		],
	);
	assert.equal(balances.get("COMP-A"), 10);
	assert.equal(balances.get("COMP-B"), 3);
});

test("race: regenerated key and two sessions on one cart place one order", async () => {
	const stack = makeStack();
	const session = await stack.checkout.createSession(TENANT, {
		items: [ITEM],
		customer: CUSTOMER,
		address: ADDRESS,
		paymentMethod: "cod",
	});
	const [first, second] = await Promise.all([
		stack.checkout.placeOrder(
			TENANT,
			session.id,
			{ idempotencyKey: "race-key-1" },
			{ accessToken: session.accessToken },
		),
		stack.checkout.placeOrder(
			TENANT,
			session.id,
			{ idempotencyKey: "race-key-2" },
			{ accessToken: session.accessToken },
		),
	]);
	assert.equal(first.order.id, second.order.id);
	assert.equal(stack.orders.listOrders(TENANT).total, 1);

	const cart = await stack.carts.createCart(TENANT, { items: [ITEM] });
	const details = {
		cartId: cart.id,
		cartAccessToken: cart.accessToken,
		customer: CUSTOMER,
		address: ADDRESS,
		paymentMethod: "cod" as const,
	};
	const sessionA = await stack.checkout.createSession(TENANT, details);
	const sessionB = await stack.checkout.createSession(TENANT, details);
	const results = await Promise.allSettled([
		stack.checkout.placeOrder(
			TENANT,
			sessionA.id,
			{ idempotencyKey: "cart-race-1" },
			{ accessToken: sessionA.accessToken },
		),
		stack.checkout.placeOrder(
			TENANT,
			sessionB.id,
			{ idempotencyKey: "cart-race-2" },
			{ accessToken: sessionB.accessToken },
		),
	]);
	assert.equal(
		results.filter((result) => result.status === "fulfilled").length,
		1,
	);
	const rejected = results.find((result) => result.status === "rejected");
	assert.ok(
		rejected?.status === "rejected" &&
			rejected.reason instanceof ApiError &&
			rejected.reason.code === "CART_NOT_CHECKOUTABLE",
	);
	assert.equal(stack.orders.listOrders(TENANT).total, 2);
});

test("orders: idempotency key reused for a different order conflicts", async () => {
	const stack = makeStack();
	const order = await stack.orders.createOrder(TENANT, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [ITEM],
		paymentMethod: "cod",
		idempotencyKey: "order-key-1",
	});
	const replay = await stack.orders.createOrder(TENANT, {
		customer: CUSTOMER,
		address: ADDRESS,
		items: [ITEM],
		paymentMethod: "cod",
		idempotencyKey: "order-key-1",
	});
	assert.equal(replay.id, order.id);
	await assert.rejects(
		stack.orders.createOrder(TENANT, {
			customer: CUSTOMER,
			address: ADDRESS,
			items: [{ ...ITEM, quantity: 1 }],
			paymentMethod: "cod",
			idempotencyKey: "order-key-1",
		}),
		(error: unknown) =>
			error instanceof ApiError &&
			error.code === "IDEMPOTENCY_KEY_CONFLICT",
	);
});
