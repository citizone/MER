/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { PerformanceService } from "../../../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let perf: any;
let employee: any;
let cycle: any;
let goal: any;
let review: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	perf = await import("../../../../frontend/src/lib/mer/performance.js");
	const res = await api.request("POST", `/orgs/${tenant}/hrm/employees`, {
		token: owner.token,
		body: { code: "FE-PERF", fullName: "Nhan Vien Perf" },
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	employee = res.body.data;
});
after(async () => {
	await api.close();
});

test("cycles, goals and review lifecycle", async () => {
	assert.equal(perf.perfOrgId(), tenant);
	cycle = await perf.createCycle(tenant, {
		name: "FE Cycle",
		period: "2026-Q4",
	});
	assert.equal(cycle.status, "draft");
	assert.equal((await perf.listCycles(tenant))[0]!.id, cycle.id);
	assert.equal((await perf.getCycle(tenant, cycle.id)).name, "FE Cycle");
	const opened = await perf.openCycle(tenant, cycle.id);
	assert.equal(opened.status, "open");
	goal = await perf.createGoal(tenant, {
		cycleId: cycle.id,
		employeeId: employee.id,
		title: "Doanh so FE",
		weight: 1,
	});
	assert.equal((await perf.listGoals(tenant, { cycleId: cycle.id })).length, 1);
	assert.equal((await perf.getGoal(tenant, goal.id)).title, "Doanh so FE");
	review = await perf.createReview(tenant, {
		cycleId: cycle.id,
		employeeId: employee.id,
	});
	assert.equal((await perf.getReview(tenant, review.id)).id, review.id);
	const reviews = await perf.listReviews(tenant, { cycleId: cycle.id });
	assert.equal(reviews.total, 1);
	await perf.submitSelfAssessment(tenant, review.id, {
		score: 80,
		comment: "Tu danh gia",
	});
	await perf.submitManagerReview(tenant, review.id, {
		score: 100,
		goalScores: [{ goalId: goal.id, score: 90 }],
	});
	const completed = await perf.completeReview(tenant, review.id);
	assert.equal(completed.status, "completed");
	// goals 90*70% + manager 100*30% = 93
	assert.equal(completed.finalScore, 93);
	const history = await perf.getEmployeeHistory(tenant, employee.id);
	assert.equal(history[0]!.id, review.id);
	await assert.rejects(
		() => perf.completeReview(tenant, review.id),
		(error: any) => error.status === 409,
	);
});

test("commission rules, accruals and sales KPI", async () => {
	const rule = await perf.createCommissionRule(tenant, {
		name: "FE 5%",
		ratePercent: 5,
	});
	assert.equal((await perf.listCommissionRules(tenant))[0]!.id, rule.id);
	assert.equal((await perf.getCommissionRule(tenant, rule.id)).ratePercent, 5);
	const updated = await perf.updateCommissionRule(tenant, rule.id, {
		ratePercent: 6,
	});
	assert.equal(updated.ratePercent, 6);
	// POS checkout seam: accrual is created by the order-completion hook.
	const accrual = api.get(PerformanceService).accrueCommissionForOrder(tenant, {
		orderId: randomUUID(),
		salespersonId: employee.id,
		total: 1_000_000,
	});
	assert.ok(accrual);
	assert.equal(accrual.amount, 60_000);
	const accruals = await perf.listCommissionAccruals(tenant, {
		salespersonId: employee.id,
	});
	assert.equal(accruals.total, 1);
	const period = new Date().toISOString().slice(0, 7);
	const kpi = await perf.getSalesKpi(tenant, employee.id, period);
	assert.equal(kpi.grossSales, 1_000_000);
	const deleted = await perf.deleteCommissionRule(tenant, rule.id);
	assert.equal(deleted.id, rule.id);
	assert.equal((await perf.listCommissionRules(tenant)).length, 0);
});

test("KPI summaries, alerts, quick assessments, improvement plans", async () => {
	const quick = await perf.createQuickAssessment(tenant, {
		employeeId: employee.id,
		score: 30,
		concerns: "Met moi",
	});
	assert.equal(quick.score, 30);
	const quicks = await perf.listQuickAssessments(tenant, {
		employeeId: employee.id,
	});
	assert.equal(quicks[0]!.id, quick.id);
	const summaries = await perf.listEmployeeKpis(tenant);
	assert.ok(summaries.some((row: any) => row.employeeId === employee.id));
	const summary = await perf.getEmployeeKpi(tenant, employee.id);
	assert.equal(summary.reviews.completedCount, 1);
	assert.equal(summary.quickAssessments.count, 1);
	const alerts = await perf.listPerformanceAlerts(tenant);
	assert.ok(Array.isArray(alerts));

	const plan = await perf.createImprovementPlan(tenant, {
		employeeId: employee.id,
		title: "Cai thien FE",
		reason: "Diem thap",
		actions: [{ title: "Dao tao" }, { title: "Kem cap" }],
	});
	assert.equal(plan.status, "active");
	assert.equal((await perf.listImprovementPlans(tenant))[0]!.id, plan.id);
	assert.equal((await perf.getImprovementPlan(tenant, plan.id)).title, "Cai thien FE");
	const checked = await perf.checkInImprovementPlan(tenant, plan.id, {
		note: "Tien trien",
		progressPercent: 50,
		completedActionIds: [plan.actions[0]!.id],
	});
	assert.equal(checked.actions[0]!.status, "done");
	await assert.rejects(
		() => perf.completeImprovementPlan(tenant, plan.id),
		(error: any) => error.status === 409,
	);
	await perf.checkInImprovementPlan(tenant, plan.id, {
		note: "Xong",
		progressPercent: 100,
		completedActionIds: [plan.actions[1]!.id],
	});
	const completed = await perf.completeImprovementPlan(tenant, plan.id);
	assert.equal(completed.status, "completed");

	const second = await perf.createImprovementPlan(tenant, {
		employeeId: employee.id,
		title: "Ke hoach huy",
		reason: "Thu",
		actions: [{ title: "Viec" }],
	});
	const cancelled = await perf.cancelImprovementPlan(tenant, second.id);
	assert.equal(cancelled.status, "cancelled");
});

test("close cycle", async () => {
	const closed = await perf.closeCycle(tenant, cycle.id);
	assert.equal(closed.status, "closed");
});
