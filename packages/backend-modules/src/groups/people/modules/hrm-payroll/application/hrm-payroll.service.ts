import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertOptionalEmail,
	assertOptionalPhoneVN,
	createCorrelationId,
	paginate,
	parsePageQuery,
	matchesSearch,
	getSetting,
	applyRate,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AccountingService } from "../../../../finance/modules/accounting/public";
import type { JournalLine } from "../../../../finance/modules/accounting/public";
import {
	CANDIDATE_STAGES,
	DEFAULT_PAYROLL_CONFIG,
	STORE_ORG_MODELS,
	computePersonalIncomeTax,
	computePayslip,
	inclusiveDays,
	isDateString,
} from "../domain/hrm-payroll";
import type {
	AttendanceRecord,
	Candidate,
	CandidateStage,
	ContractType,
	Department,
	Employee,
	EmployeeStatus,
	EmploymentContract,
	JobPosting,
	LeaveRequest,
	LeaveType,
	PayrollConfig,
	PayrollRun,
	PayrollTotals,
	Payslip,
	Position,
	StoreOrgConfig,
	StoreOrgModel,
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

function assertEnumValue<T extends string>(
	value: unknown,
	field: string,
	allowed: readonly T[],
): T {
	if (typeof value !== "string" || !allowed.includes(value as T)) {
		throw new ApiError(
			"INVALID_ENUM",
			`${field} must be one of: ${allowed.join(", ")}`,
			400,
		);
	}
	return value as T;
}

function assertOptionalEpoch(
	value: unknown,
	field: string,
): number | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		throw new ApiError(
			"INVALID_TIMESTAMP",
			`${field} must be a non-negative epoch-ms number`,
			400,
		);
	}
	return value;
}

function assertOptionalText(value: unknown, field: string): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	return assertNonEmptyString(value as string, field);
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
/**
 * Phase-2 (Batch 1): the commission source HRM pulls payroll
 * commissions from. The performance module registers its hooks on
 * construction (it owns the accruals); HRM never imports the
 * performance store, only this narrow contract.
 */
export interface CommissionHooks {
	/** Accrued (not yet included) commissions of one 'YYYY-MM' period. */
	listAccrued(
		tenantId: string,
		period: string,
	): { accrualId: string; employeeId: string; amount: number }[];
	/** Marks accruals as included in the given payroll run. */
	markIncluded(
		tenantId: string,
		accrualIds: string[],
		payrollRunId: string,
	): void;
}

/** HR-SHIFT-01: whether an employee may open a POS shift on a date. */
export interface ShiftEligibility {
	employeeId: string;
	/** 'YYYY-MM-DD' the verdict applies to. */
	date: string;
	eligible: boolean;
	/** Machine-readable blockers; empty when eligible. */
	reasons: (
		"employee-not-active" | "no-active-contract" | "on-approved-leave"
	)[];
}

export class HrmPayrollService {
	private readonly config: PayrollConfig;
	private commissionHooks?: CommissionHooks;

	constructor(
		private readonly store: HrmPayrollStore,
		private readonly deps: HrmPayrollServiceDeps,
	) {
		this.config = deps.config ?? DEFAULT_PAYROLL_CONFIG;
	}

	/**
	 * Effective payroll config for a tenant: the payroll.config
	 * setting (DB) over the injected/default config. A stored value
	 * with a broken shape falls back field-by-field to the default,
	 * so a bad setting can never turn a payslip into NaN.
	 */
	private configFor(tenantId: string): PayrollConfig {
		const stored = getSetting(tenantId, "payroll.config", this.config);
		const rate = (value: unknown, fallback: number): number =>
			typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1
				? value
				: fallback;
		const positive = (value: unknown, fallback: number): number =>
			typeof value === "number" && Number.isFinite(value) && value > 0
				? value
				: fallback;
		const employee = (stored?.employeeInsurance ?? {}) as unknown as Record<string, unknown>;
		const employer = (stored?.employerInsurance ?? {}) as unknown as Record<string, unknown>;
		return {
			employeeInsurance: {
				social: rate(employee.social, this.config.employeeInsurance.social),
				health: rate(employee.health, this.config.employeeInsurance.health),
				unemployment: rate(
					employee.unemployment,
					this.config.employeeInsurance.unemployment,
				),
			},
			employerInsurance: {
				social: rate(employer.social, this.config.employerInsurance.social),
				health: rate(employer.health, this.config.employerInsurance.health),
				unemployment: rate(
					employer.unemployment,
					this.config.employerInsurance.unemployment,
				),
			},
			personalDeduction: positive(
				stored?.personalDeduction,
				this.config.personalDeduction,
			),
			standardWorkingDays: positive(
				stored?.standardWorkingDays,
				this.config.standardWorkingDays,
			),
		};
	}

