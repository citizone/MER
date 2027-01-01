import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { ProjectsTasksService } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryProjectsTasksStore } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks-store";
import { PerformanceService } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";
import { InMemoryPerformanceStore } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance-store";
import { PlatformSeoService } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo.service";
import { MockSearchProvider } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/search-provider";
import { InMemoryPlatformSeoStore } from "../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-store";

/**
 * Muse 006 work 006: projects-tasks/platform-seo/performance audit
 * helpers carry module + result + before/after; previously silent
 * transitions (project/task update, milestone, cycle open/close,
 * self-assessment) now emit service-level events.
 */

function events(store: AuditStore, tenant: string, action: string) {
	return store.query(tenant, { action }, { pageSize: 200 }).items;
}

test("projects: update/milestone/task-status audit before/after", () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const projects = new ProjectsTasksService(
		new InMemoryProjectsTasksStore(),
		{ audit },
	);
	const project = projects.createProject(tenant, {
		code: "WEB",
		name: "Website",
		budget: 100_000_000,
		hourlyRate: 100_000,
	});
	projects.updateProject(tenant, project.id, { budget: 120_000_000 });
	const updated = events(audit, tenant, "projects.project-updated")[0]!;
	assert.equal(updated.module, "projects-tasks");
	assert.equal(updated.before?.budget, 100_000_000);
	assert.equal(updated.after?.budget, 120_000_000);

	const milestone = projects.createMilestone(tenant, project.id, {
		name: "Phase 1",
	});
	projects.completeMilestone(tenant, project.id, milestone.id);
	const done = events(audit, tenant, "projects.milestone-completed")[0]!;
	assert.equal(done.before?.status, "open");
	assert.equal(done.after?.status, "done");

	const task = projects.createTask(tenant, project.id, {
		title: "Landing page",
	});
	projects.setTaskStatus(tenant, task.id, "in-progress");
	const moved = events(audit, tenant, "projects.task-status-changed")[0]!;
	assert.equal(moved.before?.status, "todo");
	assert.equal(moved.after?.status, "in-progress");
	projects.setTaskStatus(tenant, task.id, "done");
	const completed = events(audit, tenant, "projects.task-completed")[0]!;
	assert.equal(completed.before?.status, "in-progress");
	assert.equal(completed.after?.status, "done");
});

test("performance: cycle open/close and self-assessment audit", () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const perf = new PerformanceService(new InMemoryPerformanceStore(), {
		audit,
	});
	const cycle = perf.createCycle(tenant, {
		name: "Q1 review",
		period: "2027-Q1",
	});
	perf.openCycle(tenant, cycle.id);
	const opened = events(audit, tenant, "performance.cycle-opened")[0]!;
	assert.equal(opened.module, "performance");
	assert.equal(opened.before?.status, "draft");
	assert.equal(opened.after?.status, "open");

	const review = perf.createReview(tenant, {
		cycleId: cycle.id,
		employeeId: "emp-1",
	});
	perf.submitSelfAssessment(tenant, review.id, {
		score: 8,
		comment: "Tự đánh giá",
	});
	const self = events(
		audit,
		tenant,
		"performance.self-assessment-submitted",
	)[0]!;
	assert.equal(self.before?.status, "draft");
	assert.equal(self.after?.status, "self-submitted");
	assert.equal(self.after?.selfScore, 8);
	assert.ok(
		!JSON.stringify(self).includes("Tự đánh giá"),
		"comment text stays out",
	);

	perf.closeCycle(tenant, cycle.id);
	assert.equal(
		events(audit, tenant, "performance.cycle-closed")[0]?.after?.status,
		"closed",
	);
});

test("platform-seo: settings/template/slug/redirect audit before/after", () => {
	const audit = new AuditStore();
	const tenant = randomUUID();
	const seo = new PlatformSeoService(
		new InMemoryPlatformSeoStore(),
		audit,
		new OutboxStore(),
		new MockSearchProvider(),
	);
	seo.updateSettings("admin", tenant, {
		siteName: "MER",
		domains: [{ domain: "mercms.shop", isPrimary: true }],
	});
	seo.updateSettings("admin", tenant, { siteName: "MER ERP" });
	const settings = events(
		audit,
		tenant,
		"platform-seo.settings-updated",
	)[0]!;
	assert.equal(settings.module, "platform-seo");
	assert.equal(settings.result, "allowed");
	assert.equal(settings.before?.siteName, "MER");
	assert.equal(settings.after?.siteName, "MER ERP");

	seo.upsertTemplate("admin", tenant, "product", {
		titleTemplate: "{name} | MER",
		descriptionTemplate: "{name}",
		robots: "index,follow",
	});
	seo.upsertTemplate("admin", tenant, "product", {
		titleTemplate: "{name} | MER ERP",
		descriptionTemplate: "{name}",
		robots: "noindex,follow",
	});
	const template = events(
		audit,
		tenant,
		"platform-seo.template-updated",
	)[0]!;
	assert.equal(template.before?.robots, "index,follow");
	assert.equal(template.after?.robots, "noindex,follow");

	seo.registerSlug("admin", tenant, {
		slug: "ao-thun",
		entityType: "product",
		entityId: "p1",
		module: "catalog",
	});
	seo.markSlugGone("admin", tenant, "/ao-thun");
	const gone = events(audit, tenant, "platform-seo.slug-gone")[0]!;
	assert.equal(gone.before?.status, "active");
	assert.equal(gone.after?.status, "gone");

	const rule = seo.registerRedirect("admin", tenant, {
		fromPath: "/ao-thun-cu",
		toPath: "/ao-thun",
		statusCode: 301,
	});
	seo.deleteRedirect("admin", tenant, rule.id);
	const deleted = events(
		audit,
		tenant,
		"platform-seo.redirect-deleted",
	)[0]!;
	assert.equal(deleted.before?.fromPath, "/ao-thun-cu");
	assert.equal(deleted.after?.deleted, true);
});
