import {
  merGet,
  merPatch,
  merPost,
  merPut,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// hrm-payroll API surface (frontend Phase 4 — HR group, FE-11 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/people/modules/hrm-payroll/
// domain/hrm-payroll.ts): departments, positions, employees,
// contracts, attendance, leave, and payroll runs whose payslips use
// the documented REDUCED Vietnamese model (insurance on the contract
// base salary, 7-bracket PIT with the 11,000,000 personal deduction —
// not a full tax engine). Also the GAP-20 store organisation model
// and the HR-RECRUIT-01 pipeline: postings carry the org placement a
// hired candidate inherits, and conversion to an employee record is
// idempotent.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export interface Department {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  parentId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Position {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  departmentId?: string;
  createdAt: number;
  updatedAt: number;
}

export type EmployeeStatus = "active" | "terminated";

export interface Employee {
  id: string;
  tenantId: string;
  code: string;
  fullName: string;
  email?: string;
  phone?: string;
  userId?: string;
  departmentId?: string;
  positionId?: string;
  status: EmployeeStatus;
  hiredAt: number;
  createdAt: number;
  updatedAt: number;
}

export type ContractType =
  | "indefinite"
  | "fixed-term"
  | "probation"
  | "seasonal";
export type ContractStatus = "active" | "ended";

export interface EmploymentContract {
  id: string;
  tenantId: string;
  employeeId: string;
  type: ContractType;
  baseSalary: number;
  allowances: number;
  overtimeRatePerHour?: number;
  startDate: number;
  endDate?: number;
  status: ContractStatus;
  createdAt: number;
  updatedAt: number;
}

export interface AttendanceRecord {
  id: string;
  tenantId: string;
  employeeId: string;
  date: string;
  checkInAt?: number;
  checkOutAt?: number;
  workedMinutes: number;
  createdAt: number;
  updatedAt: number;
}

export type LeaveType = "annual" | "sick" | "unpaid" | "other";
export type LeaveStatus = "draft" | "approved" | "rejected" | "cancelled";

