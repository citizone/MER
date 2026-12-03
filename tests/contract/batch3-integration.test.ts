import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { PerformanceService } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";
import { InMemoryPerformanceStore } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance-store";
import { ProjectsTasksService } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks.service";
import { InMemoryProjectsTasksStore } from "../../packages/backend-modules/src/groups/operations/modules/projects-tasks/application/projects-tasks-store";
import { DocumentsApprovalsService } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals.service";
import { InMemoryDocumentsApprovalsStore } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals-store";
import { MultiCompanyService } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company.service";
import { InMemoryMultiCompanyStore } from "../../packages/backend-modules/src/groups/system/modules/multi-company/application/multi-company-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_OTHER = "22222222-2222-4222-8222-222222222222";

/**
 * The full batch-3 stack on one shared audit store and one shared
 * outbox: HRM people data feeds performance reviews and project
 * staffing, payroll posts into the shared ledger, document approvals
 * run their two-step flows, and multi-company consolidation reads the
 * same accounting books the payroll posted to.
 */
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
    const performance = new PerformanceService(new InMemoryPerformanceStore(), {
        audit,
        outbox,
        hrm,
    });
    const projects = new ProjectsTasksService(
        new InMemoryProjectsTasksStore(),
        { audit, outbox, hrm },
    );
    const documents = new DocumentsApprovalsService(
        new InMemoryDocumentsApprovalsStore(),
        { audit, outbox },
    );
    const companies = new MultiCompanyService(new InMemoryMultiCompanyStore(), {
        audit,
        accounting,
    });
    return {
        audit,
        outbox,
        accounting,
        hrm,
        performance,
        projects,
        documents,
        companies,
    };
}

