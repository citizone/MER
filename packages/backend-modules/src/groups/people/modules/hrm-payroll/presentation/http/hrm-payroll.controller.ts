import {
    Body,
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { HrmPayrollService } from "../../application/hrm-payroll.service";
import type { PayrollAdjustment } from "../../application/hrm-payroll.service";
import type {
    ContractType,
    EmployeeStatus,
    LeaveType,
} from "../../domain/hrm-payroll";
import { HRM_PAYROLL_PERMISSION } from "./permission";

interface DepartmentBody {
    code: string;
    name: string;
    parentId?: string;
    actorId?: string;
}

interface PositionBody {
    code: string;
    title: string;
    departmentId?: string;
    actorId?: string;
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
}

interface LeaveBody {
    employeeId: string;
    type: LeaveType;
    paid?: boolean;
    startDate: string;
    endDate: string;
    reason?: string;
    actorId?: string;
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
    ) {}

    @Post("departments")
    @SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
    async createDepartment(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: DepartmentBody,
    ) {
        return {
            data: this.hrm.createDepartment(orgId, body, {
                actorId: body.actorId,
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
        @Body() body: { name?: string; parentId?: string },
    ) {
        return { data: this.hrm.updateDepartment(orgId, departmentId, body) };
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

    @Patch("employees/:employeeId")
    @SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
    async updateEmployee(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("employeeId", new ParseUUIDPipe()) employeeId: string,
        @Body() body: Partial<EmployeeBody>,
    ) {
        return { data: this.hrm.updateEmployee(orgId, employeeId, body) };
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
        @Body() body: { actorId?: string },
    ) {
        return {
            data: this.hrm.endContract(orgId, contractId, {
                actorId: body?.actorId,
            }),
        };
    }

    @Post("attendance/check-in")
    @SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
    async checkIn(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { employeeId: string; date: string; at?: number },
    ) {
        return { data: this.hrm.checkIn(orgId, body) };
    }

    @Post("attendance/check-out")
    @SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
    async checkOut(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { employeeId: string; date: string; at?: number },
    ) {
        return { data: this.hrm.checkOut(orgId, body) };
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
            data: this.hrm.requestLeave(orgId, body, { actorId: body.actorId }),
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
        @Body() body: { decision: "approved" | "rejected"; actorId?: string },
    ) {
        return {
            data: this.hrm.decideLeave(
                orgId,
                leaveId,
                { decision: body.decision },
                { actorId: body.actorId },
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
        },
    ) {
        return {
            data: this.hrm.createPayrollRun(orgId, body, {
                actorId: body.actorId,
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

    @Post("payroll-runs/:runId/post")
    @SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
    async postPayrollRun(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("runId", new ParseUUIDPipe()) runId: string,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.hrm.postPayrollRun(orgId, runId, {
                actorId: body?.actorId,
                correlationId: body?.correlationId,
            }),
        };
    }

    @Post("payroll-runs/:runId/pay")
    @SetMetadata(HRM_PAYROLL_PERMISSION, "hrm-payroll.manage")
    async payPayrollRun(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("runId", new ParseUUIDPipe()) runId: string,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.hrm.payPayrollRun(orgId, runId, {
                actorId: body?.actorId,
                correlationId: body?.correlationId,
            }),
        };
    }
}
