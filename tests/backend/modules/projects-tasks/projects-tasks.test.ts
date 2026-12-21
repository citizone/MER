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
let employee: any;
let project: any;
let milestone: any;
let task1: any;
let task2: any;
const base = () => `/orgs/${tenant}/projects`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
	const res = await api.request("POST", `/orgs/${tenant}/hrm/employees`, {
		token: owner.token,
		body: { code: "NV-PR1", fullName: "Nhan Vien Du An" },
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	employee = res.body.data;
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
	const routes = await runRouteMatrix(api, "projects-tasks", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 25);
});

test("projects: create, duplicate, search, pagination, update guards", async () => {
	for (const body of [
		{},
		{ code: "PRJ-1", name: "X" },
		{ code: "PRJ-1", name: "X", budget: -1 },
		{ code: "PRJ-1", name: "X", budget: 1.5 },
		{ code: "PRJ-1", name: "X", budget: 1000, description: { x: 1 } },
		{ code: "PRJ-1", name: "X", budget: 1000, startsAt: 2000, endsAt: 1000 },
		{ code: "x".repeat(10_001), name: "X", budget: 1000 },
	]) {
		const res = await api.request("POST", base(), {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body).slice(0, 60));
	}
	project = await post("", {
		code: "prj-1",
		name: "Du an Alpha",
		budget: 100_000_000,
		contractValue: 150_000_000,
		hourlyRate: 200_000,
	});
	assert.equal(project.code, "PRJ-1");
	assert.equal(project.status, "planned");
	const second = await post("", {
		code: "PRJ-2",
		name: "Du an Beta",
		budget: 50_000_000,
	});
	const duplicate = await api.request("POST", base(), {
		token: owner.token,
		body: { code: "PRJ-1", name: "Trung", budget: 1 },
	});
	assert.equal(duplicate.status, 409);
	const list = await api.request("GET", `${base()}?pageSize=1`, {
		token: owner.token,
	});
	assert.equal(list.body.data.items[0].id, second.id, "newest first");
	const search = await api.request("GET", `${base()}?search=alpha`, {
		token: owner.token,
	});
	assert.equal(search.body.data.total, 1);
	const injection = await api.request(
		"GET",
		`${base()}?search=${encodeURIComponent("' OR 1=1 --")}`,
		{ token: owner.token },
	);
	assert.equal(injection.body.data.total, 0);
	const badStatus = await api.request("GET", `${base()}?status=alien`, {
		token: owner.token,
	});
	assert.equal(badStatus.status, 400);
	const got = await api.request("GET", `${base()}/${project.id}`, {
		token: owner.token,
	});
	assert.equal(got.body.data.id, project.id);
	const activated = await api.request("PATCH", `${base()}/${project.id}`, {
		token: owner.token,
		body: { status: "active" },
	});
	assert.equal(activated.body.data.status, "active");
	const completeViaPatch = await api.request("PATCH", `${base()}/${project.id}`, {
		token: owner.token,
		body: { status: "completed" },
	});
	assert.equal(completeViaPatch.status, 409);
	const alienStatus = await api.request("PATCH", `${base()}/${project.id}`, {
		token: owner.token,
		body: { status: "alien" },
	});
	assert.equal(alienStatus.status, 400);
});

