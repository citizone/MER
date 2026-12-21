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
let omni: any;

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	seed = await seedSales(api, owner);
	wireFrontendClient(api, owner);
	omni = await import("../../../../frontend/src/lib/mer/omnichannel.js");
});

after(async () => {
	await api.close();
});

test("omniOrgId resolves the wired tenant", () => {
	assert.equal(omni.omniOrgId(), org);
});

test("channels, orders, fees through the frontend client", async () => {
	const channel = await omni.createChannel(org, {
		type: "marketplace",
		name: "Shopee FE",
		warehouseId: seed.warehouseId,
		stockBuffer: 1,
	});
	assert.equal(channel.active, true);

	const channels = await omni.listChannels(org, { search: "Shopee" }, 1, 10);
	assert.ok(channels.items.some((c: any) => c.id === channel.id));

	const got = await omni.getChannel(org, channel.id);
	assert.equal(got.id, channel.id);

	const updated = await omni.updateChannel(org, channel.id, {
		name: "Shopee FE VN",
	});
	assert.equal(updated.name, "Shopee FE VN");

	const availability = await omni.getChannelAvailability(org, channel.id);
	assert.ok(availability.some((r: any) => r.sku === "SKU-1"));

	const imported = await omni.importChannelOrder(org, {
		channelId: channel.id,
		externalOrderId: "EXT-FE-1",
		customerId: seed.customerId,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000, vatRate: 0.1 }],
	});
	assert.equal(imported.order.total, 110000);

	const orders = await omni.listChannelOrders(
		org,
		{ channelId: channel.id },
		1,
		10,
	);
	assert.ok(orders.items.some((o: any) => o.id === imported.order.id));
	const order = await omni.getChannelOrder(org, imported.order.id);
	assert.equal(order.externalOrderId, "EXT-FE-1");

	const fees = await omni.importFeeStatement(org, {
		channelId: channel.id,
		rows: [
			{ externalOrderId: "EXT-FE-1", feeAmount: 10000, payoutAmount: 100000 },
		],
	});
	assert.equal(fees.imported, 1);
	const statements = await omni.listFeeStatements(org, {
		channelId: channel.id,
	});
	assert.equal(statements.length, 1);
	const report = await omni.getFeeReport(org, channel.id);
	assert.equal(report.statementCount, 1);
	assert.equal(report.totalFees, 10000);
});

test("pre-orders through the frontend client", async () => {
	const pre = await omni.createPreOrder(org, {
		customerId: seed.customerId,
		warehouseId: seed.warehouseId,
		sku: "SKU-1",
		quantity: 1,
		unitPrice: 100000,
		depositAmount: 20000,
		fulfillment: "store-pickup",
		holdDays: 3,
	});
	assert.ok(pre.pickupCode);

	const reserved = await omni.reservePreOrder(org, pre.id);
	assert.ok(["reserved", "ready-for-pickup"].includes(reserved.status));

	const list = await omni.listPreOrders(
		org,
		{ customerId: seed.customerId },
		1,
		10,
	);
	assert.ok(list.items.some((p: any) => p.id === pre.id));

	if (reserved.status === "ready-for-pickup") {
		await assert.rejects(
			() => omni.confirmPickup(org, pre.id, "WRONG"),
			(error: any) => error.status === 403,
		);
		const picked = await omni.confirmPickup(org, pre.id, pre.pickupCode);
		assert.equal(picked.status, "picked-up");
	}

	const pre2 = await omni.createPreOrder(org, {
		customerId: seed.customerId,
		warehouseId: seed.warehouseId,
		sku: "SKU-2",
		quantity: 1,
		unitPrice: 120000,
	});
	const cancelled = await omni.cancelPreOrder(org, pre2.id);
	assert.equal(cancelled.status, "cancelled");

	const expired = await omni.expireOverduePreOrders(org);
	assert.ok(Array.isArray(expired));
});

test("channel prices and price sync through the frontend client", async () => {
	const channel = await omni.createChannel(org, {
		type: "web-storefront",
		name: "Web FE",
		warehouseId: seed.warehouseId,
	});
	const price = await omni.setChannelPrice(org, channel.id, {
		sku: "SKU-1",
		price: 99000,
	});
	assert.equal(price.price, 99000);
	const prices = await omni.listChannelPrices(org, channel.id, 1, 10);
	assert.equal(prices.total, 1);

	const policy = await omni.getPriceSyncPolicy(org);
	assert.ok(policy.mode);
	const set = await omni.setPriceSyncPolicy(org, {
		mode: "report-only",
		driftThresholdPercent: 5,
	});
	assert.equal(set.driftThresholdPercent, 5);

	const drift = await omni.getPriceDrift(org, channel.id);
	assert.ok(drift.some((d: any) => d.sku === "SKU-1"));

	const run = await omni.runPriceSync(org, { channelId: channel.id });
	assert.equal(run.checked, 1);

	const log = await omni.listPriceChangeLog(org, { channelId: channel.id }, 1, 10);
	assert.ok(log.total >= 1);
});

test("frontend client surfaces backend errors", async () => {
	await assert.rejects(
		() => omni.getChannel(org, randomUUID()),
		(error: any) => error.status === 404 && error.code === "CHANNEL_NOT_FOUND",
	);
	await assert.rejects(
		() =>
			omni.createChannel(org, {
				type: "marketplace",
				name: "",
				warehouseId: seed.warehouseId,
			}),
		(error: any) => error.status === 400,
	);
});
