import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { seedSales, type SalesSeed } from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let seed: SalesSeed;
let org: string;
let pos: any;

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	seed = await seedSales(api, owner);
	wireFrontendClient(api, owner);
	pos = await import("../../../../frontend/src/lib/mer/pos.js");
});

after(async () => {
	await api.close();
});

test("posOrgId resolves the wired tenant", () => {
	assert.equal(pos.posOrgId(), org);
});

test("shift + checkout + order reads through the frontend client", async () => {
	const shift = await pos.openShift(org, {
		cashierId: "cashier-fe",
		openingCash: 500000,
	});
	assert.equal(shift.status, "open");

	const shifts = await pos.listShifts(org, { status: "open" }, 1, 10);
	assert.ok(shifts.items.some((s: any) => s.id === shift.id));
	assert.equal(shifts.page, 1);

	const gotShift = await pos.getShift(org, shift.id);
	assert.equal(gotShift.id, shift.id);

	const order = await pos.checkoutOrder(org, {
		shiftId: shift.id,
		warehouseId: seed.warehouseId,
		customerId: seed.customerId,
		lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 100000 }],
		paymentMethod: "cash",
		vatRate: 0.1,
	});
	assert.equal(order.total, 220000);
	assert.equal(order.status, "completed");

	const orders = await pos.listOrders(org, { shiftId: shift.id }, 1, 10);
	assert.ok(orders.items.some((o: any) => o.id === order.id));

	const got = await pos.getOrder(org, order.id);
	assert.equal(got.id, order.id);

	const receipt = await pos.getReceipt(org, order.id);
	assert.equal(receipt.order.id, order.id);
	assert.equal(receipt.shift.id, shift.id);

	const display = await pos.getDisplayState(org, order.id);
	assert.equal(display.total, 220000);

	const ret = await pos.createReturn(org, order.id, {
		lines: [{ sku: "SKU-1", quantity: 1 }],
		reason: "damaged",
	});
	assert.equal(ret.refundTotal, 110000);

	const returns = await pos.listOrderReturns(org, order.id);
	assert.ok(returns.some((r: any) => r.id === ret.id));

	const exchange = await pos.createExchange(org, order.id, {
		returnedLines: [{ sku: "SKU-1", quantity: 1 }],
		newLines: [{ sku: "SKU-2", quantity: 1, unitPrice: 120000 }],
		reason: "swap",
	});
	assert.equal(exchange.settlement, "customer-pays");

	const exchanges = await pos.listOrderExchanges(org, order.id);
	assert.ok(exchanges.some((e: any) => e.id === exchange.id));

	const closed = await pos.closeShift(org, shift.id, { countedCash: 500000 });
	assert.equal(closed.status, "closed");
});

test("buy-backs, build orders, upsell and combo through the frontend client", async () => {
	const buyBack = await pos.createBuyBack(org, {
		warehouseId: seed.warehouseId,
		sku: "OLD-FE",
		quantity: 1,
		amount: 40000,
		customerId: seed.customerId,
	});
	assert.equal(buyBack.amount, 40000);
	const buyBacks = await pos.listBuyBacks(org, { search: "OLD-FE" }, 1, 10);
	assert.ok(buyBacks.items.some((b: any) => b.id === buyBack.id));

	const build = await pos.createBuildOrder(org, {
		buildProductId: seed.buildProductId,
		selections: [{ slotKey: "main", sku: "SKU-1" }],
		warehouseId: seed.warehouseId,
		customerId: seed.customerId,
		quantity: 1,
	});
	assert.equal(build.status, "reserved");
	const gotBuild = await pos.getBuildOrder(org, build.id);
	assert.equal(gotBuild.id, build.id);
	const builds = await pos.listBuildOrders(org, { status: "reserved" }, 1, 10);
	assert.ok(builds.items.some((b: any) => b.id === build.id));

	const shift = await pos.openShift(org, {
		cashierId: "cashier-fe-2",
		openingCash: 0,
	});
	const completed = await pos.completeBuildOrder(org, build.id, {
		shiftId: shift.id,
		paymentMethod: "cash",
	});
	assert.equal(completed.status, "completed");

	const build2 = await pos.createBuildOrder(org, {
		buildProductId: seed.buildProductId,
		selections: [{ slotKey: "main", sku: "SKU-1" }],
		warehouseId: seed.warehouseId,
		quantity: 1,
	});
	const cancelled = await pos.cancelBuildOrder(org, build2.id);
	assert.equal(cancelled.status, "cancelled");

	const upsell = await pos.getUpsellSuggestions(org, seed.productId, {
		warehouseId: seed.warehouseId,
	});
	assert.ok(Array.isArray(upsell));

	const combo = await pos.getComboAvailability(
		org,
		seed.comboId,
		seed.warehouseId,
	);
	assert.ok(combo.available > 0);
});

test("frontend client surfaces backend errors with status and code", async () => {
	await assert.rejects(
		() => pos.getOrder(org, randomUUID()),
		(error: any) => error.status === 404 && typeof error.code === "string",
	);
	await assert.rejects(
		() => pos.openShift(org, { cashierId: "", openingCash: 0 }),
		(error: any) => error.status === 400,
	);
	await assert.rejects(
		() => pos.getShift(org, "not-a-uuid"),
		(error: any) => error.status === 400,
	);
});