test("batch-3 end-to-end: hire → paid leave → payroll → review → project → approvals → consolidation", async () => {
    const s = makeStack();

    // ── 1. Hire the employee and approve one paid leave day ──
    const department = s.hrm.createDepartment(TENANT, {
        code: "ENG",
        name: "Engineering",
    });
    const employee = s.hrm.createEmployee(TENANT, {
        code: "NV-001",
        fullName: "Nguyen Van A",
        departmentId: department.id,
    });
    s.hrm.createContract(TENANT, {
        employeeId: employee.id,
        type: "indefinite",
        baseSalary: 20_000_000,
        allowances: 2_000_000,
    });
    const leave = s.hrm.requestLeave(TENANT, {
        employeeId: employee.id,
        type: "annual",
        startDate: "2026-11-10",
        endDate: "2026-11-10",
    });
    s.hrm.decideLeave(
        TENANT,
        leave.id,
        { decision: "approved" },
        { actorId: "manager-1" },
    );

    // ── 2. Payroll for 2026-11: reduced VN formula, balanced journal ──
    const run = s.hrm.createPayrollRun(TENANT, { period: "2026-11" });
    const slip = run.payslips[0]!;
    assert.equal(slip.grossPay, 22_000_000);
    assert.equal(slip.employeeInsuranceTotal, 2_100_000);
    assert.equal(slip.employerInsuranceTotal, 4_300_000);
    assert.equal(slip.incomeTax, 640_000);
    assert.equal(slip.netPay, 19_260_000);

    const posted = s.hrm.postPayrollRun(TENANT, run.id);
    const payrollEntries = s.accounting.listEntries(TENANT, {
        referenceType: "payroll-run",
        referenceId: run.id,
    });
    assert.equal(payrollEntries.total, 1);
    const lines = payrollEntries.items[0]!.lines;
    assert.equal(
        lines.find((line) => line.accountCode === "642")?.debit,
        26_300_000,
    );
    assert.equal(
        lines.find((line) => line.accountCode === "334")?.credit,
        19_260_000,
    );
    assert.equal(
        lines.find((line) => line.accountCode === "338")?.credit,
        6_400_000,
    );
    assert.equal(
        lines.find((line) => line.accountCode === "3335")?.credit,
        640_000,
    );
    assert.equal(
        lines.reduce((sum, line) => sum + line.debit, 0),
        lines.reduce((sum, line) => sum + line.credit, 0),
        "payroll journal balances",
    );

    // A re-dispatched posting is a no-op: same journal entry, no duplicate.
    const reposted = s.hrm.postPayrollRun(TENANT, run.id);
    assert.equal(reposted.journalEntryId, posted.journalEntryId);
    assert.equal(
        s.accounting.listEntries(TENANT, { referenceType: "payroll-run" })
            .total,
        1,
    );
    assert.equal(
        s.outbox.list(TENANT, { type: "hrm.payroll-posted" }).length,
        1,
    );
    await s.outbox.dispatchPending();

    // ── 3. Performance cycle: KPI goals scored and rated ──
    const cycle = s.performance.createCycle(TENANT, {
        name: "Q4 2026 review",
        period: "2026-Q4",
    });
    s.performance.openCycle(TENANT, cycle.id);
    const goalA = s.performance.addGoal(TENANT, {
        cycleId: cycle.id,
        employeeId: employee.id,
        title: "Ship batch-3 modules",
        weight: 2,
    });
    const goalB = s.performance.addGoal(TENANT, {
        cycleId: cycle.id,
        employeeId: employee.id,
        title: "Mentor two juniors",
        weight: 1,
    });
    const review = s.performance.createReview(TENANT, {
        cycleId: cycle.id,
        employeeId: employee.id,
        reviewerId: "manager-1",
    });
    s.performance.submitManagerReview(TENANT, review.id, {
        goalScores: [
            { goalId: goalA.id, score: 90 },
            { goalId: goalB.id, score: 60 },
        ],
        score: 80,
    });
    const completedReview = s.performance.completeReview(TENANT, review.id);
    assert.equal(
        completedReview.finalScore,
        80,
        "(90*2 + 60*1)/3 = 80 goals, blended 70/30 with manager 80",
    );
    assert.equal(completedReview.rating, "good");

    // ── 4. Project: assign the employee, log 8 hours, roll up cost ──
    const project = s.projects.createProject(TENANT, {
        code: "WEB",
        name: "Website revamp",
        budget: 100_000_000,
        hourlyRate: 100_000,
    });
    const task = s.projects.createTask(TENANT, project.id, {
        title: "Build landing page",
        assigneeId: employee.id,
    });
    s.projects.logTime(TENANT, task.id, {
        workerId: employee.id,
        minutes: 480,
        date: "2026-11-10",
    });
    const report = s.projects.getProjectReport(TENANT, project.id);
    assert.equal(report.totalLoggedMinutes, 480);
    assert.equal(report.totalCost, 800_000, "8h at 100,000/h");
    s.projects.setTaskStatus(TENANT, task.id, "done");
    s.projects.completeProject(TENANT, project.id);
    assert.equal(
        s.outbox.list(TENANT, { type: "prj.task-completed" }).length,
        1,
    );
    assert.equal(
        s.outbox.list(TENANT, { type: "prj.project-completed" }).length,
        1,
    );

    // ── 5. Two-step approvals: one rejected at step 2, one approved ──
    const rejectedDoc = s.documents.createDocument(TENANT, {
        title: "PO-0001 approval",
        documentType: "purchase-order-approval",
        sourceType: "purchase-order",
        sourceId: "PO-0001",
        content: "Approve PO-0001",
    });
    const rejectedFlow = s.documents.startApproval(TENANT, rejectedDoc.id, {
        steps: [{ approverId: "lead-1" }, { approverId: "director-1" }],
    });
    s.documents.decide(
        TENANT,
        rejectedFlow.id,
        { decision: "approved" },
        { actorId: "lead-1" },
    );
    s.documents.decide(
        TENANT,
        rejectedFlow.id,
        { decision: "rejected" },
        { actorId: "director-1" },
    );
    assert.equal(
        s.documents.getDocument(TENANT, rejectedDoc.id).status,
        "rejected",
    );

    const approvedDoc = s.documents.createDocument(TENANT, {
        title: "PO-0002 approval",
        documentType: "purchase-order-approval",
        sourceType: "purchase-order",
        sourceId: "PO-0002",
        content: "Approve PO-0002",
    });
    const approvedFlow = s.documents.startApproval(TENANT, approvedDoc.id, {
        steps: [{ approverId: "lead-1" }, { approverId: "director-1" }],
    });
    s.documents.decide(
        TENANT,
        approvedFlow.id,
        { decision: "approved" },
        { actorId: "lead-1" },
    );
    s.documents.decide(
        TENANT,
        approvedFlow.id,
        { decision: "approved" },
        { actorId: "director-1" },
    );
    assert.equal(
        s.documents.getDocument(TENANT, approvedDoc.id).status,
        "approved",
    );
    assert.equal(s.documents.listSignatures(TENANT, approvedDoc.id).length, 1);

    // The outbox recorded the two decisions in flow order.
    const decisionTypes = s.outbox
        .list(TENANT)
        .map((record) => record.envelope.type)
        .filter((type) => type.startsWith("dms."));
    assert.deepEqual(decisionTypes, [
        "dms.approval-rejected",
        "dms.approval-approved",
    ]);

    // ── 6. Multi-company: register two subsidiaries, consolidate books ──
    const parent = s.companies.registerCompany(TENANT, {
        code: "MER-HQ",
        name: "MER Holdings",
    });
    s.companies.registerCompany(TENANT, {
        code: "MER-HCM",
        name: "MER Ho Chi Minh",
        parentCompanyId: parent.id,
    });
    s.companies.registerCompany(TENANT, {
        code: "MER-HN",
        name: "MER Ha Noi",
        parentCompanyId: parent.id,
    });
    assert.equal(s.companies.listSubsidiaries(TENANT, parent.id).length, 2);

    // The second org keeps its own books in the same accounting service.
    s.accounting.postEntry(TENANT_OTHER, {
        memo: "Owner capital",
        lines: [
            { accountCode: "111", debit: 5_000_000, credit: 0 },
            { accountCode: "411", debit: 0, credit: 5_000_000 },
        ],
    });

    const report2 = s.companies.consolidate([TENANT, TENANT_OTHER]);
    assert.equal(report2.balanced, true);
    // TENANT carries the payroll journal (26,300,000 a side); TENANT_OTHER 5,000,000.
    assert.equal(report2.totalDebit, 31_300_000);
    assert.equal(report2.totalCredit, 31_300_000);
    assert.equal(
        report2.rows.find((row) => row.accountCode === "642")?.totalDebit,
        26_300_000,
    );
    assert.equal(
        report2.rows.find((row) => row.accountCode === "334")?.totalCredit,
        19_260_000,
    );
    assert.equal(
        report2.rows.find((row) => row.accountCode === "111")?.totalDebit,
        5_000_000,
    );

    // Nothing leaks to the other tenant's module data.
    assert.equal(s.hrm.listEmployees(TENANT_OTHER).total, 0);
    assert.equal(s.documents.listDocuments(TENANT_OTHER).total, 0);
    assert.equal(s.projects.listProjects(TENANT_OTHER).total, 0);
});
