import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
let objective: any;
let child: any;
let kr1: any;
let kr2: any;
const CYCLE = "2026-Q1";
const base = () => `/orgs/${tenant}/okr`;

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

async function post(path: string, body: Record<string, unknown>, status = 201) {
	const res = await api.request("POST", `${base()}${path}`, {
		token: owner.token,
		body,
	});
	assert.equal(res.status, status, `${path} ${JSON.stringify(res.body)}`);
	assertEnvelope(res.body, path);
	return res.body.data;
}

test("route matrix: auth, cross-tenant, staff permission, owner probes", async () => {
	const routes = await runRouteMatrix(api, "strategy-okr", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 19);
});

test("objectives tree: create, align, cycle guards, update, delete", async () => {
	for (const body of [
		{},
		{ cycleId: CYCLE, title: "X" },
		{ cycleId: CYCLE, title: "", ownerId: "o1" },
		{ cycleId: CYCLE, title: "X", ownerId: "o1", direction: "sideways" },
		{ cycleId: CYCLE, title: "X", ownerId: "o1", weight: 0 },
		{ cycleId: CYCLE, title: "X", ownerId: "o1", status: "alien" },
		{ cycleId: CYCLE, title: "X", ownerId: "o1", description: { x: 1 } },
		{ cycleId: CYCLE, title: "X", ownerId: "o1", parentObjectiveId: randomUUID() },
		{ cycleId: "x".repeat(10_001), title: "X", ownerId: "o1" },
	]) {
		const res = await api.request("POST", `${base()}/objectives`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${res.status}`);
		assertEnvelope(res.body, "objective validation");
	}
	objective = await post("/objectives", {
		cycleId: CYCLE,
		title: "Tang doanh thu",
		ownerId: "owner-1",
		allocationTarget: 100,
	});
	assert.equal(objective.status, "active");
	child = await post("/objectives", {
		cycleId: CYCLE,
		title: "Tang doanh thu online",
		ownerId: "owner-2",
		parentObjectiveId: objective.id,
		allocationTarget: 40,
	});
	const crossCycle = await api.request("POST", `${base()}/objectives`, {
		token: owner.token,
		body: {
			cycleId: "2026-Q2",
			title: "Khac chu ky",
			ownerId: "o",
			parentObjectiveId: objective.id,
		},
	});
	assert.equal(crossCycle.status, 400);
	const list = await api.request("GET", `${base()}/objectives?cycleId=${CYCLE}`, {
		token: owner.token,
	});
	assert.equal(list.body.data[0].id, child.id, "newest first");
	const children = await api.request(
		"GET",
		`${base()}/objectives?parentObjectiveId=${objective.id}`,
		{ token: owner.token },
	);
	assert.equal(children.body.data.length, 1);

	const view = await api.request("GET", `${base()}/objectives/${objective.id}`, {
		token: owner.token,
	});
	assert.equal(view.body.data.objective.id, objective.id);
	assert.equal(view.body.data.children.length, 1);
	assert.equal(view.body.data.allocation.allocated, 40);
	assert.equal(view.body.data.allocation.remaining, 60);

	const cycleAttempt = await api.request(
		"PATCH",
		`${base()}/objectives/${objective.id}`,
		{ token: owner.token, body: { parentObjectiveId: child.id } },
	);
	assert.equal(cycleAttempt.status, 400);
	const badStatus = await api.request(
		"PATCH",
		`${base()}/objectives/${objective.id}`,
		{ token: owner.token, body: { status: "alien" } },
	);
	assert.equal(badStatus.status, 400);
	const renamed = await api.request("PATCH", `${base()}/objectives/${child.id}`, {
		token: owner.token,
		body: { title: "Online growth", status: "active" },
	});
	assert.equal(renamed.body.data.title, "Online growth");

	const deleteParent = await api.request(
		"DELETE",
		`${base()}/objectives/${objective.id}`,
		{ token: owner.token },
	);
	assert.equal(deleteParent.status, 409);
	const disposable = await post("/objectives", {
		cycleId: CYCLE,
		title: "Tam thoi",
		ownerId: "o",
	});
	const deleted = await api.request(
		"DELETE",
		`${base()}/objectives/${disposable.id}`,
		{ token: owner.token },
	);
	assert.deepEqual(deleted.body.data, { deleted: true });
	const gone = await api.request(
		"GET",
		`${base()}/objectives/${disposable.id}`,
		{ token: owner.token },
	);
	assert.equal(gone.status, 404);
});

test("key results, check-ins and scorecard", async () => {
	for (const body of [
		{ title: "X", unit: "VND", baseline: 0 },
		{ title: "X", unit: "", baseline: 0, target: 10 },
		{ title: "X", unit: "VND", baseline: "0", target: 10 },
		{ title: "X", unit: "VND", baseline: 0, target: 10, weight: -1 },
		{ title: "X", unit: "VND", baseline: 0, target: 10, metricKey: { x: 1 } },
	]) {
		const res = await api.request(
			"POST",
			`${base()}/objectives/${objective.id}/key-results`,
			{ token: owner.token, body },
		);
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	kr1 = await post(`/objectives/${objective.id}/key-results`, {
		title: "Doanh thu",
		metricKey: "revenue",
		unit: "trieu VND",
		baseline: 0,
		target: 100,
		weight: 2,
	});
	kr2 = await post(`/objectives/${objective.id}/key-results`, {
		title: "Khach hang moi",
		unit: "khach",
		baseline: 0,
		target: 50,
		weight: 1,
	});
	const krs = await api.request(
		"GET",
		`${base()}/objectives/${objective.id}/key-results`,
		{ token: owner.token },
	);
	assert.equal(krs.body.data[0].id, kr2.id, "newest first");

	const noReason = await api.request("PATCH", `${base()}/key-results/${kr1.id}`, {
		token: owner.token,
		body: { target: 120 },
	});
	assert.equal(noReason.status, 400);
	assert.equal(noReason.body.error.code, "TARGET_CHANGE_REASON_REQUIRED");
	const badReason = await api.request("PATCH", `${base()}/key-results/${kr1.id}`, {
		token: owner.token,
		body: { target: 120, targetChangeReason: { x: 1 } },
	});
	assert.equal(badReason.status, 400);
	const retargeted = await api.request("PATCH", `${base()}/key-results/${kr1.id}`, {
		token: owner.token,
		body: { target: 120, targetChangeReason: "Tang tham vong" },
	});
	assert.equal(retargeted.body.data.target, 120);
	assert.equal(retargeted.body.data.targetHistory.length, 2);
	const sameTarget = await api.request("PATCH", `${base()}/key-results/${kr1.id}`, {
		token: owner.token,
		body: { target: 120 },
	});
	assert.equal(sameTarget.body.data.targetHistory.length, 2);

	for (const body of [
		{ value: "60", confidence: 0.5 },
		{ value: 60, confidence: 2 },
		{ value: 60 },
		{ value: 60, confidence: 0.5, note: { x: 1 } },
	]) {
		const res = await api.request(
			"POST",
			`${base()}/key-results/${kr1.id}/check-ins`,
			{ token: owner.token, body },
		);
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const checkIn1 = await post(`/key-results/${kr1.id}/check-ins`, {
		value: 30,
		confidence: 0.6,
		note: "Thang 1",
	});
	assert.equal(checkIn1.targetAtTime, 120);
	const checkIn2 = await post(`/key-results/${kr1.id}/check-ins`, {
		value: 60,
		confidence: 0.8,
	});
	const checkIns = await api.request(
		"GET",
		`${base()}/key-results/${kr1.id}/check-ins`,
		{ token: owner.token },
	);
	assert.equal(checkIns.body.data[0].id, checkIn2.id, "newest first");
	assert.equal(checkIns.body.data[1].id, checkIn1.id);
	await post(`/key-results/${kr2.id}/check-ins`, { value: 25, confidence: 0.9 });

	const scorecard = await api.request(
		"GET",
		`${base()}/cycles/${CYCLE}/scorecard`,
		{ token: owner.token },
	);
	assert.equal(scorecard.body.data.cycleId, CYCLE);
	assert.ok(scorecard.body.data.progress > 0);
	const entry = scorecard.body.data.objectives.find(
		(row: any) => row.objective.id === objective.id,
	);
	assert.ok(entry);
	assert.equal(entry.keyResults[0].id, kr2.id, "newest KR first");
	const kr1Entry = entry.keyResults.find((row: any) => row.id === kr1.id);
	assert.equal(kr1Entry.latestCheckIn.value, 60);
	const emptyScorecard = await api.request(
		"GET",
		`${base()}/cycles/nope/scorecard`,
		{ token: owner.token },
	);
	assert.equal(emptyScorecard.body.data.progress, 0);
	assert.deepEqual(emptyScorecard.body.data.objectives, []);
});

test("initiatives", async () => {
	const bad = await api.request(
		"POST",
		`${base()}/objectives/${objective.id}/initiatives`,
		{
			token: owner.token,
			body: { title: "X", ownerId: "o", status: "alien" },
		},
	);
	assert.equal(bad.status, 400);
	const initiative = await post(`/objectives/${objective.id}/initiatives`, {
		title: "Chien dich Q1",
		ownerId: "owner-1",
		linkedProjectId: "project-1",
	});
	assert.equal(initiative.status, "planned");
	const second = await post(`/objectives/${objective.id}/initiatives`, {
		title: "Chien dich 2",
		ownerId: "owner-1",
		status: "in-progress",
	});
	const list = await api.request(
		"GET",
		`${base()}/objectives/${objective.id}/initiatives`,
		{ token: owner.token },
	);
	assert.equal(list.body.data[0].id, second.id, "newest first");
});

test("decision log: create guards, review outcomes, follow-up chain", async () => {
	for (const body of [
		{ title: "X", ownerId: "o", reviewCycle: CYCLE },
		{ title: "X", kpiMetric: "revenue", reviewCycle: CYCLE },
		{ title: "X", kpiMetric: "revenue", ownerId: "o" },
		{ title: "X", kpiMetric: "revenue", ownerId: 42, reviewCycle: CYCLE },
		{ title: "X", kpiMetric: { x: 1 }, ownerId: "o", reviewCycle: CYCLE },
		{ title: "X", keyResultId: randomUUID(), ownerId: "o", reviewCycle: CYCLE },
	]) {
		const res = await api.request("POST", `${base()}/decisions`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
	}
	const decision = await post("/decisions", {
		title: "Tang ngan sach marketing",
		keyResultId: kr1.id,
		hypothesis: "Doanh thu tang",
		ownerId: "owner-1",
		reviewCycle: CYCLE,
	});
	assert.equal(decision.status, "open");
	assert.equal(decision.targetSnapshot, 120);
	const badAction = await api.request(
		"POST",
		`${base()}/decisions/${decision.id}/review`,
		{ token: owner.token, body: { outcome: "missed", action: "alien" } },
	);
	assert.equal(badAction.status, 400);
	const badOutcome = await api.request(
		"POST",
		`${base()}/decisions/${decision.id}/review`,
		{ token: owner.token, body: { outcome: "maybe" } },
	);
	assert.equal(badOutcome.status, 400);
	const reviewed = await post(`/decisions/${decision.id}/review`, {
		outcome: "missed",
		action: "adjust",
		nextReviewCycle: "2026-Q2",
	});
	assert.equal(reviewed.decision.status, "adjusted");
	assert.ok(reviewed.followUp);
	assert.equal(reviewed.followUp.status, "open");
	assert.equal(reviewed.followUp.reviewCycle, "2026-Q2");
	assert.equal(reviewed.followUp.previousDecisionId, decision.id);
	assert.equal(reviewed.decision.followUpDecisionId, reviewed.followUp.id);
	const reviewAgain = await api.request(
		"POST",
		`${base()}/decisions/${decision.id}/review`,
		{ token: owner.token, body: { outcome: "achieved" } },
	);
	assert.equal(reviewAgain.status, 409);

	const achieved = await post("/decisions", {
		title: "Giu nguyen",
		kpiMetric: "revenue",
		ownerId: "owner-1",
		reviewCycle: CYCLE,
	});
	const achievedReview = await post(`/decisions/${achieved.id}/review`, {
		outcome: "achieved",
		action: "stop",
	});
	assert.equal(achievedReview.decision.status, "stopped");
	assert.equal(achievedReview.followUp, undefined);

	const open = await api.request("GET", `${base()}/decisions?status=open`, {
		token: owner.token,
	});
	assert.ok(open.body.data.some((row: any) => row.id === reviewed.followUp.id));
	const badStatus = await api.request("GET", `${base()}/decisions?status=alien`, {
		token: owner.token,
	});
	assert.equal(badStatus.status, 400);
	const byKr = await api.request(
		"GET",
		`${base()}/decisions?keyResultId=${kr1.id}`,
		{ token: owner.token },
	);
	assert.ok(byKr.body.data.length >= 2);
});

test("kpi sync, scenario simulation, verification board", async () => {
	for (const body of [
		{},
		{ metrics: [] },
		{ metrics: [null] },
		{ metrics: [{ metricKey: "revenue", value: "80" }] },
		{ metrics: [{ metricKey: "revenue", value: 80 }], confidence: 2 },
	]) {
		const res = await api.request("POST", `${base()}/kpi-sync`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const synced = await post("/kpi-sync", {
		metrics: [
			{ metricKey: "revenue", value: 90 },
			{ metricKey: "unknown-metric", value: 1 },
		],
	});
	assert.equal(synced.updated.length, 1);
	assert.equal(synced.updated[0].keyResultId, kr1.id);
	assert.deepEqual(synced.unmatched, ["unknown-metric"]);
	const checkIns = await api.request(
		"GET",
		`${base()}/key-results/${kr1.id}/check-ins`,
		{ token: owner.token },
	);
	assert.equal(checkIns.body.data[0].value, 90);

	for (const body of [
		{},
		{ baseRevenue: 100, baseCost: 60, scenarios: [] },
		{ baseRevenue: 100, baseCost: 60, scenarios: [null] },
		{
			baseRevenue: 100,
			baseCost: 60,
			scenarios: [{ name: "X", revenueChangePct: -101, costChangePct: 0 }],
		},
		{ baseRevenue: -1, baseCost: 60, scenarios: [{ name: "X", revenueChangePct: 0, costChangePct: 0 }] },
	]) {
		const res = await api.request("POST", `${base()}/scenarios/simulate`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const simulated = await post("/scenarios/simulate", {
		baseRevenue: 100,
		baseCost: 60,
		scenarios: [
			{ name: "Than trong", revenueChangePct: 0, costChangePct: 0 },
			{ name: "Tang truong", revenueChangePct: 50, costChangePct: 10 },
		],
	});
	assert.equal(simulated.base.profit, 40);
	assert.equal(simulated.scenarios[0].name, "Tang truong", "best profit first");
	assert.equal(simulated.scenarios[0].revenue, 150);
	assert.equal(simulated.scenarios[0].cost, 66);

	const board = await api.request(
		"GET",
		`${base()}/decisions/verification-board?cycleId=2026-Q2`,
		{ token: owner.token },
	);
	assert.equal(board.status, 200);
	assert.ok(board.body.data.total >= 1);
	assert.ok(board.body.data.rows.every((row: any) => row.reviewCycle === "2026-Q2"));
	const krRow = board.body.data.rows.find((row: any) => row.currentValue !== undefined);
	assert.equal(krRow.currentValue, 90);
});
