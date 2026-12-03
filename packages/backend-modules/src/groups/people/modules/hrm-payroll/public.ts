export { HrmPayrollModule } from "./hrm-payroll.module";
export { HrmPayrollService } from "./application/hrm-payroll.service";
export type {
    CallOptions,
    HrmPayrollServiceDeps,
    PayrollAdjustment,
} from "./application/hrm-payroll.service";
export { InMemoryHrmPayrollStore } from "./application/hrm-payroll-store";
export type { HrmPayrollStore } from "./application/hrm-payroll-store";
export {
    DEFAULT_PAYROLL_CONFIG,
    PIT_BRACKETS,
    computePayslip,
    computePersonalIncomeTax,
} from "./domain/hrm-payroll";
export type {
    AttendanceRecord,
    ContractStatus,
    ContractType,
    Department,
    Employee,
    EmployeeStatus,
    EmploymentContract,
    InsuranceRates,
    LeaveRequest,
    LeaveStatus,
    LeaveType,
    PayrollConfig,
    PayrollRun,
    PayrollRunStatus,
    PayrollTotals,
    Payslip,
    PayslipComputation,
    PayslipComputationInput,
    Position,
    TaxBracket,
} from "./domain/hrm-payroll";
export { HRM_PAYROLL_PERMISSION } from "./presentation/http/permission";
