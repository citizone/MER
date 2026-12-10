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
	const spec: string = "../../../../frontend/src/lib/mer/fnb.js";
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

test("frontend fnb client: areas, tables, recipe PUT, order, tickets", async () => {
	assert.equal(lib.fnbOrgId(), tenant);
	const wh = await raw("POST", "/inventory/warehouses", {
		code: "WH-FNB",
		name: "Kitchen",
	});
	await raw("POST", "/inventory/receipts", {
		warehouseId: wh.id,
		sku: "DISH-1",
		quantity: 50,
	});
	await raw("POST", "/inventory/receipts", {
		warehouseId: wh.id,
		sku: "MAT-1",
		quantity: 50,
	});
	const shift = await raw("POST", "/pos/shifts", {
		cashierId: owner.accountId,
		openingCash: 1000000,
	});
	const area = await lib.createArea(tenant, "Tang 1");
	assert.ok(
		(await lib.listAreas(tenant, 1, 10)).items.some(
			(a: any) => a.id === area.id,
		),
	);
	await rejects(lib.createArea(tenant, ""), 400);
	const table = await lib.createTable(tenant, {
		areaId: area.id,
		code: "T1",
		seats: 4,
	});
	assert.equal(table.status, "free");
	await rejects(
		lib.createTable(tenant, { areaId: area.id, code: "T1", seats: 2 }),
		409,
	);
	assert.ok(
		(await lib.listTables(tenant, { areaId: area.id }, 1, 10)).items.some(
			(t: any) => t.id === table.id,
		),
	);
	const recipe = await lib.upsertRecipe(tenant, "DISH-1", [
		{ sku: "MAT-1", quantity: 1 },
	]);
	assert.equal(recipe.dishSku, "DISH-1");
	const recipe2 = await lib.upsertRecipe(tenant, "DISH-1", [
		{ sku: "MAT-1", quantity: 2 },
	]);
	assert.equal(recipe2.ingredients[0].quantity, 2);
	await rejects(lib.upsertRecipe(tenant, "DISH-X", []), 400);
	assert.ok(
		(await lib.listRecipes(tenant, 1, 10)).items.some(
			(r: any) => r.dishSku === "DISH-1",
		),
	);
	const order = await lib.openOrder(tenant, {
		tableId: table.id,
		shiftId: shift.id,
		warehouseId: wh.id,
		lines: [{ sku: "DISH-1", quantity: 2, unitPrice: 50000 }],
		paymentMethod: "cash",
	});
	assert.equal(order.status, "open");
	const orders = await lib.listOrders(tenant, { tableId: table.id }, 1, 10);
	assert.ok(orders.items.some((o: any) => o.id === order.id));
	const tickets = await lib.listTickets(tenant, { orderId: order.id }, 1, 10);
	assert.ok(tickets.items.length >= 1);
	const ticket = tickets.items[0];
	assert.equal((await lib.startTicket(tenant, ticket.id)).status, "cooking");
	assert.equal(
		(await lib.completeTicket(tenant, ticket.id)).status,
		"served",
	);
	await rejects(lib.cancelTicket(tenant, ticket.id), 409);
	assert.equal((await lib.closeTable(tenant, table.id)).status, "free");
	// cancel path
	const table2 = await lib.createTable(tenant, {
		areaId: area.id,
		code: "T2",
		seats: 2,
	});
	const order2 = await lib.openOrder(tenant, {
		tableId: table2.id,
		shiftId: shift.id,
		warehouseId: wh.id,
		lines: [{ sku: "DISH-1", quantity: 1, unitPrice: 50000 }],
		paymentMethod: "cash",
	});
	const t2 = (await lib.listTickets(tenant, { orderId: order2.id }, 1, 10))
		.items[0];
	assert.equal((await lib.cancelTicket(tenant, t2.id)).status, "cancelled");
	await lib.closeTable(tenant, table2.id);
});
