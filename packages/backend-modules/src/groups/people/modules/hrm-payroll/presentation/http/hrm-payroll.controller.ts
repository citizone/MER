import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { HrmPayrollService } from "../../application/hrm-payroll.service";
import { HrmUp26Service } from "../../application/up26-p1.service";
import type { PayrollAdjustment } from "../../application/hrm-payroll.service";
import type {
	CandidateStage,
	ContractType,
	EmployeeStatus,
	LeaveType,
	StoreOrgModel,
} from "../../domain/hrm-payroll";
import { HRM_PAYROLL_PERMISSION } from "./permission";
import { requireSessionActor } from "../../../../../../shared/session-actor";

interface DepartmentBody {
	code: string;
	name: string;
	parentId?: string;
	actorId?: string;
	correlationId?: string;
}

interface PositionBody {
	code: string;
	title: string;
	departmentId?: string;
	actorId?: string;
	correlationId?: string;
}

interface EmployeeBody {
	code: string;
	fullName: string;
	email?: string;
	phone?: string;
	userId?: string;
	departmentId?: string;
	positionId?: string;
	hiredAt?: number;
	actorId?: string;
	correlationId?: string;
}

interface ContractBody {
	employeeId: string;
	type: ContractType;
	baseSalary: number;
	allowances?: number;
	overtimeRatePerHour?: number;
	startDate?: number;
	endDate?: number;
	actorId?: string;
	correlationId?: string;
}

interface LeaveBody {
	employeeId: string;
	type: LeaveType;
	paid?: boolean;
	startDate: string;
	endDate: string;
	reason?: string;
	actorId?: string;
	correlationId?: string;
}

/**
 * HRM & payroll API (HRM): departments, positions, employees,
 * contracts, attendance, leave and payroll runs. Lists follow the
 * ARCH-03 standard pagination; writes declare hrm-payroll.manage.
 */
@Controller({ path: "orgs/:orgId/hrm", version: "1" })
export class HrmPayrollController {
	constructor(
		@Inject(HrmPayrollService) private readonly hrm: HrmPayrollService,
		@Inject(HrmUp26Service) private readonly up26: HrmUp26Service,
	) {}

	@Post("attendance/sites")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async up26RegisterSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			latitude: number;
			longitude: number;
			radiusMeters?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.up26.registerSite(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("attendance/sites")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async up26ListSites(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listSites(orgId) };
	}

	@Get("attendance/sites/:siteId/qr-token")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async up26QrToken(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
	) {
		return { data: this.up26.issueQrToken(orgId, siteId) };
	}

