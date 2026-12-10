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
const base = () => `/orgs/${tenant}/services`;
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
	const routes = await runRouteMatrix(api, "services-booking", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 21, `routes=${routes.length}`);
});

async function people(): Promise<{
	empId: string;
	custId: string;
	cust2Id: string;
}> {
	const emp = data(
		await raw("POST", "/hrm/employees", {
			code: `E-${randomUUID().slice(0, 6)}`,
			fullName: "Tech One",
		}),
		201,
	);
	const cust = data(
		await raw("POST", "/customers", {
			type: "individual",
			name: "Cust One",
			phone: `090${Math.floor(1000000 + Math.random() * 8999999)}`,
		}),
		201,
	);
	const cust2 = data(
		await raw("POST", "/customers", {
			type: "individual",
			name: "Cust Two",
			phone: `091${Math.floor(1000000 + Math.random() * 8999999)}`,
		}),
		201,
	);
	return { empId: emp.id, custId: cust.id, cust2Id: cust2.id };
}

test("offerings CRUD + validation", async () => {
	const off = data(
		await req("POST", "/offerings", {
			name: "Massage",
			durationMinutes: 60,
			price: 300000,
			vatRate: 0.1,
		}),
		201,
	);
	assert.equal(off.active, true);
	const off2 = data(
		await req("POST", "/offerings", {
			name: "Facial",
			durationMinutes: 45,
			price: 200000,
		}),
		201,
	);
	for (const body of [
		{},
		{ name: "", durationMinutes: 60, price: 1 },
		{ name: "X", durationMinutes: 0, price: 1 },
		{ name: "X", durationMinutes: 60, price: -1 },
		{ name: "X", durationMinutes: "60", price: 1 },
		{ name: "X", durationMinutes: 60, price: 1, vatRate: 10 },
		{ name: null, durationMinutes: 60, price: 1 },
		{ name: "x".repeat(20000), durationMinutes: 60, price: 1 },
	]) {
		const r = await req("POST", "/offerings", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	const page = data(await req("GET", "/offerings?page=1&pageSize=1"));
	assert.equal(page.items.length, 1);
	assert.ok(page.total >= 2);
	const all = data(
		await req("GET", "/offerings?active=true&page=1&pageSize=50"),
	);
	assert.ok(all.items.every((o: any) => o.active));
	newestFirst(all.items);
	assert.equal(
		data(await req("GET", `/offerings/${off.id}`)).name,
		"Massage",
	);
	assert.equal(
		data(await req("PATCH", `/offerings/${off.id}`, { price: 320000 }))
			.price,
		320000,
	);
	err(await req("PATCH", `/offerings/${off.id}`, { price: -1 }), 400);
	err(
		await req("GET", `/offerings/${randomUUID()}`),
		404,
		"OFFERING_NOT_FOUND",
	);
	err(
		await api.request("GET", `${base()}/offerings/${off.id}`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "/offerings", undefined, staff.token), 403);
	void off2;
});

test("booking lifecycle, conflict guard, reminders, review, commissions", async () => {
	const { empId, custId, cust2Id } = await people();
	const off = data(
		await req("POST", "/offerings", {
			name: "Spa",
			durationMinutes: 60,
			price: 300000,
			vatRate: 0.1,
		}),
		201,
	);
	const starts = Date.now() + 86400000;
	const bk = data(
		await req("POST", "/bookings", {
			serviceId: off.id,
			employeeId: empId,
			customerId: custId,
			startsAt: starts,
			reminderOffsetMinutes: 60,
		}),
		201,
	);
	assert.equal(bk.status, "booked");
	assert.equal(bk.endsAt, starts + 3600000);
	// overlap for same employee conflicts; different time ok
	err(
		await req("POST", "/bookings", {
			serviceId: off.id,
			employeeId: empId,
			customerId: cust2Id,
			startsAt: starts + 1800000,
		}),
		409,
		"BOOKING_CONFLICT",
	);
	for (const body of [
		{},
		{ serviceId: off.id, employeeId: empId, startsAt: "tomorrow" },
		{
			serviceId: randomUUID(),
			employeeId: empId,
			startsAt: starts + 86400000,
		},
		{
			serviceId: off.id,
			employeeId: randomUUID(),
			startsAt: starts + 86400000,
		},
		{
			serviceId: off.id,
			employeeId: empId,
			customerId: randomUUID(),
			startsAt: starts + 86400000,
		},
		{ serviceId: off.id, employeeId: empId, startsAt: -5 },
	]) {
		const r = await req("POST", "/bookings", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 100)}`,
		);
	}
	const list = data(
		await req("GET", `/bookings?employeeId=${empId}&page=1&pageSize=10`),
	);
	assert.ok(list.items.some((b: any) => b.id === bk.id));
	assert.equal(data(await req("GET", `/bookings/${bk.id}`)).id, bk.id);
	err(
		await req("GET", `/bookings/${randomUUID()}`),
		404,
		"BOOKING_NOT_FOUND",
	);
	assert.equal(
		data(await req("POST", `/bookings/${bk.id}/confirm`, {})).status,
		"confirmed",
	);
	err(await req("POST", `/bookings/${bk.id}/confirm`, {}), 409);
	const reminders = data(await req("GET", `/reminders?bookingId=${bk.id}`));
	assert.ok(reminders.items.length >= 1);
	const dispatched = data(
		await req("POST", "/reminders/dispatch", { at: starts }),
	);
	assert.ok(Array.isArray(dispatched));
	// dispatch is idempotent: second run sends nothing new for this booking
	const again = data(
		await req("POST", "/reminders/dispatch", { at: starts }),
	);
	assert.ok(!again.some((r: any) => r.bookingId === bk.id));
	const done = data(
		await req("POST", `/bookings/${bk.id}/complete`, {
			paymentMethod: "cash",
		}),
	);
	assert.equal(done.status, "done");
	err(await req("POST", `/bookings/${bk.id}/cancel`, {}), 409);
	err(await req("POST", `/bookings/${bk.id}/review`, { score: 99 }), 400);
	const review = data(
		await req("POST", `/bookings/${bk.id}/review`, {
			score: 5,
			comment: "great",
		}),
		201,
	);
	assert.ok(review);
	err(await req("POST", `/bookings/${bk.id}/review`, { score: 5 }), 409);
	const summary = data(await req("GET", "/reviews/summary"));
	assert.ok(summary && typeof summary === "object");
	const comm = data(await req("GET", "/commissions?ratePct=10"));
	assert.ok(
		comm.rows.some((r: any) => r.employeeId === empId && r.commission > 0),
	);
	// cancel + no-show paths
	const b2 = data(
		await req("POST", "/bookings", {
			serviceId: off.id,
			employeeId: empId,
			customerId: custId,
			startsAt: starts + 7200000,
		}),
		201,
	);
	assert.equal(
		data(await req("POST", `/bookings/${b2.id}/cancel`, {})).status,
		"cancelled",
	);
	err(await req("POST", `/bookings/${b2.id}/complete`, {}), 409);
	const b3 = data(
		await req("POST", "/bookings", {
			serviceId: off.id,
			employeeId: empId,
			customerId: custId,
			startsAt: starts + 10800000,
		}),
		201,
	);
	assert.equal(
		data(await req("POST", `/bookings/${b3.id}/no-show`, {})).status,
		"no-show",
	);
	err(
		await api.request("GET", `${base()}/bookings/${bk.id}`, {
			token: other.token,
		}),
		403,
	);
	err(
		await req(
			"POST",
			"/bookings",
			{
				serviceId: off.id,
				employeeId: empId,
				startsAt: starts + 99999999,
				actorId: owner.accountId,
			},
			other.token,
		),
		403,
	);
});

test("booking links and treatment cards", async () => {
	const { empId, custId, cust2Id } = await people();
	const off = data(
		await req("POST", "/offerings", {
			name: "Nails",
			durationMinutes: 30,
			price: 150000,
		}),
		201,
	);
	const link = data(
		await req("POST", "/booking-links", {
			serviceId: off.id,
			employeeId: empId,
		}),
		201,
	);
	assert.ok(link.token);
	const starts = Date.now() + 2 * 86400000;
	const booked = data(
		await req("POST", `/booking-links/${link.token}/book`, {
			startsAt: starts,
			customerId: cust2Id,
		}),
		201,
	);
	assert.equal(booked.status, "booked");
	err(
		await req("POST", "/booking-links/nope-token/book", {
			startsAt: starts,
		}),
		404,
	);
	err(await req("POST", "/booking-links", { serviceId: randomUUID() }), 404);
	const card = data(
		await req("POST", "/treatment-cards", {
			customerId: custId,
			serviceId: off.id,
			totalSessions: 2,
			price: 500000,
		}),
		201,
	);
	assert.equal(card.remainingSessions, 2);
	assert.equal(
		data(await req("POST", `/treatment-cards/${card.id}/redeem`, {}))
			.remainingSessions,
		1,
	);
	assert.equal(
		data(await req("POST", `/treatment-cards/${card.id}/redeem`, {}))
			.remainingSessions,
		0,
	);
	err(await req("POST", `/treatment-cards/${card.id}/redeem`, {}), 409);
	const cards = data(
		await req("GET", `/treatment-cards?customerId=${custId}`),
	);
	assert.ok(Array.isArray(cards) && cards.some((c: any) => c.id === card.id));
	for (const body of [
		{},
		{ customerId: custId, serviceId: off.id, totalSessions: 0, price: 1 },
		{ customerId: custId, serviceId: off.id, totalSessions: 5, price: -1 },
	]) {
		const r = await req("POST", "/treatment-cards", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
});
