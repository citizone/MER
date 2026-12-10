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
const base = () => `/orgs/${org}/omnichannel`;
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

test("omnichannel route matrix", async () => {
	const routes = await runRouteMatrix(api, "omnichannel", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 25);
});

async function makeChannel(name = "Shopee") {
	return expectStatus(
		await req("POST", `${base()}/channels`, {
			type: "marketplace",
			name,
			warehouseId: seed.warehouseId,
			stockBuffer: 1,
		}),
		201,
		"create channel",
	);
}

test("channel lifecycle: create, get, patch, availability, list/search", async () => {
	const channel = await makeChannel();
	assert.equal(channel.active, true);
	assert.equal(channel.tenantId, org);

	const got = expectStatus(
		await req("GET", `${base()}/channels/${channel.id}`),
		200,
		"get channel",
	);
	assert.equal(got.name, "Shopee");

	const patched = expectStatus(
		await req("PATCH", `${base()}/channels/${channel.id}`, {
			name: "Shopee VN",
			stockBuffer: 2,
		}),
		200,
		"patch channel",
	);
	assert.equal(patched.name, "Shopee VN");
	assert.equal(patched.stockBuffer, 2);

	const availability = expectStatus(
		await req("GET", `${base()}/channels/${channel.id}/availability`),
		200,
		"availability",
	);
	const rows = Array.isArray(availability) ? availability : availability.items;
	const sku1 = rows.find((r: any) => r.sku === "SKU-1");
	assert.ok(sku1, "SKU-1 availability row");
	assert.equal(sku1.buffer, 2);
	assert.equal(sku1.channelAvailable, sku1.available - 2);

	const list = expectStatus(
		await req("GET", `${base()}/channels?search=Shopee&type=marketplace`),
		200,
		"list channels",
	);
	assert.ok(list.items.some((c: any) => c.id === channel.id));
	assert.ok(list.items.every((c: any) => c.type === "marketplace"));

	expectError(
		await req("GET", `${base()}/channels/${randomUUID()}`),
		404,
		"missing channel",
		"CHANNEL_NOT_FOUND",
	);
});

test("order import: totals, dedupe by external id, get/list", async () => {
	const channel = await makeChannel("Lazada");
	const body = {
		channelId: channel.id,
		externalOrderId: "EXT-100",
		customerId: seed.customerId,
		lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 100000, vatRate: 0.1 }],
	};
	const imported = expectStatus(
		await req("POST", `${base()}/orders/import`, body),
		201,
		"import order",
	);
	const order = imported.order ?? imported;
	assert.equal(order.subtotal, 200000);
	assert.equal(order.total, 220000);
	assert.equal(order.status, "imported");

	const dup = expectStatus(
		await req("POST", `${base()}/orders/import`, body),
		201,
		"import duplicate",
	);
	assert.equal((dup.order ?? dup).id, order.id, "dedupe returns original");

	const got = expectStatus(
		await req("GET", `${base()}/orders/${order.id}`),
		200,
		"get imported order",
	);
	assert.equal(got.externalOrderId, "EXT-100");

	const list = expectStatus(
		await req("GET", `${base()}/orders?channelId=${channel.id}&search=EXT-100`),
		200,
		"list orders",
	);
	assert.equal(list.total, 1);
});

test("fee statements: import matched/discrepancy/unmatched, list, report, dedupe", async () => {
	const channel = await makeChannel("Tiki");
	await req("POST", `${base()}/orders/import`, {
		channelId: channel.id,
		externalOrderId: "EXT-FEE-1",
		customerId: seed.customerId,
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000, vatRate: 0 }],
	});
	const result = expectStatus(
		await req("POST", `${base()}/fee-statements/import`, {
			channelId: channel.id,
			rows: [
				{ externalOrderId: "EXT-FEE-1", feeAmount: 10000, payoutAmount: 90000 },
				{ externalOrderId: "EXT-UNKNOWN", feeAmount: 5000, payoutAmount: 45000 },
			],
		}),
		201,
		"import fees",
	);
	assert.equal(result.imported, 2);
	assert.equal(result.matched + result.discrepancy, 1);
	assert.equal(result.unmatched, 1);

	const again = expectStatus(
		await req("POST", `${base()}/fee-statements/import`, {
			channelId: channel.id,
			rows: [
				{ externalOrderId: "EXT-FEE-1", feeAmount: 10000, payoutAmount: 90000 },
			],
		}),
		201,
		"import fees duplicate",
	);
	assert.equal(again.duplicated, 1);

	const list = expectStatus(
		await req("GET", `${base()}/fee-statements?channelId=${channel.id}`),
		200,
		"list fees",
	);
	const rows = Array.isArray(list) ? list : list.items;
	assert.equal(rows.length, 2);

	const report = expectStatus(
		await req("GET", `${base()}/fee-statements/report?channelId=${channel.id}`),
		200,
		"fee report",
	);
	assert.equal(report.statementCount, 2);
	assert.equal(report.totalFees, 15000);
});

