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
	const spec: string = "../../../../frontend/src/lib/mer/support.js";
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

test("frontend support client: centers, serials, claims, tickets, UP26", async () => {
	assert.equal(lib.supportOrgId(), tenant);
	const center = await lib.createCenter(tenant, {
		name: "Center 1",
		address: "HCM",
	});
	assert.ok(
		(await lib.listCenters(tenant, 1, 10)).items.some(
			(c: any) => c.id === center.id,
		),
	);
	await rejects(lib.createCenter(tenant, { name: "" }), 400);
	const policy = await lib.getPolicy(tenant);
	assert.equal(typeof policy.exchangeWindowDays, "number");
	const updated = await lib.updatePolicy(tenant, {
		exchangeWindowDays: 15,
		categoryExchangeWindows: { phone: 30 },
	});
	assert.equal(updated.exchangeWindowDays, 15);
	const cust = await raw("POST", "/customers", {
		type: "individual",
		name: "Cust",
		phone: "0908881234",
	});
	const ser = await lib.registerSerial(tenant, {
		serial: "FE-001",
		sku: "PHONE-1",
		category: "phone",
		customerId: cust.id,
		warrantyMonths: 12,
	});
	assert.equal(ser.status, "active");
	const fromSale = await lib.registerSerialsFromSale(tenant, {
		sourceType: "pos-order",
		sourceId: "ord-1",
		customerId: cust.id,
		lines: [
			{ serial: "FE-002", sku: "PHONE-1", warrantyMonths: 12 },
			{ serial: "FE-003", sku: "PHONE-1", warrantyMonths: 12 },
		],
	});
	assert.equal(fromSale.length, 2);
	assert.ok(
		(await lib.listSerials(tenant, { customerId: cust.id }, 1, 10)).items
			.length >= 3,
	);
	const lookup = await lib.lookupSerial(tenant, "FE-001");
	assert.equal(lookup.coverage, "in-warranty");
	await rejects(lib.lookupSerial(tenant, "FE-NOPE"), 404);
	const pack = await lib.sellExtendedWarranty(tenant, ser.id, {
		extraMonths: 12,
		fee: 500000,
	});
	assert.equal(pack.extraMonths, 12);
	assert.ok(
		(await lib.listPacks(tenant, { serialId: ser.id }, 1, 10)).items.some(
			(p: any) => p.id === pack.id,
		),
	);
	const claim = await lib.createClaim(tenant, {
		serial: "FE-001",
		issue: "dead screen",
		issueType: "manufacturer-defect",
		centerId: center.id,
	});
	assert.equal(claim.status, "reported");
	await rejects(lib.createClaim(tenant, { serial: "NOPE", issue: "x" }), 404);
	assert.ok(
		(
			await lib.listClaims(tenant, { centerId: center.id }, 1, 10)
		).items.some((c: any) => c.id === claim.id),
	);
	assert.equal(
		(
			await lib.diagnoseClaim(tenant, claim.id, {
				diagnosis: "screen",
				estimatedCost: 1000000,
			})
		).status,
		"diagnosed",
	);
	assert.equal((await lib.startRepair(tenant, claim.id)).status, "in-repair");
	assert.equal(
		(await lib.completeClaim(tenant, claim.id, 900000)).status,
		"done",
	);
	const claim2 = await lib.createClaim(tenant, {
		serial: "FE-002",
		issue: "broken",
		issueType: "manufacturer-defect",
	});
	const exchanged = await lib.approveExchange(
		tenant,
		claim2.id,
		"FE-002-NEW",
	);
	assert.ok(exchanged);
	const claim3 = await lib.createClaim(tenant, {
		serial: "FE-003",
		issue: "dropped",
	});
	assert.equal(
		(await lib.rejectClaim(tenant, claim3.id, "user damage")).status,
		"rejected",
	);
	const ticket = await lib.createTicketFromConversation(tenant, {
		conversationId: "conv-1",
		subject: "help",
		priority: "high",
		customerId: cust.id,
	});
	assert.equal(ticket.status, "open");
	assert.ok(
		(await lib.listTickets(tenant, { status: "open" }, 1, 10)).items.some(
			(t: any) => t.id === ticket.id,
		),
	);
	const alerts = await lib.slaAlerts(tenant, 1000);
	assert.ok(Array.isArray(alerts.alerts));
	const survey = await lib.createClaimSurvey(tenant, claim.id);
	assert.ok(survey.id);
	const summary = await lib.surveySummary(tenant);
	assert.ok(summary.total >= 1);
	const suggestions = await lib.replySuggestions(tenant, "dead screen");
	assert.ok(Array.isArray(suggestions.suggestions));
	const bySerial = await lib.lookupWarranty(tenant, { serial: "FE-001" });
	assert.equal(bySerial.matchedBy, "serial");
});
