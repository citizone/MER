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
	const spec: string = "../../../../frontend/src/lib/mer/delivery.js";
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

test("frontend delivery client: lifecycle, COD, fee/SLA tables", async () => {
	assert.equal(lib.deliveryOrgId(), tenant);
	const d1 = await lib.createDelivery(tenant, {
		sourceType: "pos-order",
		sourceId: "ord-1",
		address: "1 Le Loi",
		shippingFee: 20000,
		codAmount: 300000,
		shipperName: "Ship A",
	});
	const d2 = await lib.createDelivery(tenant, {
		sourceType: "omni-order",
		sourceId: "ord-2",
		address: "2 Le Loi",
		codAmount: 100000,
		shipperName: "Ship A",
	});
	assert.equal(d1.status, "created");
	await rejects(
		lib.createDelivery(tenant, {
			sourceType: "pos-order",
			sourceId: "",
			address: "x",
		}),
		400,
	);
	const page = await lib.listDeliveries(tenant, { status: "created" }, 1, 1);
	assert.equal(page.items.length, 1);
	assert.ok(page.total >= 2);
	assert.equal((await lib.getDelivery(tenant, d1.id)).id, d1.id);
	await rejects(
		lib.getDelivery(tenant, randomUUID()),
		404,
		"DELIVERY_NOT_FOUND",
	);
	assert.equal(
		(await lib.assignShipper(tenant, d1.id, { shipperName: "Ship A" }))
			.shipperName,
		"Ship A",
	);
	assert.equal((await lib.pickDelivery(tenant, d1.id)).status, "picked");
	assert.equal(
		(await lib.dispatchDelivery(tenant, d1.id)).status,
		"in-transit",
	);
	const delivered = await lib.deliverDelivery(tenant, d1.id, {
		receiverName: "Khach",
	});
	assert.equal(delivered.status, "delivered");
	assert.equal(delivered.codStatus, "collected");
	assert.equal(
		(await lib.deliverDelivery(tenant, d1.id, { receiverName: "Again" }))
			.status,
		"delivered",
	);
	const summary = await lib.getCodSummary(tenant, { shipperName: "Ship A" });
	assert.equal(summary.collected, 300000);
	const rem = await lib.createRemittance(tenant, {
		shipperName: "Ship A",
		deliveryIds: [d1.id],
		remittedAmount: 300000,
	});
	assert.equal(rem.difference, 0);
	const rems = await lib.listRemittances(
		tenant,
		{ shipperName: "Ship A" },
		1,
		10,
	);
	assert.ok(rems.items.some((x: any) => x.id === rem.id));
	// fail + return
	await lib.pickDelivery(tenant, d2.id);
	await lib.dispatchDelivery(tenant, d2.id);
	assert.equal(
		(await lib.failDelivery(tenant, d2.id, "no answer")).status,
		"failed",
	);
	assert.equal((await lib.returnDelivery(tenant, d2.id)).status, "returned");
	// fee tables
	const fee = await lib.createFeeTable(tenant, {
		name: "Std",
		zone: "HCM",
		minDistanceKm: 0,
		maxDistanceKm: 20,
		baseFee: 15000,
		perKmFee: 1000,
	});
	assert.ok(
		(await lib.listFeeTables(tenant, "HCM")).some(
			(x: any) => x.id === fee.id,
		),
	);
	assert.equal((await lib.getFeeTable(tenant, fee.id)).name, "Std");
	assert.equal(
		(await lib.updateFeeTable(tenant, fee.id, { baseFee: 18000 })).baseFee,
		18000,
	);
	await rejects(lib.getFeeTable(tenant, randomUUID()), 404);
	await lib.deleteFeeTable(tenant, fee.id);
	// SLA windows
	const sla = await lib.createSlaWindow(tenant, {
		name: "Fast",
		zone: "HCM",
		minDistanceKm: 0,
		maxDistanceKm: 20,
		promisedHours: 4,
	});
	assert.ok(
		(await lib.listSlaWindows(tenant, "HCM")).some(
			(x: any) => x.id === sla.id,
		),
	);
	assert.equal((await lib.getSlaWindow(tenant, sla.id)).promisedHours, 4);
	assert.equal(
		(await lib.updateSlaWindow(tenant, sla.id, { promisedHours: 6 }))
			.promisedHours,
		6,
	);
	await rejects(
		lib.createSlaWindow(tenant, {
			name: "Bad",
			zone: "HCM",
			minDistanceKm: 0,
			maxDistanceKm: 5,
			promisedHours: 0,
		}),
		400,
	);
	await lib.deleteSlaWindow(tenant, sla.id);
});