export interface LeaveRequest {
  id: string;
  tenantId: string;
  employeeId: string;
  type: LeaveType;
  paid: boolean;
  startDate: string;
  endDate: string;
  days: number;
  reason?: string;
  status: LeaveStatus;
  decidedBy?: string;
  decidedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Payslip {
  id: string;
  tenantId: string;
  runId: string;
  employeeId: string;
  period: string;
  baseSalary: number;
  allowances: number;
  overtimeHours: number;
  overtimePay: number;
  unpaidLeaveDays: number;
  unpaidLeaveDeduction: number;
  paidLeaveDays: number;
  grossPay: number;
  insuranceBase: number;
  employeeSocial: number;
  employeeHealth: number;
  employeeUnemployment: number;
  employeeInsuranceTotal: number;
  employerSocial: number;
  employerHealth: number;
  employerUnemployment: number;
  employerInsuranceTotal: number;
  personalDeduction: number;
  taxableIncome: number;
  incomeTax: number;
  otherDeductions: number;
  netPay: number;
  commission?: number;
  createdAt: number;
}

export interface PayrollTotals {
  employeeCount: number;
  grossTotal: number;
  employeeInsuranceTotal: number;
  employerInsuranceTotal: number;
  incomeTaxTotal: number;
  otherDeductionsTotal: number;
  netTotal: number;
}

export type PayrollRunStatus = "draft" | "posted" | "paid";

export interface PayrollRun {
  id: string;
  tenantId: string;
  period: string;
  status: PayrollRunStatus;
  workingDays: number;
  payslips: Payslip[];
  totals: PayrollTotals;
  journalEntryId?: string;
  paymentJournalEntryId?: string;
  postedAt?: number;
  paidAt?: number;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PayrollAdjustment {
  employeeId: string;
  overtimeHours?: number;
  otherDeductions?: number;
}

export interface ShiftEligibility {
  employeeId: string;
  date: string;
  eligible: boolean;
  reasons: ("employee-not-active" | "no-active-contract" | "on-approved-leave")[];
}

export type StoreOrgModel = "specialist" | "all-in-one";

export interface StoreOrgConfig {
  tenantId: string;
  model: StoreOrgModel;
  updatedAt: number;
  updatedBy?: string;
}

export interface JobPosting {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  departmentId?: string;
  positionId?: string;
  openings: number;
  status: "open" | "closed";
  createdAt: number;
  updatedAt: number;
}

export type CandidateStage =
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "hired"
  | "rejected";

export const CANDIDATE_STAGES: CandidateStage[] = [
  "applied",
  "screening",
  "interview",
  "offer",
  "hired",
  "rejected",
];

export interface CandidateStageChange {
  stage: CandidateStage;
  at: number;
  actorId?: string;
  note?: string;
}

export interface Candidate {
  id: string;
  tenantId: string;
  postingId: string;
  fullName: string;
  email?: string;
  phone?: string;
  stage: CandidateStage;
  stageHistory: CandidateStageChange[];
  rejectionReason?: string;
  employeeId?: string;
  createdAt: number;
  updatedAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/hrm`;

export const hrmOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

async function listOf<T>(path: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const data: any = await merGet<any>(path, { params });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const DEPT_ID = "b1111111-1111-4111-8111-111111111111";
const POS_ID = "b2222222-2222-4222-8222-222222222222";
const EMP_ID = "b3333333-3333-4333-8333-333333333333";
const EMP2_ID = "b4444444-4444-4444-8444-444444444444";
const POSTING_ID = "b7777777-7777-4777-8777-777777777777";

let mockDepartments: Department[] = [
  {
    id: DEPT_ID,
    tenantId: "mock",
    code: "BAN-HANG",
    name: "Phòng Bán hàng",
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
  {
    id: "b1212121-2121-4121-8121-212121212121",
    tenantId: "mock",
    code: "KHO",
    name: "Phòng Kho vận",
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockPositions: Position[] = [
  {
    id: POS_ID,
    tenantId: "mock",
    code: "NVBH",
    title: "Nhân viên bán hàng",
    departmentId: DEPT_ID,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockEmployees: Employee[] = [
  {
    id: EMP_ID,
    tenantId: "mock",
    code: "NV-001",
    fullName: "Nguyễn Thị Mai",
    email: "mai.nguyen@example.vn",
    phone: "0903111222",
    departmentId: DEPT_ID,
    positionId: POS_ID,
    status: "active",
    hiredAt: 1704067200000,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
  {
    id: EMP2_ID,
    tenantId: "mock",
    code: "NV-002",
    fullName: "Trần Văn Hùng",
    email: "hung.tran@example.vn",
    phone: "0903333444",
    departmentId: DEPT_ID,
    positionId: POS_ID,
    status: "active",
    hiredAt: 1714521600000,
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockContracts: EmploymentContract[] = [
  {
    id: "b5555555-5555-4555-8555-555555555555",
    tenantId: "mock",
    employeeId: EMP_ID,
    type: "indefinite",
    baseSalary: 15000000,
    allowances: 2000000,
    startDate: 1704067200000,
    status: "active",
    createdAt: 1732000000000,
    updatedAt: 1732000000000,
  },
];

let mockAttendance: AttendanceRecord[] = [
  {
    id: "b6666666-6666-4666-8666-666666666666",
    tenantId: "mock",
    employeeId: EMP_ID,
    date: "2026-12-07",
    checkInAt: 1733558400000,
    checkOutAt: 1733587200000,
    workedMinutes: 480,
    createdAt: 1733558400000,
    updatedAt: 1733587200000,
  },
];

let mockLeaves: LeaveRequest[] = [
  {
    id: "b6767676-7676-4676-8676-767676767676",
    tenantId: "mock",
    employeeId: EMP2_ID,
    type: "annual",
    paid: true,
    startDate: "2026-12-24",
    endDate: "2026-12-26",
    days: 3,
    reason: "Nghỉ lễ cuối năm",
    status: "draft",
    createdAt: 1733400000000,
    updatedAt: 1733400000000,
  },
];

const mockPayslip = (
  runId: string,
  period: string,
  emp: Employee,
  baseSalary: number,
  allowances: number
): Payslip => {
  const employeeInsuranceTotal = Math.round(baseSalary * 0.105);
  const employerInsuranceTotal = Math.round(baseSalary * 0.215);
  const grossPay = baseSalary + allowances;
  const taxableIncome = Math.max(0, grossPay - employeeInsuranceTotal - 11000000);
  const incomeTax = Math.round(taxableIncome * 0.05);
  return {
    id: `b8000000-0000-4000-8000-${emp.code.replace(/\D/g, "").padStart(12, "0")}`,
    tenantId: "mock",
    runId,
    employeeId: emp.id,
    period,
    baseSalary,
    allowances,
    overtimeHours: 0,
    overtimePay: 0,
    unpaidLeaveDays: 0,
    unpaidLeaveDeduction: 0,
    paidLeaveDays: 0,
    grossPay,
    insuranceBase: baseSalary,
    employeeSocial: Math.round(baseSalary * 0.08),
    employeeHealth: Math.round(baseSalary * 0.015),
    employeeUnemployment: Math.round(baseSalary * 0.01),
    employeeInsuranceTotal,
    employerSocial: Math.round(baseSalary * 0.175),
    employerHealth: Math.round(baseSalary * 0.03),
    employerUnemployment: Math.round(baseSalary * 0.01),
    employerInsuranceTotal,
    personalDeduction: 11000000,
    taxableIncome,
    incomeTax,
    otherDeductions: 0,
    netPay: grossPay - employeeInsuranceTotal - incomeTax,
    createdAt: 1733800000000,
  };
};

let mockRuns: PayrollRun[] = [
  (() => {
    const runId = "b8888888-8888-4888-8888-888888888888";
    const payslips = [
      mockPayslip(runId, "2026-11", mockEmployees[0], 15000000, 2000000),
      mockPayslip(runId, "2026-11", mockEmployees[1], 12000000, 1500000),
    ];
    return {
      id: runId,
      tenantId: "mock",
      period: "2026-11",
      status: "draft" as const,
      workingDays: 26,
      payslips,
      totals: {
        employeeCount: payslips.length,
        grossTotal: payslips.reduce((s, p) => s + p.grossPay, 0),
        employeeInsuranceTotal: payslips.reduce((s, p) => s + p.employeeInsuranceTotal, 0),
        employerInsuranceTotal: payslips.reduce((s, p) => s + p.employerInsuranceTotal, 0),
        incomeTaxTotal: payslips.reduce((s, p) => s + p.incomeTax, 0),
        otherDeductionsTotal: 0,
        netTotal: payslips.reduce((s, p) => s + p.netPay, 0),
      },
      createdAt: 1733800000000,
      updatedAt: 1733800000000,
    };
  })(),
];

let mockOrgConfig: StoreOrgConfig = {
  tenantId: "mock",
  model: "specialist",
  updatedAt: 1732000000000,
};

let mockPostings: JobPosting[] = [
  {
    id: POSTING_ID,
    tenantId: "mock",
    code: "REC-2026-01",
    title: "Nhân viên bán hàng — ca tối",
    departmentId: DEPT_ID,
    positionId: POS_ID,
    openings: 2,
    status: "open",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockCandidates: Candidate[] = [
  {
    id: "b9999999-9999-4999-8999-999999999999",
    tenantId: "mock",
    postingId: POSTING_ID,
    fullName: "Lê Thu Hà",
    email: "ha.le@example.vn",
    phone: "0905555666",
    stage: "interview",
    stageHistory: [
      { stage: "applied", at: 1733100000000 },
      { stage: "screening", at: 1733300000000, note: "Hồ sơ đạt yêu cầu" },
      { stage: "interview", at: 1733500000000 },
    ],
    createdAt: 1733100000000,
    updatedAt: 1733500000000,
  },
];

// ── Departments + positions (configuration) ────────────────────────────────
export interface DepartmentBody {
  code: string;
  name: string;
  parentId?: string;
}

export async function listDepartments(orgId: string): Promise<Department[]> {
  if (USE_MOCK) return mockDelay([...mockDepartments]);
  return listOf<Department>(`${base(orgId)}/departments`);
}

export async function createDepartment(
  orgId: string,
  body: DepartmentBody
): Promise<Department> {
  if (USE_MOCK) {
    const dept: Department = {
      id: `b1000000-0000-4000-8000-${String(mockDepartments.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockDepartments = [...mockDepartments, dept];
    return mockDelay(dept);
  }
  return merPost<Department>(`${base(orgId)}/departments`, body);
}

export async function updateDepartment(
  orgId: string,
  departmentId: string,
  body: { name?: string; parentId?: string }
): Promise<Department> {
  if (USE_MOCK) {
    mockDepartments = mockDepartments.map(d =>
      d.id === departmentId ? { ...d, ...body, updatedAt: Date.now() } : d
    );
    return mockDelay(mockDepartments.find(d => d.id === departmentId) as Department);
  }
  return merPatch<Department>(`${base(orgId)}/departments/${departmentId}`, body);
}

export interface PositionBody {
  code: string;
  title: string;
  departmentId?: string;
}

export async function listPositions(
  orgId: string,
  filter: { departmentId?: string } = {}
): Promise<Position[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockPositions.filter(p => !filter.departmentId || p.departmentId === filter.departmentId)
    );
  }
  return listOf<Position>(`${base(orgId)}/positions`, filter);
}

export async function createPosition(
  orgId: string,
  body: PositionBody
): Promise<Position> {
  if (USE_MOCK) {
    const position: Position = {
      id: `b2000000-0000-4000-8000-${String(mockPositions.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPositions = [...mockPositions, position];
    return mockDelay(position);
  }
  return merPost<Position>(`${base(orgId)}/positions`, body);
}

// ── Employees ──────────────────────────────────────────────────────────────
export interface EmployeeBody {
  code: string;
  fullName: string;
  email?: string;
  phone?: string;
  userId?: string;
  departmentId?: string;
  positionId?: string;
  hiredAt?: number;
}

export async function listEmployees(
  orgId: string,
  filter: { departmentId?: string; status?: EmployeeStatus; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Employee>> {
  if (USE_MOCK) {
    const q = (filter.search ?? "").toLowerCase();
    return mockDelay(
      mockPage(
        mockEmployees.filter(
          e =>
            (!filter.departmentId || e.departmentId === filter.departmentId) &&
            (!filter.status || e.status === filter.status) &&
            (!q ||
              e.fullName.toLowerCase().includes(q) ||
              e.code.toLowerCase().includes(q))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Employee>(`${base(orgId)}/employees`, { ...filter, page, pageSize });
}

export async function getEmployee(
  orgId: string,
  employeeId: string
): Promise<Employee> {
  if (USE_MOCK) {
    return mockDelay(mockEmployees.find(e => e.id === employeeId) as Employee);
  }
  return merGet<Employee>(`${base(orgId)}/employees/${employeeId}`);
}

export async function createEmployee(
  orgId: string,
  body: EmployeeBody
): Promise<Employee> {
  if (USE_MOCK) {
    const employee: Employee = {
      id: `b3000000-0000-4000-8000-${String(mockEmployees.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      code: body.code,
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      userId: body.userId,
      departmentId: body.departmentId,
      positionId: body.positionId,
      status: "active",
      hiredAt: body.hiredAt ?? Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockEmployees = [...mockEmployees, employee];
    return mockDelay(employee);
  }
  return merPost<Employee>(`${base(orgId)}/employees`, body);
}

export async function updateEmployee(
  orgId: string,
  employeeId: string,
  body: Partial<EmployeeBody> & { status?: EmployeeStatus }
): Promise<Employee> {
  if (USE_MOCK) {
    mockEmployees = mockEmployees.map(e =>
      e.id === employeeId ? { ...e, ...body, updatedAt: Date.now() } : e
    );
    return mockDelay(mockEmployees.find(e => e.id === employeeId) as Employee);
  }
  return merPatch<Employee>(`${base(orgId)}/employees/${employeeId}`, body);
}

export async function getShiftEligibility(
  orgId: string,
  employeeId: string,
  date?: string
): Promise<ShiftEligibility> {
  if (USE_MOCK) {
    const employee = mockEmployees.find(e => e.id === employeeId);
    const reasons: ShiftEligibility["reasons"] = [];
    if (!employee || employee.status !== "active") reasons.push("employee-not-active");
    if (!mockContracts.some(c => c.employeeId === employeeId && c.status === "active")) {
      reasons.push("no-active-contract");
    }
    return mockDelay({
      employeeId,
      date: date ?? new Date().toISOString().slice(0, 10),
      eligible: reasons.length === 0,
      reasons,
    });
  }
  return merGet<ShiftEligibility>(
    `${base(orgId)}/employees/${employeeId}/shift-eligibility`,
    { params: { date } }
  );
}

// ── Contracts ──────────────────────────────────────────────────────────────
export interface ContractBody {
  employeeId: string;
  type: ContractType;
  baseSalary: number;
  allowances?: number;
  overtimeRatePerHour?: number;
  startDate?: number;
  endDate?: number;
}

export async function listContracts(
  orgId: string,
  filter: { employeeId?: string } = {}
): Promise<EmploymentContract[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockContracts.filter(c => !filter.employeeId || c.employeeId === filter.employeeId)
    );
  }
  return listOf<EmploymentContract>(`${base(orgId)}/contracts`, filter);
}

export async function createContract(
  orgId: string,
  body: ContractBody
): Promise<EmploymentContract> {
  if (USE_MOCK) {
    const contract: EmploymentContract = {
      id: `b5000000-0000-4000-8000-${String(mockContracts.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      employeeId: body.employeeId,
      type: body.type,
      baseSalary: body.baseSalary,
      allowances: body.allowances ?? 0,
      overtimeRatePerHour: body.overtimeRatePerHour,
      startDate: body.startDate ?? Date.now(),
      endDate: body.endDate,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockContracts = [...mockContracts, contract];
    return mockDelay(contract);
  }
  return merPost<EmploymentContract>(`${base(orgId)}/contracts`, body);
}

export async function endContract(
  orgId: string,
  contractId: string
): Promise<EmploymentContract> {
  if (USE_MOCK) {
    mockContracts = mockContracts.map(c =>
      c.id === contractId ? { ...c, status: "ended" as const, updatedAt: Date.now() } : c
    );
    return mockDelay(mockContracts.find(c => c.id === contractId) as EmploymentContract);
  }
  return merPost<EmploymentContract>(`${base(orgId)}/contracts/${contractId}/end`, {});
}

// ── Attendance ─────────────────────────────────────────────────────────────
export async function listAttendance(
  orgId: string,
  filter: { employeeId?: string; from?: string; to?: string } = {}
): Promise<AttendanceRecord[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockAttendance.filter(
        r =>
          (!filter.employeeId || r.employeeId === filter.employeeId) &&
          (!filter.from || r.date >= filter.from) &&
          (!filter.to || r.date <= filter.to)
      )
    );
  }
  return listOf<AttendanceRecord>(`${base(orgId)}/attendance`, filter);
}

export async function checkIn(
  orgId: string,
  body: { employeeId: string; date: string; at?: number }
): Promise<AttendanceRecord> {
  if (USE_MOCK) {
    const record: AttendanceRecord = {
      id: `b6000000-0000-4000-8000-${String(mockAttendance.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      employeeId: body.employeeId,
      date: body.date,
      checkInAt: body.at ?? Date.now(),
      workedMinutes: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockAttendance = [...mockAttendance, record];
    return mockDelay(record);
  }
  return merPost<AttendanceRecord>(`${base(orgId)}/attendance/check-in`, body);
}

export async function checkOut(
  orgId: string,
  body: { employeeId: string; date: string; at?: number }
): Promise<AttendanceRecord> {
  if (USE_MOCK) {
    const at = body.at ?? Date.now();
    mockAttendance = mockAttendance.map(r =>
      r.employeeId === body.employeeId && r.date === body.date && !r.checkOutAt
        ? {
            ...r,
            checkOutAt: at,
            workedMinutes: r.checkInAt ? Math.max(0, Math.round((at - r.checkInAt) / 60000)) : 0,
            updatedAt: Date.now(),
          }
        : r
    );
    return mockDelay(
      mockAttendance.find(r => r.employeeId === body.employeeId && r.date === body.date) as AttendanceRecord
    );
  }
  return merPost<AttendanceRecord>(`${base(orgId)}/attendance/check-out`, body);
}

// ── Leave requests ─────────────────────────────────────────────────────────
export interface LeaveBody {
  employeeId: string;
  type: LeaveType;
  paid?: boolean;
  startDate: string;
  endDate: string;
  reason?: string;
}

export async function listLeaveRequests(
  orgId: string,
  filter: { employeeId?: string; status?: LeaveStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<LeaveRequest>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockLeaves.filter(
          l =>
            (!filter.employeeId || l.employeeId === filter.employeeId) &&
            (!filter.status || l.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<LeaveRequest>(`${base(orgId)}/leave-requests`, {
    ...filter,
    page,
    pageSize,
  });
}

export async function createLeaveRequest(
  orgId: string,
  body: LeaveBody
): Promise<LeaveRequest> {
  if (USE_MOCK) {
    const days =
      Math.round(
        (Date.parse(`${body.endDate}T00:00:00Z`) - Date.parse(`${body.startDate}T00:00:00Z`)) /
          86400000
      ) + 1;
    const leave: LeaveRequest = {
      id: `b6700000-0000-4000-8000-${String(mockLeaves.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      paid: body.paid ?? body.type !== "unpaid",
      days: Number.isNaN(days) || days < 0 ? 0 : days,
      status: "draft",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockLeaves = [...mockLeaves, leave];
    return mockDelay(leave);
  }
  return merPost<LeaveRequest>(`${base(orgId)}/leave-requests`, body);
}

export async function decideLeaveRequest(
  orgId: string,
  leaveId: string,
  decision: "approved" | "rejected"
): Promise<LeaveRequest> {
  if (USE_MOCK) {
    mockLeaves = mockLeaves.map(l =>
      l.id === leaveId
        ? { ...l, status: decision, decidedAt: Date.now(), updatedAt: Date.now() }
        : l
    );
    return mockDelay(mockLeaves.find(l => l.id === leaveId) as LeaveRequest);
  }
  return merPost<LeaveRequest>(`${base(orgId)}/leave-requests/${leaveId}/decide`, {
    decision,
  });
}

// ── Payroll runs + payslips ────────────────────────────────────────────────
export async function listPayrollRuns(orgId: string): Promise<PayrollRun[]> {
  if (USE_MOCK) return mockDelay([...mockRuns]);
  return listOf<PayrollRun>(`${base(orgId)}/payroll-runs`);
}

export async function getPayrollRun(
  orgId: string,
  runId: string
): Promise<PayrollRun> {
  if (USE_MOCK) return mockDelay(mockRuns.find(r => r.id === runId) as PayrollRun);
  return merGet<PayrollRun>(`${base(orgId)}/payroll-runs/${runId}`);
}

export async function listPayslips(
  orgId: string,
  runId: string
): Promise<Payslip[]> {
  if (USE_MOCK) {
    return mockDelay(mockRuns.find(r => r.id === runId)?.payslips ?? []);
  }
  return listOf<Payslip>(`${base(orgId)}/payroll-runs/${runId}/payslips`);
}

export async function createPayrollRun(
  orgId: string,
  body: { period: string; workingDays?: number; adjustments?: PayrollAdjustment[] }
): Promise<PayrollRun> {
  if (USE_MOCK) {
    const runId = `b8800000-0000-4000-8000-${String(mockRuns.length + 1).padStart(12, "0")}`;
    const payslips = mockEmployees
      .filter(e => e.status === "active")
      .map(e => {
        const contract = mockContracts.find(c => c.employeeId === e.id && c.status === "active");
        return mockPayslip(runId, body.period, e, contract?.baseSalary ?? 0, contract?.allowances ?? 0);
      });
    const run: PayrollRun = {
      id: runId,
      tenantId: "mock",
      period: body.period,
      status: "draft",
      workingDays: body.workingDays ?? 26,
      payslips,
      totals: {
        employeeCount: payslips.length,
        grossTotal: payslips.reduce((s, p) => s + p.grossPay, 0),
        employeeInsuranceTotal: payslips.reduce((s, p) => s + p.employeeInsuranceTotal, 0),
        employerInsuranceTotal: payslips.reduce((s, p) => s + p.employerInsuranceTotal, 0),
        incomeTaxTotal: payslips.reduce((s, p) => s + p.incomeTax, 0),
        otherDeductionsTotal: payslips.reduce((s, p) => s + p.otherDeductions, 0),
        netTotal: payslips.reduce((s, p) => s + p.netPay, 0),
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockRuns = [...mockRuns, run];
    return mockDelay(run);
  }
  return merPost<PayrollRun>(`${base(orgId)}/payroll-runs`, body);
}

async function runAction(
  orgId: string,
  runId: string,
  action: "post" | "pay" | "include-commissions"
): Promise<PayrollRun> {
  if (USE_MOCK) {
    mockRuns = mockRuns.map(r =>
      r.id === runId
        ? {
            ...r,
            status: action === "post" ? ("posted" as const) : action === "pay" ? ("paid" as const) : r.status,
            postedAt: action === "post" ? Date.now() : r.postedAt,
            paidAt: action === "pay" ? Date.now() : r.paidAt,
            journalEntryId: action === "post" ? "je-mock-payroll" : r.journalEntryId,
            paymentJournalEntryId: action === "pay" ? "je-mock-payment" : r.paymentJournalEntryId,
            updatedAt: Date.now(),
          }
        : r
    );
    return mockDelay(mockRuns.find(r => r.id === runId) as PayrollRun);
  }
  return merPost<PayrollRun>(`${base(orgId)}/payroll-runs/${runId}/${action}`, {});
}

export const postPayrollRun = (orgId: string, runId: string) =>
  runAction(orgId, runId, "post");
export const payPayrollRun = (orgId: string, runId: string) =>
  runAction(orgId, runId, "pay");
export const includeCommissions = (orgId: string, runId: string) =>
  runAction(orgId, runId, "include-commissions");

// ── Store org config (GAP-20, configuration) ───────────────────────────────
export async function getStoreOrgConfig(orgId: string): Promise<StoreOrgConfig> {
  if (USE_MOCK) return mockDelay({ ...mockOrgConfig });
  return merGet<StoreOrgConfig>(`${base(orgId)}/store-org-config`);
}

export async function updateStoreOrgConfig(
  orgId: string,
  model: StoreOrgModel
): Promise<StoreOrgConfig> {
  if (USE_MOCK) {
    mockOrgConfig = { tenantId: "mock", model, updatedAt: Date.now() };
    return mockDelay({ ...mockOrgConfig });
  }
  return merPut<StoreOrgConfig>(`${base(orgId)}/store-org-config`, { model });
}

// ── Recruitment (HR-RECRUIT-01) ────────────────────────────────────────────
export interface JobPostingBody {
  code: string;
  title: string;
  departmentId?: string;
  positionId?: string;
  openings?: number;
}

export async function listJobPostings(
  orgId: string,
  filter: { status?: "open" | "closed"; departmentId?: string } = {}
): Promise<JobPosting[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockPostings.filter(
        p =>
          (!filter.status || p.status === filter.status) &&
          (!filter.departmentId || p.departmentId === filter.departmentId)
      )
    );
  }
  return listOf<JobPosting>(`${base(orgId)}/job-postings`, filter);
}

export async function createJobPosting(
  orgId: string,
  body: JobPostingBody
): Promise<JobPosting> {
  if (USE_MOCK) {
    const posting: JobPosting = {
      id: `b7000000-0000-4000-8000-${String(mockPostings.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      openings: body.openings ?? 1,
      status: "open",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockPostings = [...mockPostings, posting];
    return mockDelay(posting);
  }
  return merPost<JobPosting>(`${base(orgId)}/job-postings`, body);
}

export async function updateJobPosting(
  orgId: string,
  postingId: string,
  body: { title?: string; openings?: number; status?: "open" | "closed" }
): Promise<JobPosting> {
  if (USE_MOCK) {
    mockPostings = mockPostings.map(p =>
      p.id === postingId ? { ...p, ...body, updatedAt: Date.now() } : p
    );
    return mockDelay(mockPostings.find(p => p.id === postingId) as JobPosting);
  }
  return merPatch<JobPosting>(`${base(orgId)}/job-postings/${postingId}`, body);
}

export interface CandidateBody {
  postingId: string;
  fullName: string;
  email?: string;
  phone?: string;
}

export async function listCandidates(
  orgId: string,
  filter: { postingId?: string; stage?: CandidateStage } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Candidate>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockCandidates.filter(
          c =>
            (!filter.postingId || c.postingId === filter.postingId) &&
            (!filter.stage || c.stage === filter.stage)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Candidate>(`${base(orgId)}/candidates`, { ...filter, page, pageSize });
}

export async function getCandidate(
  orgId: string,
  candidateId: string
): Promise<Candidate> {
  if (USE_MOCK) {
    return mockDelay(mockCandidates.find(c => c.id === candidateId) as Candidate);
  }
  return merGet<Candidate>(`${base(orgId)}/candidates/${candidateId}`);
}

export async function createCandidate(
  orgId: string,
  body: CandidateBody
): Promise<Candidate> {
  if (USE_MOCK) {
    const candidate: Candidate = {
      id: `b9000000-0000-4000-8000-${String(mockCandidates.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      stage: "applied",
      stageHistory: [{ stage: "applied", at: Date.now() }],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockCandidates = [...mockCandidates, candidate];
    return mockDelay(candidate);
  }
  return merPost<Candidate>(`${base(orgId)}/candidates`, body);
}

export async function moveCandidateStage(
  orgId: string,
  candidateId: string,
  body: { stage: CandidateStage; note?: string; rejectionReason?: string }
): Promise<Candidate> {
  if (USE_MOCK) {
    mockCandidates = mockCandidates.map(c =>
      c.id === candidateId
        ? {
            ...c,
            stage: body.stage,
            rejectionReason:
              body.stage === "rejected" ? body.rejectionReason : c.rejectionReason,
            stageHistory: [
              ...c.stageHistory,
              { stage: body.stage, at: Date.now(), note: body.note },
            ],
            updatedAt: Date.now(),
          }
        : c
    );
    return mockDelay(mockCandidates.find(c => c.id === candidateId) as Candidate);
  }
  return merPost<Candidate>(`${base(orgId)}/candidates/${candidateId}/stage`, body);
}

export async function convertCandidateToEmployee(
  orgId: string,
  candidateId: string,
  body: {
    employeeCode?: string;
    departmentId?: string;
    positionId?: string;
    hiredAt?: number;
  } = {}
): Promise<Employee> {
  if (USE_MOCK) {
    const candidate = mockCandidates.find(c => c.id === candidateId) as Candidate;
    if (candidate.employeeId) {
      return mockDelay(mockEmployees.find(e => e.id === candidate.employeeId) as Employee);
    }
    const posting = mockPostings.find(p => p.id === candidate.postingId);
    const employee: Employee = {
      id: `b3000000-0000-4000-8000-${String(mockEmployees.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      code: body.employeeCode ?? `NV-${String(mockEmployees.length + 1).padStart(3, "0")}`,
      fullName: candidate.fullName,
      email: candidate.email,
      phone: candidate.phone,
      departmentId: body.departmentId ?? posting?.departmentId,
      positionId: body.positionId ?? posting?.positionId,
      status: "active",
      hiredAt: body.hiredAt ?? Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockEmployees = [...mockEmployees, employee];
    mockCandidates = mockCandidates.map(c =>
      c.id === candidateId
        ? {
            ...c,
            stage: "hired" as const,
            employeeId: employee.id,
            stageHistory: [...c.stageHistory, { stage: "hired" as const, at: Date.now() }],
            updatedAt: Date.now(),
          }
        : c
    );
    return mockDelay(employee);
  }
  return merPost<Employee>(
    `${base(orgId)}/candidates/${candidateId}/convert-to-employee`,
    body
  );
}
