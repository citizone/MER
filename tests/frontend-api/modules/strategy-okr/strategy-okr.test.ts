/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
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
let okr: any;
let objective: any;
let keyResult: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	okr = await import("../../../../frontend/src/lib/mer/okr.js");
});
after(async () => {
	await api.close();
});

test("objectives, key results, check-ins, scorecard", async () => {
	assert.equal(okr.okrOrgId(), tenant);
	objective = await okr.createObjective(tenant, {
		cycleId: "2026-Q4",
		title: "Tang truong FE",
		ownerId: owner.accountId,
		status: "active",
	});
	const objectives = await okr.listObjectives(tenant, { cycleId: "2026-Q4" });
	assert.equal(objectives.total, 1);
	const view = await okr.getObjective(tenant, objective.id);
	assert.equal(view.objective.id, objective.id);
	assert.equal(view.progress, 0);
	const updated = await okr.updateObjective(tenant, objective.id, {
		description: "Mo ta FE",
	});
	assert.equal(updated.description, "Mo ta FE");

	keyResult = await okr.createKeyResult(tenant, objective.id, {
		title: "Doanh thu",
		metricKey: "revenue",
		unit: "VND",
		baseline: 0,
		target: 100,
	});
	assert.equal(
		(await okr.listKeyResults(tenant, objective.id))[0]!.id,
		keyResult.id,
	);
	const checkIn = await okr.createCheckIn(tenant, keyResult.id, {
		value: 40,
		confidence: 0.8,
		note: "Tien trien",
	});
	assert.equal(checkIn.value, 40);
	assert.equal((await okr.listCheckIns(tenant, keyResult.id))[0]!.id, checkIn.id);
	const retargeted = await okr.updateKeyResult(tenant, keyResult.id, {
		target: 80,
		targetChangeReason: "Dieu chinh ke hoach",
	});
	assert.equal(retargeted.target, 80);
	assert.equal(retargeted.targetHistory.length, 2);
	const scorecard = await okr.getCycleScorecard(tenant, "2026-Q4");
	assert.equal(scorecard.objectives.length, 1);
	assert.equal(scorecard.objectives[0]!.keyResults[0]!.progress, 0.5);
});

test("initiatives, KPI sync and scenario simulation", async () => {
	const initiative = await okr.createInitiative(tenant, objective.id, {
		title: "Chien dich FE",
		ownerId: owner.accountId,
	});
	assert.equal(
		(await okr.listInitiatives(tenant, objective.id))[0]!.id,
		initiative.id,
	);
	const synced = await okr.syncKpis(tenant, {
		metrics: [
			{ metricKey: "revenue", value: 60 },
			{ metricKey: "unknown-metric", value: 1 },
		],
	});
	assert.equal(synced.updated[0]!.keyResultId, keyResult.id);
	assert.deepEqual(synced.unmatched, ["unknown-metric"]);
	const simulation = await okr.simulateScenarios(tenant, {
		baseRevenue: 1000,
		baseCost: 600,
		scenarios: [
			{ name: "Tang", revenueChangePct: 10, costChangePct: 0 },
			{ name: "Giam", revenueChangePct: -10, costChangePct: 0 },
		],
	});
	assert.equal(simulation.base.profit, 400);
	assert.equal(simulation.scenarios[0]!.name, "Tang");
});

test("decisions, review mapping and verification board", async () => {
	const decision = await okr.createDecision(tenant, {
		title: "Quyet dinh FE",
		ownerId: owner.accountId,
		reviewCycle: "2026-Q4",
		keyResultId: keyResult.id,
	});
	const decisions = await okr.listDecisions(tenant);
	assert.equal(decisions.total, 1);
	const board = await okr.getDecisionVerificationBoard(tenant, "2026-Q4");
	assert.equal(board.awaitingVerification, 1);
	assert.equal(board.rows[0]!.decisionId, decision.id);
	const reviewed = await okr.reviewDecision(tenant, decision.id, {
		status: "adjusted",
		outcome: "missed",
		nextReviewCycle: "2027-Q1",
	});
	assert.equal(reviewed.decision.status, "adjusted");
	assert.ok(reviewed.followUp);
	assert.equal(reviewed.followUp?.status, "open");
	await assert.rejects(
		() =>
			okr.reviewDecision(tenant, decision.id, {
				status: "continued",
				outcome: "achieved",
			}),
		(error: any) => error.status === 409,
	);
});

test("delete objective", async () => {
	const disposable = await okr.createObjective(tenant, {
		cycleId: "2026-Q4",
		title: "Xoa FE",
		ownerId: owner.accountId,
	});
	const deleted = await okr.deleteObjective(tenant, disposable.id);
	assert.equal(deleted.deleted, true);
});
