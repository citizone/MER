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
const base = () => `/orgs/${tenant}/manufacturing`;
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
	const routes = await runRouteMatrix(api, "manufacturing-quality", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 18, `routes=${routes.length}`);
});

async function warehouseWithStock(): Promise<string> {
	const wh = data(
		await raw("POST", "/inventory/warehouses", {
			code: `WH-${randomUUID().slice(0, 6)}`,
			name: "Factory",
		}),
		201,
	);
	data(
		await raw("POST", "/inventory/receipts", {
			warehouseId: wh.id,
			sku: "MAT-1",
			quantity: 500,
		}),
		201,
	);
	data(
		await raw("POST", "/inventory/receipts", {
			warehouseId: wh.id,
			sku: "MAT-2",
			quantity: 500,
		}),
		201,
	);
	return wh.id;
}

test("BOM create/duplicate/PUT upsert/validation", async () => {
	const bom = data(
		await req("POST", "/boms", {
			productSku: "FG-1",
			lines: [{ sku: "MAT-1", quantity: 2 }],
		}),
		201,
	);
	assert.equal(bom.productSku, "FG-1");
	assert.equal(bom.active, true);
	err(
		await req("POST", "/boms", {
			productSku: "FG-1",
			lines: [{ sku: "MAT-1", quantity: 1 }],
		}),
		409,
		"BOM_ALREADY_EXISTS",
	);
	const up = data(
		await req("PUT", "/boms", {
			productSku: "FG-1",
			lines: [
				{ sku: "MAT-1", quantity: 3 },
				{ sku: "MAT-2", quantity: 1 },
			],
		}),
	);
	assert.equal(up.id, bom.id);
	assert.equal(up.lines.length, 2);
	const up2 = data(
		await req("PUT", "/boms", {
			productSku: "FG-2",
			lines: [{ sku: "MAT-2", quantity: 1 }],
		}),
	);
	assert.notEqual(up2.id, bom.id);
	// PUT is idempotent for same payload
	assert.equal(
		data(
			await req("PUT", "/boms", {
				productSku: "FG-2",
				lines: [{ sku: "MAT-2", quantity: 1 }],
			}),
		).id,
		up2.id,
	);
	for (const body of [
		{},
		{ productSku: "", lines: [{ sku: "M", quantity: 1 }] },
		{ productSku: "FG-X", lines: [] },
		{ productSku: "FG-X", lines: [{ sku: "", quantity: 1 }] },
		{ productSku: "FG-X", lines: [{ sku: "M", quantity: 0 }] },
		{ productSku: "FG-X", lines: [{ sku: "M", quantity: 1.5 }] },
		{ productSku: "FG-X", lines: "MAT-1" },
		{ productSku: null, lines: [{ sku: "M", quantity: 1 }] },
		{ productSku: "FG-X".repeat(3000), lines: [{ sku: "M", quantity: 1 }] },
	]) {
		const r = await req("PUT", "/boms", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 100)}`,
		);
	}
	const list = data(await req("GET", "/boms"));
	assert.ok(Array.isArray(list) && list.some((b: any) => b.id === bom.id));
	assert.equal(data(await req("GET", `/boms/${bom.id}`)).id, bom.id);
	err(await req("GET", `/boms/${randomUUID()}`), 404, "BOM_NOT_FOUND");
	err(
		await api.request("GET", `${base()}/boms/${bom.id}`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "/boms", undefined, staff.token), 403);
	// explosion + plan
	const boom = data(
		await req("POST", "/bom-explosion", {
			productSku: "FG-1",
			quantity: 2,
			materialPrices: { "MAT-1": 1000, "MAT-2": 2000 },
		}),
	);
	assert.ok(boom && typeof boom === "object");
	err(
		await req("POST", "/bom-explosion", {
			productSku: "NOPE-404",
			quantity: 1,
		}),
		404,
	);
	const plan = data(
		await req("POST", "/production-plan", { capacityPerDay: 10 }),
	);
	assert.ok(plan && typeof plan === "object");
	err(await req("POST", "/production-plan", { capacityPerDay: 0 }), 400);
});

test("production order lifecycle with QC hold, completion, cancel", async () => {
	const whId = await warehouseWithStock();
	const bom = data(
		await req("PUT", "/boms", {
			productSku: "FG-LIFE",
			lines: [{ sku: "MAT-1", quantity: 2 }],
		}),
	);
	const order = data(
		await req("POST", "/orders", {
			bomId: bom.id,
			warehouseId: whId,
			plannedQuantity: 5,
		}),
		201,
	);
	assert.equal(order.status, "planned");
	const order2 = data(
		await req("POST", "/orders", {
			bomId: bom.id,
			warehouseId: whId,
			plannedQuantity: 3,
		}),
		201,
	);
	for (const body of [
		{},
		{ bomId: bom.id, warehouseId: whId, plannedQuantity: 0 },
		{ bomId: bom.id, warehouseId: whId, plannedQuantity: -1 },
		{ bomId: bom.id, warehouseId: whId, plannedQuantity: "5" },
		{ bomId: randomUUID(), warehouseId: whId, plannedQuantity: 1 },
		{ bomId: bom.id, warehouseId: randomUUID(), plannedQuantity: 1 },
	]) {
		const r = await req("POST", "/orders", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	const page = data(await req("GET", "/orders?page=1&pageSize=1"));
	assert.equal(page.items.length, 1);
	assert.ok(page.total >= 2);
	const all = data(
		await req("GET", "/orders?status=planned&page=1&pageSize=50"),
	);
	assert.ok(all.items.every((o: any) => o.status === "planned"));
	newestFirst(all.items);
	assert.equal(data(await req("GET", `/orders/${order.id}`)).id, order.id);
	err(await req("GET", `/orders/${randomUUID()}`), 404);
	// cannot QC/complete before start
	err(
		await req("POST", `/orders/${order.id}/complete`, {
			producedQuantity: 5,
		}),
		409,
	);
	assert.equal(
		data(await req("POST", `/orders/${order.id}/start`, {})).status,
		"in-progress",
	);
	err(await req("POST", `/orders/${order.id}/start`, {}), 409);
	// QC fail -> hold -> complete blocked -> rework -> QC pass -> complete
	const held = data(
		await req("POST", `/orders/${order.id}/qc`, {
			criteria: [{ name: "look", result: "fail" }],
		}),
	);
	assert.equal(held.result, "fail");
	assert.equal(
		data(await req("GET", `/orders/${order.id}`)).qcStatus,
		"quality-hold",
	);
	err(
		await req("POST", `/orders/${order.id}/complete`, {
			producedQuantity: 5,
		}),
		409,
	);
	err(
		await req("POST", `/orders/${order.id}/resolve-hold`, {
			disposition: "shred",
		}),
		400,
	);
	data(
		await req("POST", `/orders/${order.id}/resolve-hold`, {
			disposition: "rework",
		}),
	);
	err(await req("POST", `/orders/${order.id}/qc`, { criteria: [] }), 400);
	const passed = data(
		await req("POST", `/orders/${order.id}/qc`, {
			criteria: [{ name: "look", result: "pass" }],
		}),
	);
	assert.equal(passed.result, "pass");
	assert.equal(
		data(await req("GET", `/orders/${order.id}`)).qcStatus,
		"passed",
	);
	const checks = data(await req("GET", `/orders/${order.id}/qc`));
	assert.ok(Array.isArray(checks) && checks.length >= 2);
	err(
		await req("POST", `/orders/${order.id}/complete`, {
			producedQuantity: 99,
		}),
		400,
	);
	const done = data(
		await req("POST", `/orders/${order.id}/complete`, {
			producedQuantity: 5,
		}),
	);
	assert.equal(done.status, "completed");
	err(await req("POST", `/orders/${order.id}/cancel`, {}), 409);
	assert.equal(
		data(await req("POST", `/orders/${order2.id}/cancel`, {})).status,
		"cancelled",
	);
	err(await req("POST", `/orders/${order2.id}/start`, {}), 409);
	err(
		await api.request("GET", `${base()}/orders/${order.id}`, {
			token: other.token,
		}),
		403,
	);
	err(
		await req(
			"POST",
			"/orders",
			{
				bomId: bom.id,
				warehouseId: whId,
				plannedQuantity: 1,
				actorId: owner.accountId,
			},
			other.token,
		),
		403,
	);
});

test("lot traces forward/backward + validation", async () => {
	const trace = data(
		await req("POST", "/lot-traces", {
			finishedLot: "LOT-F1",
			productSku: "FG-1",
			materials: [{ sku: "MAT-1", lot: "LOT-M1", quantity: 10 }],
		}),
		201,
	);
	assert.ok(trace);
	const fwd = data(await req("GET", "/lot-traces/finished/LOT-F1"));
	assert.ok(JSON.stringify(fwd).includes("LOT-M1"));
	const back = data(await req("GET", "/lot-traces/material/LOT-M1"));
	assert.ok(JSON.stringify(back).includes("LOT-F1"));
	err(await req("GET", "/lot-traces/finished/NOPE"), 404);
	for (const body of [
		{},
		{ finishedLot: "L2", productSku: "FG-1", materials: [] },
		{
			finishedLot: "",
			productSku: "FG-1",
			materials: [{ sku: "M", lot: "L", quantity: 1 }],
		},
		{
			finishedLot: "L2",
			productSku: "FG-1",
			materials: [{ sku: "M", lot: "L", quantity: 0 }],
		},
	]) {
		const r = await req("POST", "/lot-traces", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
});