	@Post("attendance/punch")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async up26Punch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			employeeId: string;
			date: string;
			direction: string;
			method: string;
			siteId?: string;
			qrToken?: string;
			latitude?: number;
			longitude?: number;
			at?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.up26.punch(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("attendance/face-punches/:punchId/provider-result")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async up26FaceResult(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("punchId") punchId: string,
		@Body()
		body: {
			verified: boolean;
			providerRef?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.up26.recordFaceResult(orgId, punchId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("attendance/shift-day")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async up26ShiftDay(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			segments: { start: string; end: string }[];
			standardMinutes?: number;
		},
	) {
		return { data: this.up26.computeShiftDay(body) };
	}

	@Get("payroll-runs/:runId/payslips/:employeeId/explanation")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async up26PayslipExplanation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId") runId: string,
		@Param("employeeId") employeeId: string,
	) {
		return { data: this.up26.payslipExplanation(orgId, runId, employeeId) };
	}

	@Get("payroll-runs/:runId/flow")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async up26PayrollFlow(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId") runId: string,
	) {
		return { data: this.up26.payrollFlow(orgId, runId) };
	}

	/** GAP-20: the tenant's store organisation model. */
	@Get("store-org-config")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getStoreOrgConfig(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.hrm.getStoreOrgConfig(orgId) };
	}

	@Put("store-org-config")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async updateStoreOrgConfig(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			model: StoreOrgModel;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.updateStoreOrgConfig(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("departments")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createDepartment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: DepartmentBody,
	) {
		return {
			data: this.hrm.createDepartment(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("departments")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listDepartments(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.hrm.listDepartments(orgId) };
	}

	@Get("departments/:departmentId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getDepartment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("departmentId", new ParseUUIDPipe()) departmentId: string,
	) {
		return { data: this.hrm.getDepartment(orgId, departmentId) };
	}

	@Patch("departments/:departmentId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async updateDepartment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("departmentId", new ParseUUIDPipe()) departmentId: string,
		@Body()
		body: {
			name?: string;
			parentId?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.updateDepartment(orgId, departmentId, body, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("positions")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createPosition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: PositionBody,
	) {
		return {
			data: this.hrm.createPosition(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("positions")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listPositions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("departmentId") departmentId?: string,
	) {
		return { data: this.hrm.listPositions(orgId, { departmentId }) };
	}

	@Get("positions/:positionId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getPosition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("positionId", new ParseUUIDPipe()) positionId: string,
	) {
		return { data: this.hrm.getPosition(orgId, positionId) };
	}

	@Post("employees")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createEmployee(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: EmployeeBody,
	) {
		return {
			data: this.hrm.createEmployee(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("employees")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listEmployees(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("departmentId") departmentId?: string,
		@Query("status") status?: EmployeeStatus,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.hrm.listEmployees(
				orgId,
				{ departmentId, status, search },
				{ page, pageSize },
			),
		};
	}

	@Get("employees/:employeeId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getEmployee(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("employeeId", new ParseUUIDPipe()) employeeId: string,
	) {
		return { data: this.hrm.getEmployee(orgId, employeeId) };
	}

	/** HR-SHIFT-01: may this employee open a POS shift on the date? */
	@Get("employees/:employeeId/shift-eligibility")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getShiftEligibility(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("employeeId", new ParseUUIDPipe()) employeeId: string,
		@Query("date") date?: string,
	) {
		return {
			data: this.hrm.getShiftEligibility(orgId, employeeId, date),
		};
	}

	@Patch("employees/:employeeId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async updateEmployee(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("employeeId", new ParseUUIDPipe()) employeeId: string,
		@Body() body: Partial<EmployeeBody>,
	) {
		return {
			data: this.hrm.updateEmployee(orgId, employeeId, body, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("contracts")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createContract(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ContractBody,
	) {
		return {
			data: this.hrm.createContract(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("contracts")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listContracts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("employeeId") employeeId?: string,
	) {
		return { data: this.hrm.listContracts(orgId, { employeeId }) };
	}

	@Get("contracts/:contractId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getContract(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("contractId", new ParseUUIDPipe()) contractId: string,
	) {
		return { data: this.hrm.getContract(orgId, contractId) };
	}

	@Post("contracts/:contractId/end")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async endContract(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("contractId", new ParseUUIDPipe()) contractId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.hrm.endContract(orgId, contractId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("attendance/check-in")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async checkIn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			employeeId: string;
			date: string;
			at?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.checkIn(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("attendance/check-out")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async checkOut(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			employeeId: string;
			date: string;
			at?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.checkOut(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("attendance")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listAttendance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("employeeId") employeeId?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
	) {
		return {
			data: this.hrm.listAttendance(orgId, { employeeId, from, to }),
		};
	}

	@Post("leave-requests")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async requestLeave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: LeaveBody,
	) {
		return {
			data: this.hrm.requestLeave(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("leave-requests")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listLeaveRequests(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("employeeId") employeeId?: string,
		@Query("status")
		status?: "draft" | "approved" | "rejected" | "cancelled",
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.hrm.listLeaveRequests(
				orgId,
				{ employeeId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("leave-requests/:leaveId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getLeaveRequest(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("leaveId", new ParseUUIDPipe()) leaveId: string,
	) {
		return { data: this.hrm.getLeaveRequest(orgId, leaveId) };
	}

	@Post("leave-requests/:leaveId/decide")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async decideLeave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("leaveId", new ParseUUIDPipe()) leaveId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body()
		body: {
			decision: "approved" | "rejected";
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.decideLeave(
				orgId,
				leaveId,
				{ decision: body.decision },
				{
					actorId: requireSessionActor(actorHeader),
					correlationId: body?.correlationId,
				},
			),
		};
	}

	@Post("payroll-runs")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createPayrollRun(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			period: string;
			workingDays?: number;
			adjustments?: PayrollAdjustment[];
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.createPayrollRun(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("payroll-runs")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listPayrollRuns(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.hrm.listPayrollRuns(orgId) };
	}

	@Get("payroll-runs/:runId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getPayrollRun(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
	) {
		return { data: this.hrm.getPayrollRun(orgId, runId) };
	}

	@Get("payroll-runs/:runId/payslips")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listPayslips(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
	) {
		return { data: this.hrm.listPayslips(orgId, runId) };
	}

	/** Phase-2 Batch 1: pull accrued sales commissions into a draft run. */
	@Post("payroll-runs/:runId/include-commissions")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async includeCommissions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.hrm.includeCommissions(orgId, runId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("payroll-runs/:runId/post")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async postPayrollRun(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.hrm.postPayrollRun(orgId, runId, {
				actorId: requireSessionActor(actorHeader),
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("payroll-runs/:runId/pay")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async payPayrollRun(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.hrm.payPayrollRun(orgId, runId, {
				actorId: requireSessionActor(actorHeader),
				correlationId: body?.correlationId,
			}),
		};
	}

	// ── HR-RECRUIT-01: recruitment pipeline (Phase-2 Batch 10) ──────

	@Post("job-postings")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createJobPosting(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			title: string;
			departmentId?: string;
			positionId?: string;
			openings?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.createJobPosting(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("job-postings")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listJobPostings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("departmentId") departmentId?: string,
	) {
		return {
			data: this.hrm.listJobPostings(orgId, {
				status: status as "open" | "closed" | undefined,
				departmentId,
			}),
		};
	}

	@Get("job-postings/:postingId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getJobPosting(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("postingId", new ParseUUIDPipe()) postingId: string,
	) {
		return { data: this.hrm.getJobPosting(orgId, postingId) };
	}

	@Patch("job-postings/:postingId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async updateJobPosting(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("postingId", new ParseUUIDPipe()) postingId: string,
		@Body()
		body: {
			title?: string;
			openings?: number;
			status?: "open" | "closed";
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.updateJobPosting(orgId, postingId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("candidates")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async createCandidate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			postingId: string;
			fullName: string;
			email?: string;
			phone?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.createCandidate(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("candidates")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async listCandidates(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("postingId") postingId?: string,
		@Query("stage") stage?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.hrm.listCandidates(
				orgId,
				{
					postingId,
					stage: stage as CandidateStage | undefined,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("candidates/:candidateId")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.read")
	async getCandidate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("candidateId", new ParseUUIDPipe()) candidateId: string,
	) {
		return { data: this.hrm.getCandidate(orgId, candidateId) };
	}

	@Post("candidates/:candidateId/stage")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async moveCandidateStage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("candidateId", new ParseUUIDPipe()) candidateId: string,
		@Body()
		body: {
			stage: CandidateStage;
			note?: string;
			rejectionReason?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.moveCandidateStage(orgId, candidateId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("candidates/:candidateId/convert-to-employee")
	@SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
	async convertCandidateToEmployee(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("candidateId", new ParseUUIDPipe()) candidateId: string,
		@Body()
		body: {
			employeeCode?: string;
			departmentId?: string;
			positionId?: string;
			hiredAt?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.hrm.convertCandidateToEmployee(
				orgId,
				candidateId,
				body ?? {},
				{
					actorId: body?.actorId,
					correlationId: body?.correlationId,
				},
			),
		};
	}
}
