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
const base = () => `/orgs/${tenant}/logistics`;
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

test("route matrix: auth, cross-tenant, staff permission, owner probes", async () => {
	const routes = await runRouteMatrix(api, "logistics-fulfilment", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 30, `routes=${routes.length}`);
});

test("carrier CRUD, duplicate code, validation, injection-shaped input", async () => {
	const carrier = data(
		await req("POST", "/carriers", {
			code: "GHN",
			name: "Giao Hang Nhanh",
		}),
		201,
	);
	assert.equal(carrier.code, "ghn");
	assert.equal(carrier.tenantId, tenant);
	assert.equal(carrier.active, true);
	err(
		await req("POST", "/carriers", { code: "ghn", name: "Dup" }),
		409,
		"CARRIER_CODE_TAKEN",
	);
	for (const body of [
		{},
		{ code: "", name: "x" },
		{ code: "x" },
		{ code: null, name: "x" },
		{ code: 123, name: "x" },
		{ code: "x", name: ["x"] },
		{ code: "x".repeat(5000), name: "x" },
		{ code: "' OR 1=1 --", name: "<script>alert(1)</script>" },
	]) {
		const r = await req("POST", "/carriers", body);
		assert.ok(
			r.status === 400 || r.status === 409,
			`${r.status} ${JSON.stringify(body).slice(0, 60)}`,
		);
		assertEnvelope(r.body, "carrier validation");
	}
	const got = data(await req("GET", `/carriers/${carrier.id}`));
	assert.equal(got.name, "Giao Hang Nhanh");
	const patched = data(
		await req("PATCH", `/carriers/${carrier.id}`, { name: "GHN Express" }),
	);
	assert.equal(patched.name, "GHN Express");
	err(await req("PATCH", `/carriers/${carrier.id}`, { name: "" }), 400);
	err(await req("PATCH", `/carriers/${carrier.id}`, { active: "yes" }), 400);
	err(
		await req("GET", `/carriers/${randomUUID()}`),
		404,
		"CARRIER_NOT_FOUND",
	);
	err(await req("GET", "/carriers/not-a-uuid"), 400);
	// tenant isolation + staff + spoofing: other tenant cannot read via own
	// path (empty) nor via this tenant path even spoofing actorId.
	const cross = await api.request("GET", `${base()}/carriers/${carrier.id}`, {
		token: other.token,
	});
	err(cross, 403);
	const spoof = await req(
		"POST",
		"/carriers",
		{ code: "SPOOF", name: "Spoof", actorId: other.accountId },
		other.token,
	);
	err(spoof, 403);
	err(await req("GET", "/carriers", undefined, staff.token), 403);
	const list = data(await req("GET", "/carriers"));
	assert.ok(
		Array.isArray(list) && list.some((c: any) => c.id === carrier.id),
	);
	const temp = data(
		await req("POST", "/carriers", { code: "TEMP", name: "Temp" }),
		201,
	);
	assert.equal(
		data(await req("DELETE", `/carriers/${temp.id}`, {})).active,
		false,
	);
	assert.equal(data(await req("GET", `/carriers/${temp.id}`)).active, false);
});

