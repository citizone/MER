import assert from "node:assert/strict";
import test from "node:test";
import { ProjectsTasksService } from "../../../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryProjectsTasksStore } from "../../../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks-store";

/**
 * FullCalendar feed: project spans, milestone/task due dates as
 * all-day events in the requested window; undated records absent.
 */

const T = "org-calendar";
const at = (iso: string) => Date.parse(`${iso}T09:00:00.000Z`);

function makeService(): ProjectsTasksService {
	const store = new InMemoryProjectsTasksStore();
	store.insertProject({
		id: "p1",
		tenantId: T,
		code: "PRJ-1",
		name: "ERP rollout",
		status: "active",
		budget: 1_000_000,
		startsAt: at("2026-01-05"),
		endsAt: at("2026-02-20"),
		createdAt: at("2026-01-01"),
		updatedAt: at("2026-01-01"),
	});
	store.insertProject({
		id: "p2",
		tenantId: T,
		code: "PRJ-2",
		name: "Undated",
		status: "planned",
		budget: 0,
		createdAt: at("2026-01-01"),
		updatedAt: at("2026-01-01"),
	});
	store.insertMilestone({
		id: "m1",
		tenantId: T,
		projectId: "p1",
		name: "Go-live",
		dueDate: at("2026-02-20"),
		status: "open",
		createdAt: at("2026-01-01"),
		updatedAt: at("2026-01-01"),
	});
	store.insertTask({
		id: "t1",
		tenantId: T,
		projectId: "p1",
		milestoneId: "m1",
		title: "Migrate data",
		assigneeId: "emp-1",
		assigneeType: "employee",
		status: "in-progress",
		priority: "urgent",
		dueDate: at("2026-01-31"),
		createdAt: at("2026-01-01"),
		updatedAt: at("2026-01-01"),
	});
	store.insertTask({
		id: "t2",
		tenantId: T,
		projectId: "p1",
		title: "No due date",
		assigneeType: "user",
		status: "todo",
		priority: "low",
		createdAt: at("2026-01-01"),
		updatedAt: at("2026-01-01"),
	});
	return new ProjectsTasksService(store);
}

test("calendar feed returns project/milestone/task all-day events in window", () => {
	const feed = makeService().getCalendarEvents(T, {
		from: "2026-01-01",
		to: "2026-01-31",
	});
	// Project span overlaps January; milestone is in February; the
	// undated project/task never appear.
	assert.deepEqual(
		feed.events.map((e) => e.id),
		["project:p1", "task:t1"],
	);
	const [project, task] = feed.events;
	assert.equal(project.start, "2026-01-05");
	assert.equal(project.end, "2026-02-21"); // exclusive, day after endsAt
	assert.equal(project.allDay, true);
	assert.equal(task.start, "2026-01-31"); // date-only `to` is inclusive
	assert.equal(task.end, "2026-02-01");
	assert.equal(task.className, "bg-danger"); // urgent, not done
	assert.equal(task.extendedProps.projectCode, "PRJ-1");
	assert.equal(task.extendedProps.assigneeId, "emp-1");
});

test("calendar feed filters by category, assignee and status", () => {
	const service = makeService();
	const milestones = service.getCalendarEvents(T, {
		from: "2026-02-01",
		to: "2026-02-28",
		category: "milestone",
	});
	assert.deepEqual(
		milestones.events.map((e) => e.id),
		["milestone:m1"],
	);
	const mine = service.getCalendarEvents(T, {
		from: "2026-01-01",
		to: "2026-12-31",
		category: "task",
		assigneeId: "emp-2",
	});
	assert.equal(mine.events.length, 0);
	const done = service.getCalendarEvents(T, {
		from: "2026-01-01",
		to: "2026-12-31",
		status: "done",
	});
	assert.equal(done.events.length, 0);
});

test("calendar feed validation rejects bogus category/status/range", () => {
	const service = makeService();
	const bad = (fn: () => unknown) =>
		assert.throws(fn, (error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		});
	bad(() => service.getCalendarEvents(T, { category: "booking" }));
	bad(() => service.getCalendarEvents(T, { status: "bogus" }));
	bad(() =>
		service.getCalendarEvents(T, { from: "2026-02-01", to: "2026-01-01" }),
	);
	bad(() =>
		service.getCalendarEvents(T, { from: "2020-01-01", to: "2026-01-01" }),
	);
	bad(() => service.getCalendarEvents(T, { from: "2027-02-31" }));
});
