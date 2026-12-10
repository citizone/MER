import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import {
	expectError,
	expectStatus,
	seedSales,
	type SalesSeed,
} from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let seed: SalesSeed;
let org: string;
const base = () => `/orgs/${org}/pos`;
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
	api.request(method, path, { token, body });

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	staff = await api.createActor(org, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	seed = await seedSales(api, owner);
});

after(async () => {
	await api.close();
});

test("pos-sales route matrix: auth, cross-tenant, staff, owner probe", async () => {
	const routes = await runRouteMatrix(api, "pos-sales", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 22);
});

test("shift lifecycle: open, get, list/filter, close, double-close conflict", async () => {
	const shift = expectStatus(
		await req("POST", `${base()}/shifts`, {
			cashierId: "cashier-1",
			openingCash: 1000000,
			actorId: "spoofed-actor",
		}),
		201,
		"open shift",
	);
	assert.equal(shift.status, "open");
	assert.equal(shift.tenantId, org);

	const got = expectStatus(
		await req("GET", `${base()}/shifts/${shift.id}`),
		200,
		"get shift",
	);
	assert.equal(got.id, shift.id);

	const list = expectStatus(
		await req("GET", `${base()}/shifts?status=open&search=cashier-1`),
		200,
		"list shifts",
	);
	assert.ok(list.items.some((s: any) => s.id === shift.id));
	assert.ok(list.items.every((s: any) => s.status === "open"));

	const closed = expectStatus(
		await req("POST", `${base()}/shifts/${shift.id}/close`, {
			countedCash: 1000000,
		}),
		201,
		"close shift",
	);
	assert.equal(closed.status, "closed");
	assert.equal(closed.cashVariance, 0);
	assert.ok(Array.isArray(closed.paymentReconciliation));

	expectError(
		await req("POST", `${base()}/shifts/${shift.id}/close`, {
			countedCash: 1000000,
		}),
		409,
		"double close",
	);
	expectError(
		await req("GET", `${base()}/shifts/${randomUUID()}`),
		404,
		"missing shift",
		"SHIFT_NOT_FOUND",
	);
});

test("checkout lifecycle: totals, idempotent replay, receipt, display, return, exchange", async () => {
	const shift = expectStatus(
		await req("POST", `${base()}/shifts`, {
			cashierId: "cashier-2",
			openingCash: 0,
		}),
		201,
		"open shift",
	);
	const body = {
		shiftId: shift.id,
		warehouseId: seed.warehouseId,
		customerId: seed.customerId,
		lines: [{ sku: "SKU-1", name: "Item", quantity: 2, unitPrice: 100000 }],
		paymentMethod: "cash",
		vatRate: 0.1,
		clientOrderId: "offline-1",
		actorId: "spoofed-actor",
	};
	const checkout = expectStatus(
		await req("POST", `${base()}/orders`, body),
		201,
		"checkout",
	);
	const order = checkout.order ?? checkout;
	assert.equal(order.subtotal, 200000);
	assert.equal(order.vatAmount, 20000);
	assert.equal(order.total, 220000);
	assert.equal(order.status, "completed");
	if (order.createdBy) assert.equal(order.createdBy, owner.accountId);

	// Idempotent replay: same clientOrderId returns the original order.
	const replay = expectStatus(
		await req("POST", `${base()}/orders`, body),
		201,
		"checkout replay",
	);
	assert.equal((replay.order ?? replay).id, order.id);
	assert.equal(replay.duplicated, true);

	const got = expectStatus(
		await req("GET", `${base()}/orders/${order.id}`),
		200,
		"get order",
	);
	assert.equal(got.total, 220000);

	const receipt = expectStatus(
		await req("GET", `${base()}/orders/${order.id}/receipt`),
		200,
		"receipt",
	);
	assert.equal(receipt.order.id, order.id);
	assert.equal(receipt.shift.id, shift.id);

	const display = expectStatus(
		await req("GET", `${base()}/orders/${order.id}/display-state`),
		200,
		"display state",
	);
	assert.equal(display.orderId, order.id);
	assert.equal(display.total, 220000);

	const ret = expectStatus(
		await req("POST", `${base()}/orders/${order.id}/returns`, {
			lines: [{ sku: "SKU-1", quantity: 1 }],
			reason: "damaged",
		}),
		201,
		"return",
	);
	const record = ret.record ?? ret;
	assert.equal(record.refundTotal, 110000);

	const returns = expectStatus(
		await req("GET", `${base()}/orders/${order.id}/returns`),
		200,
		"list returns",
	);
	const returnItems = Array.isArray(returns) ? returns : returns.items;
	assert.ok(returnItems.some((r: any) => r.id === record.id));

	// Returning more than sold (2 sold, 1 returned) is a conflict.
	expectError(
		await req("POST", `${base()}/orders/${order.id}/returns`, {
			lines: [{ sku: "SKU-1", quantity: 2 }],
			reason: "too many",
		}),
		409,
		"over-return",
	);

	const exchange = expectStatus(
		await req("POST", `${base()}/orders/${order.id}/exchanges`, {
			returnedLines: [{ sku: "SKU-1", quantity: 1 }],
			newLines: [{ sku: "SKU-2", quantity: 1, unitPrice: 120000 }],
			reason: "swap",
		}),
		201,
		"exchange",
	);
	assert.equal(exchange.priceDifference, 22000);
	assert.equal(exchange.settlement, "customer-pays");

	const exchanges = expectStatus(
		await req("GET", `${base()}/orders/${order.id}/exchanges`),
		200,
		"list exchanges",
	);
	const exchangeItems = Array.isArray(exchanges) ? exchanges : exchanges.items;
	assert.ok(exchangeItems.some((e: any) => e.id === exchange.id));

	// Checkout on a closed shift conflicts.
	await req("POST", `${base()}/shifts/${shift.id}/close`, { countedCash: 0 });
	expectError(
		await req("POST", `${base()}/orders`, {
			...body,
			clientOrderId: "offline-2",
		}),
		409,
		"checkout closed shift",
		"SHIFT_NOT_OPEN",
	);
});

