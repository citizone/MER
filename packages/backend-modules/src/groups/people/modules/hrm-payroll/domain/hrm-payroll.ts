/**
 * HRM & payroll domain model (HRM): departments, positions, employees,
 * employment contracts, attendance, leave and monthly payroll runs.
 *
 * Payroll uses a deliberately REDUCED Vietnamese model (documented here
 * and in the README so nobody mistakes it for a full tax engine):
 * - Compulsory insurance is charged on the contractual base salary
 *   only. Employee side: BHXH 8% + BHYT 1.5% + BHTN 1% = 10.5%.
 *   Employer side: BHXH 17.5% + BHYT 3% + BHTN 1% = 21.5%, recognised
 *   as an additional employer cost, never deducted from the employee.
 * - Personal income tax (PIT) uses the standard 7-bracket progressive
 *   monthly table with the personal deduction of 11,000,000 VND/month.
 *   Dependent deductions, insurance caps (20x base salary), tax
 *   finalisation and non-resident rules are NOT modelled.
 * - One unpaid leave day deducts baseSalary / standardWorkingDays
 *   (default 26). Paid leave days do not deduct. Overtime is paid at a
 *   flat per-hour rate from the contract (or derived as
 *   baseSalary / (workingDays x 8) x 1.5 when the contract sets none).
 * All money is integer VND; fractional intermediate results are rounded
 * half-up at the component level.
 */
import { applyRate, divideTo, roundTo } from "@mer/backend-platform/src/core";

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
	/** Employee code, unique per tenant (e.g. NV-001). */
	code: string;
	fullName: string;
	email?: string;
	phone?: string;
	/** Optional link to a user-accounts login. */
	userId?: string;
	departmentId?: string;
	positionId?: string;
	status: EmployeeStatus;
	/** Epoch milliseconds of the first working day. */
	hiredAt: number;
	createdAt: number;
	updatedAt: number;
}

export type ContractType =
	"indefinite" | "fixed-term" | "probation" | "seasonal";
export type ContractStatus = "active" | "ended";

export interface EmploymentContract {
	id: string;
	tenantId: string;
	employeeId: string;
	type: ContractType;
	/** Monthly base salary (VND) — also the insurance base. */
	baseSalary: number;
	/** Fixed monthly allowances total (VND). */
	allowances: number;
	/** Flat overtime rate per hour (VND); derived when omitted. */
	overtimeRatePerHour?: number;
	/** Epoch milliseconds. */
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
	/** Working day, 'YYYY-MM-DD'. */
	date: string;
	checkInAt?: number;
	checkOutAt?: number;
	/** Minutes between check-in and check-out; 0 until check-out. */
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
	/** Paid leave keeps the salary; unpaid leave deducts per day. */
	paid: boolean;
	/** 'YYYY-MM-DD', inclusive. */
	startDate: string;
	/** 'YYYY-MM-DD', inclusive. */
	endDate: string;
	/** Calendar days between startDate and endDate, inclusive. */
	days: number;
	reason?: string;
	status: LeaveStatus;
	decidedBy?: string;
	decidedAt?: number;
	createdAt: number;
	updatedAt: number;
}

// ── Payroll ─────────────────────────────────────────────────────────

export interface InsuranceRates {
	social: number;
	health: number;
	unemployment: number;
}

export interface PayrollConfig {
	employeeInsurance: InsuranceRates;
	employerInsurance: InsuranceRates;
	/** Personal PIT deduction per month (VND). */
	personalDeduction: number;
	/** Standard working days per month used for daily-rate maths. */
	standardWorkingDays: number;
}

export const DEFAULT_PAYROLL_CONFIG: PayrollConfig = {
	employeeInsurance: { social: 0.08, health: 0.015, unemployment: 0.01 },
	employerInsurance: { social: 0.175, health: 0.03, unemployment: 0.01 },
	personalDeduction: 11_000_000,
	standardWorkingDays: 26,
};

export interface TaxBracket {
	/** Upper bound of monthly taxable income for this bracket (VND). */
	upTo: number;
	rate: number;
}

