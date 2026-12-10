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
	const spec: string = "../../../../frontend/src/lib/mer/logistics.js";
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

test("frontend logistics client: carriers, rates, shipments, labels, COD, routing", async () => {
	assert.equal(lib.logisticsOrgId(), tenant);
	const carrier = await lib.createCarrier(tenant, {
		code: "GHN",
		name: "Giao Hang",
	});
	assert.equal(carrier.code, "ghn");
	await rejects(
		lib.createCarrier(tenant, { code: "ghn", name: "Dup" }),
		409,
		"CARRIER_CODE_TAKEN",
	);
	assert.ok(
		(await lib.listCarriers(tenant)).some((c: any) => c.id === carrier.id),
	);
	assert.equal((await lib.getCarrier(tenant, carrier.id)).name, "Giao Hang");
	assert.equal(
		(await lib.updateCarrier(tenant, carrier.id, { name: "GHN Express" }))
			.name,
		"GHN Express",
	);
	await rejects(
		lib.getCarrier(tenant, randomUUID()),
		404,
		"CARRIER_NOT_FOUND",
	);
	const svc = await lib.createCarrierService(tenant, carrier.id, {
		code: "STD",
		name: "Standard",
		estimatedTransitHours: 24,
	});
	assert.equal(svc.carrierId, carrier.id);
	const table = await lib.createRateTable(tenant, {
		carrierId: carrier.id,
		serviceId: svc.id,
		zone: "HCM",
		minDistanceKm: 0,
		maxDistanceKm: 50,
		baseFee: 20000,
		perKmFee: 1000,
		perKgFee: 5000,
	});
	assert.equal(table.zone, "HCM");
	const promise = await lib.createPromise(tenant, {
		carrierId: carrier.id,
		zone: "HCM",
		minHours: 4,
		maxHours: 24,
	});
	assert.equal(promise.maxHours, 24);
	const quote = await lib.quoteRates(tenant, {
		zone: "HCM",
		distanceKm: 10,
		weightGrams: 1000,
	});
	assert.ok(
		quote.quotes.some((q: any) => q.carrierId === carrier.id && q.fee > 0),
	);
	await rejects(
		lib.quoteRates(tenant, { zone: "HCM", distanceKm: -1, weightGrams: 1 }),
		400,
	);
	const s1 = await lib.createShipment(tenant, {
		carrierId: carrier.id,
		serviceId: svc.id,
		zone: "HCM",
		distanceKm: 10,
		weightGrams: 500,
		address: "1 Le Loi",
		codAmount: 500000,
		lines: [{ sku: "SKU-1", quantity: 1 }],
	});
	const s2 = await lib.createShipment(tenant, {
		carrierId: carrier.id,
		zone: "HCM",
		distanceKm: 5,
		weightGrams: 500,
		address: "2 Le Loi",
	});
	const page = await lib.listShipments(
		tenant,
		{ carrierId: carrier.id },
		1,
		1,
	);
	assert.equal(page.items.length, 1);
	assert.ok(page.total >= 2);
	assert.equal((await lib.getShipment(tenant, s1.id)).id, s1.id);
	await rejects(lib.getShipment(tenant, randomUUID()), 404);
	await rejects(
		lib.createShipment(tenant, { zone: "HCM", address: "" }),
		400,
	);
	const dispatched = await lib.bulkDispatch(tenant, [s1.id, s2.id]);
	assert.ok(
		dispatched.every(
			(s: any) => s.status === "dispatched" && s.trackingCode,
		),
	);
	const tracking = await lib.getTracking(tenant, s1.id);
	assert.equal(tracking.shipment.id, s1.id);
	assert.ok(tracking.events.length >= 1);
	const batch = await lib.createLabelBatch(tenant, [s1.id]);
	assert.ok(batch.labels.length >= 1);
	assert.equal((await lib.getLabelBatch(tenant, batch.id)).id, batch.id);
	await rejects(lib.getLabelBatch(tenant, randomUUID()), 404);
	// deliver via carrier webhook (external seam), then COD reconciliation
	await raw("POST", "/logistics/tracking/webhooks/ghn", {
		eventId: "fe-ev-1",
		trackingCode: dispatched[0].trackingCode,
		status: "delivered",
	});
	const rec = await lib.createCodReconciliation(tenant, {
		carrierId: carrier.id,
		shipmentIds: [s1.id],
		remittedAmount: 490000,
	});
	assert.equal(rec.difference, -10000);
	const recs = await lib.listCodReconciliations(
		tenant,
		{ carrierId: carrier.id },
		1,
		10,
	);
	assert.ok(recs.items.some((x: any) => x.id === rec.id));
	assert.equal(
		(await lib.resolveCodReconciliation(tenant, rec.id, "carrier fee"))
			.status,
		"resolved",
	);
	const s3 = await lib.createShipment(tenant, {
		carrierId: carrier.id,
		zone: "HCM",
		address: "3 Le Loi",
	});
	assert.equal((await lib.cancelShipment(tenant, s3.id)).status, "cancelled");
	await rejects(lib.cancelShipment(tenant, s1.id), 409);
	const rule = await lib.createRoutingRule(tenant, {
		zone: "HCM",
		warehouseId: randomUUID(),
		distanceKm: 12,
		priority: 1,
	});
	assert.ok(
		(await lib.listRoutingRules(tenant, "HCM")).some(
			(r: any) => r.id === rule.id,
		),
	);
	assert.equal(
		(await lib.updateRoutingRule(tenant, rule.id, { priority: 2 }))
			.priority,
		2,
	);
	assert.equal((await lib.deleteRoutingRule(tenant, rule.id)).active, false);
	const temp = await lib.createCarrier(tenant, {
		code: "TEMP",
		name: "Temp",
	});
	assert.equal((await lib.deleteCarrier(tenant, temp.id)).active, false);
});
