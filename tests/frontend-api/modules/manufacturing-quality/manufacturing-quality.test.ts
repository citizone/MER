import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	// Variable specifier keeps the frontend graph (outside root tsconfig,
	// untyped js-cookie) out of root tsc; the real module still loads.
	const spec: string = "../../../../frontend/src/lib/mer/manufacturing.js";
	lib = await import(spec);
});
after(async () => {
	await api.close();
});

async function rejects(
	promise: Promise<unknown>,
	status: number,
	code?: string,
): Promise<any> {
	try {
		await promise;
	} catch (e: any) {
		assert.equal(e.status, status, `${e.status} ${e.code} ${e.message}`);
		if (code) assert.equal(e.code, code);
		assert.equal(typeof e.message, "string");
		return e;
	}
	assert.fail(`expected rejection with status ${status}`);
}
async function raw(method: string, path: string, body?: unknown): Promise<any> {
	const r = await api.request(method, `/orgs/${tenant}${path}`, {
		token: owner.token,
		body,
	});
	assert.ok(
		r.status >= 200 && r.status < 300,
		`${method} ${path} ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`,
	);
	return r.body.data;
}

test("frontend manufacturing client: BOM PUT upsert + order/QC lifecycle", async () => {
	assert.equal(lib.manufacturingOrgId(), tenant);
	const wh = await raw("POST", "/inventory/warehouses", {
		code: "WH-FE",
		name: "Factory",
	});
	await raw("POST", "/inventory/receipts", {
		warehouseId: wh.id,
		sku: "MAT-1",
		quantity: 100,
	});
	const bom = await lib.upsertBom(tenant, "FG-1", [
		{ sku: "MAT-1", quantity: 2 },
	]);
	assert.equal(bom.productSku, "FG-1");
	const bom2 = await lib.upsertBom(tenant, "FG-1", [
		{ sku: "MAT-1", quantity: 3 },
	]);
	assert.equal(bom2.id, bom.id);
	assert.equal(bom2.lines[0].quantity, 3);
	await rejects(lib.upsertBom(tenant, "FG-X", []), 400);
	const boms = await lib.listBoms(tenant, {}, 1, 10);
	assert.ok(boms.items.some((b: any) => b.id === bom.id));
	const order = await lib.createOrder(tenant, {
		bomId: bom.id,
		warehouseId: wh.id,
		plannedQuantity: 5,
	});
	assert.equal(order.status, "planned");
	const order2 = await lib.createOrder(tenant, {
		bomId: bom.id,
		warehouseId: wh.id,
		plannedQuantity: 2,
	});
	const orders = await lib.listOrders(tenant, { status: "planned" }, 1, 10);
	assert.ok(orders.items.length >= 2);
	assert.equal((await lib.getOrder(tenant, order.id)).id, order.id);
	await rejects(lib.getOrder(tenant, randomUUID()), 404);
	await rejects(
		lib.createOrder(tenant, {
			bomId: bom.id,
			warehouseId: wh.id,
			plannedQuantity: 0,
		}),
		400,
	);
	assert.equal(
		(await lib.startOrder(tenant, order.id)).status,
		"in-progress",
	);
	const check = await lib.recordQc(tenant, order.id, {
		criteria: [{ name: "look", result: "fail" }],
	});
	assert.equal(check.result, "fail");
	assert.equal(check.productionOrderId, order.id);
	await rejects(lib.completeOrder(tenant, order.id, 5), 409);
	await lib.resolveHold(tenant, order.id, "rework");
	const check2 = await lib.recordQc(tenant, order.id, {
		criteria: [{ name: "look", result: "pass" }],
		checkedBy: "QC",
	});
	assert.equal(check2.result, "pass");
	assert.equal(
		(await lib.completeOrder(tenant, order.id, 5)).status,
		"completed",
	);
	assert.equal(
		(await lib.cancelOrder(tenant, order2.id)).status,
		"cancelled",
	);
	await rejects(lib.startOrder(tenant, order2.id), 409);
});
