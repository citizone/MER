import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	assertEnvelope,
	runRouteMatrix,
} from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
const base = () => `/orgs/${tenant}/release`;
const state: { releaseId?: string; gateId?: string } = {};

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});

test("route matrix: every release-progress route", async () => {
	const routes = await runRouteMatrix(api, "release-progress", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 18);
});

test("gate templates and release creation with standard gates", async () => {
	const templates = await api.request("GET", `${base()}/gate-templates`, {
		token: owner.token,
	});
	assert.equal(templates.status, 200);
	assert.ok(templates.body.data.length >= 6);
	assert.ok(templates.body.data.every((t: any) => t.gateKey && t.title));

	const created = await api.request("POST", `${base()}/releases`, {
		token: owner.token,
		body: {
			version: "1.0.0",
			title: "First release",
			withStandardGates: true,
			actorId: "spoofed",
		},
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	state.releaseId = created.body.data.id;
	assert.equal(created.body.data.status, "planning");
	assert.equal(created.body.data.tenantId, tenant);

	const duplicate = await api.request("POST", `${base()}/releases`, {
		token: owner.token,
		body: { version: "1.0.0", title: "Again" },
	});
	assert.equal(duplicate.status, 409);
	assert.equal(duplicate.body.error.code, "RELEASE_VERSION_TAKEN");

	const gates = await api.request(
		"GET",
		`${base()}/releases/${state.releaseId}/gates`,
		{ token: owner.token },
	);
	assert.equal(gates.body.data.length, templates.body.data.length);
	assert.ok(gates.body.data.every((g: any) => g.status === "pending"));

	const progress = await api.request(
		"GET",
		`${base()}/releases/${state.releaseId}/progress`,
		{ token: owner.token },
	);
	assert.equal(progress.body.data.readyToRelease, false);
	assert.equal(progress.body.data.progressPct, 0);

	// Cannot mark released while required gates are open.
	const early = await api.request(
		"PATCH",
		`${base()}/releases/${state.releaseId}`,
		{ token: owner.token, body: { status: "released" } },
	);
	assert.equal(early.status, 409);
	assert.equal(early.body.error.code, "RELEASE_GATES_OPEN");
});

test("release validation boundaries and list ordering", async () => {
	for (const body of [
		{},
		null,
		{ version: "", title: "x" },
		{ version: 42, title: "x" },
		{ version: "2.0.0", title: "" },
		{ version: "x".repeat(65), title: "x" },
		{ version: "2.0.0", title: "x", targetDate: "tomorrow" },
	]) {
		const res = await api.request("POST", `${base()}/releases`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body)?.slice(0, 50)} -> ${res.status}`,
		);
		assertEnvelope(res.body, "release validation");
	}
	const second = await api.request("POST", `${base()}/releases`, {
		token: owner.token,
		body: { version: "1.1.0", title: "Second" },
	});
	assert.equal(second.status, 201);
	const list = await api.request("GET", `${base()}/releases`, {
		token: owner.token,
	});
	assert.ok(Array.isArray(list.body.data));
	assert.ok(list.body.data[0].createdAt >= list.body.data[1].createdAt);
	assert.equal(list.body.data[0].version, "1.1.0", "newest first");

	for (const patch of [{ status: "shipped" }, { title: "" }, { targetDate: "x" }, null]) {
		const res = await api.request(
			"PATCH",
			`${base()}/releases/${state.releaseId}`,
			{ token: owner.token, body: patch },
		);
		if (patch === null) {
			assert.ok(res.status < 500, "null patch must not 5xx");
		} else {
			assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(patch));
		}
	}
	const missing = await api.request("GET", `${base()}/releases/${randomUUID()}`, {
		token: owner.token,
	});
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "RELEASE_NOT_FOUND");
	const cross = await api.request(
		"GET",
		`${base()}/releases/${state.releaseId}`,
		{ token: otherOwner.token },
	);
	assert.equal(cross.status, 403);
});

test("gate sign-off: deviation blocks pass, waiver needs reason, progress/notes/scorecard", async () => {
	const releaseId = state.releaseId!;
	const gate = await api.request("POST", `${base()}/releases/${releaseId}/gates`, {
		token: owner.token,
		body: { gateKey: "data-check", title: "Data check", required: true },
	});
	assert.equal(gate.status, 201);
	state.gateId = gate.body.data.id;
	const releaseAfter = await api.request("GET", `${base()}/releases/${releaseId}`, {
		token: owner.token,
	});
	assert.equal(releaseAfter.body.data.status, "in-gates");

	for (const body of [{}, null, { gateKey: "", title: "x" }, { gateKey: "k" }]) {
		const res = await api.request("POST", `${base()}/releases/${releaseId}/gates`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}

	const signOff = (body: unknown) =>
		api.request(
			"POST",
			`${base()}/releases/${releaseId}/gates/${state.gateId}/sign-off`,
			{ token: owner.token, body },
		);
	assert.equal((await signOff({ decision: "maybe" })).status, 400);
	assert.equal((await signOff({ decision: "waived" })).status, 400);
	const deviated = await signOff({
		decision: "passed",
		expectedSnapshot: { orders: 100, revenue: 5000 },
		actualSnapshot: { orders: 99, revenue: 5000 },
	});
	assert.equal(deviated.status, 409);
	assert.equal(deviated.body.error.code, "GATE_SNAPSHOT_DEVIATION");

	const passed = await signOff({
		decision: "passed",
		evidenceRef: "ci/run/1",
		expectedSnapshot: { orders: 100 },
		actualSnapshot: { orders: 100 },
		actorId: "spoofed",
	});
	assert.equal(passed.status, 201, JSON.stringify(passed.body));
	assert.equal(passed.body.data.status, "passed");
	assert.equal(passed.body.data.signedOffBy, owner.accountId);

	// Sign off every remaining required gate, then release.
	const gates = await api.request("GET", `${base()}/releases/${releaseId}/gates`, {
		token: owner.token,
	});
	for (const g of gates.body.data.filter((x: any) => x.status === "pending")) {
		const res = await api.request(
			"POST",
			`${base()}/releases/${releaseId}/gates/${g.id}/sign-off`,
			{
				token: owner.token,
				body: g.required
					? { decision: "passed", evidenceRef: "evidence" }
					: { decision: "waived", deviationNote: "not applicable" },
			},
		);
		assert.equal(res.status, 201, JSON.stringify(res.body));
	}
	const progress = await api.request(
		"GET",
		`${base()}/releases/${releaseId}/progress`,
		{ token: owner.token },
	);
	assert.equal(progress.body.data.readyToRelease, true);
	assert.equal(progress.body.data.progressPct, 100);

	const notes = await api.request("GET", `${base()}/releases/${releaseId}/notes`, {
		token: owner.token,
	});
	assert.match(notes.body.data.notes, /Release 1\.0\.0/);
	assert.match(notes.body.data.notes, /ready to release/);

	const scorecard = await api.request(
		"GET",
		`${base()}/releases/${releaseId}/gates/scorecard`,
		{ token: owner.token },
	);
	assert.equal(scorecard.status, 200);
	assert.ok(scorecard.body.data);

	const released = await api.request("PATCH", `${base()}/releases/${releaseId}`, {
		token: owner.token,
		body: { status: "released" },
	});
	assert.equal(released.body.data.status, "released");
});

test("changes, changelog filtering, canary lifecycle", async () => {
	const releaseId = state.releaseId!;
	const change = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/changes`,
		{
			token: owner.token,
			body: {
				moduleKey: "pos-sales",
				title: "Faster checkout",
				kind: "feature",
				customerVisible: true,
			},
		},
	);
	assert.equal(change.status, 201, JSON.stringify(change.body));
	await api.request("POST", `${base()}/releases/${releaseId}/changes`, {
		token: owner.token,
		body: {
			moduleKey: "internal",
			title: "Secret refactor",
			kind: "improvement",
			customerVisible: false,
		},
	});
	for (const body of [
		{},
		null,
		{ moduleKey: "x", title: "y", kind: "bogus" },
		{ moduleKey: "", title: "y" },
	]) {
		const res = await api.request("POST", `${base()}/releases/${releaseId}/changes`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}
	const changes = await api.request(
		"GET",
		`${base()}/releases/${releaseId}/changes?moduleKey=pos-sales`,
		{ token: owner.token },
	);
	assert.equal(changes.body.data.length, 1);
	const changelog = await api.request(
		"GET",
		`${base()}/releases/${releaseId}/changelog?modules=pos-sales`,
		{ token: owner.token },
	);
	assert.match(changelog.body.data.markdown, /Faster checkout/);
	assert.doesNotMatch(changelog.body.data.markdown, /Secret refactor/);

	const target = randomUUID();
	const canary = await api.request("POST", `${base()}/releases/${releaseId}/canary`, {
		token: owner.token,
		body: { targetTenantId: target, percent: 10, previousVersion: "0.9.0" },
	});
	assert.equal(canary.status, 201, JSON.stringify(canary.body));
	assert.equal(canary.body.data.status, "active");
	const duplicate = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/canary`,
		{ token: owner.token, body: { targetTenantId: target, percent: 20 } },
	);
	assert.equal(duplicate.status, 409);
	for (const body of [
		{},
		null,
		{ targetTenantId: randomUUID(), percent: 0 },
		{ targetTenantId: randomUUID(), percent: 101 },
		{ targetTenantId: randomUUID(), percent: 1.5 },
	]) {
		const res = await api.request("POST", `${base()}/releases/${releaseId}/canary`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}
	const canaries = await api.request(
		"GET",
		`${base()}/releases/${releaseId}/canary`,
		{ token: owner.token },
	);
	assert.ok(canaries.body.data.some((c: any) => c.id === canary.body.data.id));

	const rolledBack = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/canary/${canary.body.data.id}/rollback`,
		{ token: owner.token, body: { reason: "errors" } },
	);
	assert.equal(rolledBack.body.data.status, "rolled-back");
	const rollbackAgain = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/canary/${canary.body.data.id}/rollback`,
		{ token: owner.token, body: {} },
	);
	assert.equal(rollbackAgain.body.data.status, "rolled-back", "idempotent");
	const promoteRolledBack = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/canary/${canary.body.data.id}/promote`,
		{ token: owner.token, body: {} },
	);
	assert.equal(promoteRolledBack.status, 409);

	const canary2 = await api.request("POST", `${base()}/releases/${releaseId}/canary`, {
		token: owner.token,
		body: { targetTenantId: randomUUID(), percent: 50 },
	});
	const promoted = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/canary/${canary2.body.data.id}/promote`,
		{ token: owner.token, body: {} },
	);
	assert.equal(promoted.body.data.status, "promoted");
	assert.equal(promoted.body.data.percent, 100);
	const rollbackPromoted = await api.request(
		"POST",
		`${base()}/releases/${releaseId}/canary/${canary2.body.data.id}/rollback`,
		{ token: owner.token, body: {} },
	);
	assert.equal(rollbackPromoted.status, 409);
});
