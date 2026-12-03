import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { PerformanceService } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance.service";
import { InMemoryPerformanceStore } from "../../packages/backend-modules/src/groups/people/modules/performance/application/performance-store";
import { ratingFor } from "../../packages/backend-modules/src/groups/people/modules/performance/domain/performance";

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
    const performance = new PerformanceService(new InMemoryPerformanceStore(), {
        audit,
        outbox,
        hrm,
    });
    const employee = hrm.createEmployee(TENANT_A, {
        code: "NV-001",
        fullName: "Nguyen Van A",
    });
    return { audit, outbox, accounting, hrm, performance, employee };
}

test("performance: weighted goals 70% / manager 30% blend into the rating band", () => {
    const s = makeStack();
    const cycle = s.performance.createCycle(TENANT_A, {
        name: "Q4 2026 review",
        period: "2026-Q4",
    });
    s.performance.openCycle(TENANT_A, cycle.id);
    const goalA = s.performance.addGoal(TENANT_A, {
        cycleId: cycle.id,
        employeeId: s.employee.id,
        title: "Ship batch-3 modules",
        weight: 2,
    });
    const goalB = s.performance.addGoal(TENANT_A, {
        cycleId: cycle.id,
        employeeId: s.employee.id,
        title: "Mentor two juniors",
        weight: 1,
    });

    const review = s.performance.createReview(TENANT_A, {
        cycleId: cycle.id,
        employeeId: s.employee.id,
        reviewerId: "manager-1",
    });
    throwsCode(
        () =>
            s.performance.createReview(TENANT_A, {
                cycleId: cycle.id,
                employeeId: s.employee.id,
            }),
        "REVIEW_ALREADY_EXISTS",
    );

    // The self-assessment is recorded but never counts into the final score.
    s.performance.submitSelfAssessment(TENANT_A, review.id, { score: 100 });
    s.performance.submitManagerReview(TENANT_A, review.id, {
        goalScores: [
            { goalId: goalA.id, score: 90 },
            { goalId: goalB.id, score: 60 },
        ],
        score: 80,
    });

    const completed = s.performance.completeReview(TENANT_A, review.id);
    // Goal score = (90*2 + 60*1) / 3 = 80; final = 80*0.7 + 80*0.3 = 80.
    assert.equal(completed.finalScore, 80);
    assert.equal(completed.rating, "good");
    assert.equal(completed.status, "completed");
    assert.equal(
        s.outbox.list(TENANT_A, { type: "perf.review-completed" }).length,
        1,
    );

    // A completed review is a frozen historical record.
    throwsCode(
        () => s.performance.completeReview(TENANT_A, review.id),
        "REVIEW_ALREADY_COMPLETED",
    );
    const history = s.performance.getEmployeeHistory(TENANT_A, s.employee.id);
    assert.equal(history.length, 1);
    assert.equal(history[0]!.id, review.id);
});

test("performance: manager score alone completes a review; unknown employees are rejected", () => {
    const s = makeStack();
    const cycle = s.performance.createCycle(TENANT_A, {
        name: "Annual 2026",
        period: "2026",
    });
    throwsCode(
        () =>
            s.performance.createReview(TENANT_A, {
                cycleId: cycle.id,
                employeeId: "no-such-employee",
            }),
        "EMPLOYEE_NOT_FOUND",
    );
    const review = s.performance.createReview(TENANT_A, {
        cycleId: cycle.id,
        employeeId: s.employee.id,
    });
    throwsCode(
        () => s.performance.completeReview(TENANT_A, review.id),
        "REVIEW_NOT_SCORED",
    );
    s.performance.submitManagerReview(TENANT_A, review.id, { score: 92 });
    const completed = s.performance.completeReview(TENANT_A, review.id);
    assert.equal(completed.finalScore, 92);
    assert.equal(completed.rating, "outstanding");
});

test("performance: rating bands follow the configured thresholds and tenants are isolated", () => {
    assert.equal(ratingFor(90), "outstanding");
    assert.equal(ratingFor(75), "good");
    assert.equal(ratingFor(60), "meets");
    assert.equal(ratingFor(59.9), "needs-improvement");
    const s = makeStack();
    assert.equal(s.performance.listCycles(TENANT_B).length, 0);
    const cycle = s.performance.createCycle(TENANT_A, {
        name: "Q4 2026 review",
        period: "2026-Q4",
    });
    throwsCode(
        () => s.performance.getCycle(TENANT_B, cycle.id),
        "REVIEW_CYCLE_NOT_FOUND",
    );
});
