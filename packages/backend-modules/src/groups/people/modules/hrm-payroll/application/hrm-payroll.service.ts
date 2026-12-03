import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AccountingService } from "../../../finance/modules/accounting/public";
import type { JournalLine } from "../../../finance/modules/accounting/public";
import {
    DEFAULT_PAYROLL_CONFIG,
    computePayslip,
    inclusiveDays,
    isDateString,
} from "../domain/hrm-payroll";
import type {
    AttendanceRecord,
    ContractType,
    Department,
    Employee,
    EmployeeStatus,
    EmploymentContract,
    LeaveRequest,
    LeaveType,
    PayrollConfig,
    PayrollRun,
    PayrollTotals,
    Payslip,
    Position,
} from "../domain/hrm-payroll";
import type { HrmPayrollStore } from "./hrm-payroll-store";

export interface HrmPayrollServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    /** Payroll journals are posted through the accounting ledger. */
    accounting: AccountingService;
    /** Overrides for the reduced payroll model (rates, deduction, days). */
    config?: PayrollConfig;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

/** Per-employee overrides accepted when a payroll run is created. */
export interface PayrollAdjustment {
    employeeId: string;
    overtimeHours?: number;
    otherDeductions?: number;
}

const SALARY_EXPENSE_ACCOUNT = "642";
const PAYROLL_PAYABLE_ACCOUNT = "334";
const OTHER_PAYABLES_ACCOUNT = "338";
const PIT_PAYABLE_ACCOUNT = "3335";
const CASH_ACCOUNT = "111";
const STANDARD_DAY_MINUTES = 480;

