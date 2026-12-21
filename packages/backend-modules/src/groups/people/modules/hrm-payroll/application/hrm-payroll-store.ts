import type {
	AttendanceRecord,
	Candidate,
	Department,
	Employee,
	EmploymentContract,
	JobPosting,
	LeaveRequest,
	PayrollRun,
	Position,
	StoreOrgConfig,
} from "../domain/hrm-payroll";

/**
 * Storage contract for the HRM & payroll module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour — rows are
 * only ever visible to their own tenant.
 */
export interface HrmPayrollStore {
	insertDepartment(department: Department): void;
	updateDepartment(department: Department): void;
	listDepartments(tenantId: string): Department[];
	findDepartment(
		tenantId: string,
		departmentId: string,
	): Department | undefined;
	findDepartmentByCode(
		tenantId: string,
		code: string,
	): Department | undefined;
	insertPosition(position: Position): void;
	listPositions(tenantId: string): Position[];
	findPosition(tenantId: string, positionId: string): Position | undefined;
	findPositionByCode(tenantId: string, code: string): Position | undefined;
	insertEmployee(employee: Employee): void;
	updateEmployee(employee: Employee): void;
	listEmployees(tenantId: string): Employee[];
	findEmployee(tenantId: string, employeeId: string): Employee | undefined;
	findEmployeeByCode(tenantId: string, code: string): Employee | undefined;
	insertContract(contract: EmploymentContract): void;
	updateContract(contract: EmploymentContract): void;
	listContracts(tenantId: string): EmploymentContract[];
	findContract(
		tenantId: string,
		contractId: string,
	): EmploymentContract | undefined;
	insertAttendance(record: AttendanceRecord): void;
	updateAttendance(record: AttendanceRecord): void;
	listAttendance(tenantId: string): AttendanceRecord[];
	findAttendance(
		tenantId: string,
		employeeId: string,
		date: string,
	): AttendanceRecord | undefined;
	insertLeaveRequest(request: LeaveRequest): void;
	updateLeaveRequest(request: LeaveRequest): void;
	listLeaveRequests(tenantId: string): LeaveRequest[];
	findLeaveRequest(
		tenantId: string,
		leaveId: string,
	): LeaveRequest | undefined;
	insertPayrollRun(run: PayrollRun): void;
	updatePayrollRun(run: PayrollRun): void;
	listPayrollRuns(tenantId: string): PayrollRun[];
	findPayrollRun(tenantId: string, runId: string): PayrollRun | undefined;
	findPayrollRunByPeriod(
		tenantId: string,
		period: string,
	): PayrollRun | undefined;
	/** GAP-20: one store-org config per tenant. */
	getStoreOrgConfig(tenantId: string): StoreOrgConfig | undefined;
	saveStoreOrgConfig(config: StoreOrgConfig): void;
	// HR-RECRUIT-01 (Phase-2 Batch 10): postings + candidates.
	insertJobPosting(posting: JobPosting): void;
	updateJobPosting(posting: JobPosting): void;
	listJobPostings(tenantId: string): JobPosting[];
	findJobPosting(tenantId: string, postingId: string): JobPosting | undefined;
	findJobPostingByCode(
		tenantId: string,
		code: string,
	): JobPosting | undefined;
	insertCandidate(candidate: Candidate): void;
	updateCandidate(candidate: Candidate): void;
	listCandidates(tenantId: string): Candidate[];
	findCandidate(tenantId: string, candidateId: string): Candidate | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function bucket<T>(map: Map<string, T[]>, tenantId: string): T[] {
	const key = tenantKey(tenantId);
	const list = map.get(key) ?? [];
	map.set(key, list);
	return list;
}

function replace<T extends { id: string }>(list: T[], item: T): void {
	const index = list.findIndex((entry) => entry.id === item.id);
	if (index >= 0) list[index] = item;
}

/** In-memory HrmPayrollStore keyed by tenant. */
export class InMemoryHrmPayrollStore implements HrmPayrollStore {
	private readonly departments = new Map<string, Department[]>();
	private readonly positions = new Map<string, Position[]>();
	private readonly employees = new Map<string, Employee[]>();
	private readonly contracts = new Map<string, EmploymentContract[]>();
	private readonly attendance = new Map<string, AttendanceRecord[]>();
	private readonly leaveRequests = new Map<string, LeaveRequest[]>();
	private readonly payrollRuns = new Map<string, PayrollRun[]>();
	private readonly storeOrgConfigs = new Map<string, StoreOrgConfig>();
	private readonly jobPostings = new Map<string, JobPosting[]>();
	private readonly candidates = new Map<string, Candidate[]>();

