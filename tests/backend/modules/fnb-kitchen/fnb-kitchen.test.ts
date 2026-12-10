import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});
const base = () => `/orgs/${tenant}/fnb`;
async function req(
	method: string,
	path: string,
	body?: unknown,
	token: string = owner.token,
): Promise<ApiResponse> {
	return api.request(method, `${base()}${path}`, { token, body });
}
async function raw(
	method: string,
	path: string,
	body?: unknown,
	token: string = owner.token,
): Promise<ApiResponse> {
	return api.request(method, `/orgs/${tenant}${path}`, { token, body });
}
function data(r: ApiResponse, status?: number): any {
	if (status !== undefined)
		assert.equal(r.status, status, JSON.stringify(r.body));
	else
		assert.ok(
			r.status >= 200 && r.status < 300,
			`${r.status} ${JSON.stringify(r.body)}`,
		);
	assertEnvelope(r.body, "success");
	return r.body.data;
}
function err(r: ApiResponse, status: number, code?: string): any {
	assert.equal(r.status, status, JSON.stringify(r.body));
	assertEnvelope(r.body, "error");
	assert.equal(typeof r.body.error.code, "string");
	assert.ok(r.body.error.code.length > 0);
	if (code) assert.equal(r.body.error.code, code, JSON.stringify(r.body));
	return r.body.error;
}
function newestFirst(items: any[], field = "createdAt"): void {
	for (let i = 1; i < items.length; i++)
		assert.ok(
			items[i - 1][field] >= items[i][field],
			`newest-first at ${i}`,
		);
}

test("route matrix", async () => {
	const routes = await runRouteMatrix(api, "fnb-kitchen", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 20, `routes=${routes.length}`);
});