function normalizeTenant(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

function assertMoney(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

function assertPeriod(value: unknown): string {
    const period = assertNonEmptyString(value, "period");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
        throw new ApiError(
            "INVALID_PERIOD",
            "period must be formatted YYYY-MM",
            400,
        );
    }
    return period;
}

function assertDate(value: unknown, field: string): string {
    const date = assertNonEmptyString(value, field);
    if (!isDateString(date)) {
        throw new ApiError(
            "INVALID_DATE",
            `${field} must be formatted YYYY-MM-DD`,
            400,
        );
    }
    return date;
}

const emptyTotals = (): PayrollTotals => ({
    employeeCount: 0,
    grossTotal: 0,
    employeeInsuranceTotal: 0,
    employerInsuranceTotal: 0,
    incomeTaxTotal: 0,
    otherDeductionsTotal: 0,
    netTotal: 0,
});

/**
 * HRM & payroll application service (HRM). Owns the people master data
 * (departments, positions, employees, contracts), attendance and leave,
 * and the monthly payroll run. Posting a run is the integration point
 * with accounting: the cost lands in the ledger as Dr 642 salary
 * expense (gross + employer insurance) against Cr 334 net payables,
 * Cr 338 insurance payable and Cr 3335 PIT payable; paying the run
 * settles Dr 334 / Cr 111. The chart's payroll accounts (334/338/3335)
 * are ensured per tenant through the accounting module's own
 * createAccount mechanism, exactly like finance ensured account 133 —
 * the accounting module itself is never modified.
 */
export class HrmPayrollService {
    private readonly config: PayrollConfig;

    constructor(
        private readonly store: HrmPayrollStore,
        private readonly deps: HrmPayrollServiceDeps,
    ) {
        this.config = deps.config ?? DEFAULT_PAYROLL_CONFIG;
    }

    // ── Departments & positions ─────────────────────────────────────────

    createDepartment(
        tenantId: string,
        input: { code: string; name: string; parentId?: string },
        options: CallOptions = {},
    ): Department {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        if (this.store.findDepartmentByCode(tenantId, code)) {
            throw new ApiError(
                "DEPARTMENT_CODE_TAKEN",
                `Department code already exists: ${code}`,
                409,
            );
        }
        if (input.parentId) this.getDepartment(tenantId, input.parentId);
        const now = Date.now();
        const department: Department = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            code,
            name: assertNonEmptyString(input.name, "name"),
            parentId: input.parentId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertDepartment(department);
        this.audit(
            options,
            department.tenantId,
            "hrm.department-created",
            "department",
            department.id,
            {
                code: department.code,
                name: department.name,
            },
        );
        return department;
    }

    getDepartment(tenantId: string, departmentId: string): Department {
        const department = this.store.findDepartment(tenantId, departmentId);
        if (!department)
            throw new ApiError(
                "DEPARTMENT_NOT_FOUND",
                "Department not found",
                404,
            );
        return department;
    }

    listDepartments(tenantId: string): Department[] {
        return this.store
            .listDepartments(tenantId)
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    updateDepartment(
        tenantId: string,
        departmentId: string,
        patch: { name?: string; parentId?: string },
    ): Department {
        const department = this.getDepartment(tenantId, departmentId);
        if (patch.parentId) this.getDepartment(tenantId, patch.parentId);
        const updated: Department = {
            ...department,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : department.name,
            parentId: patch.parentId ?? department.parentId,
            updatedAt: Date.now(),
        };
        this.store.updateDepartment(updated);
        return updated;
    }

    createPosition(
        tenantId: string,
        input: { code: string; title: string; departmentId?: string },
        options: CallOptions = {},
    ): Position {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        if (this.store.findPositionByCode(tenantId, code)) {
            throw new ApiError(
                "POSITION_CODE_TAKEN",
                `Position code already exists: ${code}`,
                409,
            );
        }
        if (input.departmentId)
            this.getDepartment(tenantId, input.departmentId);
        const now = Date.now();
        const position: Position = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            code,
            title: assertNonEmptyString(input.title, "title"),
            departmentId: input.departmentId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertPosition(position);
        this.audit(
            options,
            position.tenantId,
            "hrm.position-created",
            "position",
            position.id,
            {
                code: position.code,
                title: position.title,
            },
        );
        return position;
    }

    getPosition(tenantId: string, positionId: string): Position {
        const position = this.store.findPosition(tenantId, positionId);
        if (!position)
            throw new ApiError("POSITION_NOT_FOUND", "Position not found", 404);
        return position;
    }

    listPositions(
        tenantId: string,
        filter: { departmentId?: string } = {},
    ): Position[] {
        return this.store
            .listPositions(tenantId)
            .filter(
                (position) =>
                    filter.departmentId === undefined ||
                    position.departmentId === filter.departmentId,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    // ── Employees ───────────────────────────────────────────────────────

    createEmployee(
        tenantId: string,
        input: {
            code: string;
            fullName: string;
            email?: string;
            phone?: string;
            userId?: string;
            departmentId?: string;
            positionId?: string;
            hiredAt?: number;
        },
        options: CallOptions = {},
    ): Employee {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        if (this.store.findEmployeeByCode(tenantId, code)) {
            throw new ApiError(
                "EMPLOYEE_CODE_TAKEN",
                `Employee code already exists: ${code}`,
                409,
            );
        }
        if (input.departmentId)
            this.getDepartment(tenantId, input.departmentId);
        if (input.positionId) this.getPosition(tenantId, input.positionId);
        const now = Date.now();
        const employee: Employee = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            code,
            fullName: assertNonEmptyString(input.fullName, "fullName"),
            email: input.email,
            phone: input.phone,
            userId: input.userId,
            departmentId: input.departmentId,
            positionId: input.positionId,
            status: "active",
            hiredAt: input.hiredAt ?? now,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertEmployee(employee);
        const correlationId = options.correlationId ?? createCorrelationId();
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: employee.tenantId,
                actorId: options.actorId ?? "system",
                action: "hrm.employee-created",
                objectType: "employee",
                objectId: employee.id,
                correlationId,
                after: { code: employee.code, fullName: employee.fullName },
            });
            this.deps.outbox?.append({
                eventId: `hrm.employee-created:${employee.id}`,
                type: "hrm.employee-created",
                tenantId: employee.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    employeeId: employee.id,
                    employeeCode: employee.code,
                    departmentId: employee.departmentId,
                    userId: employee.userId,
                },
            });
        }
        return employee;
    }

    getEmployee(tenantId: string, employeeId: string): Employee {
        const employee = this.store.findEmployee(tenantId, employeeId);
        if (!employee)
            throw new ApiError("EMPLOYEE_NOT_FOUND", "Employee not found", 404);
        return employee;
    }

    listEmployees(
        tenantId: string,
        filter: {
            departmentId?: string;
            status?: EmployeeStatus;
            search?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Employee> {
        const query = parsePageQuery(pageInput ?? {});
        const search = filter.search?.trim().toLowerCase();
        const matched = this.store
            .listEmployees(tenantId)
            .filter((employee) => {
                if (
                    filter.departmentId !== undefined &&
                    employee.departmentId !== filter.departmentId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    employee.status !== filter.status
                )
                    return false;
                if (search !== undefined && search.length > 0) {
                    const haystack =
                        `${employee.code} ${employee.fullName} ${employee.email ?? ""}`.toLowerCase();
                    if (!haystack.includes(search)) return false;
                }
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    updateEmployee(
        tenantId: string,
        employeeId: string,
        patch: {
            fullName?: string;
            email?: string;
            phone?: string;
            userId?: string;
            departmentId?: string;
            positionId?: string;
            status?: EmployeeStatus;
        },
    ): Employee {
        const employee = this.getEmployee(tenantId, employeeId);
        if (patch.departmentId)
            this.getDepartment(tenantId, patch.departmentId);
        if (patch.positionId) this.getPosition(tenantId, patch.positionId);
        const updated: Employee = {
            ...employee,
            fullName:
                patch.fullName !== undefined
                    ? assertNonEmptyString(patch.fullName, "fullName")
                    : employee.fullName,
            email: patch.email ?? employee.email,
            phone: patch.phone ?? employee.phone,
            userId: patch.userId ?? employee.userId,
            departmentId: patch.departmentId ?? employee.departmentId,
            positionId: patch.positionId ?? employee.positionId,
            status: patch.status ?? employee.status,
            updatedAt: Date.now(),
        };
        this.store.updateEmployee(updated);
        return updated;
    }

    // ── Contracts ───────────────────────────────────────────────────────

    createContract(
        tenantId: string,
        input: {
            employeeId: string;
            type: ContractType;
            baseSalary: number;
            allowances?: number;
            overtimeRatePerHour?: number;
            startDate?: number;
            endDate?: number;
        },
        options: CallOptions = {},
    ): EmploymentContract {
        const employee = this.getEmployee(tenantId, input.employeeId);
        if (employee.status !== "active") {
            throw new ApiError(
                "EMPLOYEE_NOT_ACTIVE",
                "Contracts can only be created for active employees",
                409,
            );
        }
        if (this.getActiveContract(tenantId, employee.id)) {
            throw new ApiError(
                "CONTRACT_ALREADY_ACTIVE",
                "Employee already has an active contract",
                409,
                {
                    employeeId: employee.id,
                },
            );
        }
        const now = Date.now();
        const contract: EmploymentContract = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            employeeId: employee.id,
            type: input.type,
            baseSalary: assertMoney(input.baseSalary, "baseSalary"),
            allowances:
                input.allowances !== undefined
                    ? assertMoney(input.allowances, "allowances")
                    : 0,
            overtimeRatePerHour:
                input.overtimeRatePerHour !== undefined
                    ? assertMoney(
                          input.overtimeRatePerHour,
                          "overtimeRatePerHour",
                      )
                    : undefined,
            startDate: input.startDate ?? now,
            endDate: input.endDate,
            status: "active",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertContract(contract);
        this.audit(
            options,
            contract.tenantId,
            "hrm.contract-created",
            "employment-contract",
            contract.id,
            {
                employeeId: contract.employeeId,
                baseSalary: contract.baseSalary,
            },
        );
        return contract;
    }

    getContract(tenantId: string, contractId: string): EmploymentContract {
        const contract = this.store.findContract(tenantId, contractId);
        if (!contract)
            throw new ApiError(
                "CONTRACT_NOT_FOUND",
                "Employment contract not found",
                404,
            );
        return contract;
    }

    getActiveContract(
        tenantId: string,
        employeeId: string,
    ): EmploymentContract | undefined {
        return this.store
            .listContracts(tenantId)
            .find(
                (contract) =>
                    contract.employeeId === employeeId &&
                    contract.status === "active",
            );
    }

    listContracts(
        tenantId: string,
        filter: { employeeId?: string } = {},
    ): EmploymentContract[] {
        return this.store
            .listContracts(tenantId)
            .filter(
                (contract) =>
                    filter.employeeId === undefined ||
                    contract.employeeId === filter.employeeId,
            )
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    endContract(
        tenantId: string,
        contractId: string,
        options: CallOptions = {},
    ): EmploymentContract {
        const contract = this.getContract(tenantId, contractId);
        if (contract.status !== "active") {
            throw new ApiError(
                "CONTRACT_NOT_ACTIVE",
                "Only an active contract can be ended",
                409,
            );
        }
        const updated: EmploymentContract = {
            ...contract,
            status: "ended",
            endDate: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateContract(updated);
        this.audit(
            options,
            updated.tenantId,
            "hrm.contract-ended",
            "employment-contract",
            updated.id,
            {
                employeeId: updated.employeeId,
            },
        );
        return updated;
    }

    // ── Attendance ──────────────────────────────────────────────────────

    checkIn(
        tenantId: string,
        input: { employeeId: string; date: string; at?: number },
        options: CallOptions = {},
    ): AttendanceRecord {
        const employee = this.getEmployee(tenantId, input.employeeId);
        const date = assertDate(input.date, "date");
        const existing = this.store.findAttendance(tenantId, employee.id, date);
        if (existing?.checkInAt !== undefined) {
            throw new ApiError(
                "ATTENDANCE_ALREADY_CHECKED_IN",
                "Employee already checked in for this date",
                409,
                { date },
            );
        }
        const now = Date.now();
        const record: AttendanceRecord = existing ?? {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            employeeId: employee.id,
            date,
            workedMinutes: 0,
            createdAt: now,
            updatedAt: now,
        };
        const updated: AttendanceRecord = {
            ...record,
            checkInAt: input.at ?? now,
            updatedAt: now,
        };
        if (existing) this.store.updateAttendance(updated);
        else this.store.insertAttendance(updated);
        return updated;
    }

    checkOut(
        tenantId: string,
        input: { employeeId: string; date: string; at?: number },
        options: CallOptions = {},
    ): AttendanceRecord {
        const employee = this.getEmployee(tenantId, input.employeeId);
        const date = assertDate(input.date, "date");
        const existing = this.store.findAttendance(tenantId, employee.id, date);
        if (!existing || existing.checkInAt === undefined) {
            throw new ApiError(
                "ATTENDANCE_NOT_CHECKED_IN",
                "Employee has not checked in for this date",
                409,
                { date },
            );
        }
        if (existing.checkOutAt !== undefined) {
            throw new ApiError(
                "ATTENDANCE_ALREADY_CHECKED_OUT",
                "Employee already checked out for this date",
                409,
                { date },
            );
        }
        const at = input.at ?? Date.now();
        if (at < existing.checkInAt) {
            throw new ApiError(
                "INVALID_CHECKOUT_TIME",
                "Check-out time precedes check-in time",
                400,
            );
        }
        const updated: AttendanceRecord = {
            ...existing,
            checkOutAt: at,
            workedMinutes: Math.floor((at - existing.checkInAt) / 60_000),
            updatedAt: Date.now(),
        };
        this.store.updateAttendance(updated);
        return updated;
    }

    listAttendance(
        tenantId: string,
        filter: { employeeId?: string; from?: string; to?: string } = {},
    ): AttendanceRecord[] {
        return this.store
            .listAttendance(tenantId)
            .filter((record) => {
                if (
                    filter.employeeId !== undefined &&
                    record.employeeId !== filter.employeeId
                )
                    return false;
                if (filter.from !== undefined && record.date < filter.from)
                    return false;
                if (filter.to !== undefined && record.date > filter.to)
                    return false;
                return true;
            })
            .sort((a, b) =>
                a.date < b.date
                    ? -1
                    : a.date > b.date
                      ? 1
                      : a.createdAt - b.createdAt,
            );
    }

    // ── Leave ───────────────────────────────────────────────────────────

    requestLeave(
        tenantId: string,
        input: {
            employeeId: string;
            type: LeaveType;
            paid?: boolean;
            startDate: string;
            endDate: string;
            reason?: string;
        },
        options: CallOptions = {},
    ): LeaveRequest {
        const employee = this.getEmployee(tenantId, input.employeeId);
        const startDate = assertDate(input.startDate, "startDate");
        const endDate = assertDate(input.endDate, "endDate");
        const days = inclusiveDays(startDate, endDate);
        if (days <= 0) {
            throw new ApiError(
                "INVALID_LEAVE_RANGE",
                "endDate must not precede startDate",
                400,
            );
        }
        const now = Date.now();
        const request: LeaveRequest = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            employeeId: employee.id,
            type: input.type,
            paid: input.paid ?? input.type !== "unpaid",
            startDate,
            endDate,
            days,
            reason: input.reason,
            status: "draft",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertLeaveRequest(request);
        this.audit(
            options,
            request.tenantId,
            "hrm.leave-requested",
            "leave-request",
            request.id,
            {
                employeeId: request.employeeId,
                days: request.days,
                paid: request.paid,
            },
        );
        return request;
    }

    getLeaveRequest(tenantId: string, leaveId: string): LeaveRequest {
        const request = this.store.findLeaveRequest(tenantId, leaveId);
        if (!request)
            throw new ApiError(
                "LEAVE_REQUEST_NOT_FOUND",
                "Leave request not found",
                404,
            );
        return request;
    }

    decideLeave(
        tenantId: string,
        leaveId: string,
        input: { decision: "approved" | "rejected" },
        options: CallOptions = {},
    ): LeaveRequest {
        const request = this.getLeaveRequest(tenantId, leaveId);
        if (request.status !== "draft") {
            throw new ApiError(
                "LEAVE_ALREADY_DECIDED",
                `Leave request was already decided: ${request.status}`,
                409,
            );
        }
        const updated: LeaveRequest = {
            ...request,
            status: input.decision,
            decidedBy: options.actorId,
            decidedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateLeaveRequest(updated);
        this.audit(
            options,
            updated.tenantId,
            `hrm.leave-${input.decision}`,
            "leave-request",
            updated.id,
            {
                employeeId: updated.employeeId,
                days: updated.days,
            },
        );
        return updated;
    }

    listLeaveRequests(
        tenantId: string,
        filter: { employeeId?: string; status?: LeaveRequest["status"] } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<LeaveRequest> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listLeaveRequests(tenantId)
            .filter((request) => {
                if (
                    filter.employeeId !== undefined &&
                    request.employeeId !== filter.employeeId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    request.status !== filter.status
                )
                    return false;
                return true;
            })
            .sort((a, b) => b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    // ── Payroll runs ────────────────────────────────────────────────────

    /**
     * Builds a draft payroll run for one period: one payslip per active
     * employee holding an active contract. Approved leave starting inside
     * the period month counts its days (paid leave keeps salary, unpaid
     * leave deducts). Overtime comes from attendance beyond the standard
     * 8h day unless an explicit per-employee adjustment overrides it.
     * Re-running the same period is rejected — a period has exactly one
     * run, which keeps posting idempotent by construction.
     */
    createPayrollRun(
        tenantId: string,
        input: {
            period: string;
            workingDays?: number;
            adjustments?: PayrollAdjustment[];
        },
        options: CallOptions = {},
    ): PayrollRun {
        const period = assertPeriod(input.period);
        if (this.store.findPayrollRunByPeriod(tenantId, period)) {
            throw new ApiError(
                "PAYROLL_RUN_EXISTS",
                `A payroll run already exists for period ${period}`,
                409,
                { period },
            );
        }
        const workingDays =
            input.workingDays ?? this.config.standardWorkingDays;
        if (!Number.isInteger(workingDays) || workingDays <= 0) {
            throw new ApiError(
                "INVALID_WORKING_DAYS",
                "workingDays must be a positive integer",
                400,
            );
        }
        const adjustments = new Map(
            (input.adjustments ?? []).map((entry) => [entry.employeeId, entry]),
        );
        const runId = randomUUID();
        const payslips: Payslip[] = [];
        const totals = emptyTotals();
        for (const employee of this.store.listEmployees(tenantId)) {
            if (employee.status !== "active") continue;
            const contract = this.getActiveContract(tenantId, employee.id);
            if (!contract) continue;
            let paidLeaveDays = 0;
            let unpaidLeaveDays = 0;
            for (const leave of this.store.listLeaveRequests(tenantId)) {
                if (
                    leave.employeeId !== employee.id ||
                    leave.status !== "approved"
                )
                    continue;
                if (!leave.startDate.startsWith(period)) continue;
                if (leave.paid) paidLeaveDays += leave.days;
                else unpaidLeaveDays += leave.days;
            }
            const adjustment = adjustments.get(employee.id);
            const overtimeHours =
                adjustment?.overtimeHours ??
                this.attendanceOvertimeHours(tenantId, employee.id, period);
            const overtimeRatePerHour =
                contract.overtimeRatePerHour ??
                Math.round((contract.baseSalary / (workingDays * 8)) * 1.5);
            const computation = computePayslip({
                baseSalary: contract.baseSalary,
                allowances: contract.allowances,
                workingDays,
                paidLeaveDays,
                unpaidLeaveDays,
                overtimeHours,
                overtimeRatePerHour,
                otherDeductions: adjustment?.otherDeductions ?? 0,
                config: this.config,
            });
            payslips.push({
                id: randomUUID(),
                tenantId: normalizeTenant(tenantId),
                runId,
                employeeId: employee.id,
                period,
                createdAt: Date.now(),
                ...computation,
            });
            totals.employeeCount += 1;
            totals.grossTotal += computation.grossPay;
            totals.employeeInsuranceTotal += computation.employeeInsuranceTotal;
            totals.employerInsuranceTotal += computation.employerInsuranceTotal;
            totals.incomeTaxTotal += computation.incomeTax;
            totals.otherDeductionsTotal += computation.otherDeductions;
            totals.netTotal += computation.netPay;
        }
        const now = Date.now();
        const run: PayrollRun = {
            id: runId,
            tenantId: normalizeTenant(tenantId),
            period,
            status: "draft",
            workingDays,
            payslips,
            totals,
            createdBy: options.actorId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertPayrollRun(run);
        this.audit(
            options,
            run.tenantId,
            "hrm.payroll-run-created",
            "payroll-run",
            run.id,
            {
                period: run.period,
                employeeCount: totals.employeeCount,
                netTotal: totals.netTotal,
            },
        );
        return run;
    }

    getPayrollRun(tenantId: string, runId: string): PayrollRun {
        const run = this.store.findPayrollRun(tenantId, runId);
        if (!run)
            throw new ApiError(
                "PAYROLL_RUN_NOT_FOUND",
                "Payroll run not found",
                404,
            );
        return run;
    }

    listPayrollRuns(tenantId: string): PayrollRun[] {
        return this.store
            .listPayrollRuns(tenantId)
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    listPayslips(tenantId: string, runId: string): Payslip[] {
        return this.getPayrollRun(tenantId, runId).payslips;
    }

    /**
     * Posts a draft run to the ledger. Safe to retry: an already-posted
     * run returns unchanged (no-op), and the accounting posting itself is
     * idempotent by (referenceType 'payroll-run', run id), so even a
     * re-dispatched `hrm.payroll-posted` event can never double-book.
     */
    postPayrollRun(
        tenantId: string,
        runId: string,
        options: CallOptions = {},
    ): PayrollRun {
        const run = this.getPayrollRun(tenantId, runId);
        if (run.status === "paid") {
            throw new ApiError(
                "PAYROLL_RUN_ALREADY_PAID",
                "Payroll run was already paid",
                409,
            );
        }
        if (run.status === "posted") return run;
        const correlationId = options.correlationId ?? createCorrelationId();
        const accounting = this.deps.accounting;
        this.ensureAccount(
            tenantId,
            PAYROLL_PAYABLE_ACCOUNT,
            "Payroll payable",
            "liability",
            "credit",
        );
        const insurancePayable =
            run.totals.employeeInsuranceTotal +
            run.totals.employerInsuranceTotal;
        // Fallback (the finance/133 pattern): if a dedicated payable account
        // cannot be ensured on the tenant chart, its amount folds into the
        // payroll payable 334 so the entry always balances on real accounts.
        let payrollPayableCredit = run.totals.netTotal;
        const extraLines: JournalLine[] = [];
        if (insurancePayable > 0) {
            if (
                this.ensureAccount(
                    tenantId,
                    OTHER_PAYABLES_ACCOUNT,
                    "Other payables (insurance)",
                    "liability",
                    "credit",
                )
            ) {
                extraLines.push({
                    accountCode: OTHER_PAYABLES_ACCOUNT,
                    debit: 0,
                    credit: insurancePayable,
                });
            } else {
                payrollPayableCredit += insurancePayable;
            }
        }
        if (run.totals.incomeTaxTotal > 0) {
            if (
                this.ensureAccount(
                    tenantId,
                    PIT_PAYABLE_ACCOUNT,
                    "Personal income tax payable",
                    "liability",
                    "credit",
                )
            ) {
                extraLines.push({
                    accountCode: PIT_PAYABLE_ACCOUNT,
                    debit: 0,
                    credit: run.totals.incomeTaxTotal,
                });
            } else {
                payrollPayableCredit += run.totals.incomeTaxTotal;
            }
        }
        const lines: JournalLine[] = [
            {
                accountCode: SALARY_EXPENSE_ACCOUNT,
                debit:
                    run.totals.grossTotal + run.totals.employerInsuranceTotal,
                credit: 0,
            },
            {
                accountCode: PAYROLL_PAYABLE_ACCOUNT,
                debit: 0,
                credit: payrollPayableCredit,
            },
            ...extraLines,
        ];
        const entry = accounting.postEntry(
            tenantId,
            {
                memo: `Payroll ${run.period}`,
                lines,
                referenceType: "payroll-run",
                referenceId: run.id,
            },
            { actorId: options.actorId, correlationId, emitSideEffects: false },
        );
        const updated: PayrollRun = {
            ...run,
            status: "posted",
            journalEntryId: entry.id,
            postedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updatePayrollRun(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "hrm.payroll-posted",
                objectType: "payroll-run",
                objectId: updated.id,
                correlationId,
                after: {
                    period: updated.period,
                    netTotal: updated.totals.netTotal,
                    journalEntryId: entry.id,
                },
            });
            this.deps.outbox?.append({
                eventId: `hrm.payroll-posted:${updated.id}`,
                type: "hrm.payroll-posted",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    payrollRunId: updated.id,
                    period: updated.period,
                    employeeCount: updated.totals.employeeCount,
                    grossTotal: updated.totals.grossTotal,
                    employeeInsuranceTotal:
                        updated.totals.employeeInsuranceTotal,
                    employerInsuranceTotal:
                        updated.totals.employerInsuranceTotal,
                    personalIncomeTaxTotal: updated.totals.incomeTaxTotal,
                    netTotal: updated.totals.netTotal,
                    journalEntryId: entry.id,
                },
            });
        }
        return updated;
    }

    /** Settles a posted run: Dr 334 payroll payable / Cr 111 cash. */
    payPayrollRun(
        tenantId: string,
        runId: string,
        options: CallOptions = {},
    ): PayrollRun {
        const run = this.getPayrollRun(tenantId, runId);
        if (run.status === "paid") return run;
        if (run.status !== "posted") {
            throw new ApiError(
                "PAYROLL_RUN_NOT_POSTED",
                "Only a posted payroll run can be paid",
                409,
                {
                    status: run.status,
                },
            );
        }
        const correlationId = options.correlationId ?? createCorrelationId();
        const entry = this.deps.accounting.postEntry(
            tenantId,
            {
                memo: `Payroll payment ${run.period}`,
                lines: [
                    {
                        accountCode: PAYROLL_PAYABLE_ACCOUNT,
                        debit: run.totals.netTotal,
                        credit: 0,
                    },
                    {
                        accountCode: CASH_ACCOUNT,
                        debit: 0,
                        credit: run.totals.netTotal,
                    },
                ],
                referenceType: "payroll-payment",
                referenceId: run.id,
            },
            { actorId: options.actorId, correlationId, emitSideEffects: false },
        );
        const updated: PayrollRun = {
            ...run,
            status: "paid",
            paymentJournalEntryId: entry.id,
            paidAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updatePayrollRun(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "hrm.payroll-paid",
                objectType: "payroll-run",
                objectId: updated.id,
                correlationId,
                after: {
                    period: updated.period,
                    netTotal: updated.totals.netTotal,
                    journalEntryId: entry.id,
                },
            });
            this.deps.outbox?.append({
                eventId: `hrm.payroll-paid:${updated.id}`,
                type: "hrm.payroll-paid",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    payrollRunId: updated.id,
                    period: updated.period,
                    netTotal: updated.totals.netTotal,
                    journalEntryId: entry.id,
                },
            });
        }
        return updated;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private attendanceOvertimeHours(
        tenantId: string,
        employeeId: string,
        period: string,
    ): number {
        let minutes = 0;
        for (const record of this.store.listAttendance(tenantId)) {
            if (record.employeeId !== employeeId) continue;
            if (!record.date.startsWith(period)) continue;
            minutes += Math.max(0, record.workedMinutes - STANDARD_DAY_MINUTES);
        }
        return minutes / 60;
    }

    /**
     * Ensures a payroll account exists on the tenant's chart through the
     * accounting module's own extension mechanism (createAccount), the
     * same pattern finance used for account 133. Returns false when the
     * account cannot be made available.
     */
    private ensureAccount(
        tenantId: string,
        code: string,
        name: string,
        type: "asset" | "liability" | "equity" | "revenue" | "expense",
        normalSide: "debit" | "credit",
    ): boolean {
        try {
            this.deps.accounting.getAccount(tenantId, code);
            return true;
        } catch {
            try {
                this.deps.accounting.createAccount(tenantId, {
                    code,
                    name,
                    type,
                    normalSide,
                });
                return true;
            } catch (error) {
                if (
                    error instanceof ApiError &&
                    error.code === "ACCOUNT_CODE_TAKEN"
                )
                    return true;
                return false;
            }
        }
    }

    private audit(
        options: CallOptions,
        tenantId: string,
        action: string,
        objectType: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId,
            actorId: options.actorId ?? "system",
            action,
            objectType,
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