test("buy-backs and build orders lifecycle", async () => {
	const buyBack = expectStatus(
		await req("POST", `${base()}/buy-backs`, {
			warehouseId: seed.warehouseId,
			sku: "OLD-1",
			quantity: 1,
			amount: 50000,
			customerId: seed.customerId,
			actorId: "spoofed-actor",
		}),
		201,
		"buy-back",
	);
	assert.equal(buyBack.amount, 50000);
	assert.equal(buyBack.createdBy, owner.accountId, "actor spoofing blocked");

	const buyBacks = expectStatus(
		await req("GET", `${base()}/buy-backs?search=OLD-1`),
		200,
		"list buy-backs",
	);
	assert.ok(buyBacks.items.some((b: any) => b.id === buyBack.id));

	const build = expectStatus(
		await req("POST", `${base()}/build-orders`, {
			buildProductId: seed.buildProductId,
			selections: [{ slotKey: "main", sku: "SKU-1" }],
			warehouseId: seed.warehouseId,
			customerId: seed.customerId,
			quantity: 1,
		}),
		201,
		"build order",
	);
	assert.equal(build.status, "reserved");
	assert.equal(build.componentsTotal, 100000);
	assert.equal(build.totalPrice, 110000);

	const gotBuild = expectStatus(
		await req("GET", `${base()}/build-orders/${build.id}`),
		200,
		"get build order",
	);
	assert.equal(gotBuild.id, build.id);

	const shift = expectStatus(
		await req("POST", `${base()}/shifts`, {
			cashierId: "cashier-3",
			openingCash: 0,
		}),
		201,
		"shift for build",
	);
	const completed = expectStatus(
		await req("POST", `${base()}/build-orders/${build.id}/complete`, {
			shiftId: shift.id,
			paymentMethod: "cash",
		}),
		201,
		"complete build",
	);
	assert.equal((completed.buildOrder ?? completed).status, "completed");
	expectError(
		await req("POST", `${base()}/build-orders/${build.id}/cancel`, {}),
		409,
		"cancel completed build",
	);

	const build2 = expectStatus(
		await req("POST", `${base()}/build-orders`, {
			buildProductId: seed.buildProductId,
			selections: [{ slotKey: "main", sku: "SKU-1" }],
			warehouseId: seed.warehouseId,
			quantity: 1,
		}),
		201,
		"build order 2",
	);
	const cancelled = expectStatus(
		await req("POST", `${base()}/build-orders/${build2.id}/cancel`, {}),
		201,
		"cancel build",
	);
	assert.equal((cancelled.buildOrder ?? cancelled).status, "cancelled");

	const builds = expectStatus(
		await req("GET", `${base()}/build-orders?status=cancelled`),
		200,
		"list builds filtered",
	);
	assert.ok(builds.items.every((b: any) => b.status === "cancelled"));
	assert.ok(builds.items.some((b: any) => b.id === build2.id));
});

test("upsell suggestions and combo availability", async () => {
	const upsell = expectStatus(
		await req(
			"GET",
			`${base()}/products/${seed.productId}/upsell-suggestions?warehouseId=${seed.warehouseId}`,
		),
		200,
		"upsell",
	);
	assert.ok(Array.isArray(upsell.suggestions ?? upsell));

	const combo = expectStatus(
		await req(
			"GET",
			`${base()}/products/${seed.comboId}/combo-availability?warehouseId=${seed.warehouseId}`,
		),
		200,
		"combo availability",
	);
	assert.equal(typeof combo.combosAvailable, "number");
	assert.ok(combo.combosAvailable > 0);

	expectError(
		await req(
			"GET",
			`${base()}/products/${randomUUID()}/upsell-suggestions`,
		),
		404,
		"upsell missing product",
	);
	expectError(
		await req("GET", `${base()}/products/not-a-uuid/combo-availability`),
		400,
		"combo bad uuid",
		"VALIDATION_FAILED",
	);
});