	/** PIT brackets from the payroll.pitBrackets setting (null = top). */
	private pitBracketsFor(
		tenantId: string,
	): readonly { upTo: number; rate: number }[] | undefined {
		const stored = getSetting(tenantId, "payroll.pitBrackets", [
			{ upTo: 5_000_000, rate: 0.05 },
			{ upTo: 10_000_000, rate: 0.1 },
			{ upTo: 18_000_000, rate: 0.15 },
			{ upTo: 32_000_000, rate: 0.2 },
			{ upTo: 52_000_000, rate: 0.25 },
			{ upTo: 80_000_000, rate: 0.3 },
			{ upTo: null, rate: 0.35 },
		] as { upTo: number | null; rate: number }[]);
		if (!Array.isArray(stored) || stored.length === 0) return undefined;
		const brackets: { upTo: number; rate: number }[] = [];
		let previous = 0;
		for (const bracket of stored) {
			const upTo =
				bracket?.upTo === null
					? Number.POSITIVE_INFINITY
					: bracket?.upTo;
			if (
				typeof upTo !== "number" ||
				!(upTo > previous) ||
				typeof bracket?.rate !== "number" ||
				bracket.rate < 0 ||
				bracket.rate > 1
			) {
				return undefined;
			}
			brackets.push({ upTo, rate: bracket.rate });
			previous = upTo;
		}
		return brackets;
	}

	/** Registered by the performance module (see CommissionHooks). */
	setCommissionHooks(hooks: CommissionHooks): void {
		this.commissionHooks = hooks;
	}

	// ── GAP-20: store organisation model ────────────────────────────

	/**
	 * The tenant's declared store model. Defaults to "specialist"
	 * (the classic one-function-per-employee model) until the tenant
	 * configures otherwise.
	 */
	getStoreOrgConfig(tenantId: string): StoreOrgConfig {
		return (
			this.store.getStoreOrgConfig(tenantId) ?? {
				tenantId: normalizeTenant(tenantId),
				model: "specialist",
				updatedAt: 0,
			}
		);
	}

