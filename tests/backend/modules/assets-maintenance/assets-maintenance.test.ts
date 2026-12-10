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
const base = () => `/orgs/${tenant}/assets`;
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
	const routes = await runRouteMatrix(api, "assets-maintenance", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 23, `routes=${routes.length}`);
});

const assetBody = (code: string) => ({
	code,
	name: `Asset ${code}`,
	category: "equipment",
	purchasedAt: Date.now() - 30 * 86400000,
	purchasePrice: 12000000,
	depreciationMonths: 12,
	location: "Office",
});

test("asset register CRUD, duplicate code, depreciation, retire", async () => {
	const asset = data(await req("POST", "", assetBody("AST-1")), 201);
	assert.equal(asset.status, "active");
	const asset2 = data(await req("POST", "", assetBody("AST-2")), 201);
	err(await req("POST", "", assetBody("AST-1")), 409, "ASSET_CODE_TAKEN");
	for (const body of [
		{},
		{ ...assetBody("AST-X"), code: "" },
		{ ...assetBody("AST-X"), purchasePrice: -1 },
		{ ...assetBody("AST-X"), purchasePrice: 1.5 },
		{ ...assetBody("AST-X"), depreciationMonths: 0 },
		{ ...assetBody("AST-X"), purchasedAt: "yesterday" },
		{ ...assetBody("AST-X"), name: null },
		{ ...assetBody("AST-X"), name: "x".repeat(20000) },
	]) {
		const r = await req("POST", "", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 100)}`,
		);
	}
	const page = data(await req("GET", "?page=1&pageSize=1"));
	assert.equal(page.items.length, 1);
	assert.ok(page.total >= 2);
	const all = data(
		await req(
			"GET",
			"?status=active&category=equipment&page=1&pageSize=50",
		),
	);
	assert.ok(all.items.every((a: any) => a.status === "active"));
	newestFirst(all.items);
	assert.equal(data(await req("GET", `/${asset.id}`)).code, "AST-1");
	assert.equal(
		data(await req("PATCH", `/${asset.id}`, { location: "Warehouse" }))
			.location,
		"Warehouse",
	);
	err(await req("PATCH", `/${asset.id}`, { name: "" }), 400);
	err(await req("GET", `/${randomUUID()}`), 404, "ASSET_NOT_FOUND");
	const dep = data(await req("GET", `/${asset.id}/depreciation`));
	assert.equal(dep.monthlyAmount, 1000000);
	assert.ok(dep.bookValue < 12000000 && dep.bookValue > 0);
	const depFuture = data(
		await req(
			"GET",
			`/${asset.id}/depreciation?at=${Date.now() + 400 * 86400000}`,
		),
	);
	assert.equal(depFuture.fullyDepreciated, true);
	assert.equal(depFuture.bookValue, 0);
	assert.equal(
		data(await req("POST", `/${asset2.id}/retire`, {})).status,
		"retired",
	);
	const retired = data(
		await req("GET", "?status=retired&page=1&pageSize=50"),
	);
	assert.ok(retired.items.some((a: any) => a.id === asset2.id));
	err(
		await api.request("GET", `${base()}/${asset.id}`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "", undefined, staff.token), 403);
	err(
		await req(
			"POST",
			"",
			{ ...assetBody("AST-SPOOF"), actorId: owner.accountId },
			other.token,
		),
		403,
	);
});

test("schedules, due check idempotency, maintenance tickets", async () => {
	const asset = data(await req("POST", "", assetBody("AST-SCH")), 201);
	const sched = data(
		await req("POST", "/schedules", {
			assetId: asset.id,
			intervalMonths: 3,
			firstDueAt: Date.now() - 1000,
		}),
		201,
	);
	assert.ok(
		data(await req("GET", `/schedules?assetId=${asset.id}`)).some(
			(s: any) => s.id === sched.id,
		),
	);
	err(
		await req("POST", "/schedules", {
			assetId: randomUUID(),
			intervalMonths: 3,
		}),
		404,
	);
	err(
		await req("POST", "/schedules", {
			assetId: asset.id,
			intervalMonths: 0,
		}),
		400,
	);
	const due = data(
		await req("POST", "/schedules/check-due", { at: Date.now() }),
	);
	assert.ok(due.some((s: any) => s.id === sched.id));
	const dueAgain = data(
		await req("POST", "/schedules/check-due", { at: Date.now() }),
	);
	assert.ok(!dueAgain.some((s: any) => s.id === sched.id));
	const ticket = data(
		await req("POST", "/maintenance", {
			assetId: asset.id,
			title: "Clean filter",
			scheduleId: sched.id,
		}),
		201,
	);
	assert.equal(ticket.status, "reported");
	const ticket2 = data(
		await req("POST", "/maintenance", {
			assetId: asset.id,
			title: "Inspect",
		}),
		201,
	);
	for (const body of [
		{},
		{ assetId: asset.id, title: "" },
		{ assetId: randomUUID(), title: "x" },
		{ assetId: asset.id, title: null },
	]) {
		const r = await req("POST", "/maintenance", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	const list = data(
		await req("GET", `/maintenance?assetId=${asset.id}&page=1&pageSize=10`),
	);
	assert.ok(list.items.length >= 2);
	newestFirst(list.items);
	assert.equal(
		data(await req("GET", `/maintenance/${ticket.id}`)).id,
		ticket.id,
	);
	err(await req("GET", `/maintenance/${randomUUID()}`), 404);
	assert.equal(
		data(await req("POST", `/maintenance/${ticket.id}/start`, {})).status,
		"in-progress",
	);
	err(await req("POST", `/maintenance/${ticket.id}/start`, {}), 409);
	err(
		await req("POST", `/maintenance/${ticket.id}/complete`, { cost: -1 }),
		400,
	);
	const done = data(
		await req("POST", `/maintenance/${ticket.id}/complete`, {
			cost: 200000,
		}),
	);
	assert.equal(done.status, "done");
	assert.equal(done.cost, 200000);
	assert.equal(
		data(
			await req("POST", `/maintenance/${ticket.id}/complete`, {
				cost: 1,
			}),
		).cost,
		200000,
	);
	void ticket2;
});

test("QR lookup, reminders, idle, usage, lifecycle cost, journal proposal", async () => {
	const asset = data(await req("POST", "", assetBody("AST-QR")), 201);
	const qr = data(await req("GET", `/${asset.id}/qr`));
	assert.ok(qr.payload.includes("AST-QR"));
	const found = data(
		await req(
			"GET",
			`/lookup/qr?payload=${encodeURIComponent(qr.payload)}`,
		),
	);
	assert.equal(found.asset.id, asset.id);
	err(await req("GET", "/lookup/qr?payload=garbage"), 400);
	err(
		await req(
			"GET",
			`/lookup/qr?payload=${encodeURIComponent(qr.payload.replace("AST-QR", "AST-XX"))}`,
		),
		400,
	);
	const sched = data(
		await req("POST", "/schedules", {
			assetId: asset.id,
			intervalMonths: 1,
			firstDueAt: Date.now() + 86400000,
		}),
		201,
	);
	void sched;
	const reminders = data(await req("GET", "/reminders?withinDays=365"));
	assert.ok(Array.isArray(reminders));
	const idle = data(await req("GET", "/idle?idleDays=0"));
	assert.ok(Array.isArray(idle));
	data(
		await req("POST", `/${asset.id}/usage-plan`, {
			unit: "hours",
			intervalUsage: 100,
			lastServiceUsage: 0,
		}),
		201,
	);
	const reading = data(
		await req("POST", `/${asset.id}/usage`, {
			usageValue: 120,
			unit: "hours",
		}),
		201,
	);
	assert.equal(reading.usageValue, 120);
	err(
		await req("POST", `/${asset.id}/usage`, {
			usageValue: 50,
			unit: "hours",
		}),
		400,
	);
	err(
		await req("POST", `/${asset.id}/usage`, {
			usageValue: "120",
			unit: "hours",
		}),
		400,
	);
	const life = data(await req("GET", `/${asset.id}/lifecycle-cost`));
	assert.equal(life.code, "AST-QR");
	assert.ok(life.totalCostOfOwnership >= life.purchasePrice);
	const proposal = data(
		await req("POST", `/${asset.id}/depreciation-journal-proposal`, {
			period: "2026-12",
		}),
		201,
	);
	assert.equal(proposal.amount, 1000000);
	assert.ok(
		data(await req("GET", "/depreciation-journal-proposals")).some(
			(p: any) => p.id === proposal.id,
		),
	);
	err(
		await req("POST", `/${asset.id}/depreciation-journal-proposal`, {
			period: "Dec",
		}),
		400,
	);
});
