import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import {
    computePersonalIncomeTax,
    computePayslip,
    DEFAULT_PAYROLL_CONFIG,
} from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/domain/hrm-payroll";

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
    return { audit, outbox, accounting, hrm };
}

/** Employee on a 20,000,000 base + 2,000,000 allowances contract. */
function makeEmployee(stack: ReturnType<typeof makeStack>, tenant = TENANT_A) {
    const department = stack.hrm.createDepartment(tenant, {
        code: "ENG",
        name: "Engineering",
    });
    const employee = stack.hrm.createEmployee(tenant, {
        code: "NV-001",
        fullName: "Nguyen Van A",
        departmentId: department.id,
    });
    const contract = stack.hrm.createContract(tenant, {
        employeeId: employee.id,
        type: "indefinite",
        baseSalary: 20_000_000,
        allowances: 2_000_000,
    });
    return { department, employee, contract };
}

test("hrm master data: unique employee code, creation event, tenant isolation", () => {
    const s = makeStack();
    const { employee } = makeEmployee(s);
    assert.equal(employee.status, "active");
    throwsCode(
        () =>
            s.hrm.createEmployee(TENANT_A, {
                code: "NV-001",
                fullName: "Duplicate",
            }),
        "EMPLOYEE_CODE_TAKEN",
    );
    const events = s.outbox.list(TENANT_A, { type: "hrm.employee-created" });
    assert.equal(events.length, 1);
    assert.equal(s.hrm.listEmployees(TENANT_B).total, 0);
    throwsCode(
        () => s.hrm.getEmployee(TENANT_B, employee.id),
        "EMPLOYEE_NOT_FOUND",
    );
});

test("hrm leave: a decided request cannot be decided again", () => {
    const s = makeStack();
    const { employee } = makeEmployee(s);
    const leave = s.hrm.requestLeave(TENANT_A, {
        employeeId: employee.id,
        type: "annual",
        startDate: "2026-11-10",
        endDate: "2026-11-10",
    });
    assert.equal(leave.status, "draft");
    assert.equal(leave.paid, true);
    assert.equal(leave.days, 1);
    const decided = s.hrm.decideLeave(
        TENANT_A,
        leave.id,
        { decision: "approved" },
        { actorId: "manager-1" },
    );
    assert.equal(decided.status, "approved");
    throwsCode(
        () => s.hrm.decideLeave(TENANT_A, leave.id, { decision: "rejected" }),
        "LEAVE_ALREADY_DECIDED",
    );
});

test("hrm payroll: the reduced VN formula produces the documented payslip", () => {
    const s = makeStack();
    const { employee } = makeEmployee(s);
    const leave = s.hrm.requestLeave(TENANT_A, {
        employeeId: employee.id,
        type: "annual",
        startDate: "2026-11-10",
        endDate: "2026-11-10",
    });
    s.hrm.decideLeave(TENANT_A, leave.id, { decision: "approved" });

    const run = s.hrm.createPayrollRun(TENANT_A, { period: "2026-11" });
    assert.equal(run.status, "draft");
    assert.equal(run.totals.employeeCount, 1);
    const slip = run.payslips[0]!;
    assert.equal(
        slip.paidLeaveDays,
        1,
        "the approved paid leave day is counted, not deducted",
    );
    assert.equal(slip.grossPay, 22_000_000);
    // Insurance on the 20,000,000 base: employee 8% + 1.5% + 1%, employer 17.5% + 3% + 1%.
    assert.equal(slip.employeeSocial, 1_600_000);
    assert.equal(slip.employeeHealth, 300_000);
    assert.equal(slip.employeeUnemployment, 200_000);
    assert.equal(slip.employeeInsuranceTotal, 2_100_000);
    assert.equal(slip.employerInsuranceTotal, 4_300_000);
    // Taxable = 22,000,000 - 2,100,000 - 11,000,000 personal deduction.
    assert.equal(slip.taxableIncome, 8_900_000);
    assert.equal(slip.incomeTax, 640_000);
    assert.equal(slip.netPay, 19_260_000);

    // One run per period, by construction.
    throwsCode(
        () => s.hrm.createPayrollRun(TENANT_A, { period: "2026-11" }),
        "PAYROLL_RUN_EXISTS",
    );
});

