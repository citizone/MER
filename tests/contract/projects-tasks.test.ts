import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { ProjectsTasksService } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryProjectsTasksStore } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
        audit,
        outbox,
        accounting,
    });
    const projects = new ProjectsTasksService(
        new InMemoryProjectsTasksStore(),
        { audit, outbox, hrm },
    );
    const employee = hrm.createEmployee(TENANT_A, {
        code: "NV-001",
        fullName: "Nguyen Van A",
    });
    return { audit, outbox, accounting, hrm, projects, employee };
}

test("projects: time logs roll up into project cost at the snapshot rate", () => {
    const s = makeStack();
    const project = s.projects.createProject(TENANT_A, {
        code: "WEB",
        name: "Website revamp",
        budget: 100_000_000,
        hourlyRate: 100_000,
    });
    throwsCode(
        () =>
            s.projects.createProject(TENANT_A, {
                code: "WEB",
                name: "Duplicate",
                budget: 1,
            }),
        "PROJECT_CODE_TAKEN",
    );
    const milestone = s.projects.createMilestone(TENANT_A, project.id, {
        name: "Phase 1",
    });
    const task = s.projects.createTask(TENANT_A, project.id, {
        title: "Build landing page",
        milestoneId: milestone.id,
        assigneeId: s.employee.id,
    });

    // 8 hours at the project rate of 100,000/h = 800,000 of project cost.
    const log = s.projects.logTime(TENANT_A, task.id, {
        workerId: s.employee.id,
        minutes: 480,
        date: "2026-11-10",
    });
    assert.equal(log.cost, 800_000);
    assert.equal(log.hourlyRate, 100_000);

    const report = s.projects.getProjectReport(TENANT_A, project.id);
    assert.equal(report.totalLoggedMinutes, 480);
    assert.equal(report.totalCost, 800_000);
    assert.equal(report.remainingBudget, 100_000_000 - 800_000);
    assert.equal(report.progressPercent, 0);

    s.projects.setTaskStatus(TENANT_A, task.id, "in-progress");
    const done = s.projects.setTaskStatus(TENANT_A, task.id, "done");
    assert.equal(done.status, "done");
    assert.ok(done.completedAt);
    const taskEvents = s.outbox.list(TENANT_A, { type: "prj.task-completed" });
    assert.equal(taskEvents.length, 1);

    // Completed work is final: no more time, no more edits, no status change.
    throwsCode(
        () =>
            s.projects.logTime(TENANT_A, task.id, {
                workerId: s.employee.id,
                minutes: 30,
                date: "2026-11-11",
            }),
        "TIME_LOG_ON_DONE_TASK",
    );
    throwsCode(
        () => s.projects.setTaskStatus(TENANT_A, task.id, "in-progress"),
        "TASK_ALREADY_DONE",
    );

    const completed = s.projects.completeProject(TENANT_A, project.id);
    assert.equal(completed.status, "completed");
    assert.equal(
        s.outbox.list(TENANT_A, { type: "prj.project-completed" }).length,
        1,
    );
    const finalReport = s.projects.getProjectReport(TENANT_A, project.id);
    assert.equal(finalReport.progressPercent, 100);
});

test("projects: a project with open tasks cannot complete; assignees validate against HRM", () => {
    const s = makeStack();
    const project = s.projects.createProject(TENANT_A, {
        code: "APP",
        name: "Mobile app",
        budget: 50_000_000,
    });
    s.projects.createTask(TENANT_A, project.id, { title: "Open task" });
    throwsCode(
        () => s.projects.completeProject(TENANT_A, project.id),
        "PROJECT_HAS_OPEN_TASKS",
    );
    throwsCode(
        () =>
            s.projects.createTask(TENANT_A, project.id, {
                title: "Ghost work",
                assigneeId: "no-such-employee",
            }),
        "EMPLOYEE_NOT_FOUND",
    );
    throwsCode(
        () => s.projects.getProject(TENANT_B, project.id),
        "PROJECT_NOT_FOUND",
    );
    assert.equal(s.projects.listProjects(TENANT_B).total, 0);
});