	/**
	 * Declares (or changes) the store model. Switching to
	 * "all-in-one" is what licenses staff to hold several job roles
	 * and switch context per shift in user-accounts; HRM owns the
	 * declaration, user-accounts owns the mechanism.
	 */
	updateStoreOrgConfig(
		tenantId: string,
		input: { model: StoreOrgModel },
		options: CallOptions = {},
	): StoreOrgConfig {
		if (!input || !STORE_ORG_MODELS.includes(input.model)) {
			throw new ApiError(
				"INVALID_STORE_ORG_MODEL",
				"model must be specialist or all-in-one",
				400,
			);
		}
		const previous = this.getStoreOrgConfig(tenantId);
		const config: StoreOrgConfig = {
			tenantId: normalizeTenant(tenantId),
			model: input.model,
			updatedAt: Date.now(),
			updatedBy: options.actorId,
		};
		this.store.saveStoreOrgConfig(config);
		this.audit(
			options,
			config.tenantId,
			"hrm.store-org-config-updated",
			"store-org-config",
			config.tenantId,
			{ model: config.model },
			{ model: previous.model },
		);
		return config;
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
			this.departmentSnapshot(department),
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
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	updateDepartment(
		tenantId: string,
		departmentId: string,
		patch: { name?: string; parentId?: string },
		options: CallOptions = {},
	): Department {
		const department = this.getDepartment(tenantId, departmentId);
		if (patch.parentId) {
			this.getDepartment(tenantId, patch.parentId);
			// A department can never become its own ancestor.
			let cursor: string | undefined = patch.parentId;
			const seen = new Set<string>();
			while (cursor && !seen.has(cursor)) {
				if (cursor === departmentId) {
					throw new ApiError(
						"DEPARTMENT_PARENT_CYCLE",
						"A department cannot be its own ancestor",
						400,
					);
				}
				seen.add(cursor);
				cursor = this.store.findDepartment(tenantId, cursor)?.parentId;
			}
		}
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
		this.audit(
			options,
			updated.tenantId,
			"hrm.department-updated",
			"department",
			updated.id,
			this.departmentSnapshot(updated),
			this.departmentSnapshot(department),
		);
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
			this.positionSnapshot(position),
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
		const validator = new FieldValidator();
		let email: string | undefined;
		let phone: string | undefined;
		validator.check(() => {
			email = assertOptionalEmail(input.email);
		});
		validator.check(() => {
			phone = assertOptionalPhoneVN(input.phone);
		});
		validator.throwIfInvalid();
		const now = Date.now();
		const employee: Employee = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			code,
			fullName: assertNonEmptyString(input.fullName, "fullName"),
			email,
			phone,
			userId: assertOptionalText(input.userId, "userId"),
			departmentId: input.departmentId,
			positionId: input.positionId,
			status: "active",
			hiredAt: assertOptionalEpoch(input.hiredAt, "hiredAt") ?? now,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertEmployee(employee);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(
			{ ...options, correlationId },
			employee.tenantId,
			"hrm.employee-created",
			"employee",
			employee.id,
			this.employeeSnapshot(employee),
		);
		if (options.emitSideEffects !== false) {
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
		if (filter.status !== undefined) {
			assertEnumValue(filter.status, "status", ["active", "terminated"]);
		}
		const query = parsePageQuery(pageInput ?? {});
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
				if (
					!matchesSearch(
						filter.search,
						employee.code,
						employee.fullName,
						employee.email,
					)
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
		options: CallOptions = {},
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
			// Same validation as create: an edit must not smuggle in a
			// malformed email/phone the create path would reject.
			email:
				patch.email !== undefined
					? assertOptionalEmail(patch.email)
					: employee.email,
			phone:
				patch.phone !== undefined
					? assertOptionalPhoneVN(patch.phone)
					: employee.phone,
			userId:
				patch.userId !== undefined
					? assertOptionalText(patch.userId, "userId")
					: employee.userId,
			departmentId: patch.departmentId ?? employee.departmentId,
			positionId: patch.positionId ?? employee.positionId,
			status:
				patch.status !== undefined
					? assertEnumValue(patch.status, "status", [
							"active",
							"terminated",
						])
					: employee.status,
			updatedAt: Date.now(),
		};
		this.store.updateEmployee(updated);
		this.audit(
			options,
			updated.tenantId,
			"hrm.employee-updated",
			"employee",
			updated.id,
			this.employeeSnapshot(updated),
			this.employeeSnapshot(employee),
		);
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
		const type = assertEnumValue(input.type, "type", [
			"indefinite",
			"fixed-term",
			"probation",
			"seasonal",
		]);
		const startDate = assertOptionalEpoch(input.startDate, "startDate");
		const endDate = assertOptionalEpoch(input.endDate, "endDate");
		if (
			startDate !== undefined &&
			endDate !== undefined &&
			endDate < startDate
		) {
			throw new ApiError(
				"INVALID_CONTRACT_RANGE",
				"endDate must not precede startDate",
				400,
			);
		}
		const now = Date.now();
		const contract: EmploymentContract = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			employeeId: employee.id,
			type,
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
			startDate: startDate ?? now,
			endDate,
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
			this.contractSnapshot(contract),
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
			this.contractSnapshot(updated),
			this.contractSnapshot(contract),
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
			checkInAt: assertOptionalEpoch(input.at, "at") ?? now,
			updatedAt: now,
		};
		if (existing) this.store.updateAttendance(updated);
		else this.store.insertAttendance(updated);
		this.audit(
			options,
			updated.tenantId,
			"hrm.attendance-checked-in",
			"attendance-record",
			updated.id,
			this.attendanceSnapshot(updated),
			existing ? this.attendanceSnapshot(existing) : undefined,
		);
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
		const at = assertOptionalEpoch(input.at, "at") ?? Date.now();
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
		this.audit(
			options,
			updated.tenantId,
			"hrm.attendance-checked-out",
			"attendance-record",
			updated.id,
			this.attendanceSnapshot(updated),
			this.attendanceSnapshot(existing),
		);
		return updated;
	}

	listAttendance(
		tenantId: string,
		filter: { employeeId?: string; from?: string; to?: string } = {},
	): AttendanceRecord[] {
		if (filter.from !== undefined) assertDate(filter.from, "from");
		if (filter.to !== undefined) assertDate(filter.to, "to");
		return (
			this.store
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
				// Newest first (admin list convention): latest date, then
				// latest record within the day.
				.sort((a, b) =>
					a.date < b.date
						? 1
						: a.date > b.date
							? -1
							: b.createdAt - a.createdAt,
				)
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
		const type = assertEnumValue(input.type, "type", [
			"annual",
			"sick",
			"unpaid",
			"other",
		]);
		if (input.paid !== undefined && typeof input.paid !== "boolean") {
			throw new ApiError("INVALID_PAID", "paid must be a boolean", 400);
		}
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
			type,
			paid: input.paid ?? type !== "unpaid",
			startDate,
			endDate,
			days,
			reason: assertOptionalText(input.reason, "reason"),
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
			this.leaveSnapshot(request),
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
		const decision = assertEnumValue(input?.decision, "decision", [
			"approved",
			"rejected",
		]);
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
			status: decision,
			decidedBy: options.actorId,
			decidedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateLeaveRequest(updated);
		this.audit(
			options,
			updated.tenantId,
			`hrm.leave-${decision}`,
			"leave-request",
			updated.id,
			this.leaveSnapshot(updated),
			this.leaveSnapshot(request),
		);
		return updated;
	}

	listLeaveRequests(
		tenantId: string,
		filter: { employeeId?: string; status?: LeaveRequest["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<LeaveRequest> {
		if (filter.status !== undefined) {
			assertEnumValue(filter.status, "status", [
				"draft",
				"approved",
				"rejected",
				"cancelled",
			]);
		}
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

	// ── Shift eligibility (HR-SHIFT-01) ─────────────────────────────────

	/**
	 * Whether an employee may work a POS shift on a date (default:
	 * today, UTC). Eligible means: the employee is active, holds an
	 * active contract, and has no approved leave covering the date.
	 * POS consumes this verdict by employee ID when opening a shift;
	 * HRM stays the single source of the underlying facts.
	 */
	getShiftEligibility(
		tenantId: string,
		employeeId: string,
		date?: string,
	): ShiftEligibility {
		const employee = this.getEmployee(tenantId, employeeId);
		const day = date ?? new Date().toISOString().slice(0, 10);
		if (!isDateString(day)) {
			throw new ApiError(
				"INVALID_DATE",
				"date must be a 'YYYY-MM-DD' date string",
				400,
			);
		}
		const reasons: ShiftEligibility["reasons"] = [];
		if (employee.status !== "active") reasons.push("employee-not-active");
		if (!this.getActiveContract(tenantId, employee.id)) {
			reasons.push("no-active-contract");
		}
		const onLeave = this.store
			.listLeaveRequests(tenantId)
			.some(
				(leave) =>
					leave.employeeId === employee.id &&
					leave.status === "approved" &&
					leave.startDate <= day &&
					day <= leave.endDate,
			);
		if (onLeave) reasons.push("on-approved-leave");
		return {
			employeeId: employee.id,
			date: day,
			eligible: reasons.length === 0,
			reasons,
		};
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
			input.workingDays ?? this.configFor(tenantId).standardWorkingDays;
		if (!Number.isInteger(workingDays) || workingDays <= 0) {
			throw new ApiError(
				"INVALID_WORKING_DAYS",
				"workingDays must be a positive integer",
				400,
			);
		}
		if (
			input.adjustments !== undefined &&
			!Array.isArray(input.adjustments)
		) {
			throw new ApiError(
				"INVALID_ADJUSTMENTS",
				"adjustments must be an array",
				400,
			);
		}
		for (const entry of input.adjustments ?? []) {
			if (!entry || typeof entry !== "object") {
				throw new ApiError(
					"INVALID_ADJUSTMENTS",
					"Each adjustment must be an object",
					400,
				);
			}
			assertNonEmptyString(entry.employeeId, "adjustments[].employeeId");
			if (
				entry.overtimeHours !== undefined &&
				(typeof entry.overtimeHours !== "number" ||
					!Number.isFinite(entry.overtimeHours) ||
					entry.overtimeHours < 0)
			) {
				throw new ApiError(
					"INVALID_ADJUSTMENTS",
					"overtimeHours must be a non-negative number",
					400,
				);
			}
			if (entry.otherDeductions !== undefined) {
				assertMoney(entry.otherDeductions, "otherDeductions");
			}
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
				applyRate(contract.baseSalary / (workingDays * 8), 1.5);
			const computation = computePayslip({
				baseSalary: contract.baseSalary,
				allowances: contract.allowances,
				workingDays,
				paidLeaveDays,
				unpaidLeaveDays,
				overtimeHours,
				overtimeRatePerHour,
				otherDeductions: adjustment?.otherDeductions ?? 0,
				config: this.configFor(tenantId),
				pitBrackets: this.pitBracketsFor(tenantId),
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
			this.payrollRunSnapshot(run),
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
	 * Phase-2 (Batch 1): pulls the period's accrued sales commissions
	 * (performance module, via the registered CommissionHooks) into a
	 * DRAFT run. Each affected payslip is recomputed with the
	 * commission inside gross pay: the insurance base stays the
	 * contract salary, PIT is re-run on the new taxable income, and the
	 * run totals move by the exact deltas. Accruals of employees with
	 * no payslip in this run stay accrued for a later run. Inclusion is
	 * retry-safe: included accruals are never listed again.
	 */
	includeCommissions(
		tenantId: string,
		runId: string,
		options: CallOptions = {},
	): {
		run: PayrollRun;
		includedAccrualIds: string[];
		totalCommission: number;
	} {
		const run = this.getPayrollRun(tenantId, runId);
		if (run.status !== "draft") {
			throw new ApiError(
				"PAYROLL_RUN_NOT_DRAFT",
				"Commissions can only be included in a draft payroll run",
				409,
				{ status: run.status },
			);
		}
		if (!this.commissionHooks) {
			throw new ApiError(
				"COMMISSION_SOURCE_UNAVAILABLE",
				"No commission source is wired (the performance module registers it)",
				501,
			);
		}
		const beforeRun = this.payrollRunSnapshot(run);
		const accrued = this.commissionHooks.listAccrued(tenantId, run.period);
		const byEmployee = new Map<string, { amount: number; ids: string[] }>();
		for (const entry of accrued) {
			const group = byEmployee.get(entry.employeeId) ?? {
				amount: 0,
				ids: [],
			};
			group.amount += entry.amount;
			group.ids.push(entry.accrualId);
			byEmployee.set(entry.employeeId, group);
		}
		// Work on a copy: mutating the stored run in place meant a
		// markIncluded failure left totals changed but unaudited,
		// and a retry would double-count the same commissions.
		const updated: PayrollRun = {
			...run,
			payslips: run.payslips.map((payslip) => ({ ...payslip })),
			totals: { ...run.totals },
		};
		const includedAccrualIds: string[] = [];
		let totalCommission = 0;
		for (const [employeeId, group] of byEmployee) {
			const payslip = updated.payslips.find(
				(entry) => entry.employeeId === employeeId,
			);
			if (!payslip) continue;
			const taxBefore = payslip.incomeTax;
			payslip.commission = (payslip.commission ?? 0) + group.amount;
			payslip.grossPay += group.amount;
			payslip.taxableIncome = Math.max(
				0,
				payslip.grossPay -
					payslip.employeeInsuranceTotal -
					payslip.personalDeduction,
			);
			payslip.incomeTax = computePersonalIncomeTax(
				payslip.taxableIncome,
				this.pitBracketsFor(tenantId),
			);
			const taxDelta = payslip.incomeTax - taxBefore;
			payslip.netPay += group.amount - taxDelta;
			updated.totals.grossTotal += group.amount;
			updated.totals.incomeTaxTotal += taxDelta;
			updated.totals.netTotal += group.amount - taxDelta;
			includedAccrualIds.push(...group.ids);
			totalCommission += group.amount;
		}
		if (includedAccrualIds.length === 0)
			return { run, includedAccrualIds, totalCommission };
		// Mark first: if the commission source refuses, the stored
		// run is untouched and the call can be retried as-is.
		this.commissionHooks.markIncluded(
			tenantId,
			includedAccrualIds,
			run.id,
		);
		updated.updatedAt = Date.now();
		this.store.updatePayrollRun(updated);
		this.audit(
			options,
			updated.tenantId,
			"hrm.commissions-included",
			"payroll-run",
			updated.id,
			{
				...this.payrollRunSnapshot(updated),
				accrualCount: includedAccrualIds.length,
				totalCommission,
			},
			beforeRun,
		);
		return { run: updated, includedAccrualIds, totalCommission };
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
		this.audit(
			{ ...options, correlationId },
			updated.tenantId,
			"hrm.payroll-posted",
			"payroll-run",
			updated.id,
			this.payrollRunSnapshot(updated),
			this.payrollRunSnapshot(run),
		);
		if (options.emitSideEffects !== false) {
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
		this.audit(
			{ ...options, correlationId },
			updated.tenantId,
			"hrm.payroll-paid",
			"payroll-run",
			updated.id,
			this.payrollRunSnapshot(updated),
			this.payrollRunSnapshot(run),
		);
		if (options.emitSideEffects !== false) {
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
		const standardDayMinutes = getNumberSetting(tenantId, "payroll.standardDayMinutes", STANDARD_DAY_MINUTES);
		for (const record of this.store.listAttendance(tenantId)) {
			if (record.employeeId !== employeeId) continue;
			if (!record.date.startsWith(period)) continue;
			minutes += Math.max(0, record.workedMinutes - standardDayMinutes);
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

	// ── HR-RECRUIT-01: recruitment pipeline (Phase-2 Batch 10) ──────

	createJobPosting(
		tenantId: string,
		input: {
			code: string;
			title: string;
			departmentId?: string;
			positionId?: string;
			openings?: number;
		},
		options: CallOptions = {},
	): JobPosting {
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (this.store.findJobPostingByCode(tenantId, code)) {
			throw new ApiError(
				"JOB_POSTING_CODE_TAKEN",
				`Job posting code already exists: ${code}`,
				409,
			);
		}
		if (input.departmentId)
			this.getDepartment(tenantId, input.departmentId);
		if (input.positionId) this.getPosition(tenantId, input.positionId);
		const openings = input.openings ?? 1;
		if (!Number.isInteger(openings) || openings <= 0) {
			throw new ApiError(
				"INVALID_OPENINGS",
				"openings must be a positive integer",
				400,
			);
		}
		const now = Date.now();
		const posting: JobPosting = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			code,
			title: assertNonEmptyString(input.title, "title"),
			departmentId: input.departmentId,
			positionId: input.positionId,
			openings,
			status: "open",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertJobPosting(posting);
		this.audit(
			options,
			posting.tenantId,
			"hrm.job-posting-created",
			"job-posting",
			posting.id,
			this.jobPostingSnapshot(posting),
		);
		return posting;
	}

	getJobPosting(tenantId: string, postingId: string): JobPosting {
		const posting = this.store.findJobPosting(tenantId, postingId);
		if (!posting)
			throw new ApiError(
				"JOB_POSTING_NOT_FOUND",
				"Job posting not found",
				404,
			);
		return posting;
	}

	listJobPostings(
		tenantId: string,
		filter: { status?: "open" | "closed"; departmentId?: string } = {},
	): JobPosting[] {
		if (filter.status !== undefined) {
			assertEnumValue(filter.status, "status", ["open", "closed"]);
		}
		return this.store
			.listJobPostings(tenantId)
			.filter((posting) => {
				if (
					filter.status !== undefined &&
					posting.status !== filter.status
				)
					return false;
				if (
					filter.departmentId !== undefined &&
					posting.departmentId !== filter.departmentId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	updateJobPosting(
		tenantId: string,
		postingId: string,
		input: {
			title?: string;
			openings?: number;
			status?: "open" | "closed";
		},
		options: CallOptions = {},
	): JobPosting {
		const current = this.getJobPosting(tenantId, postingId);
		if (
			input.openings !== undefined &&
			(!Number.isInteger(input.openings) || input.openings <= 0)
		) {
			throw new ApiError(
				"INVALID_OPENINGS",
				"openings must be a positive integer",
				400,
			);
		}
		const updated: JobPosting = {
			...current,
			title:
				input.title === undefined
					? current.title
					: assertNonEmptyString(input.title, "title"),
			openings: input.openings ?? current.openings,
			status:
				input.status !== undefined
					? assertEnumValue(input.status, "status", [
							"open",
							"closed",
						])
					: current.status,
			updatedAt: Date.now(),
		};
		this.store.updateJobPosting(updated);
		this.audit(
			options,
			updated.tenantId,
			"hrm.job-posting-updated",
			"job-posting",
			updated.id,
			this.jobPostingSnapshot(updated),
			this.jobPostingSnapshot(current),
		);
		return updated;
	}

	createCandidate(
		tenantId: string,
		input: {
			postingId: string;
			fullName: string;
			email?: string;
			phone?: string;
		},
		options: CallOptions = {},
	): Candidate {
		const posting = this.getJobPosting(tenantId, input.postingId);
		if (posting.status !== "open") {
			throw new ApiError(
				"JOB_POSTING_CLOSED",
				"Candidates can only apply to an open posting",
				409,
			);
		}
		const now = Date.now();
		const candidate: Candidate = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			postingId: posting.id,
			fullName: assertNonEmptyString(input.fullName, "fullName"),
			email: assertOptionalEmail(input.email),
			phone: assertOptionalPhoneVN(input.phone),
			stage: "applied",
			stageHistory: [
				{ stage: "applied", at: now, actorId: options.actorId },
			],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCandidate(candidate);
		this.audit(
			options,
			candidate.tenantId,
			"hrm.candidate-created",
			"candidate",
			candidate.id,
			this.candidateSnapshot(candidate),
		);
		return candidate;
	}

	getCandidate(tenantId: string, candidateId: string): Candidate {
		const candidate = this.store.findCandidate(tenantId, candidateId);
		if (!candidate)
			throw new ApiError(
				"CANDIDATE_NOT_FOUND",
				"Candidate not found",
				404,
			);
		return candidate;
	}

	listCandidates(
		tenantId: string,
		filter: { postingId?: string; stage?: CandidateStage } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Candidate> {
		if (filter.stage !== undefined) {
			assertEnumValue(filter.stage, "stage", CANDIDATE_STAGES);
		}
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCandidates(tenantId)
			.filter((candidate) => {
				if (
					filter.postingId !== undefined &&
					candidate.postingId !== filter.postingId
				)
					return false;
				if (
					filter.stage !== undefined &&
					candidate.stage !== filter.stage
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

	/**
	 * Move a candidate along the pipeline. Forward moves follow the
	 * stage order (skipping a stage is allowed — a strong candidate
	 * can go straight to an offer); `rejected` is reachable from any
	 * non-terminal stage and needs a reason; terminal stages
	 * (`hired`, `rejected`) never move again. Every move lands in the
	 * candidate's stage history and the audit log.
	 */
	moveCandidateStage(
		tenantId: string,
		candidateId: string,
		input: {
			stage: CandidateStage;
			note?: string;
			rejectionReason?: string;
		},
		options: CallOptions = {},
	): Candidate {
		const candidate = this.getCandidate(tenantId, candidateId);
		if (!CANDIDATE_STAGES.includes(input.stage)) {
			throw new ApiError(
				"INVALID_CANDIDATE_STAGE",
				`Unknown candidate stage: ${String(input.stage)}`,
				400,
			);
		}
		const from = candidate.stage;
		const terminal = from === "hired" || from === "rejected";
		const forward =
			CANDIDATE_STAGES.indexOf(input.stage) >
			CANDIDATE_STAGES.indexOf(from);
		if (terminal || (!forward && input.stage !== "rejected")) {
			throw new ApiError(
				"INVALID_STAGE_TRANSITION",
				`Candidate cannot move from ${from} to ${input.stage}`,
				409,
			);
		}
		if (input.stage === "rejected") {
			assertNonEmptyString(input.rejectionReason, "rejectionReason");
		}
		const now = Date.now();
		const updated: Candidate = {
			...candidate,
			stage: input.stage,
			rejectionReason:
				input.stage === "rejected"
					? input.rejectionReason
					: candidate.rejectionReason,
			stageHistory: [
				...candidate.stageHistory,
				{
					stage: input.stage,
					at: now,
					actorId: options.actorId,
					note: assertOptionalText(input.note, "note"),
				},
			],
			updatedAt: now,
		};
		this.store.updateCandidate(updated);
		this.audit(
			options,
			updated.tenantId,
			"hrm.candidate-stage-changed",
			"candidate",
			updated.id,
			{ ...this.candidateSnapshot(updated), from, to: input.stage },
			this.candidateSnapshot(candidate),
		);
		return updated;
	}

	/**
	 * Convert a hired candidate into an employee record, pre-filled
	 * from the candidate and the posting's org placement (the card's
	 * acceptance criterion). Idempotent: a candidate converts exactly
	 * once — a second call returns the record the first one created.
	 * The employee code defaults to the next free NV-### code and can
	 * be overridden by the caller.
	 */
	convertCandidateToEmployee(
		tenantId: string,
		candidateId: string,
		input: {
			employeeCode?: string;
			departmentId?: string;
			positionId?: string;
			hiredAt?: number;
		} = {},
		options: CallOptions = {},
	): Employee {
		const candidate = this.getCandidate(tenantId, candidateId);
		if (candidate.employeeId) {
			return this.getEmployee(tenantId, candidate.employeeId);
		}
		if (candidate.stage !== "hired") {
			throw new ApiError(
				"CANDIDATE_NOT_HIRED",
				"Only a hired candidate can be converted to an employee",
				409,
				{ stage: candidate.stage },
			);
		}
		const posting = this.getJobPosting(tenantId, candidate.postingId);
		const employee = this.createEmployee(
			tenantId,
			{
				code: input.employeeCode ?? this.nextEmployeeCode(tenantId),
				fullName: candidate.fullName,
				email: candidate.email,
				phone: candidate.phone,
				departmentId: input.departmentId ?? posting.departmentId,
				positionId: input.positionId ?? posting.positionId,
				hiredAt: input.hiredAt,
			},
			options,
		);
		const updated: Candidate = {
			...candidate,
			employeeId: employee.id,
			updatedAt: Date.now(),
		};
		this.store.updateCandidate(updated);
		this.audit(
			options,
			updated.tenantId,
			"hrm.candidate-converted",
			"candidate",
			updated.id,
			{
				...this.candidateSnapshot(updated),
				employeeCode: employee.code,
			},
			this.candidateSnapshot(candidate),
		);
		return employee;
	}

	/** Next free NV-### employee code (fills the first gap). */
	private nextEmployeeCode(tenantId: string): string {
		for (let sequence = 1; ; sequence += 1) {
			const code = `NV-${String(sequence).padStart(3, "0")}`;
			if (!this.store.findEmployeeByCode(tenantId, code)) return code;
		}
	}

	// ── Audit allowlist snapshots ─────────────────────────────────────
	// Operational fields only: never per-person salary amounts
	// (contract base/allowances, payslip lines), email/phone values,
	// leave reasons or rejection reasons. Payroll runs log totals and
	// status only. Presence booleans keep contact changes visible
	// without copying the values into the trail.

	private departmentSnapshot(
		department: Department,
	): Record<string, unknown> {
		return {
			code: department.code,
			name: department.name,
			parentId: department.parentId ?? null,
		};
	}

	private positionSnapshot(position: Position): Record<string, unknown> {
		return {
			code: position.code,
			title: position.title,
			departmentId: position.departmentId ?? null,
		};
	}

	private employeeSnapshot(employee: Employee): Record<string, unknown> {
		return {
			code: employee.code,
			fullName: employee.fullName,
			status: employee.status,
			departmentId: employee.departmentId ?? null,
			positionId: employee.positionId ?? null,
			userId: employee.userId ?? null,
			hasEmail: employee.email !== undefined,
			hasPhone: employee.phone !== undefined,
		};
	}

	private contractSnapshot(
		contract: EmploymentContract,
	): Record<string, unknown> {
		return {
			employeeId: contract.employeeId,
			type: contract.type,
			status: contract.status,
			startDate: contract.startDate,
			endDate: contract.endDate ?? null,
			hasAllowances: contract.allowances > 0,
			hasOvertimeRate: contract.overtimeRatePerHour !== undefined,
		};
	}

	private attendanceSnapshot(
		record: AttendanceRecord,
	): Record<string, unknown> {
		return {
			employeeId: record.employeeId,
			date: record.date,
			checkInAt: record.checkInAt ?? null,
			checkOutAt: record.checkOutAt ?? null,
			workedMinutes: record.workedMinutes,
		};
	}

	private leaveSnapshot(request: LeaveRequest): Record<string, unknown> {
		return {
			employeeId: request.employeeId,
			type: request.type,
			paid: request.paid,
			startDate: request.startDate,
			endDate: request.endDate,
			days: request.days,
			status: request.status,
			decidedBy: request.decidedBy ?? null,
		};
	}

	private payrollRunSnapshot(run: PayrollRun): Record<string, unknown> {
		return {
			period: run.period,
			status: run.status,
			workingDays: run.workingDays,
			employeeCount: run.totals.employeeCount,
			grossTotal: run.totals.grossTotal,
			incomeTaxTotal: run.totals.incomeTaxTotal,
			netTotal: run.totals.netTotal,
			journalEntryId: run.journalEntryId ?? null,
			paymentJournalEntryId: run.paymentJournalEntryId ?? null,
		};
	}

	private jobPostingSnapshot(posting: JobPosting): Record<string, unknown> {
		return {
			code: posting.code,
			title: posting.title,
			departmentId: posting.departmentId ?? null,
			positionId: posting.positionId ?? null,
			openings: posting.openings,
			status: posting.status,
		};
	}

	private candidateSnapshot(candidate: Candidate): Record<string, unknown> {
		return {
			postingId: candidate.postingId,
			fullName: candidate.fullName,
			stage: candidate.stage,
			employeeId: candidate.employeeId ?? null,
			hasEmail: candidate.email !== undefined,
			hasPhone: candidate.phone !== undefined,
			hasRejectionReason: candidate.rejectionReason !== undefined,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "hrm-payroll",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