test("milestones and tasks lifecycle", async () => {
	milestone = await post(`/${project.id}/milestones`, {
		name: "Moc 1",
		dueDate: Date.now() + 7 * 86_400_000,
	});
	const milestone2 = await post(`/${project.id}/milestones`, { name: "Moc 2" });
	const milestones = await api.request(
		"GET",
		`${base()}/${project.id}/milestones`,
		{ token: owner.token },
	);
	assert.equal(milestones.body.data[0].id, milestone2.id, "newest first");
	const badMilestone = await api.request(
		"POST",
		`${base()}/${project.id}/milestones`,
		{ token: owner.token, body: { name: "X", dueDate: "soon" } },
	);
	assert.equal(badMilestone.status, 400);
	// A milestone cannot be completed through another project's path.
	const otherProject = await post("", {
		code: "PRJ-3",
		name: "Du an Gamma",
		budget: 1_000_000,
	});
	const wrongProject = await api.request(
		"POST",
		`${base()}/${otherProject.id}/milestones/${milestone.id}/complete`,
		{ token: owner.token, body: {} },
	);
	assert.equal(wrongProject.status, 404);
	const completedMilestone = await post(
		`/${project.id}/milestones/${milestone2.id}/complete`,
		{},
	);
	assert.equal(completedMilestone.status, "done");
	const completeAgain = await post(
		`/${project.id}/milestones/${milestone2.id}/complete`,
		{},
	);
	assert.equal(completeAgain.status, "done");

	for (const body of [
		{ title: "" },
		{ title: "X", priority: "alien" },
		{ title: "X", assigneeType: "alien" },
		{ title: "X", assigneeId: randomUUID(), assigneeType: "employee" },
		{ title: "X", milestoneId: randomUUID() },
		{ title: "X", estimatedMinutes: 0 },
		{ title: "X", dueDate: "tomorrow" },
	]) {
		const res = await api.request("POST", `${base()}/${project.id}/tasks`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
	}
	task1 = await post(`/${project.id}/tasks`, {
		title: "Viec mot",
		milestoneId: milestone.id,
		assigneeId: employee.id,
		assigneeType: "employee",
		priority: "high",
		estimatedMinutes: 240,
	});
	task2 = await post(`/${project.id}/tasks`, {
		title: "Viec hai",
		assigneeId: "user-1",
		assigneeType: "user",
		estimatedMinutes: 120,
	});
	assert.equal(task1.status, "todo");
	const tasks = await api.request(
		"GET",
		`${base()}/tasks?projectId=${project.id}&pageSize=1`,
		{ token: owner.token },
	);
	assert.equal(tasks.body.data.total, 2);
	assert.equal(tasks.body.data.items[0].id, task2.id, "newest first");
	const byAssignee = await api.request(
		"GET",
		`${base()}/tasks?assigneeId=${employee.id}`,
		{ token: owner.token },
	);
	assert.equal(byAssignee.body.data.total, 1);
	const badTaskStatus = await api.request("GET", `${base()}/tasks?status=alien`, {
		token: owner.token,
	});
	assert.equal(badTaskStatus.status, 400);
	const gotTask = await api.request("GET", `${base()}/tasks/${task1.id}`, {
		token: owner.token,
	});
	assert.equal(gotTask.body.data.id, task1.id);

	const alienStatus = await api.request(
		"POST",
		`${base()}/tasks/${task1.id}/status`,
		{ token: owner.token, body: { status: "alien" } },
	);
	assert.equal(alienStatus.status, 400);
	const inProgress = await post(`/tasks/${task1.id}/status`, {
		status: "in-progress",
	});
	assert.equal(inProgress.status, "in-progress");
	const sameStatus = await post(`/tasks/${task1.id}/status`, {
		status: "in-progress",
	});
	assert.equal(sameStatus.status, "in-progress");
});

test("time logs, report, forecast and profitability", async () => {
	for (const body of [
		{ workerId: employee.id, minutes: 0, date: "2026-02-02" },
		{ workerId: employee.id, minutes: 60, date: "2026-02-30" },
		{ workerId: employee.id, minutes: 60, date: "02/02/2026" },
		{ workerId: "", workerType: "user", minutes: 60, date: "2026-02-02" },
		{ workerId: "user-1", workerType: "alien", minutes: 60, date: "2026-02-02" },
		{ workerId: randomUUID(), minutes: 60, date: "2026-02-02" },
	]) {
		const res = await api.request("POST", `${base()}/tasks/${task1.id}/time-logs`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
	}
	const log1 = await post(`/tasks/${task1.id}/time-logs`, {
		workerId: employee.id,
		minutes: 120,
		date: "2026-02-02",
	});
	assert.equal(log1.cost, 400_000);
	const log2 = await post(`/tasks/${task1.id}/time-logs`, {
		workerId: employee.id,
		minutes: 60,
		date: "2026-02-03",
		hourlyRate: 100_000,
	});
	assert.equal(log2.cost, 100_000);
	const logs = await api.request("GET", `${base()}/tasks/${task1.id}/time-logs`, {
		token: owner.token,
	});
	assert.equal(logs.body.data[0].id, log2.id, "newest first");

	const report = await api.request("GET", `${base()}/${project.id}/report`, {
		token: owner.token,
	});
	assert.equal(report.body.data.taskCount, 2);
	assert.equal(report.body.data.totalLoggedMinutes, 180);
	assert.equal(report.body.data.totalCost, 500_000);
	assert.equal(report.body.data.remainingBudget, 99_500_000);

	const forecast = await api.request("GET", `${base()}/${project.id}/forecast`, {
		token: owner.token,
	});
	assert.equal(forecast.status, 200);
	assert.ok(forecast.body.data.milestones.length >= 2);
	const badForecast = await api.request(
		"GET",
		`${base()}/${project.id}/forecast?dailyCapacityMinutes=abc`,
		{ token: owner.token },
	);
	assert.equal(badForecast.status, 400);
	const profitability = await api.request(
		"GET",
		`${base()}/${project.id}/profitability`,
		{ token: owner.token },
	);
	assert.equal(profitability.body.data.revenue, 150_000_000);
	assert.equal(profitability.body.data.revenueSource, "contractValue");
	assert.equal(profitability.body.data.laborCost, 500_000);
	assert.equal(profitability.body.data.health, "healthy");
	const badProfitability = await api.request(
		"GET",
		`${base()}/${project.id}/profitability?asOf=abc`,
		{ token: owner.token },
	);
	assert.equal(badProfitability.status, 400);
});

test("timer lifecycle and idempotent stop", async () => {
	const startedAt = Date.now() - 90 * 60_000;
	const timer = await post(`/tasks/${task2.id}/timer/start`, {
		workerId: "user-1",
		workerType: "user",
		startedAt,
	});
	assert.equal(timer.status, "running");
	const secondTimer = await api.request(
		"POST",
		`${base()}/tasks/${task1.id}/timer/start`,
		{
			token: owner.token,
			body: { workerId: "user-1", workerType: "user" },
		},
	);
	assert.equal(secondTimer.status, 409);
	const active = await api.request(
		"GET",
		`${base()}/timers/active?workerId=user-1`,
		{ token: owner.token },
	);
	assert.equal(active.body.data.id, timer.id);
	const noWorker = await api.request("GET", `${base()}/timers/active`, {
		token: owner.token,
	});
	assert.equal(noWorker.status, 400);
	const badStop = await api.request("POST", `${base()}/timers/${timer.id}/stop`, {
		token: owner.token,
		body: { stoppedAt: "now" },
	});
	assert.equal(badStop.status, 400);
	const stopped = await post(`/timers/${timer.id}/stop`, {
		stoppedAt: startedAt + 90 * 60_000,
	});
	assert.equal(stopped.timer.status, "stopped");
	assert.equal(stopped.timeLog.minutes, 90);
	const stoppedAgain = await post(`/timers/${timer.id}/stop`, {});
	assert.equal(stoppedAgain.timeLog.id, stopped.timeLog.id);
	const activeAfter = await api.request(
		"GET",
		`${base()}/timers/active?workerId=user-1`,
		{ token: owner.token },
	);
	assert.equal(activeAfter.body.data, null);
	const missingTimer = await api.request(
		"POST",
		`${base()}/timers/${randomUUID()}/stop`,
		{ token: owner.token, body: {} },
	);
	assert.equal(missingTimer.status, 404);
});

test("templates, instantiate and auto-assign", async () => {
	for (const body of [
		{ code: "TPL-1", name: "X", workType: "web", tasks: [] },
		{ code: "TPL-1", name: "X", workType: "web", tasks: "none" },
		{ code: "TPL-1", name: "X", workType: "web", milestones: "none", tasks: [{ title: "A" }] },
		{ code: "TPL-1", name: "X", workType: "web", tasks: [{ title: "A", milestoneIndex: 5 }] },
		{ code: "TPL-1", name: "X", workType: "web", tasks: [{ title: "A", priority: "alien" }] },
	]) {
		const res = await api.request("POST", `${base()}/templates`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const template = await post("/templates", {
		code: "tpl-web",
		name: "Mau website",
		workType: "web",
		defaultBudget: 80_000_000,
		hourlyRate: 200_000,
		milestones: [{ name: "Thiet ke", dueOffsetDays: 7 }],
		tasks: [
			{ title: "Thiet ke giao dien", milestoneIndex: 0, estimatedMinutes: 480 },
			{ title: "Lap trinh", estimatedMinutes: 960 },
		],
	});
	assert.equal(template.code, "TPL-WEB");
	const duplicate = await api.request("POST", `${base()}/templates`, {
		token: owner.token,
		body: {
			code: "TPL-WEB",
			name: "Trung",
			workType: "web",
			tasks: [{ title: "A" }],
		},
	});
	assert.equal(duplicate.status, 409);
	const templates = await api.request("GET", `${base()}/templates?workType=web`, {
		token: owner.token,
	});
	assert.equal(templates.body.data[0].id, template.id);
	const gotTemplate = await api.request(
		"GET",
		`${base()}/templates/${template.id}`,
		{ token: owner.token },
	);
	assert.equal(gotTemplate.body.data.id, template.id);

	// A bad candidate must not leave a half-created project behind.
	const badInstantiate = await api.request(
		"POST",
		`${base()}/templates/${template.id}/instantiate`,
		{
			token: owner.token,
			body: {
				code: "PRJ-BAD",
				name: "Hong",
				candidates: [{ assigneeId: randomUUID(), assigneeType: "employee" }],
			},
		},
	);
	assert.ok(badInstantiate.status >= 400 && badInstantiate.status < 500);
	const searchBad = await api.request("GET", `${base()}?search=PRJ-BAD`, {
		token: owner.token,
	});
	assert.equal(searchBad.body.data.total, 0);

	const instantiated = await post(`/templates/${template.id}/instantiate`, {
		code: "PRJ-WEB-1",
		name: "Website khach A",
		candidates: [
			{ assigneeId: employee.id, assigneeType: "employee" },
			{ assigneeId: "user-2", assigneeType: "user" },
		],
	});
	assert.equal(instantiated.project.code, "PRJ-WEB-1");
	assert.equal(instantiated.milestones.length, 1);
	assert.equal(instantiated.tasks.length, 2);
	assert.equal(instantiated.assignments.length, 2);
	assert.ok(instantiated.tasks.every((task: any) => task.assigneeId));

	const unassigned = await post(`/${project.id}/tasks`, {
		title: "Viec chua giao",
		estimatedMinutes: 60,
	});
	const badAutoAssign = await api.request(
		"POST",
		`${base()}/${project.id}/auto-assign`,
		{ token: owner.token, body: { candidates: [], taskIds: "all" } },
	);
	assert.equal(badAutoAssign.status, 400);
	const badTaskIds = await api.request(
		"POST",
		`${base()}/${project.id}/auto-assign`,
		{
			token: owner.token,
			body: {
				candidates: [{ assigneeId: "user-9", assigneeType: "user" }],
				taskIds: "all",
			},
		},
	);
	assert.equal(badTaskIds.status, 400);
	const assigned = await post(`/${project.id}/auto-assign`, {
		candidates: [{ assigneeId: "user-9", assigneeType: "user" }],
		taskIds: [unassigned.id],
	});
	assert.equal(assigned.assignments[0].assigneeId, "user-9");
	assert.equal(assigned.tasks[0].assigneeId, "user-9");
});

test("project completion guards", async () => {
	const completeEarly = await api.request(
		"POST",
		`${base()}/${project.id}/complete`,
		{ token: owner.token, body: {} },
	);
	assert.equal(completeEarly.status, 409);
	for (const task of [task1, task2]) {
		const done = await post(`/tasks/${task.id}/status`, { status: "done" });
		assert.equal(done.status, "done");
		assert.ok(done.completedAt);
	}
	const logOnDone = await api.request(
		"POST",
		`${base()}/tasks/${task1.id}/time-logs`,
		{
			token: owner.token,
			body: { workerId: employee.id, minutes: 10, date: "2026-02-04" },
		},
	);
	assert.equal(logOnDone.status, 409);
	const reopenDone = await api.request(
		"POST",
		`${base()}/tasks/${task1.id}/status`,
		{ token: owner.token, body: { status: "todo" } },
	);
	assert.equal(reopenDone.status, 409);
	// The auto-assigned third task is still open.
	const tasks = await api.request(
		"GET",
		`${base()}/tasks?projectId=${project.id}&status=todo`,
		{ token: owner.token },
	);
	for (const task of tasks.body.data.items) {
		await post(`/tasks/${task.id}/status`, { status: "done" });
	}
	const completed = await post(`/${project.id}/complete`, {});
	assert.equal(completed.status, "completed");
	const completedAgain = await post(`/${project.id}/complete`, {});
	assert.equal(completedAgain.status, "completed");
	const editCompleted = await api.request("PATCH", `${base()}/${project.id}`, {
		token: owner.token,
		body: { name: "Sua" },
	});
	assert.equal(editCompleted.status, 409);
	const taskOnCompleted = await api.request(
		"POST",
		`${base()}/${project.id}/tasks`,
		{ token: owner.token, body: { title: "Muon" } },
	);
	assert.equal(taskOnCompleted.status, 409);

	const cancelled = await post("", {
		code: "PRJ-CANCEL",
		name: "Huy",
		budget: 1,
	});
	await api.request("PATCH", `${base()}/${cancelled.id}`, {
		token: owner.token,
		body: { status: "cancelled" },
	});
	const completeCancelled = await api.request(
		"POST",
		`${base()}/${cancelled.id}/complete`,
		{ token: owner.token, body: {} },
	);
	assert.equal(completeCancelled.status, 409);
});