test("validation boundaries, injection-shaped input, error envelope", async () => {
	const badBodies: [string, unknown][] = [
		["empty", {}],
		["null cashier", { cashierId: null, openingCash: 0 }],
		["empty cashier", { cashierId: "", openingCash: 0 }],
		["wrong type cash", { cashierId: "c", openingCash: "1000" }],
		["negative cash", { cashierId: "c", openingCash: -1 }],
		["oversized cash", { cashierId: "c", openingCash: 1e15 }],
		["array body field", { cashierId: ["c"], openingCash: 0 }],
	];
	for (const [label, body] of badBodies) {
		const res = await req("POST", `${base()}/shifts`, body);
		assert.ok(
			res.status === 400 || res.status === 422,
			`${label}: expected 400/422 got ${res.status}`,
		);
		assertEnvelope(res.body, label);
	}

	const shift = expectStatus(
		await req("POST", `${base()}/shifts`, {
			cashierId: "cashier-val",
			openingCash: 0,
		}),
		201,
		"shift for validation",
	);
	const badOrders: [string, unknown][] = [
		["no lines", { shiftId: shift.id, warehouseId: seed.warehouseId, lines: [], paymentMethod: "cash" }],
		["null lines", { shiftId: shift.id, warehouseId: seed.warehouseId, lines: null, paymentMethod: "cash" }],
		["zero qty", { shiftId: shift.id, warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 0, unitPrice: 1 }], paymentMethod: "cash" }],
		["negative price", { shiftId: shift.id, warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 1, unitPrice: -5 }], paymentMethod: "cash" }],
		["bad payment", { shiftId: shift.id, warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }], paymentMethod: "bitcoin" }],
		["vat over 1", { shiftId: shift.id, warehouseId: seed.warehouseId, lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }], paymentMethod: "cash", vatRate: 2 }],
		["unknown customer", { shiftId: shift.id, warehouseId: seed.warehouseId, customerId: randomUUID(), lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }], paymentMethod: "cash" }],
	];
	for (const [label, body] of badOrders) {
		const res = await req("POST", `${base()}/orders`, body);
		assert.ok(
			[400, 404, 409, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}

	// Injection-shaped search is a literal filter, never a match-all.
	const injection = expectStatus(
		await req(
			"GET",
			`${base()}/orders?search=${encodeURIComponent("' OR 1=1 --")}`,
		),
		200,
		"injection search",
	);
	assert.equal(injection.total, 0);

	// Malformed JSON gets the standard error envelope.
	const malformed = await api.request("POST", `${base()}/shifts`, {
		token: owner.token,
		rawBody: "{not json",
	});
	assert.ok(malformed.status >= 400 && malformed.status < 500);
	assertEnvelope(malformed.body, "malformed json");
});

test("pagination, search and newest-first ordering", async () => {
	for (let i = 0; i < 3; i++) {
		expectStatus(
			await req("POST", `${base()}/buy-backs`, {
				warehouseId: seed.warehouseId,
				sku: `PAGE-${i}`,
				quantity: 1,
				amount: 1000 + i,
			}),
			201,
			`buy-back page ${i}`,
		);
	}
	const page1 = expectStatus(
		await req("GET", `${base()}/buy-backs?search=PAGE-&page=1&pageSize=2`),
		200,
		"page 1",
	);
	assert.equal(page1.total, 3);
	assert.equal(page1.items.length, 2);
	const page2 = expectStatus(
		await req("GET", `${base()}/buy-backs?search=PAGE-&page=2&pageSize=2`),
		200,
		"page 2",
	);
	assert.equal(page2.items.length, 1);
	const all = [...page1.items, ...page2.items];
	assert.deepEqual(
		all.map((b: any) => b.sku).sort(),
		["PAGE-0", "PAGE-1", "PAGE-2"],
	);
	for (let i = 1; i < all.length; i++) {
		assert.ok(all[i - 1].createdAt >= all[i].createdAt, "newest first");
	}
});

test("tenant isolation: other tenant cannot read this tenant's records", async () => {
	const shifts = expectStatus(
		await req("GET", `${base()}/shifts`),
		200,
		"own shifts",
	);
	const shiftId = shifts.items[0].id;
	// Same id under the other tenant's org: not found, never leaked.
	expectError(
		await api.request("GET", `/orgs/${other.tenantId}/pos/shifts/${shiftId}`, {
			token: other.token,
		}),
		404,
		"cross-tenant shift read",
	);
	const otherOrders = expectStatus(
		await api.request("GET", `/orgs/${other.tenantId}/pos/orders`, {
			token: other.token,
		}),
		200,
		"other tenant orders",
	);
	assert.equal(otherOrders.total, 0);
});
