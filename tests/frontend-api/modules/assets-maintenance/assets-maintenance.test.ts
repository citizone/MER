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
	const spec: string = "../../../../frontend/src/lib/mer/assets.js";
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

test("frontend assets client: register, schedules, tickets, UP26 helpers", async () => {
	assert.equal(lib.assetsOrgId(), tenant);
	const body = {
		code: "AST-FE",
		name: "May lanh",
		category: "equipment",
		purchasedAt: Date.now() - 30 * 86400000,
		purchasePrice: 12000000,
		depreciationMonths: 12,
	};
	const asset = await lib.createAsset(tenant, body);
	assert.equal(asset.status, "active");
	await rejects(lib.createAsset(tenant, body), 409, "ASSET_CODE_TAKEN");
	assert.ok(
		(await lib.listAssets(tenant, { status: "active" }, 1, 10)).items.some(
			(a: any) => a.id === asset.id,
		),
	);
	assert.equal((await lib.getAsset(tenant, asset.id)).code, "AST-FE");
	assert.equal(
		(await lib.updateAsset(tenant, asset.id, { location: "Warehouse" }))
			.location,
		"Warehouse",
	);
	await rejects(lib.getAsset(tenant, randomUUID()), 404);
	const dep = await lib.getDepreciation(tenant, asset.id);
	assert.equal(dep.monthlyAmount, 1000000);
	const sched = await lib.createSchedule(tenant, {
		assetId: asset.id,
		intervalMonths: 3,
		firstDueAt: Date.now() - 1000,
	});
	assert.ok(
		(
			await lib.listSchedules(tenant, { assetId: asset.id }, 1, 10)
		).items.some((s: any) => s.id === sched.id),
	);
	const due = await lib.checkDue(tenant, Date.now());
	assert.ok(due.some((s: any) => s.id === sched.id));
	const ticket = await lib.createTicket(tenant, {
		assetId: asset.id,
		title: "Clean",
		scheduleId: sched.id,
	});
	assert.equal(ticket.status, "reported");
	assert.ok(
		(
			await lib.listTickets(tenant, { assetId: asset.id }, 1, 10)
		).items.some((t: any) => t.id === ticket.id),
	);
	assert.equal(
		(await lib.startTicket(tenant, ticket.id)).status,
		"in-progress",
	);
	const done = await lib.completeTicket(tenant, ticket.id, 200000);
	assert.equal(done.status, "done");
	assert.equal(done.cost, 200000);
	assert.ok(Array.isArray(await lib.maintenanceReminders(tenant, 365)));
	assert.ok(Array.isArray(await lib.idleAssets(tenant, 0)));
	const life = await lib.lifecycleCost(tenant, asset.id);
	assert.equal(life.code, "AST-FE");
	const proposal = await lib.createJournalProposal(
		tenant,
		asset.id,
		"2026-12",
	);
	assert.equal(proposal.amount, 1000000);
	assert.ok(
		(await lib.listJournalProposals(tenant)).some(
			(p: any) => p.id === proposal.id,
		),
	);
	const qr = await raw("GET", `/assets/${asset.id}/qr`);
	const found = await lib.lookupAssetByQr(tenant, qr.payload);
	assert.equal(found.asset.id, asset.id);
	await rejects(lib.lookupAssetByQr(tenant, "garbage"), 400);
	assert.equal((await lib.retireAsset(tenant, asset.id)).status, "retired");
});