	insertDepartment(department: Department): void {
		bucket(this.departments, department.tenantId).push(department);
	}
	updateDepartment(department: Department): void {
		replace(bucket(this.departments, department.tenantId), department);
	}
	listDepartments(tenantId: string): Department[] {
		return [...(this.departments.get(tenantKey(tenantId)) ?? [])];
	}
	findDepartment(
		tenantId: string,
		departmentId: string,
	): Department | undefined {
		return this.listDepartments(tenantId).find(
			(entry) => entry.id === departmentId,
		);
	}
	findDepartmentByCode(
		tenantId: string,
		code: string,
	): Department | undefined {
		return this.listDepartments(tenantId).find(
			(entry) => entry.code === code,
		);
	}

	insertPosition(position: Position): void {
		bucket(this.positions, position.tenantId).push(position);
	}
	listPositions(tenantId: string): Position[] {
		return [...(this.positions.get(tenantKey(tenantId)) ?? [])];
	}
	findPosition(tenantId: string, positionId: string): Position | undefined {
		return this.listPositions(tenantId).find(
			(entry) => entry.id === positionId,
		);
	}
	findPositionByCode(tenantId: string, code: string): Position | undefined {
		return this.listPositions(tenantId).find(
			(entry) => entry.code === code,
		);
	}

	insertEmployee(employee: Employee): void {
		bucket(this.employees, employee.tenantId).push(employee);
	}
	updateEmployee(employee: Employee): void {
		replace(bucket(this.employees, employee.tenantId), employee);
	}
	listEmployees(tenantId: string): Employee[] {
		return [...(this.employees.get(tenantKey(tenantId)) ?? [])];
	}
	findEmployee(tenantId: string, employeeId: string): Employee | undefined {
		return this.listEmployees(tenantId).find(
			(entry) => entry.id === employeeId,
		);
	}
	findEmployeeByCode(tenantId: string, code: string): Employee | undefined {
		return this.listEmployees(tenantId).find(
			(entry) => entry.code === code,
		);
	}

	insertContract(contract: EmploymentContract): void {
		bucket(this.contracts, contract.tenantId).push(contract);
	}
	updateContract(contract: EmploymentContract): void {
		replace(bucket(this.contracts, contract.tenantId), contract);
	}
	listContracts(tenantId: string): EmploymentContract[] {
		return [...(this.contracts.get(tenantKey(tenantId)) ?? [])];
	}
	findContract(
		tenantId: string,
		contractId: string,
	): EmploymentContract | undefined {
		return this.listContracts(tenantId).find(
			(entry) => entry.id === contractId,
		);
	}

	insertAttendance(record: AttendanceRecord): void {
		bucket(this.attendance, record.tenantId).push(record);
	}
	updateAttendance(record: AttendanceRecord): void {
		replace(bucket(this.attendance, record.tenantId), record);
	}
	listAttendance(tenantId: string): AttendanceRecord[] {
		return [...(this.attendance.get(tenantKey(tenantId)) ?? [])];
	}
	findAttendance(
		tenantId: string,
		employeeId: string,
		date: string,
	): AttendanceRecord | undefined {
		return this.listAttendance(tenantId).find(
			(entry) => entry.employeeId === employeeId && entry.date === date,
		);
	}

