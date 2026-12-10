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
	const spec: string = "../../../../frontend/src/lib/mer/services.js";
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

test("frontend services client: offerings, bookings, reminders", async () => {
	assert.equal(lib.servicesOrgId(), tenant);
	const emp = await raw("POST", "/hrm/employees", {
		code: "E-FE",
		fullName: "Tech",
	});
	const cust = await raw("POST", "/customers", {
		type: "individual",
		name: "Cust",
		phone: "0907771234",
	});
	const off = await lib.createOffering(tenant, {
		name: "Massage",
		durationMinutes: 60,
		price: 300000,
		vatRate: 0.1,
	});
	assert.equal(off.active, true);
	await rejects(
		lib.createOffering(tenant, { name: "X", durationMinutes: 0, price: 1 }),
		400,
	);
	assert.ok(
		(await lib.listOfferings(tenant, { active: true }, 1, 10)).items.some(
			(o: any) => o.id === off.id,
		),
	);
	assert.equal((await lib.getOffering(tenant, off.id)).name, "Massage");
	assert.equal(
		(await lib.updateOffering(tenant, off.id, { price: 320000 })).price,
		320000,
	);
	await rejects(lib.getOffering(tenant, randomUUID()), 404);
	const starts = Date.now() + 86400000;
	const bk = await lib.createBooking(tenant, {
		serviceId: off.id,
		employeeId: emp.id,
		customerId: cust.id,
		startsAt: starts,
		reminderOffsetMinutes: 60,
	});
	assert.equal(bk.status, "booked");
	await rejects(
		lib.createBooking(tenant, {
			serviceId: off.id,
			employeeId: emp.id,
			startsAt: starts + 1000,
		}),
		409,
		"BOOKING_CONFLICT",
	);
	assert.ok(
		(
			await lib.listBookings(tenant, { employeeId: emp.id }, 1, 10)
		).items.some((b: any) => b.id === bk.id),
	);
	assert.equal((await lib.getBooking(tenant, bk.id)).id, bk.id);
	await rejects(lib.getBooking(tenant, randomUUID()), 404);
	assert.equal((await lib.confirmBooking(tenant, bk.id)).status, "confirmed");
	const reminders = await lib.listReminders(
		tenant,
		{ bookingId: bk.id },
		1,
		10,
	);
	assert.ok(reminders.items.length >= 1);
	const dispatched = await lib.dispatchReminders(tenant, starts);
	assert.ok(Array.isArray(dispatched));
	assert.equal(
		(await lib.completeBooking(tenant, bk.id, "cash")).status,
		"done",
	);
	const b2 = await lib.createBooking(tenant, {
		serviceId: off.id,
		employeeId: emp.id,
		startsAt: starts + 7200000,
	});
	assert.equal((await lib.cancelBooking(tenant, b2.id)).status, "cancelled");
	const b3 = await lib.createBooking(tenant, {
		serviceId: off.id,
		employeeId: emp.id,
		startsAt: starts + 10800000,
	});
	assert.equal(
		(await lib.markBookingNoShow(tenant, b3.id)).status,
		"no-show",
	);
});
