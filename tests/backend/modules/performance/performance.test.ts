import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import { PerformanceService } from "../../../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
let employee: any;
let employee2: any;
let cycle: any;
let goal1: any;
let goal2: any;
let review: any;
let otherGoalId: string;
const base = () => `/orgs/${tenant}/performance`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
	for (const [code, fullName] of [
		["NV-P1", "Nhan Vien Mot"],
		["NV-P2", "Nhan Vien Hai"],
	] as const) {
		const res = await api.request("POST", `/orgs/${tenant}/hrm/employees`, {
			token: owner.token,
			body: { code, fullName },
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		if (!employee) employee = res.body.data;
		else employee2 = res.body.data;
	}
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
	const routes = await runRouteMatrix(api, "performance", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 33);
});

test("cycles and goals lifecycle with validation", async () => {
	for (const body of [
		{},
		{ name: "", period: "2026-Q1" },
		{ name: "X" },
		{ name: "X", period: "2026-Q1", startsAt: "now" },
		{ name: "X", period: "2026-Q1", startsAt: 2000, endsAt: 1000 },
		{ name: "x".repeat(10_001), period: "2026-Q1" },
	]) {
		const res = await api.request("POST", `${base()}/cycles`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body).slice(0, 60));
	}
	const nullBody = await api.request("POST", `${base()}/cycles`, {
		token: owner.token,
		rawBody: "null",
	});
	assert.equal(nullBody.status, 400);
	cycle = await post("/cycles", { name: "Danh gia Q1", period: "2026-Q1" });
	assert.equal(cycle.status, "draft");
	const opened = await post(`/cycles/${cycle.id}/open`, {});
	assert.equal(opened.status, "open");
	const openedAgain = await post(`/cycles/${cycle.id}/open`, {});
	assert.equal(openedAgain.status, "open");
	const cycles = await api.request("GET", `${base()}/cycles`, {
		token: owner.token,
	});
	assert.equal(cycles.body.data[0].id, cycle.id);
	const gotCycle = await api.request("GET", `${base()}/cycles/${cycle.id}`, {
		token: owner.token,
	});
	assert.equal(gotCycle.body.data.id, cycle.id);

	for (const body of [
		{ cycleId: cycle.id, employeeId: employee.id, title: "" },
		{ cycleId: cycle.id, employeeId: employee.id, title: "X", weight: 0 },
		{ cycleId: cycle.id, employeeId: employee.id, title: "X", weight: "2" },
		{ cycleId: cycle.id, employeeId: randomUUID(), title: "X" },
		{ cycleId: randomUUID(), employeeId: employee.id, title: "X" },
		{ cycleId: cycle.id, employeeId: employee.id, title: "X", description: { x: 1 } },
	]) {
		const res = await api.request("POST", `${base()}/goals`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${res.status}`);
	}
	goal1 = await post("/goals", {
		cycleId: cycle.id,
		employeeId: employee.id,
		title: "Doanh so",
		weight: 2,
		target: "100 trieu",
	});
	goal2 = await post("/goals", {
		cycleId: cycle.id,
		employeeId: employee.id,
		title: "Chat luong",
		weight: 1,
	});
	const otherGoal = await post("/goals", {
		cycleId: cycle.id,
		employeeId: employee2.id,
		title: "Muc tieu cua nguoi khac",
	});
	const goals = await api.request(
		"GET",
		`${base()}/goals?cycleId=${cycle.id}&employeeId=${employee.id}`,
		{ token: owner.token },
	);
	assert.equal(goals.body.data.length, 2);
	assert.equal(goals.body.data[0].id, goal2.id, "newest first");
	const gotGoal = await api.request("GET", `${base()}/goals/${goal1.id}`, {
		token: owner.token,
	});
	assert.equal(gotGoal.body.data.id, goal1.id);
	otherGoalId = otherGoal.id;
});

test("review lifecycle: self, manager, complete, history, conflicts", async () => {
	review = await post("/reviews", {
		cycleId: cycle.id,
		employeeId: employee.id,
		reviewerId: "manager-1",
	});
	assert.equal(review.status, "draft");
	const duplicate = await api.request("POST", `${base()}/reviews`, {
		token: owner.token,
		body: { cycleId: cycle.id, employeeId: employee.id },
	});
	assert.equal(duplicate.status, 409);
	const completeEarly = await api.request(
		"POST",
		`${base()}/reviews/${review.id}/complete`,
		{ token: owner.token, body: {} },
	);
	assert.equal(completeEarly.status, 409);
	assert.equal(completeEarly.body.error.code, "REVIEW_NOT_SCORED");

	for (const body of [
		{ score: 101 },
		{ score: -1 },
		{ score: "90" },
		{ goalScores: "none" },
		{ goalScores: [null] },
		{ goalScores: [{ goalId: goal1.id, score: 90 }, { goalId: goal1.id, score: 80 }] },
		{ goalScores: [{ goalId: otherGoalId, score: 90 }] },
		{ goalScores: [{ goalId: randomUUID(), score: 90 }] },
		{ comment: { x: 1 } },
	]) {
		const res = await api.request(
			"POST",
			`${base()}/reviews/${review.id}/self-assessment`,
			{ token: owner.token, body },
		);
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const self = await post(`/reviews/${review.id}/self-assessment`, {
		score: 85,
		goalScores: [
			{ goalId: goal1.id, score: 90 },
			{ goalId: goal2.id, score: 60 },
		],
		comment: "Tu danh gia",
	});
	assert.equal(self.status, "self-submitted");
	assert.equal(self.selfScore, 85);
	const manager = await post(`/reviews/${review.id}/manager-review`, {
		score: 100,
		goalScores: [
			{ goalId: goal1.id, score: 90 },
			{ goalId: goal2.id, score: 60 },
		],
		comment: "Tot",
	});
	assert.equal(manager.status, "manager-submitted");
	const completed = await post(`/reviews/${review.id}/complete`, {});
	assert.equal(completed.status, "completed");
	// Weighted goals (90*2+60)/3 = 80 at 70% + manager 100 at 30% = 86.
	assert.equal(completed.finalScore, 86);
	assert.equal(typeof completed.rating, "string");
	const completeAgain = await api.request(
		"POST",
		`${base()}/reviews/${review.id}/complete`,
		{ token: owner.token, body: {} },
	);
	assert.equal(completeAgain.status, 409);
	const editCompleted = await api.request(
		"POST",
		`${base()}/reviews/${review.id}/self-assessment`,
		{ token: owner.token, body: { score: 10 } },
	);
	assert.equal(editCompleted.status, 409);

	const reviews = await api.request(
		"GET",
		`${base()}/reviews?cycleId=${cycle.id}&employeeId=${employee.id}`,
		{ token: owner.token },
	);
	assert.equal(reviews.body.data.total, 1);
	const gotReview = await api.request("GET", `${base()}/reviews/${review.id}`, {
		token: owner.token,
	});
	assert.equal(gotReview.body.data.finalScore, 86);
	const history = await api.request(
		"GET",
		`${base()}/employees/${employee.id}/history`,
		{ token: owner.token },
	);
	assert.equal(history.body.data.length, 1);
	assert.equal(history.body.data[0].id, review.id);
	const unknownHistory = await api.request(
		"GET",
		`${base()}/employees/${randomUUID()}/history`,
		{ token: owner.token },
	);
	assert.equal(unknownHistory.status, 404);
});

test("closed cycle rejects goals, reviews and reopening", async () => {
	const closed = await post(`/cycles/${cycle.id}/close`, {});
	assert.equal(closed.status, "closed");
	const closedAgain = await post(`/cycles/${cycle.id}/close`, {});
	assert.equal(closedAgain.status, "closed");
	const reopen = await api.request("POST", `${base()}/cycles/${cycle.id}/open`, {
		token: owner.token,
		body: {},
	});
	assert.equal(reopen.status, 409);
	const goal = await api.request("POST", `${base()}/goals`, {
		token: owner.token,
		body: { cycleId: cycle.id, employeeId: employee.id, title: "Muon" },
	});
	assert.equal(goal.status, 409);
	const reviewRes = await api.request("POST", `${base()}/reviews`, {
		token: owner.token,
		body: { cycleId: cycle.id, employeeId: employee2.id },
	});
	assert.equal(reviewRes.status, 409);
});

test("commission rules, accruals and sales KPI", async () => {
	for (const body of [
		{},
		{ name: "X", ratePercent: 101 },
		{ name: "X", ratePercent: -1 },
		{ name: "X", ratePercent: "5" },
		{ name: "X", ratePercent: 5, minOrderTotal: -1 },
		{ name: "X", ratePercent: 5, categoryId: { x: 1 } },
	]) {
		const res = await api.request("POST", `${base()}/commission-rules`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const rule = await post("/commission-rules", {
		name: "Hoa hong 5%",
		ratePercent: 5,
		minOrderTotal: 100_000,
	});
	assert.equal(rule.active, true);
	const rules = await api.request("GET", `${base()}/commission-rules`, {
		token: owner.token,
	});
	assert.equal(rules.body.data[0].id, rule.id);
	const gotRule = await api.request(
		"GET",
		`${base()}/commission-rules/${rule.id}`,
		{ token: owner.token },
	);
	assert.equal(gotRule.body.data.id, rule.id);
	const badActive = await api.request(
		"PATCH",
		`${base()}/commission-rules/${rule.id}`,
		{ token: owner.token, body: { active: "yes" } },
	);
	assert.equal(badActive.status, 400);
	const patched = await api.request(
		"PATCH",
		`${base()}/commission-rules/${rule.id}`,
		{ token: owner.token, body: { ratePercent: 5 } },
	);
	assert.equal(patched.body.data.ratePercent, 5);

	// Accruals arrive from the POS checkout seam; seed through the
	// owning service exactly as that handler does.
	const performance = api.get(PerformanceService);
	const orderId = randomUUID();
	const accrual = performance.accrueCommissionForOrder(tenant, {
		orderId,
		salespersonId: employee.id,
		total: 2_000_000,
	});
	assert.ok(accrual);
	assert.equal(accrual.amount, 100_000);
	const replay = performance.accrueCommissionForOrder(tenant, {
		orderId,
		salespersonId: employee.id,
		total: 2_000_000,
	});
	assert.equal(replay?.id, accrual.id, "accrual idempotent by order");
	const belowFloor = performance.accrueCommissionForOrder(tenant, {
		orderId: randomUUID(),
		salespersonId: employee.id,
		total: 50_000,
	});
	assert.equal(belowFloor, undefined);

	const period = new Date().toISOString().slice(0, 7);
	const accruals = await api.request(
		"GET",
		`${base()}/commission-accruals?salespersonId=${employee.id}&period=${period}&status=accrued`,
		{ token: owner.token },
	);
	assert.equal(accruals.body.data.total, 1);
	assert.equal(accruals.body.data.items[0].amount, 100_000);
	for (const query of ["status=alien", "period=2026-13"]) {
		const res = await api.request("GET", `${base()}/commission-accruals?${query}`, {
			token: owner.token,
		});
		assert.equal(res.status, 400, query);
	}
	const kpi = await api.request(
		"GET",
		`${base()}/salespeople/${employee.id}/sales-kpi?period=${period}`,
		{ token: owner.token },
	);
	assert.equal(kpi.body.data.orderCount, 1);
	assert.equal(kpi.body.data.grossSales, 2_000_000);
	assert.equal(kpi.body.data.commissionPending, 100_000);
	const badKpiPeriod = await api.request(
		"GET",
		`${base()}/salespeople/${employee.id}/sales-kpi?period=bad`,
		{ token: owner.token },
	);
	assert.equal(badKpiPeriod.status, 400);

	const deleted = await api.request(
		"DELETE",
		`${base()}/commission-rules/${rule.id}`,
		{ token: owner.token },
	);
	assert.equal(deleted.status, 200);
	assert.equal(deleted.body.data.id, rule.id);
	const deleteAgain = await api.request(
		"DELETE",
		`${base()}/commission-rules/${rule.id}`,
		{ token: owner.token },
	);
	assert.equal(deleteAgain.status, 404);
});

test("quick assessments, KPI summaries and alerts", async () => {
	for (const body of [
		{ employeeId: employee.id, score: 101 },
		{ employeeId: employee.id, score: "80" },
		{ employeeId: randomUUID(), score: 80 },
		{ employeeId: employee.id, score: 80, strengths: { x: 1 } },
	]) {
		const res = await api.request("POST", `${base()}/quick-assessments`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500);
	}
	const quick = await post("/quick-assessments", {
		employeeId: employee.id,
		score: 88,
		strengths: "Chu dong",
	});
	assert.equal(quick.score, 88);
	const quickList = await api.request(
		"GET",
		`${base()}/quick-assessments?employeeId=${employee.id}`,
		{ token: owner.token },
	);
	assert.equal(quickList.body.data[0].id, quick.id);
	// A low quick assessment for employee2 raises a resignation-risk alert.
	await post("/quick-assessments", { employeeId: employee2.id, score: 30 });

	const summary = await api.request(
		"GET",
		`${base()}/kpi/employees/${employee.id}`,
		{ token: owner.token },
	);
	assert.equal(summary.status, 200);
	assert.equal(summary.body.data.reviews.latestFinalScore, 86);
	assert.equal(summary.body.data.quickAssessments.latestScore, 88);
	assert.ok(summary.body.data.dataSources.includes("reviews"));
	const summaries = await api.request("GET", `${base()}/kpi/employees`, {
		token: owner.token,
	});
	assert.ok(summaries.body.data.length >= 2);
	assert.equal(summaries.body.data[0].employeeId, employee.id);
	const badPeriod = await api.request("GET", `${base()}/kpi/employees?period=bad`, {
		token: owner.token,
	});
	assert.equal(badPeriod.status, 400);

	const alerts = await api.request(
		"GET",
		`${base()}/alerts?type=resignation-risk`,
		{ token: owner.token },
	);
	assert.ok(
		alerts.body.data.some((alert: any) => alert.employeeId === employee2.id),
	);
	const badType = await api.request("GET", `${base()}/alerts?type=alien`, {
		token: owner.token,
	});
	assert.equal(badType.status, 400);
	const outstanding = await api.request(
		"GET",
		`${base()}/alerts?type=outstanding`,
		{ token: owner.token },
	);
	assert.equal(outstanding.status, 200);
});

test("improvement plan lifecycle", async () => {
	for (const body of [
		{ employeeId: employee.id, title: "X", reason: "Y", actions: [] },
		{ employeeId: employee.id, title: "X", reason: "Y", actions: "do it" },
		{ employeeId: employee.id, title: "X", reason: "Y", actions: [null] },
		{ employeeId: employee.id, title: "", reason: "Y", actions: [{ title: "A" }] },
		{
			employeeId: employee2.id,
			reviewId: review.id,
			title: "X",
			reason: "Y",
			actions: [{ title: "A" }],
		},
		{
			employeeId: employee.id,
			title: "X",
			reason: "Y",
			actions: [{ title: "A", dueAt: "soon" }],
		},
	]) {
		const res = await api.request("POST", `${base()}/improvement-plans`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
	}
	const plan = await post("/improvement-plans", {
		employeeId: employee.id,
		reviewId: review.id,
		title: "Cai thien chat luong",
		reason: "Diem chat luong thap",
		actions: [{ title: "Dao tao" }, { title: "Kem cap" }],
	});
	assert.equal(plan.status, "active");
	assert.equal(plan.actions.length, 2);
	const completeEarly = await api.request(
		"POST",
		`${base()}/improvement-plans/${plan.id}/complete`,
		{ token: owner.token, body: {} },
	);
	assert.equal(completeEarly.status, 409);
	for (const body of [
		{ note: "", progressPercent: 10 },
		{ note: "x", progressPercent: 101 },
		{ note: "x", progressPercent: 10, completedActionIds: "all" },
		{ note: "x", progressPercent: 10, completedActionIds: [randomUUID()] },
	]) {
		const res = await api.request(
			"POST",
			`${base()}/improvement-plans/${plan.id}/check-ins`,
			{ token: owner.token, body },
		);
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const checkIn = await post(`/improvement-plans/${plan.id}/check-ins`, {
		note: "Da dao tao xong",
		progressPercent: 50,
		completedActionIds: [plan.actions[0].id],
	});
	assert.equal(checkIn.actions[0].status, "done");
	assert.equal(checkIn.checkIns.length, 1);
	const checkIn2 = await post(`/improvement-plans/${plan.id}/check-ins`, {
		note: "Hoan thanh kem cap",
		progressPercent: 100,
		completedActionIds: [plan.actions[1].id],
	});
	assert.equal(checkIn2.actions[1].status, "done");
	const completed = await post(`/improvement-plans/${plan.id}/complete`, {});
	assert.equal(completed.status, "completed");
	const checkInLate = await api.request(
		"POST",
		`${base()}/improvement-plans/${plan.id}/check-ins`,
		{ token: owner.token, body: { note: "x", progressPercent: 100 } },
	);
	assert.equal(checkInLate.status, 409);
	const cancelCompleted = await api.request(
		"POST",
		`${base()}/improvement-plans/${plan.id}/cancel`,
		{ token: owner.token, body: {} },
	);
	assert.equal(cancelCompleted.status, 409);

	const plan2 = await post("/improvement-plans", {
		employeeId: employee2.id,
		title: "Ke hoach 2",
		reason: "Ly do",
		actions: [{ title: "A" }],
	});
	const cancelled = await post(`/improvement-plans/${plan2.id}/cancel`, {});
	assert.equal(cancelled.status, "cancelled");
	const plans = await api.request(
		"GET",
		`${base()}/improvement-plans?status=cancelled`,
		{ token: owner.token },
	);
	assert.equal(plans.body.data[0].id, plan2.id);
	const gotPlan = await api.request(
		"GET",
		`${base()}/improvement-plans/${plan.id}`,
		{ token: owner.token },
	);
	assert.equal(gotPlan.body.data.status, "completed");
	const badStatus = await api.request(
		"GET",
		`${base()}/improvement-plans?status=alien`,
		{ token: owner.token },
	);
	assert.equal(badStatus.status, 400);
});