test("pre-orders: create with stock, reserve, pickup code, cancel, expire", async () => {
	const channel = await makeChannel("Web");
	const pre = expectStatus(
		await req("POST", `${base()}/pre-orders`, {
			customerId: seed.customerId,
			warehouseId: seed.warehouseId,
			channelId: channel.id,
			sku: "SKU-1",
			quantity: 1,
			unitPrice: 100000,
			depositAmount: 20000,
			fulfillment: "store-pickup",
			holdDays: 3,
		}),
		201,
		"create pre-order",
	);
	assert.ok(pre.pickupCode);
	assert.ok(["pending", "reserved", "ready-for-pickup"].includes(pre.status));

	const reserved = expectStatus(
		await req("POST", `${base()}/pre-orders/${pre.id}/reserve`, {}),
		201,
		"reserve pre-order",
	);
	assert.ok(["reserved", "ready-for-pickup"].includes(reserved.status));

	const got = expectStatus(
		await req("GET", `${base()}/pre-orders/${pre.id}`),
		200,
		"get pre-order",
	);
	assert.equal(got.id, pre.id);

	if (reserved.status === "ready-for-pickup") {
		expectError(
			await req("POST", `${base()}/pre-orders/${pre.id}/pickup`, {
				pickupCode: "WRONG-CODE",
			}),
			403,
			"wrong pickup code",
			"INVALID_PICKUP_CODE",
		);
		const picked = expectStatus(
			await req("POST", `${base()}/pre-orders/${pre.id}/pickup`, {
				pickupCode: pre.pickupCode,
			}),
			201,
			"pickup",
		);
		assert.equal(picked.status, "picked-up");
		// Idempotent second pickup.
		const again = expectStatus(
			await req("POST", `${base()}/pre-orders/${pre.id}/pickup`, {
				pickupCode: pre.pickupCode,
			}),
			201,
			"pickup again",
		);
		assert.equal(again.status, "picked-up");
		expectError(
			await req("POST", `${base()}/pre-orders/${pre.id}/cancel`, {}),
			409,
			"cancel picked-up",
		);
	}

	const pre2 = expectStatus(
		await req("POST", `${base()}/pre-orders`, {
			customerId: seed.customerId,
			warehouseId: seed.warehouseId,
			sku: "SKU-2",
			quantity: 1,
			unitPrice: 120000,
			fulfillment: "delivery",
		}),
		201,
		"create pre-order 2",
	);
	const cancelled = expectStatus(
		await req("POST", `${base()}/pre-orders/${pre2.id}/cancel`, {}),
		201,
		"cancel pre-order",
	);
	assert.equal(cancelled.status, "cancelled");

	const expired = expectStatus(
		await req("POST", `${base()}/pre-orders/expire-overdue`, {}),
		201,
		"expire overdue",
	);
	assert.ok(Array.isArray(expired));

	const list = expectStatus(
		await req("GET", `${base()}/pre-orders?customerId=${seed.customerId}`),
		200,
		"list pre-orders",
	);
	assert.ok(list.total >= 2);
});

test("channel prices and price sync: set, list, policy, drift, run, change log", async () => {
	const channel = await makeChannel("PriceChan");
	const price = expectStatus(
		await req("POST", `${base()}/channels/${channel.id}/prices`, {
			sku: "SKU-1",
			price: 99000,
		}),
		201,
		"set price",
	);
	assert.equal(price.price, 99000);

	// Upsert same sku updates instead of duplicating.
	const updated = expectStatus(
		await req("POST", `${base()}/channels/${channel.id}/prices`, {
			sku: "SKU-1",
			price: 98000,
		}),
		201,
		"update price",
	);
	assert.equal(updated.id, price.id);
	assert.equal(updated.price, 98000);

	const prices = expectStatus(
		await req("GET", `${base()}/channels/${channel.id}/prices`),
		200,
		"list prices",
	);
	assert.equal(prices.total, 1);

	const policy = expectStatus(
		await req("GET", `${base()}/price-sync/policy`),
		200,
		"get policy",
	);
	assert.ok(["report-only", "apply-master"].includes(policy.mode));

	const setPolicy = expectStatus(
		await req("POST", `${base()}/price-sync/policy`, {
			mode: "report-only",
			driftThresholdPercent: 5,
			actorId: "spoofed-actor",
		}),
		201,
		"set policy",
	);
	assert.equal(setPolicy.driftThresholdPercent, 5);
	if (setPolicy.actorId) assert.equal(setPolicy.actorId, owner.accountId);

	const drift = expectStatus(
		await req("GET", `${base()}/price-sync/drift?channelId=${channel.id}`),
		200,
		"drift",
	);
	const driftRows = Array.isArray(drift) ? drift : drift.entries ?? drift.items;
	assert.ok(driftRows.some((d: any) => d.sku === "SKU-1"));

	const run = expectStatus(
		await req("POST", `${base()}/price-sync/run`, { channelId: channel.id }),
		201,
		"sync run",
	);
	assert.equal(run.checked, 1);

	const log = expectStatus(
		await req("GET", `${base()}/price-sync/change-log?channelId=${channel.id}`),
		200,
		"change log",
	);
	assert.ok(log.total >= 1);
});

