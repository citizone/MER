import {
  merGet,
  merPatch,
  merPost,
  merPut,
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

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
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

function toList<T>(data: any): T[] {
  return Array.isArray(data) ? data : (data?.items ?? []);
}


// ── Departments + positions (configuration) ────────────────────────────────
export interface DepartmentBody {
  code: string;
  name: string;
  parentId?: string;
}

export async function listDepartments(orgId: string): Promise<Department[]> {
    const data: any = await merGet<any>(`${base(orgId)}/departments`);
  return toList<Department>(data);
}

export async function createDepartment(
  orgId: string,
  body: DepartmentBody
): Promise<Department> {
    return merPost<Department>(`${base(orgId)}/departments`, body);
}

export async function updateDepartment(
  orgId: string,
  departmentId: string,
  body: { name?: string; parentId?: string }
): Promise<Department> {
    return merPatch<Department>(`${base(orgId)}/departments/${encodeURIComponent(departmentId)}`, body);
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
    const data: any = await merGet<any>(`${base(orgId)}/positions`, { params: filter });
  return toList<Position>(data);
}

export async function createPosition(
  orgId: string,
  body: PositionBody
): Promise<Position> {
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
  const data: any = await merGet<any>(`${base(orgId)}/employees`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<Employee>(data, page, pageSize);
}

export async function getEmployee(
  orgId: string,
  employeeId: string
): Promise<Employee> {
    return merGet<Employee>(`${base(orgId)}/employees/${encodeURIComponent(employeeId)}`);
}

export async function createEmployee(
  orgId: string,
  body: EmployeeBody
): Promise<Employee> {
    return merPost<Employee>(`${base(orgId)}/employees`, body);
}

export async function updateEmployee(
  orgId: string,
  employeeId: string,
  body: Partial<EmployeeBody> & { status?: EmployeeStatus }
): Promise<Employee> {
    return merPatch<Employee>(`${base(orgId)}/employees/${encodeURIComponent(employeeId)}`, body);
}

export async function getShiftEligibility(
  orgId: string,
  employeeId: string,
  date?: string
): Promise<ShiftEligibility> {
    return merGet<ShiftEligibility>(
    `${base(orgId)}/employees/${encodeURIComponent(employeeId)}/shift-eligibility`,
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
    const data: any = await merGet<any>(`${base(orgId)}/contracts`, { params: filter });
  return toList<EmploymentContract>(data);
}

export async function createContract(
  orgId: string,
  body: ContractBody
): Promise<EmploymentContract> {
    return merPost<EmploymentContract>(`${base(orgId)}/contracts`, body);
}

export async function endContract(
  orgId: string,
  contractId: string
): Promise<EmploymentContract> {
    return merPost<EmploymentContract>(`${base(orgId)}/contracts/${encodeURIComponent(contractId)}/end`, {});
}

// ── Attendance ─────────────────────────────────────────────────────────────
export async function listAttendance(
  orgId: string,
  filter: { employeeId?: string; from?: string; to?: string } = {}
): Promise<AttendanceRecord[]> {
    const data: any = await merGet<any>(`${base(orgId)}/attendance`, { params: filter });
  return toList<AttendanceRecord>(data);
}

export async function checkIn(
  orgId: string,
  body: { employeeId: string; date: string; at?: number }
): Promise<AttendanceRecord> {
    return merPost<AttendanceRecord>(`${base(orgId)}/attendance/check-in`, body);
}

export async function checkOut(
  orgId: string,
  body: { employeeId: string; date: string; at?: number }
): Promise<AttendanceRecord> {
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
  const data: any = await merGet<any>(`${base(orgId)}/leave-requests`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<LeaveRequest>(data, page, pageSize);
}

export async function createLeaveRequest(
  orgId: string,
  body: LeaveBody
): Promise<LeaveRequest> {
    return merPost<LeaveRequest>(`${base(orgId)}/leave-requests`, body);
}

export async function decideLeaveRequest(
  orgId: string,
  leaveId: string,
  decision: "approved" | "rejected"
): Promise<LeaveRequest> {
    return merPost<LeaveRequest>(`${base(orgId)}/leave-requests/${encodeURIComponent(leaveId)}/decide`, {
    decision,
  });
}

// ── Payroll runs + payslips ────────────────────────────────────────────────
export async function listPayrollRuns(orgId: string): Promise<PayrollRun[]> {
    const data: any = await merGet<any>(`${base(orgId)}/payroll-runs`);
  return toList<PayrollRun>(data);
}

export async function getPayrollRun(
  orgId: string,
  runId: string
): Promise<PayrollRun> {
    return merGet<PayrollRun>(`${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}`);
}

export async function listPayslips(
  orgId: string,
  runId: string
): Promise<Payslip[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}/payslips`
  );
  return toList<Payslip>(data);
}

export async function createPayrollRun(
  orgId: string,
  body: { period: string; workingDays?: number; adjustments?: PayrollAdjustment[] }
): Promise<PayrollRun> {
    return merPost<PayrollRun>(`${base(orgId)}/payroll-runs`, body);
}

export async function postPayrollRun(
  orgId: string,
  runId: string
): Promise<PayrollRun> {
  return merPost<PayrollRun>(`${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}/post`, {});
}

export async function payPayrollRun(
  orgId: string,
  runId: string
): Promise<PayrollRun> {
  return merPost<PayrollRun>(`${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}/pay`, {});
}

export interface IncludeCommissionsResult {
  run: PayrollRun;
  includedAccrualIds: string[];
  totalCommission: number;
}

export async function includeCommissions(
  orgId: string,
  runId: string
): Promise<IncludeCommissionsResult> {
  return merPost<IncludeCommissionsResult>(
    `${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}/include-commissions`,
    {}
  );
}

// ── Store org config (GAP-20, configuration) ───────────────────────────────
export async function getStoreOrgConfig(orgId: string): Promise<StoreOrgConfig> {
    return merGet<StoreOrgConfig>(`${base(orgId)}/store-org-config`);
}

export async function updateStoreOrgConfig(
  orgId: string,
  model: StoreOrgModel
): Promise<StoreOrgConfig> {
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
    const data: any = await merGet<any>(`${base(orgId)}/job-postings`, { params: filter });
  return toList<JobPosting>(data);
}

export async function createJobPosting(
  orgId: string,
  body: JobPostingBody
): Promise<JobPosting> {
    return merPost<JobPosting>(`${base(orgId)}/job-postings`, body);
}

export async function updateJobPosting(
  orgId: string,
  postingId: string,
  body: { title?: string; openings?: number; status?: "open" | "closed" }
): Promise<JobPosting> {
    return merPatch<JobPosting>(`${base(orgId)}/job-postings/${encodeURIComponent(postingId)}`, body);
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
  const data: any = await merGet<any>(`${base(orgId)}/candidates`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<Candidate>(data, page, pageSize);
}

export async function getCandidate(
  orgId: string,
  candidateId: string
): Promise<Candidate> {
    return merGet<Candidate>(`${base(orgId)}/candidates/${encodeURIComponent(candidateId)}`);
}

export async function createCandidate(
  orgId: string,
  body: CandidateBody
): Promise<Candidate> {
    return merPost<Candidate>(`${base(orgId)}/candidates`, body);
}

export async function moveCandidateStage(
  orgId: string,
  candidateId: string,
  body: { stage: CandidateStage; note?: string; rejectionReason?: string }
): Promise<Candidate> {
    return merPost<Candidate>(`${base(orgId)}/candidates/${encodeURIComponent(candidateId)}/stage`, body);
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
    return merPost<Employee>(
    `${base(orgId)}/candidates/${encodeURIComponent(candidateId)}/convert-to-employee`,
    body
  );
}

// ── Detail getters, payslip explanation, payroll flow ─────────────────────
export async function getDepartment(
  orgId: string,
  departmentId: string
): Promise<Department> {
  return merGet<Department>(`${base(orgId)}/departments/${encodeURIComponent(departmentId)}`);
}

export async function getPosition(
  orgId: string,
  positionId: string
): Promise<Position> {
  return merGet<Position>(`${base(orgId)}/positions/${encodeURIComponent(positionId)}`);
}

export async function getContract(
  orgId: string,
  contractId: string
): Promise<EmploymentContract> {
  return merGet<EmploymentContract>(`${base(orgId)}/contracts/${encodeURIComponent(contractId)}`);
}

export async function getLeaveRequest(
  orgId: string,
  leaveId: string
): Promise<LeaveRequest> {
  return merGet<LeaveRequest>(`${base(orgId)}/leave-requests/${encodeURIComponent(leaveId)}`);
}

export async function getJobPosting(
  orgId: string,
  postingId: string
): Promise<JobPosting> {
  return merGet<JobPosting>(`${base(orgId)}/job-postings/${encodeURIComponent(postingId)}`);
}

export interface PayslipExplanationLine {
  component: string;
  label: string;
  current: number;
  previous?: number;
  delta?: number;
}

export interface PayslipExplanation {
  period: string;
  previousPeriod?: string;
  payslip: Payslip;
  differences: PayslipExplanationLine[];
  reasons: string[];
}

export async function getPayslipExplanation(
  orgId: string,
  runId: string,
  employeeId: string
): Promise<PayslipExplanation> {
  return merGet<PayslipExplanation>(
    `${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}/payslips/${encodeURIComponent(employeeId)}/explanation`
  );
}

export interface PayrollFlow {
  runId: string;
  period: string;
  status: PayrollRunStatus;
  employeeCount: number;
  grossTotal: number;
  netPayableToEmployees: number;
  personalIncomeTaxPayable: number;
  insurancePayable: number;
  employerCostTotal: number;
  accounting: {
    journalEntryId?: string;
    posted: boolean;
    accounts: string;
  };
  nextStep: "post" | "pay" | "done";
}

export async function getPayrollFlow(
  orgId: string,
  runId: string
): Promise<PayrollFlow> {
  return merGet<PayrollFlow>(`${base(orgId)}/payroll-runs/${encodeURIComponent(runId)}/flow`);
}

// ── Attendance sites, QR/GPS/face punch, shift days (HRM-UP26) ─────────────
export interface AttendanceSite {
  id: string;
  tenantId: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  createdAt: number;
}

export async function registerAttendanceSite(
  orgId: string,
  body: {
    name: string;
    latitude: number;
    longitude: number;
    radiusMeters?: number;
  }
): Promise<AttendanceSite> {
  return merPost<AttendanceSite>(`${base(orgId)}/attendance/sites`, body);
}

export async function listAttendanceSites(
  orgId: string
): Promise<AttendanceSite[]> {
  const data: any = await merGet<any>(`${base(orgId)}/attendance/sites`);
  return toList<AttendanceSite>(data);
}

export async function getAttendanceSiteQr(
  orgId: string,
  siteId: string
): Promise<{ siteId: string; token: string; expiresAt: number }> {
  return merGet<{ siteId: string; token: string; expiresAt: number }>(
    `${base(orgId)}/attendance/sites/${siteId}/qr-token`
  );
}

export type AttendancePunchMethod = "qr" | "gps" | "face";

export interface AttendancePunch {
  method: AttendancePunchMethod;
  direction: "check-in" | "check-out";
  status: "recorded" | "awaiting-verification";
  siteId?: string;
  record?: AttendanceRecord;
  punchId?: string;
  note?: string;
}

export interface FacePunch {
  id: string;
  tenantId: string;
  employeeId: string;
  date: string;
  direction: "check-in" | "check-out";
  status: "awaiting-verification" | "verified" | "rejected";
  providerRef?: string;
  createdAt: number;
}

export async function attendancePunch(
  orgId: string,
  body: {
    employeeId: string;
    date: string;
    method: AttendancePunchMethod;
    direction: "check-in" | "check-out";
    at?: number;
    siteId?: string;
    qrToken?: string;
    latitude?: number;
    longitude?: number;
  }
): Promise<AttendancePunch> {
  return merPost<AttendancePunch>(`${base(orgId)}/attendance/punch`, body);
}

export async function submitFaceResult(
  orgId: string,
  punchId: string,
  body: { verified: boolean; providerRef?: string }
): Promise<{ punch: FacePunch; record: AttendanceRecord | null }> {
  return merPost<{ punch: FacePunch; record: AttendanceRecord | null }>(
    `${base(orgId)}/attendance/face-punches/${punchId}/provider-result`,
    body
  );
}

export interface ShiftDaySegment {
  start: string;
  end: string;
}

export interface ShiftDayComputation {
  segmentCount: number;
  isSplitShift: boolean;
  workedMinutes: number;
  breakGapMinutes: number;
  standardMinutes: number;
  overtimeMinutes: number;
  overtimeHours: number;
  nightMinutes: number;
}

export async function computeShiftDay(
  orgId: string,
  body: { segments: ShiftDaySegment[]; standardMinutes?: number }
): Promise<ShiftDayComputation> {
  return merPost<ShiftDayComputation>(
    `${base(orgId)}/attendance/shift-day`,
    body
  );
}