/** Standard Vietnamese progressive monthly PIT table (7 brackets). */
export const PIT_BRACKETS: readonly TaxBracket[] = [
	{ upTo: 5_000_000, rate: 0.05 },
	{ upTo: 10_000_000, rate: 0.1 },
	{ upTo: 18_000_000, rate: 0.15 },
	{ upTo: 32_000_000, rate: 0.2 },
	{ upTo: 52_000_000, rate: 0.25 },
	{ upTo: 80_000_000, rate: 0.3 },
	{ upTo: Number.POSITIVE_INFINITY, rate: 0.35 },
];

/** Progressive PIT over a monthly taxable income (integer VND out). */
export function computePersonalIncomeTax(
	taxableIncome: number,
	brackets: readonly TaxBracket[] = PIT_BRACKETS,
): number {
	if (taxableIncome <= 0) return 0;
	let tax = 0;
	let lower = 0;
	for (const bracket of brackets) {
		if (taxableIncome <= lower) break;
		const slice = Math.min(taxableIncome, bracket.upTo) - lower;
		tax += slice * bracket.rate;
		lower = bracket.upTo;
	}
	return roundTo(tax);
}

export interface PayslipComputationInput {
	baseSalary: number;
	allowances: number;
	/** Working days denominator for this run (defaults from config). */
	workingDays: number;
	paidLeaveDays: number;
	unpaidLeaveDays: number;
	overtimeHours: number;
	overtimeRatePerHour: number;
	otherDeductions: number;
	config: PayrollConfig;
	pitBrackets?: readonly TaxBracket[];
}

export interface PayslipComputation {
	baseSalary: number;
	allowances: number;
	overtimeHours: number;
	overtimePay: number;
	unpaidLeaveDays: number;
	unpaidLeaveDeduction: number;
	paidLeaveDays: number;
	/** baseSalary + allowances + overtimePay - unpaidLeaveDeduction. */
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
	/** grossPay - employeeInsuranceTotal - incomeTax - otherDeductions. */
	netPay: number;
}

function insurancePart(base: number, rate: number): number {
	return applyRate(base, rate);
}

/** The reduced payroll formula — one pure function, fully testable. */
export function computePayslip(
	input: PayslipComputationInput,
): PayslipComputation {
	const { config } = input;
	const overtimePay = applyRate(input.overtimeHours, input.overtimeRatePerHour);
	const unpaidLeaveDeduction = divideTo(input.baseSalary * input.unpaidLeaveDays, input.workingDays);
	const grossPay =
		input.baseSalary +
		input.allowances +
		overtimePay -
		unpaidLeaveDeduction;
	const insuranceBase = input.baseSalary;
	const employeeSocial = insurancePart(
		insuranceBase,
		config.employeeInsurance.social,
	);
	const employeeHealth = insurancePart(
		insuranceBase,
		config.employeeInsurance.health,
	);
	const employeeUnemployment = insurancePart(
		insuranceBase,
		config.employeeInsurance.unemployment,
	);
	const employeeInsuranceTotal =
		employeeSocial + employeeHealth + employeeUnemployment;
	const employerSocial = insurancePart(
		insuranceBase,
		config.employerInsurance.social,
	);
	const employerHealth = insurancePart(
		insuranceBase,
		config.employerInsurance.health,
	);
	const employerUnemployment = insurancePart(
		insuranceBase,
		config.employerInsurance.unemployment,
	);
	const employerInsuranceTotal =
		employerSocial + employerHealth + employerUnemployment;
	const taxableIncome = Math.max(
		0,
		grossPay - employeeInsuranceTotal - config.personalDeduction,
	);
	const incomeTax = computePersonalIncomeTax(taxableIncome, input.pitBrackets);
	const netPay =
		grossPay - employeeInsuranceTotal - incomeTax - input.otherDeductions;
	return {
		baseSalary: input.baseSalary,
		allowances: input.allowances,
		overtimeHours: input.overtimeHours,
		overtimePay,
		unpaidLeaveDays: input.unpaidLeaveDays,
		unpaidLeaveDeduction,
		paidLeaveDays: input.paidLeaveDays,
		grossPay,
		insuranceBase,
		employeeSocial,
		employeeHealth,
		employeeUnemployment,
		employeeInsuranceTotal,
		employerSocial,
		employerHealth,
		employerUnemployment,
		employerInsuranceTotal,
		personalDeduction: config.personalDeduction,
		taxableIncome,
		incomeTax,
		otherDeductions: input.otherDeductions,
		netPay,
	};
}