test("hrm payroll: unpaid leave deducts baseSalary / 26 per day", () => {
    const s = makeStack();
    const employee = s.hrm.createEmployee(TENANT_B, {
        code: "NV-100",
        fullName: "Tran Thi B",
    });
    s.hrm.createContract(TENANT_B, {
        employeeId: employee.id,
        type: "fixed-term",
        baseSalary: 26_000_000,
    });
    const leave = s.hrm.requestLeave(TENANT_B, {
        employeeId: employee.id,
        type: "unpaid",
        startDate: "2026-11-05",
        endDate: "2026-11-05",
    });
    s.hrm.decideLeave(TENANT_B, leave.id, { decision: "approved" });
    const run = s.hrm.createPayrollRun(TENANT_B, { period: "2026-11" });
    const slip = run.payslips[0]!;
    assert.equal(slip.unpaidLeaveDays, 1);
    assert.equal(slip.unpaidLeaveDeduction, 1_000_000);
    assert.equal(slip.grossPay, 25_000_000);
    assert.equal(slip.employeeInsuranceTotal, 2_730_000);
    assert.equal(slip.taxableIncome, 11_270_000);
    assert.equal(slip.incomeTax, 940_500);
    assert.equal(slip.netPay, 21_329_500);
});

test("hrm payroll posting: balanced Dr 642 / Cr 334+338+3335 journal, idempotent repost, payment settles 334", () => {
    const s = makeStack();
    makeEmployee(s);
    const run = s.hrm.createPayrollRun(TENANT_A, { period: "2026-11" });

    const posted = s.hrm.postPayrollRun(TENANT_A, run.id);
    assert.equal(posted.status, "posted");
    assert.ok(posted.journalEntryId);
    const entries = s.accounting.listEntries(TENANT_A, {
        referenceType: "payroll-run",
        referenceId: run.id,
    });
    assert.equal(entries.total, 1);
    const lines = entries.items[0]!.lines;
    assert.equal(
        lines.find((line) => line.accountCode === "642")?.debit,
        26_300_000,
        "gross + employer insurance",
    );
    assert.equal(
        lines.find((line) => line.accountCode === "334")?.credit,
        19_260_000,
        "net payables",
    );
    assert.equal(
        lines.find((line) => line.accountCode === "338")?.credit,
        6_400_000,
        "employee + employer insurance",
    );
    assert.equal(
        lines.find((line) => line.accountCode === "3335")?.credit,
        640_000,
        "PIT payable",
    );
    assert.equal(
        lines.reduce((sum, line) => sum + line.debit, 0),
        lines.reduce((sum, line) => sum + line.credit, 0),
        "payroll journal balances",
    );
    assert.equal(
        s.outbox.list(TENANT_A, { type: "hrm.payroll-posted" }).length,
        1,
    );

    // Posting again is a no-op: same run, same journal, no second entry.
    const reposted = s.hrm.postPayrollRun(TENANT_A, run.id);
    assert.equal(reposted.journalEntryId, posted.journalEntryId);
    assert.equal(
        s.accounting.listEntries(TENANT_A, { referenceType: "payroll-run" })
            .total,
        1,
    );
    assert.equal(
        s.outbox.list(TENANT_A, { type: "hrm.payroll-posted" }).length,
        1,
    );

    const paid = s.hrm.payPayrollRun(TENANT_A, run.id);
    assert.equal(paid.status, "paid");
    const payments = s.accounting.listEntries(TENANT_A, {
        referenceType: "payroll-payment",
        referenceId: run.id,
    });
    assert.equal(payments.total, 1);
    const payLines = payments.items[0]!.lines;
    assert.equal(
        payLines.find((line) => line.accountCode === "334")?.debit,
        19_260_000,
    );
    assert.equal(
        payLines.find((line) => line.accountCode === "111")?.credit,
        19_260_000,
    );

    const trial = s.accounting.getTrialBalance(TENANT_A);
    assert.equal(trial.totalDebit, trial.totalCredit, "ledger stays balanced");
});

test("hrm payroll domain: progressive PIT brackets and the pure payslip function", () => {
    assert.equal(computePersonalIncomeTax(0), 0);
    assert.equal(computePersonalIncomeTax(5_000_000), 250_000);
    assert.equal(computePersonalIncomeTax(8_900_000), 640_000);
    assert.equal(computePersonalIncomeTax(11_270_000), 940_500);
    const slip = computePayslip({
        baseSalary: 20_000_000,
        allowances: 2_000_000,
        workingDays: 26,
        paidLeaveDays: 1,
        unpaidLeaveDays: 0,
        overtimeHours: 0,
        overtimeRatePerHour: 0,
        otherDeductions: 0,
        config: DEFAULT_PAYROLL_CONFIG,
    });
    assert.equal(slip.netPay, 19_260_000);
});
