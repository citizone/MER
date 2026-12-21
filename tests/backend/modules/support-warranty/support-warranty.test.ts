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
const base = () => `/orgs/${tenant}/support`;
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
	const routes = await runRouteMatrix(api, "support-warranty", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.ok(routes.length >= 27, `routes=${routes.length}`);
});

test("centers, policy, serial registry + lookup + extended warranty", async () => {
	const center = data(
		await req("POST", "/centers", { name: "Center 1", address: "HCM" }),
		201,
	);
	const center2 = data(
		await req("POST", "/centers", { name: "Center 2" }),
		201,
	);
	const centers = data(await req("GET", "/centers?page=1&pageSize=10"));
	assert.ok(centers.items.some((c: any) => c.id === center.id));
	newestFirst(centers.items);
	for (const body of [
		{},
		{ name: "" },
		{ name: null },
		{ name: 1 },
		{ name: "x".repeat(20000) },
	]) {
		const r = await req("POST", "/centers", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	const policy = data(await req("GET", "/policy"));
	assert.equal(typeof policy.exchangeWindowDays, "number");
	const updated = data(
		await req("PUT", "/policy", {
			exchangeWindowDays: 15,
			categoryExchangeWindows: { phone: 30 },
		}),
	);
	assert.equal(updated.exchangeWindowDays, 15);
	assert.equal(updated.categoryExchangeWindows.phone, 30);
	err(await req("PUT", "/policy", { exchangeWindowDays: -1 }), 400);
	const cust = data(
		await raw("POST", "/customers", {
			type: "individual",
			name: "Warranty Cust",
			phone: "0905551234",
		}),
		201,
	);
	const ser = data(
		await req("POST", "/serials", {
			serial: "SN-001",
			sku: "PHONE-1",
			category: "phone",
			customerId: cust.id,
			sourceType: "manual",
			warrantyMonths: 12,
		}),
		201,
	);
	assert.equal(ser.status, "active");
	assert.equal(
		data(
			await req("POST", "/serials", { serial: "SN-001", sku: "PHONE-1" }),
		).id,
		ser.id,
	);
	err(
		await req("POST", "/serials", { serial: "SN-001", sku: "OTHER-1" }),
		409,
		"SERIAL_ALREADY_REGISTERED",
	);
	for (const body of [
		{},
		{ serial: "", sku: "P" },
		{ serial: "SN-X" },
		{ serial: "SN-X", sku: "P", warrantyMonths: -1 },
		{ serial: "SN-X", sku: "P", soldAt: "now" },
		{ serial: null, sku: "P" },
	]) {
		const r = await req("POST", "/serials", body);
		assert.ok(
			r.status >= 400 && r.status < 500,
			`${r.status} ${JSON.stringify(r.body).slice(0, 100)}`,
		);
	}
	const fromSale = data(
		await req("POST", "/serials/from-sale", {
			sourceType: "pos-order",
			sourceId: "ord-9",
			customerId: cust.id,
			lines: [
				{ serial: "SN-002", sku: "PHONE-1", warrantyMonths: 12 },
				{ serial: "SN-003", sku: "PHONE-1", warrantyMonths: 12 },
			],
		}),
		201,
	);
	assert.equal(fromSale.length, 2);
	err(
		await req("POST", "/serials/from-sale", {
			sourceType: "pos-order",
			sourceId: "x",
			lines: [],
		}),
		400,
	);
	const serials = data(
		await req("GET", `/serials?customerId=${cust.id}&page=1&pageSize=10`),
	);
	assert.ok(serials.items.length >= 3);
	newestFirst(serials.items, "soldAt");
	assert.equal(data(await req("GET", `/serials/${ser.id}`)).serial, "SN-001");
	err(await req("GET", `/serials/${randomUUID()}`), 404);
	const lookup = data(await req("GET", "/lookup/SN-001"));
	assert.equal(lookup.serial.serial, "SN-001");
	assert.equal(lookup.coverage, "in-warranty");
	err(await req("GET", "/lookup/SN-NOPE"), 404);
	const byPhone = data(await req("POST", "/lookup", { phone: "0905551234" }));
	assert.ok(byPhone.results.length >= 1);
	const bySerial = data(await req("POST", "/lookup", { serial: "SN-002" }));
	assert.equal(bySerial.matchedBy, "serial");
	const pack = data(
		await req("POST", `/serials/${ser.id}/extended-warranty`, {
			extraMonths: 12,
			fee: 500000,
		}),
		201,
	);
	assert.equal(pack.extraMonths, 12);
	err(
		await req("POST", `/serials/${ser.id}/extended-warranty`, {
			extraMonths: 0,
			fee: 1,
		}),
		400,
	);
	err(
		await req("POST", `/serials/${ser.id}/extended-warranty`, {
			extraMonths: 12,
			fee: -1,
		}),
		400,
	);
	const packs = data(await req("GET", `/packs?serialId=${ser.id}`));
	assert.ok(packs.items.some((p: any) => p.id === pack.id));
	err(
		await api.request("GET", `${base()}/serials/${ser.id}`, {
			token: other.token,
		}),
		403,
	);
	err(await req("GET", "/serials", undefined, staff.token), 403);
	void center2;
});

test("claim lifecycle, exchange, reject, survey, tickets, SLA, suggestions", async () => {
	const center = data(
		await req("POST", "/centers", { name: "Repair Hub" }),
		201,
	);
	data(
		await req("POST", "/serials", {
			serial: "CL-001",
			sku: "PHONE-1",
			category: "phone",
			warrantyMonths: 12,
		}),
		201,
	);
	data(
		await req("POST", "/serials", {
			serial: "CL-002",
			sku: "PHONE-1",
			category: "phone",
			warrantyMonths: 12,
		}),
		201,
	);
	data(
		await req("POST", "/serials", {
			serial: "CL-003",
			sku: "PHONE-1",
			warrantyMonths: 12,
		}),
		201,
	);
	const claim = data(
		await req("POST", "/claims", {
			serial: "CL-001",
			issue: "dead screen",
			issueType: "manufacturer-defect",
			centerId: center.id,
		}),
		201,
	);
	assert.equal(claim.status, "reported");
	assert.equal(claim.inWarranty, true);
	for (const body of [
		{},
		{ serial: "CL-001" },
		{ serial: "NOPE", issue: "x" },
		{ serial: "CL-001", issue: "" },
		{ serial: "CL-001", issue: "x", issueType: "aliens" },
	]) {
		const r = await req("POST", "/claims", body);
		assert.ok(r.status >= 400 && r.status < 500, `${r.status}`);
	}
	const claims = data(
		await req("GET", `/claims?centerId=${center.id}&page=1&pageSize=10`),
	);
	assert.ok(claims.items.some((c: any) => c.id === claim.id));
	newestFirst(claims.items, "reportedAt");
	assert.equal(data(await req("GET", `/claims/${claim.id}`)).id, claim.id);
	err(await req("GET", `/claims/${randomUUID()}`), 404, "CLAIM_NOT_FOUND");
	err(
		await req("POST", `/claims/${claim.id}/complete`, { actualCost: 1 }),
		409,
	);
	err(
		await req("POST", `/claims/${claim.id}/diagnose`, { diagnosis: "" }),
		400,
	);
	const diag = data(
		await req("POST", `/claims/${claim.id}/diagnose`, {
			diagnosis: "screen",
			estimatedCost: 1000000,
		}),
	);
	assert.equal(diag.status, "diagnosed");
	assert.equal(
		data(await req("POST", `/claims/${claim.id}/start-repair`, {})).status,
		"in-repair",
	);
	err(
		await req("POST", `/claims/${claim.id}/complete`, { actualCost: -1 }),
		400,
	);
	const done = data(
		await req("POST", `/claims/${claim.id}/complete`, {
			actualCost: 900000,
		}),
	);
	assert.equal(done.status, "done");
	assert.ok(done.coveredAmount > 0 || done.customerCharge >= 0);
	err(
		await req("POST", `/claims/${claim.id}/reject`, { reason: "late" }),
		409,
	);
	// exchange path
	const claim2 = data(
		await req("POST", "/claims", {
			serial: "CL-002",
			issue: "broken",
			issueType: "manufacturer-defect",
			centerId: center.id,
		}),
		201,
	);
	const exchanged = data(
		await req("POST", `/claims/${claim2.id}/approve-exchange`, {
			replacementSerial: "CL-002-NEW",
		}),
	);
	assert.ok(
		exchanged.replacementSerialId ||
			exchanged.outcome === "replaced" ||
			exchanged.status === "done",
	);
	assert.equal(
		data(await req("GET", "/lookup/CL-002")).coverage,
		"exchanged",
	);
	// reject path
	const claim3 = data(
		await req("POST", "/claims", { serial: "CL-003", issue: "dropped" }),
		201,
	);
	err(await req("POST", `/claims/${claim3.id}/reject`, {}), 400);
	assert.equal(
		data(
			await req("POST", `/claims/${claim3.id}/reject`, {
				reason: "user damage",
			}),
		).status,
		"rejected",
	);
	// survey on completed claim
	const survey = data(
		await req("POST", `/claims/${claim.id}/survey`, {}),
		201,
	);
	const submitted = data(
		await req("POST", `/surveys/${survey.id}/submit`, {
			score: 5,
			comment: "ok",
		}),
	);
	assert.equal(submitted.status, "submitted");
	assert.equal(
		data(await req("POST", `/surveys/${survey.id}/submit`, { score: 1 }))
			.score,
		5,
	);
	err(
		await req("POST", `/surveys/${randomUUID()}/submit`, { score: 5 }),
		404,
	);
	const summary = data(await req("GET", "/surveys/summary"));
	assert.ok(summary.submitted >= 1 && summary.averageScore >= 1);
	// tickets + SLA + suggestions
	const ticket = data(
		await req("POST", "/tickets/from-conversation", {
			conversationId: "conv-1",
			subject: "help me",
			priority: "high",
		}),
		201,
	);
	assert.equal(ticket.status, "open");
	assert.ok(ticket.slaDueAt > Date.now());
	err(
		await req("POST", "/tickets/from-conversation", {
			conversationId: "c",
			subject: "s",
			priority: "whenever",
		}),
		400,
	);
	const tickets = data(
		await req("GET", "/tickets?status=open&page=1&pageSize=10"),
	);
	assert.ok(tickets.items.some((t: any) => t.id === ticket.id));
	const alerts = data(await req("GET", "/sla-alerts?withinHours=1000"));
	assert.ok(Array.isArray(alerts.alerts));
	const suggestions = data(
		await req("POST", "/reply-suggestions", { issue: "dead screen" }),
	);
	assert.ok(Array.isArray(suggestions.suggestions));
	err(
		await req(
			"POST",
			"/claims",
			{ serial: "CL-001", issue: "spoof", actorId: owner.accountId },
			other.token,
		),
		403,
	);
});