export type PayrollRunStatus = "draft" | "posted" | "paid";

export interface Payslip extends PayslipComputation {
	id: string;
	tenantId: string;
	runId: string;
	employeeId: string;
	/** 'YYYY-MM'. */
	period: string;
	createdAt: number;
	/**
	 * Phase-2 (Batch 1): sales commission pulled into this payslip
	 * from the performance module (VND; already inside grossPay,
	 * netPay and the run totals once included).
	 */
	commission?: number;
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

export interface PayrollRun {
	id: string;
	tenantId: string;
	/** 'YYYY-MM'. */
	period: string;
	status: PayrollRunStatus;
	workingDays: number;
	payslips: Payslip[];
	totals: PayrollTotals;
	/** Journal recognising the payroll cost (Dr 642 / Cr 334+338+3335). */
	journalEntryId?: string;
	/** Journal settling the liability on payment (Dr 334 / Cr 111). */
	paymentJournalEntryId?: string;
	postedAt?: number;
	paidAt?: number;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/**
 * GAP-20: the tenant's store organisation model. `specialist` =
 * each employee works one function (the classic department store);
 * `all-in-one` = staff hold multiple job roles and switch context
 * per shift (user-accounts owns that mechanism). HRM owns this
 * declaration because it owns the org structure; consumers read
 * the config and apply their side of the policy.
 */
export type StoreOrgModel = "specialist" | "all-in-one";

export const STORE_ORG_MODELS: readonly StoreOrgModel[] = [
	"specialist",
	"all-in-one",
];

export interface StoreOrgConfig {
	tenantId: string;
	model: StoreOrgModel;
	updatedAt: number;
	updatedBy?: string;
}

// ── HR-RECRUIT-01: recruitment pipeline (Phase-2 Batch 10) ──────────

/**
 * A vacancy the pipeline recruits against. Postings carry the org
 * placement (department + position) a hired candidate inherits, so
 * conversion to an employee record needs no re-typing.
 */
export interface JobPosting {
	id: string;
	tenantId: string;
	/** Posting code, unique per tenant (e.g. REC-2026-01). */
	code: string;
	title: string;
	departmentId?: string;
	positionId?: string;
	/** Number of hires this posting is open for. */
	openings: number;
	status: "open" | "closed";
	createdAt: number;
	updatedAt: number;
}

/**
 * Pipeline stages in order. `hired` and `rejected` are terminal;
 * rejection is reachable from every non-terminal stage.
 */
export type CandidateStage =
	"applied" | "screening" | "interview" | "offer" | "hired" | "rejected";

export const CANDIDATE_STAGES: readonly CandidateStage[] = [
	"applied",
	"screening",
	"interview",
	"offer",
	"hired",
	"rejected",
];

export interface CandidateStageChange {
	stage: CandidateStage;
	/** Epoch milliseconds. */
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
	/** Full audit trail of stage changes, oldest first. */
	stageHistory: CandidateStageChange[];
	rejectionReason?: string;
	/**
	 * The employee record created from this candidate on conversion.
	 * Set exactly once — conversion is idempotent and always returns
	 * this record afterwards.
	 */
	employeeId?: string;
	createdAt: number;
	updatedAt: number;
}

/** Whole calendar days between two 'YYYY-MM-DD' dates, inclusive. */
export function inclusiveDays(startDate: string, endDate: string): number {
	const start = Date.parse(`${startDate}T00:00:00Z`);
	const end = Date.parse(`${endDate}T00:00:00Z`);
	if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
	return Math.round((end - start) / 86_400_000) + 1;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDateString(value: string): boolean {
	if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00Z`);
	// Date.parse rolls impossible dates over (2026-02-30 -> 2026-03-02);
	// a round-trip comparison rejects them as the invalid dates they are.
	return (
		!Number.isNaN(parsed.getTime()) &&
		parsed.toISOString().slice(0, 10) === value
	);
}