	insertLeaveRequest(request: LeaveRequest): void {
		bucket(this.leaveRequests, request.tenantId).push(request);
	}
	updateLeaveRequest(request: LeaveRequest): void {
		replace(bucket(this.leaveRequests, request.tenantId), request);
	}
	listLeaveRequests(tenantId: string): LeaveRequest[] {
		return [...(this.leaveRequests.get(tenantKey(tenantId)) ?? [])];
	}
	findLeaveRequest(
		tenantId: string,
		leaveId: string,
	): LeaveRequest | undefined {
		return this.listLeaveRequests(tenantId).find(
			(entry) => entry.id === leaveId,
		);
	}

	insertPayrollRun(run: PayrollRun): void {
		bucket(this.payrollRuns, run.tenantId).push(run);
	}
	updatePayrollRun(run: PayrollRun): void {
		replace(bucket(this.payrollRuns, run.tenantId), run);
	}
	listPayrollRuns(tenantId: string): PayrollRun[] {
		return [...(this.payrollRuns.get(tenantKey(tenantId)) ?? [])];
	}
	findPayrollRun(tenantId: string, runId: string): PayrollRun | undefined {
		return this.listPayrollRuns(tenantId).find(
			(entry) => entry.id === runId,
		);
	}
	findPayrollRunByPeriod(
		tenantId: string,
		period: string,
	): PayrollRun | undefined {
		return this.listPayrollRuns(tenantId).find(
			(entry) => entry.period === period,
		);
	}

	getStoreOrgConfig(tenantId: string): StoreOrgConfig | undefined {
		return this.storeOrgConfigs.get(tenantKey(tenantId));
	}
	saveStoreOrgConfig(config: StoreOrgConfig): void {
		this.storeOrgConfigs.set(tenantKey(config.tenantId), config);
	}

	insertJobPosting(posting: JobPosting): void {
		bucket(this.jobPostings, posting.tenantId).push(posting);
	}
	updateJobPosting(posting: JobPosting): void {
		replace(bucket(this.jobPostings, posting.tenantId), posting);
	}
	listJobPostings(tenantId: string): JobPosting[] {
		return [...(this.jobPostings.get(tenantKey(tenantId)) ?? [])];
	}
	findJobPosting(
		tenantId: string,
		postingId: string,
	): JobPosting | undefined {
		return this.listJobPostings(tenantId).find(
			(entry) => entry.id === postingId,
		);
	}
	findJobPostingByCode(
		tenantId: string,
		code: string,
	): JobPosting | undefined {
		return this.listJobPostings(tenantId).find(
			(entry) => entry.code === code,
		);
	}

	insertCandidate(candidate: Candidate): void {
		bucket(this.candidates, candidate.tenantId).push(candidate);
	}
	updateCandidate(candidate: Candidate): void {
		replace(bucket(this.candidates, candidate.tenantId), candidate);
	}
	listCandidates(tenantId: string): Candidate[] {
		return [...(this.candidates.get(tenantKey(tenantId)) ?? [])];
	}
	findCandidate(
		tenantId: string,
		candidateId: string,
	): Candidate | undefined {
		return this.listCandidates(tenantId).find(
			(entry) => entry.id === candidateId,
		);
	}

	/** UP26 P1 records (journeys, seams, batches) kept in this store so
	 * the snapshot persistence layer durably saves them with the module. */
	private readonly up26Records = new Map<string, unknown[]>();

	up26List<T>(tenantId: string, kind: string): T[] {
		return [
			...((this.up26Records.get(
				`${tenantId.trim().toLowerCase()}|${kind}`,
			) ?? []) as T[]),
		];
	}

	up26Insert<T>(tenantId: string, kind: string, row: T): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = this.up26Records.get(key) ?? [];
		list.push(row);
		this.up26Records.set(key, list);
		return row;
	}

	up26Update<T extends { id: string }>(
		tenantId: string,
		kind: string,
		row: T,
	): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = (this.up26Records.get(key) ?? []) as T[];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
		else list.push(row);
		this.up26Records.set(key, list as unknown[]);
		return row;
	}
}