test("validation boundaries, injection, envelope", async () => {
	const badChannels: [string, unknown][] = [
		["empty", {}],
		["null name", { type: "marketplace", name: null, warehouseId: seed.warehouseId }],
		["empty name", { type: "marketplace", name: "", warehouseId: seed.warehouseId }],
		["bad type", { type: "carrier-pigeon", name: "X", warehouseId: seed.warehouseId }],
		["negative buffer", { type: "social", name: "X", warehouseId: seed.warehouseId, stockBuffer: -1 }],
		["wrong type buffer", { type: "social", name: "X", warehouseId: seed.warehouseId, stockBuffer: "3" }],
		["unknown warehouse", { type: "social", name: "X", warehouseId: randomUUID() }],
		["oversized name", { type: "social", name: "x".repeat(5000), warehouseId: seed.warehouseId }],
	];
	for (const [label, body] of badChannels) {
		const res = await req("POST", `${base()}/channels`, body);
		assert.ok(
			[400, 404, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}

	const channel = await makeChannel("ValidChan");
	const badImports: [string, unknown][] = [
		["no lines", { channelId: channel.id, externalOrderId: "E1", lines: [] }],
		["null lines", { channelId: channel.id, externalOrderId: "E1", lines: null }],
		["null line", { channelId: channel.id, externalOrderId: "E1", lines: [null] }],
		["zero qty", { channelId: channel.id, externalOrderId: "E1", lines: [{ sku: "SKU-1", quantity: 0, unitPrice: 1 }] }],
		["negative price", { channelId: channel.id, externalOrderId: "E1", lines: [{ sku: "SKU-1", quantity: 1, unitPrice: -1 }] }],
		["missing external id", { channelId: channel.id, lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 1 }] }],
	];
	for (const [label, body] of badImports) {
		const res = await req("POST", `${base()}/orders/import`, body);
		assert.ok(
			[400, 404, 409, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}

	expectError(
		await req("POST", `${base()}/price-sync/policy`, {
			mode: "yolo",
			driftThresholdPercent: 5,
		}),
		400,
		"bad policy mode",
	);
	expectError(
		await req("POST", `${base()}/channels/${channel.id}/prices`, {
			sku: "SKU-1",
			price: -100,
		}),
		400,
		"negative channel price",
	);

	const injection = expectStatus(
		await req(
			"GET",
			`${base()}/channels?search=${encodeURIComponent("' OR 1=1 --")}`,
		),
		200,
		"injection search",
	);
	assert.equal(injection.total, 0);
});

test("pagination and newest-first", async () => {
	for (let i = 0; i < 3; i++) await makeChannel(`PageChan-${i}`);
	const page1 = expectStatus(
		await req("GET", `${base()}/channels?search=PageChan-&page=1&pageSize=2`),
		200,
		"page1",
	);
	assert.equal(page1.total, 3);
	assert.equal(page1.items.length, 2);
	const page2 = expectStatus(
		await req("GET", `${base()}/channels?search=PageChan-&page=2&pageSize=2`),
		200,
		"page2",
	);
	assert.equal(page2.items.length, 1);
	const all = [...page1.items, ...page2.items];
	for (let i = 1; i < all.length; i++) {
		assert.ok(all[i - 1].createdAt >= all[i].createdAt, "newest first");
	}
});

test("tenant isolation", async () => {
	const channel = await makeChannel("IsoChan");
	expectError(
		await api.request(
			"GET",
			`/orgs/${other.tenantId}/omnichannel/channels/${channel.id}`,
			{ token: other.token },
		),
		404,
		"cross-tenant channel read",
	);
	const otherList = expectStatus(
		await api.request("GET", `/orgs/${other.tenantId}/omnichannel/channels`, {
			token: other.token,
		}),
		200,
		"other channels",
	);
	assert.equal(otherList.total, 0);
});
