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
let prj: any;
let project: any;
let milestone: any;
let task: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	prj = await import("../../../../frontend/src/lib/mer/projects.js");
});
after(async () => {
	await api.close();
});

test("projects, milestones, tasks and time logs", async () => {
	assert.equal(prj.prjOrgId(), tenant);
	project = await prj.createProject(tenant, {
		code: "FE-P1",
		name: "Du an FE",
		budget: 10_000_000,
		hourlyRate: 100_000,
	});
	const projects = await prj.listProjects(tenant, { search: "FE-P1" });
	assert.equal(projects.total, 1);
	assert.equal((await prj.getProject(tenant, project.id)).code, "FE-P1");
	const updated = await prj.updateProject(tenant, project.id, {
		status: "active",
	});
	assert.equal(updated.status, "active");
	milestone = await prj.createMilestone(tenant, project.id, {
		name: "Cot moc FE",
		dueDate: Date.now() + 7 * 86_400_000,
	});
	assert.equal(
		(await prj.listMilestones(tenant, project.id))[0]!.id,
		milestone.id,
	);
	task = await prj.createTask(tenant, project.id, {
		title: "Viec FE",
		milestoneId: milestone.id,
		priority: "high",
		estimatedMinutes: 120,
	});
	assert.equal((await prj.getTask(tenant, task.id)).title, "Viec FE");
	const tasks = await prj.listTasks(tenant, { projectId: project.id });
	assert.equal(tasks.total, 1);
	const started = await prj.setTaskStatus(tenant, task.id, "in-progress");
	assert.equal(started.status, "in-progress");
	const log = await prj.logTime(tenant, task.id, {
		workerId: owner.accountId,
		workerType: "user",
		minutes: 60,
		date: "2026-12-01",
	});
	assert.equal(log.minutes, 60);
	assert.equal((await prj.listTimeLogs(tenant, task.id))[0]!.id, log.id);
	const report = await prj.getProjectReport(tenant, project.id);
	assert.equal(report.projectId, project.id);
});

test("forecast, profitability and timer lifecycle", async () => {
	const forecast = await prj.getProjectForecast(tenant, project.id);
	assert.equal(forecast.code, "FE-P1");
	const profitability = await prj.getProjectProfitability(tenant, project.id);
	assert.equal(profitability.loggedMinutes, 60);
	const timer = await prj.startTaskTimer(tenant, task.id, {
		workerId: owner.accountId,
		workerType: "user",
		startedAt: Date.now() - 30 * 60_000,
	});
	assert.equal(timer.status, "running");
	const active = await prj.getActiveTimer(tenant, owner.accountId);
	assert.equal(active?.id, timer.id);
	const stopped = await prj.stopTaskTimer(tenant, timer.id);
	assert.equal(stopped.timer.status, "stopped");
	assert.ok(stopped.timeLog.minutes >= 29);
	const none = await prj.getActiveTimer(tenant, owner.accountId);
	assert.equal(none, null);
});

test("templates, instantiate and auto-assign", async () => {
	const template = await prj.createProjectTemplate(tenant, {
		code: "FE-TPL",
		name: "Mau FE",
		workType: "software",
		milestones: [{ name: "M1", dueOffsetDays: 7 }],
		tasks: [{ title: "Viec mau", estimatedMinutes: 60 }],
	});
	assert.equal((await prj.listProjectTemplates(tenant))[0]!.id, template.id);
	assert.equal(
		(await prj.getProjectTemplate(tenant, template.id)).code,
		"FE-TPL",
	);
	const instantiated = await prj.instantiateProjectTemplate(
		tenant,
		template.id,
		{ code: "FE-P2", name: "Tu mau FE", budget: 5_000_000 },
	);
	assert.equal(instantiated.project.code, "FE-P2");
	assert.equal(instantiated.tasks.length, 1);
	assert.ok(Array.isArray(instantiated.assignments));
	const assigned = await prj.autoAssignProjectTasks(
		tenant,
		instantiated.project.id,
		{ candidates: [{ assigneeId: owner.accountId, assigneeType: "user", capacityMinutes: 480 }] },
	);
	assert.equal(assigned.assignments[0]!.assigneeId, owner.accountId);
});

test("complete milestone, task and project", async () => {
	const doneMilestone = await prj.completeMilestone(
		tenant,
		project.id,
		milestone.id,
	);
	assert.equal(doneMilestone.status, "done");
	await prj.setTaskStatus(tenant, task.id, "done");
	const completed = await prj.completeProject(tenant, project.id);
	assert.equal(completed.status, "completed");
	await assert.rejects(
		() => prj.createProject(tenant, { code: "FE-P1", name: "Trung", budget: 1 }),
		(error: any) => error.status === 409,
	);
});