test("services, rate tables, promises and deterministic quotes", async () => {
	const carrier = data(
		await req("POST", "/carriers", { code: "VT", name: "Viettel" }),
		201,
	);
	const svc = data(
		await req("POST", `/carriers/${carrier.id}/services`, {
			code: "STD",
			name: "Standard",
			estimatedTransitHours: 24,
		}),
		201,
	);
	assert.equal(svc.carrierId, carrier.id);
	err(
		await req("POST", `/carriers/${carrier.id}/services`, {
			code: "STD",
			name: "Dup",
			estimatedTransitHours: 1,
		}),
		409,
	);
	err(
		await req("POST", `/carriers/${randomUUID()}/services`, {
			code: "X",
			name: "X",
			estimatedTransitHours: 1,
		}),
		404,
	);
	err(
		await req("POST", `/carriers/${carrier.id}/services`, {
			code: "NEG",
			name: "Neg",
			estimatedTransitHours: -1,
		}),
		400,
	);
	const table = data(
		await req("POST", "/rate-tables", {
			carrierId: carrier.id,
			serviceId: svc.id,
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 50,
			baseFee: 20000,
			perKmFee: 1000,
			perKgFee: 5000,
		}),
		201,
	);
	assert.equal(table.zone, "HCM");
	err(
		await req("POST", "/rate-tables", {
			carrierId: carrier.id,
			zone: "HCM",
			minDistanceKm: 50,
			maxDistanceKm: 10,
			baseFee: 1,
		}),
		400,
		"INVALID_RATE_RANGE",
	);
	err(
		await req("POST", "/rate-tables", {
			carrierId: carrier.id,
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 10,
			baseFee: -5,
		}),
		400,
	);
	err(
		await req("POST", "/rate-tables", {
			carrierId: "nope",
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 10,
			baseFee: 1,
		}),
		404,
	);
	const promise = data(
		await req("POST", "/promises", {
			carrierId: carrier.id,
			zone: "HCM",
			minHours: 4,
			maxHours: 24,
		}),
		201,
	);
	assert.equal(promise.maxHours, 24);
	err(
		await req("POST", "/promises", {
			carrierId: carrier.id,
			zone: "HCM",
			minHours: 24,
			maxHours: 4,
		}),
		400,
		"INVALID_PROMISE_RANGE",
	);
	const quote = data(
		await req("POST", "/rate-quotes", {
			zone: "HCM",
			distanceKm: 10,
			weightGrams: 1000,
		}),
	);
	assert.ok(Array.isArray(quote.quotes) && quote.quotes.length >= 1);
	assert.ok(
		quote.quotes.some((q: any) => q.carrierId === carrier.id && q.fee > 0),
	);
	const cmp = data(
		await req("POST", "/carrier-comparison", {
			zone: "HCM",
			distanceKm: 10,
			weightGrams: 1000,
		}),
	);
	assert.ok(cmp && typeof cmp === "object");
	for (const body of [
		{},
		{ zone: "HCM", distanceKm: -1, weightGrams: 1 },
		{ zone: "HCM", distanceKm: "10", weightGrams: 1 },
		{ zone: null, distanceKm: 1, weightGrams: 1 },
	]) {
		const r = await req("POST", "/rate-quotes", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
});

test("shipment lifecycle, webhook idempotency, labels, COD, routing, notices", async () => {
	const wh = data(
		await raw("POST", "/inventory/warehouses", {
			code: "WH-LOG",
			name: "Main",
		}),
		201,
	);
	const carrier = data(
		await req("POST", "/carriers", { code: "SHIP", name: "Shipper" }),
		201,
	);
	const svc = data(
		await req("POST", `/carriers/${carrier.id}/services`, {
			code: "ECO",
			name: "Eco",
			estimatedTransitHours: 48,
		}),
		201,
	);
	data(
		await req("POST", "/rate-tables", {
			carrierId: carrier.id,
			serviceId: svc.id,
			zone: "HN",
			minDistanceKm: 0,
			maxDistanceKm: 100,
			baseFee: 30000,
		}),
		201,
	);
	const mk = async (cod: number) =>
		data(
			await req("POST", "/shipments", {
				carrierId: carrier.id,
				serviceId: svc.id,
				warehouseId: wh.id,
				zone: "HN",
				distanceKm: 10,
				weightGrams: 500,
				address: "1 Pho Hue",
				codAmount: cod,
				lines: [{ sku: "SKU-1", quantity: 1 }],
			}),
			201,
		);
	const s1 = await mk(500000);
	const s2 = await mk(100000);
	const s3 = await mk(0);
	assert.equal(s1.status, "created");
	for (const body of [
		{},
		{ zone: "HN" },
		{ zone: "HN", address: "" },
		{ zone: "HN", address: "x", codAmount: -1 },
		{ zone: "HN", address: "x", distanceKm: "far" },
		{ zone: "HN", address: "x", lines: [{ sku: "", quantity: 0 }] },
		{ zone: "HN", address: "x".repeat(20000) },
	]) {
		const r = await req("POST", "/shipments", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 120)}`,
		);
	}
	// pagination + filter + newest-first
	const page1 = data(await req("GET", "/shipments?page=1&pageSize=2"));
	assert.equal(page1.items.length, 2);
	assert.ok(page1.total >= 3);
	newestFirst(page1.items);
	const page2 = data(await req("GET", "/shipments?page=2&pageSize=2"));
	assert.ok(page2.items.length >= 1);
	assert.notEqual(page1.items[0].id, page2.items[0].id);
	const filtered = data(
		await req("GET", `/shipments?carrierId=${carrier.id}&status=created`),
	);
	assert.ok(
		filtered.items.every(
			(s: any) => s.carrierId === carrier.id && s.status === "created",
		),
	);
	const badPage = await req("GET", "/shipments?page=-1&pageSize=0");
	assert.ok(badPage.status < 500);
	// dispatch + tracking + webhook (idempotent by event id)
	const dispatched = data(
		await req("POST", "/shipments/bulk-dispatch", { shipmentIds: [s1.id] }),
	);
	assert.equal(dispatched[0].status, "dispatched");
	assert.ok(dispatched[0].trackingCode);
	err(
		await req("POST", "/shipments/bulk-dispatch", { shipmentIds: [] }),
		400,
	);
	err(
		await req("POST", "/shipments/bulk-dispatch", { shipmentIds: "x" }),
		400,
	);
	err(
		await req("POST", "/shipments/bulk-dispatch", { shipmentIds: [s1.id] }),
		409,
	);
	const tracking = data(await req("GET", `/shipments/${s1.id}/tracking`));
	assert.equal(tracking.shipment.id, s1.id);
	assert.ok(Array.isArray(tracking.events) && tracking.events.length >= 1);
	const hook = {
		eventId: "ev-1",
		trackingCode: dispatched[0].trackingCode,
		status: "delivered",
	};
	const delivered = data(await req("POST", "/tracking/webhooks/ship", hook));
	assert.equal(
		delivered.status ?? delivered.shipment?.status ?? "delivered",
		"delivered",
	);
	const again = data(await req("POST", "/tracking/webhooks/ship", hook));
	assert.ok(again);
	const after = data(await req("GET", `/shipments/${s1.id}`));
	assert.equal(after.status, "delivered");
	err(
		await req("POST", "/tracking/webhooks/ship", {
			eventId: "ev-2",
			trackingCode: dispatched[0].trackingCode,
			status: "teleported",
		}),
		400,
	);
	err(await req("POST", `/shipments/${s1.id}/cancel`, {}), 409);
	// label batch requires dispatched; dispatch-and-label does both
	err(
		await req("POST", "/label-batches", { shipmentIds: [s3.id] }),
		409,
		"SHIPMENT_NOT_DISPATCHED",
	);
	const dl = data(
		await req("POST", "/shipments/dispatch-and-label", {
			shipmentIds: [s2.id],
		}),
	);
	assert.ok(dl);
	const batch = data(
		await req("POST", "/label-batches", { shipmentIds: [s2.id] }),
		201,
	);
	assert.ok(batch.labels.length >= 1);
	assert.equal(
		data(await req("GET", `/label-batches/${batch.id}`)).id,
		batch.id,
	);
	err(await req("GET", `/label-batches/${randomUUID()}`), 404);
	err(await req("POST", "/label-batches", { shipmentIds: [] }), 400);
	// cancel a fresh shipment, then re-cancel conflicts
	const cancelled = data(await req("POST", `/shipments/${s3.id}/cancel`, {}));
	assert.equal(cancelled.status, "cancelled");
	err(await req("POST", `/shipments/${s3.id}/cancel`, {}), 409);
	// COD reconciliation + resolve (note required when difference)
	const rec = data(
		await req("POST", "/cod-reconciliations", {
			carrierId: carrier.id,
			shipmentIds: [s1.id],
			remittedAmount: 490000,
		}),
		201,
	);
	assert.equal(rec.expectedAmount, 500000);
	assert.equal(rec.difference, -10000);
	const recs = data(
		await req("GET", `/cod-reconciliations?carrierId=${carrier.id}`),
	);
	assert.ok(recs.items.some((x: any) => x.id === rec.id));
	newestFirst(recs.items);
	const noNote = await req(
		"POST",
		`/cod-reconciliations/${rec.id}/resolve`,
		{},
	);
	assert.ok(
		noNote.status === 400 || noNote.status === 409,
		`${noNote.status}`,
	);
	const resolved = data(
		await req("POST", `/cod-reconciliations/${rec.id}/resolve`, {
			note: "carrier fee",
		}),
	);
	assert.equal(resolved.status, "resolved");
	err(
		await req("POST", "/cod-reconciliations", {
			carrierId: carrier.id,
			shipmentIds: [],
			remittedAmount: 0,
		}),
		400,
	);
	// routing rules CRUD
	const rule = data(
		await req("POST", "/routing-rules", {
			zone: "HN",
			warehouseId: wh.id,
			distanceKm: 12,
			priority: 1,
		}),
		201,
	);
	assert.ok(
		data(await req("GET", "/routing-rules?zone=HN")).some(
			(x: any) => x.id === rule.id,
		),
	);
	assert.equal(
		data(await req("PATCH", `/routing-rules/${rule.id}`, { priority: 2 }))
			.priority,
		2,
	);
	err(
		await req("PATCH", `/routing-rules/${rule.id}`, { distanceKm: -1 }),
		400,
	);
	assert.equal(
		data(await req("DELETE", `/routing-rules/${rule.id}`, {})).active,
		false,
	);
	assert.equal(
		data(await req("DELETE", `/routing-rules/${rule.id}`, {})).active,
		false,
	);
	// late risk + customer notices + provider result (external messaging seam:
	// notice stays awaiting provider until result is recorded)
	const risk = data(
		await req("POST", "/late-risk", {
			notify: true,
			channel: "sms",
			at: Date.now() + 30 * 86400000,
		}),
	);
	assert.ok(typeof risk.lateCount === "number");
	const notices = data(await req("GET", "/customer-notices"));
	assert.ok(Array.isArray(notices));
	if (notices.length > 0) {
		const done = data(
			await req(
				"POST",
				`/customer-notices/${notices[0].id}/provider-result`,
				{ sent: true },
			),
		);
		assert.ok(done.status !== "awaiting-messaging-provider");
		err(
			await req(
				"POST",
				`/customer-notices/${notices[0].id}/provider-result`,
				{ sent: true },
			),
			409,
		);
	}
	err(
		await req("POST", `/customer-notices/${randomUUID()}/provider-result`, {
			sent: true,
		}),
		404,
	);
});
