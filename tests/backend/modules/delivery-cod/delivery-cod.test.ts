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
const base = () => `/orgs/${tenant}/delivery`;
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
	const routes = await runRouteMatrix(api, "delivery-cod", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 26, `routes=${routes.length}`);
});

test("delivery lifecycle, COD money trail, invalid transitions", async () => {
	const mk = async (cod: number, src: string) =>
		data(
			await req("POST", "/deliveries", {
				sourceType: "pos-order",
				sourceId: src,
				address: "1 Le Loi",
				shippingFee: 20000,
				codAmount: cod,
				shipperName: "Ship A",
			}),
			201,
		);
	const d1 = await mk(300000, "ord-1");
	const d2 = await mk(100000, "ord-2");
	const d3 = await mk(0, "ord-3");
	assert.equal(d1.status, "created");
	assert.equal(d1.codStatus, "pending");
	for (const body of [
		{},
		{ sourceType: "pos-order" },
		{ sourceType: "carrier-pigeon", sourceId: "x", address: "y" },
		{ sourceType: "pos-order", sourceId: "", address: "y" },
		{ sourceType: "pos-order", sourceId: "x", address: "y", codAmount: -1 },
		{
			sourceType: "pos-order",
			sourceId: "x",
			address: "y",
			codAmount: 1.5,
		},
		{ sourceType: "pos-order", sourceId: "x", address: null },
		{ sourceType: "pos-order", sourceId: "x", address: "y".repeat(20000) },
		{
			sourceType: "pos-order",
			sourceId: "' OR 1=1 --",
			address: "<script>x</script>",
			codAmount: "300",
		},
	]) {
		const r = await req("POST", "/deliveries", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 100)}`,
		);
	}
	// pagination/filter/newest-first
	const page = data(await req("GET", "/deliveries?page=1&pageSize=2"));
	assert.equal(page.items.length, 2);
	assert.ok(page.total >= 3);
	newestFirst(page.items);
	const byStatus = data(
		await req("GET", "/deliveries?status=created&sourceType=pos-order"),
	);
	assert.ok(byStatus.items.every((d: any) => d.status === "created"));
	assert.equal(data(await req("GET", `/deliveries/${d1.id}`)).id, d1.id);
	err(
		await req("GET", `/deliveries/${randomUUID()}`),
		404,
		"DELIVERY_NOT_FOUND",
	);
	err(await req("GET", "/deliveries/not-uuid"), 400);
	// out-of-order transitions conflict
	err(
		await req("POST", `/deliveries/${d1.id}/deliver`, {
			receiverName: "X",
		}),
		409,
	);
	err(await req("POST", `/deliveries/${d1.id}/return`, {}), 409);
	assert.equal(
		data(
			await req("POST", `/deliveries/${d1.id}/assign`, {
				shipperName: "Ship A",
			}),
		).shipperName,
		"Ship A",
	);
	assert.equal(
		data(await req("POST", `/deliveries/${d1.id}/pick`, {})).status,
		"picked",
	);
	err(await req("POST", `/deliveries/${d1.id}/pick`, {}), 409);
	assert.equal(
		data(await req("POST", `/deliveries/${d1.id}/dispatch`, {})).status,
		"in-transit",
	);
	err(await req("POST", `/deliveries/${d1.id}/deliver`, {}), 400);
	const delivered = data(
		await req("POST", `/deliveries/${d1.id}/deliver`, {
			receiverName: "Khach",
			note: "ok",
		}),
	);
	assert.equal(delivered.status, "delivered");
	assert.equal(delivered.codStatus, "collected");
	assert.equal(delivered.proof.receiverName, "Khach");
	err(
		await req("POST", `/deliveries/${d1.id}/fail`, { reason: "late" }),
		409,
	);
	// fail -> return path
	data(await req("POST", `/deliveries/${d2.id}/pick`, {}));
	data(await req("POST", `/deliveries/${d2.id}/dispatch`, {}));
	err(await req("POST", `/deliveries/${d2.id}/fail`, {}), 400);
	assert.equal(
		data(
			await req("POST", `/deliveries/${d2.id}/fail`, {
				reason: "no answer",
			}),
		).status,
		"failed",
	);
	assert.equal(
		data(await req("POST", `/deliveries/${d2.id}/return`, {})).status,
		"returned",
	);
	// COD summary + remittance + duplicate remittance guard
	const summary = data(await req("GET", "/cod/summary?shipperName=Ship%20A"));
	assert.equal(summary.collected, 300000);
	const rem = data(
		await req("POST", "/cod/remittances", {
			shipperName: "Ship A",
			deliveryIds: [d1.id],
			remittedAmount: 290000,
		}),
		201,
	);
	assert.equal(rem.expectedAmount, 300000);
	assert.equal(rem.difference, -10000);
	assert.equal(
		data(await req("GET", `/deliveries/${d1.id}`)).codStatus,
		"remitted",
	);
	const dup = await req("POST", "/cod/remittances", {
		shipperName: "Ship A",
		deliveryIds: [d1.id],
		remittedAmount: 300000,
	});
	assert.ok(dup.status >= 400 && dup.status < 500, `${dup.status}`);
	err(
		await req("POST", "/cod/remittances", {
			deliveryIds: [],
			remittedAmount: 0,
		}),
		400,
	);
	err(
		await req("POST", "/cod/remittances", {
			shipperName: "Ship A",
			deliveryIds: [d3.id],
			remittedAmount: 0,
		}),
		409,
	);
	const rems = data(
		await req(
			"GET",
			"/cod/remittances?shipperName=Ship%20A&page=1&pageSize=10",
		),
	);
	assert.ok(rems.items.some((x: any) => x.id === rem.id));
	newestFirst(rems.items);
	// reconcile batch, settlement schedule/calendar, failure alerts
	const batch = data(
		await req("POST", "/cod/reconcile-batch", {
			shipperName: "Ship A",
			lines: [{ deliveryId: d1.id, collectedAmount: 300000 }],
		}),
	);
	assert.ok(
		typeof batch.matchedCount === "number" &&
			Array.isArray(batch.exceptions),
	);
	err(await req("POST", "/cod/reconcile-batch", { lines: [] }), 400);
	const sched = data(
		await req("POST", "/cod/settlement-schedule", {
			weekday: 1,
			cutoffHour: 17,
		}),
	);
	assert.equal(sched.weekday, 1);
	err(await req("POST", "/cod/settlement-schedule", { weekday: 9 }), 400);
	err(
		await req("POST", "/cod/settlement-schedule", {
			weekday: 1,
			cutoffHour: 99,
		}),
		400,
	);
	const cal = data(
		await req("GET", "/cod/settlement-calendar?shipperName=Ship%20A"),
	);
	assert.ok(Array.isArray(cal.upcoming) && cal.summary);
	const alerts = data(await req("GET", "/failure-alerts"));
	assert.ok(
		typeof alerts.alertCount === "number" && Array.isArray(alerts.alerts),
	);
	// isolation / staff / spoof
	err(
		await api.request("GET", `${base()}/deliveries/${d1.id}`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "/deliveries", undefined, staff.token), 403);
	err(
		await req(
			"POST",
			"/deliveries",
			{
				sourceType: "pos-order",
				sourceId: "spoof",
				address: "x",
				actorId: owner.accountId,
			},
			other.token,
		),
		403,
	);
});

test("fee tables and SLA windows CRUD + validation", async () => {
	const fee = data(
		await req("POST", "/fee-tables", {
			name: "Std",
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 20,
			baseFee: 15000,
			perKmFee: 1000,
		}),
		201,
	);
	assert.ok(
		data(await req("GET", "/fee-tables?zone=HCM")).some(
			(x: any) => x.id === fee.id,
		),
	);
	assert.equal(data(await req("GET", `/fee-tables/${fee.id}`)).name, "Std");
	assert.equal(
		data(await req("PATCH", `/fee-tables/${fee.id}`, { baseFee: 18000 }))
			.baseFee,
		18000,
	);
	err(await req("PATCH", `/fee-tables/${fee.id}`, { baseFee: -1 }), 400);
	err(
		await req("POST", "/fee-tables", {
			name: "Bad",
			zone: "HCM",
			minDistanceKm: 20,
			maxDistanceKm: 5,
			baseFee: 1,
		}),
		400,
	);
	err(
		await req("POST", "/fee-tables", {
			name: "",
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 5,
			baseFee: 1,
		}),
		400,
	);
	err(
		await req("GET", `/fee-tables/${randomUUID()}`),
		404,
		"FEE_TABLE_NOT_FOUND",
	);
	const del = data(await req("DELETE", `/fee-tables/${fee.id}`, {}));
	assert.ok(
		del.active === false || del.deleted === true || del.id === fee.id,
	);
	const sla = data(
		await req("POST", "/sla-windows", {
			name: "Fast",
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 20,
			promisedHours: 4,
			cutoffHour: 15,
		}),
		201,
	);
	assert.ok(
		data(await req("GET", "/sla-windows?zone=HCM")).some(
			(x: any) => x.id === sla.id,
		),
	);
	assert.equal(
		data(await req("PATCH", `/sla-windows/${sla.id}`, { promisedHours: 6 }))
			.promisedHours,
		6,
	);
	err(
		await req("POST", "/sla-windows", {
			name: "Bad",
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 5,
			promisedHours: 0,
		}),
		400,
	);
	err(
		await req("GET", `/sla-windows/${randomUUID()}`),
		404,
		"SLA_WINDOW_NOT_FOUND",
	);
	data(await req("DELETE", `/sla-windows/${sla.id}`, {}));
});