test("areas, tables, recipes PUT upsert, validation", async () => {
	const area = data(await req("POST", "/areas", { name: "Tang 1" }), 201);
	const area2 = data(await req("POST", "/areas", { name: "Tang 2" }), 201);
	assert.ok(
		data(await req("GET", "/areas")).some((a: any) => a.id === area.id),
	);
	for (const body of [
		{},
		{ name: "" },
		{ name: null },
		{ name: 42 },
		{ name: "x".repeat(20000) },
	]) {
		const r = await req("POST", "/areas", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	const table = data(
		await req("POST", "/tables", { areaId: area.id, code: "T1", seats: 4 }),
		201,
	);
	assert.equal(table.status, "free");
	err(
		await req("POST", "/tables", { areaId: area.id, code: "T1", seats: 2 }),
		409,
		"TABLE_CODE_TAKEN",
	);
	err(
		await req("POST", "/tables", {
			areaId: randomUUID(),
			code: "T9",
			seats: 2,
		}),
		404,
	);
	err(
		await req("POST", "/tables", { areaId: area.id, code: "T2", seats: 0 }),
		400,
	);
	err(
		await req("POST", "/tables", {
			areaId: area.id,
			code: "T2",
			seats: "4",
		}),
		400,
	);
	const tables = data(
		await req("GET", `/tables?areaId=${area.id}&page=1&pageSize=10`),
	);
	assert.ok(tables.items.every((t: any) => t.areaId === area.id));
	assert.equal(data(await req("GET", `/tables/${table.id}`)).code, "T1");
	err(await req("GET", `/tables/${randomUUID()}`), 404, "TABLE_NOT_FOUND");
	err(await req("POST", `/tables/${table.id}/close`, {}), 409);
	const recipe = data(
		await req("PUT", "/recipes", {
			dishSku: "DISH-1",
			ingredients: [{ sku: "MAT-1", quantity: 1, unitCost: 5000 }],
		}),
	);
	assert.equal(recipe.dishSku, "DISH-1");
	const recipe2 = data(
		await req("PUT", "/recipes", {
			dishSku: "DISH-1",
			ingredients: [{ sku: "MAT-1", quantity: 2, unitCost: 5000 }],
		}),
	);
	assert.equal(recipe2.ingredients[0].quantity, 2);
	assert.ok(
		data(await req("GET", "/recipes")).some(
			(r: any) => r.dishSku === "DISH-1",
		),
	);
	assert.equal(data(await req("GET", "/recipes/DISH-1")).dishSku, "DISH-1");
	err(await req("GET", "/recipes/NOPE-404"), 404, "RECIPE_NOT_FOUND");
	for (const body of [
		{},
		{ dishSku: "D", ingredients: [] },
		{ dishSku: "", ingredients: [{ sku: "M", quantity: 1 }] },
		{ dishSku: "D", ingredients: [{ sku: "M", quantity: 0 }] },
		{
			dishSku: "D",
			ingredients: [{ sku: "M", quantity: 1, unitCost: -1 }],
		},
		{ dishSku: "D", ingredients: "MAT-1" },
	]) {
		const r = await req("PUT", "/recipes", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	err(
		await api.request("GET", `${base()}/tables/${table.id}`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "/areas", undefined, staff.token), 403);
	void area2;
});

test("table order -> kitchen tickets -> close, reports", async () => {
	const wh = data(
		await raw("POST", "/inventory/warehouses", {
			code: `WH-${randomUUID().slice(0, 6)}`,
			name: "Kitchen",
		}),
		201,
	);
	data(
		await raw("POST", "/inventory/receipts", {
			warehouseId: wh.id,
			sku: "DISH-9",
			quantity: 50,
		}),
		201,
	);
	data(
		await raw("POST", "/inventory/receipts", {
			warehouseId: wh.id,
			sku: "MAT-1",
			quantity: 50,
		}),
		201,
	);
	const shift = data(
		await raw("POST", "/pos/shifts", {
			cashierId: owner.accountId,
			openingCash: 1000000,
		}),
		201,
	);
	const area = data(await req("POST", "/areas", { name: "San" }), 201);
	const table = data(
		await req("POST", "/tables", { areaId: area.id, code: "S1", seats: 2 }),
		201,
	);
	data(
		await req("PUT", "/recipes", {
			dishSku: "DISH-9",
			ingredients: [{ sku: "MAT-1", quantity: 1, unitCost: 10000 }],
		}),
	);
	for (const body of [
		{},
		{
			tableId: table.id,
			shiftId: shift.id,
			warehouseId: wh.id,
			lines: [],
			paymentMethod: "cash",
		},
		{
			tableId: table.id,
			shiftId: shift.id,
			warehouseId: wh.id,
			lines: [{ sku: "DISH-9", quantity: 0, unitPrice: 1 }],
			paymentMethod: "cash",
		},
		{
			tableId: randomUUID(),
			shiftId: shift.id,
			warehouseId: wh.id,
			lines: [{ sku: "DISH-9", quantity: 1, unitPrice: 1 }],
			paymentMethod: "cash",
		},
	]) {
		const r = await req("POST", "/orders", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 120)}`,
		);
	}
	const order = data(
		await req("POST", "/orders", {
			tableId: table.id,
			shiftId: shift.id,
			warehouseId: wh.id,
			lines: [{ sku: "DISH-9", quantity: 2, unitPrice: 50000 }],
			paymentMethod: "cash",
		}),
		201,
	);
	assert.equal(order.status, "open");
	assert.ok(order.ticketIds.length >= 1);
	assert.equal(
		data(await req("GET", `/tables/${table.id}`)).status,
		"occupied",
	);
	err(
		await req("POST", "/orders", {
			tableId: table.id,
			shiftId: shift.id,
			warehouseId: wh.id,
			lines: [{ sku: "DISH-9", quantity: 1, unitPrice: 50000 }],
			paymentMethod: "cash",
		}),
		409,
		"TABLE_OCCUPIED",
	);
	const orders = data(
		await req(
			"GET",
			`/orders?tableId=${table.id}&status=open&page=1&pageSize=10`,
		),
	);
	assert.ok(orders.items.some((o: any) => o.id === order.id));
	newestFirst(orders.items);
	assert.equal(data(await req("GET", `/orders/${order.id}`)).id, order.id);
	err(
		await req("GET", `/orders/${randomUUID()}`),
		404,
		"FNB_ORDER_NOT_FOUND",
	);
	const tickets = data(
		await req("GET", `/tickets?orderId=${order.id}&page=1&pageSize=10`),
	);
	assert.ok(tickets.items.length >= 1);
	newestFirst(tickets.items);
	const ticket = tickets.items[0];
	assert.equal(data(await req("GET", `/tickets/${ticket.id}`)).id, ticket.id);
	err(await req("POST", `/tables/${table.id}/close`, {}), 409);
	assert.equal(
		data(await req("POST", `/tickets/${ticket.id}/start`, {})).status,
		"cooking",
	);
	err(await req("POST", `/tickets/${ticket.id}/start`, {}), 409);
	assert.equal(
		data(await req("POST", `/tickets/${ticket.id}/complete`, {})).status,
		"served",
	);
	err(await req("POST", `/tickets/${ticket.id}/cancel`, {}), 409);
	assert.equal(
		data(await req("POST", `/tables/${table.id}/close`, {})).status,
		"free",
	);
	assert.equal(
		data(await req("GET", `/orders/${order.id}`)).status,
		"closed",
	);
	const profit = data(await req("GET", "/reports/dish-profit"));
	assert.ok(Array.isArray(profit.rows));
	assert.ok(profit.rows.some((r: any) => r.dishSku === "DISH-9"));
	const turnover = data(await req("GET", "/reports/table-turnover"));
	assert.ok(
		Array.isArray(turnover) &&
			turnover.some((r: any) => r.tableId === table.id),
	);
	// cancel path on a fresh ticket
	const table2 = data(
		await req("POST", "/tables", { areaId: area.id, code: "S2", seats: 2 }),
		201,
	);
	const order2 = data(
		await req("POST", "/orders", {
			tableId: table2.id,
			shiftId: shift.id,
			warehouseId: wh.id,
			lines: [{ sku: "DISH-9", quantity: 1, unitPrice: 50000 }],
			paymentMethod: "cash",
		}),
		201,
	);
	const t2 = data(await req("GET", `/tickets?orderId=${order2.id}`)).items[0];
	assert.equal(
		data(await req("POST", `/tickets/${t2.id}/cancel`, {})).status,
		"cancelled",
	);
	data(await req("POST", `/tables/${table2.id}/close`, {}));
	err(
		await req(
			"POST",
			"/orders",
			{
				tableId: table2.id,
				shiftId: shift.id,
				warehouseId: wh.id,
				lines: [{ sku: "DISH-9", quantity: 1, unitPrice: 1 }],
				paymentMethod: "cash",
				actorId: owner.accountId,
			},
			other.token,
		),
		403,
	);
});
