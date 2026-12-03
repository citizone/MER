import {
    Body,
    Controller,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import { PerformanceService } from "../../application/performance.service";
import type { GoalScore } from "../../domain/performance";
import { PERFORMANCE_PERMISSION } from "./permission";

interface CycleBody {
    name: string;
    period: string;
    startsAt?: number;
    endsAt?: number;
    actorId?: string;
}

interface GoalBody {
    cycleId: string;
    employeeId: string;
    title: string;
    description?: string;
    weight?: number;
    target?: string;
    actorId?: string;
}

interface AssessmentBody {
    score?: number;
    goalScores?: GoalScore[];
    comment?: string;
    reviewerId?: string;
    actorId?: string;
}

/**
 * Performance API (PERF): review cycles, goals/KPIs, self and manager
 * assessments, completion with weighted score + rating, and per-employee
 * history. Writes declare the performance.manage permission.
 */
@Controller({ path: "orgs/:orgId/performance", version: "1" })
export class PerformanceController {
    constructor(
        @Inject(PerformanceService)
        private readonly performance: PerformanceService,
    ) {}

    @Post("cycles")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async createCycle(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: CycleBody,
    ) {
        return {
            data: this.performance.createCycle(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("cycles")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async listCycles(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
        return { data: this.performance.listCycles(orgId) };
    }

    @Get("cycles/:cycleId")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async getCycle(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("cycleId", new ParseUUIDPipe()) cycleId: string,
    ) {
        return { data: this.performance.getCycle(orgId, cycleId) };
    }

    @Post("cycles/:cycleId/open")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async openCycle(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("cycleId", new ParseUUIDPipe()) cycleId: string,
    ) {
        return { data: this.performance.openCycle(orgId, cycleId) };
    }

    @Post("cycles/:cycleId/close")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async closeCycle(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("cycleId", new ParseUUIDPipe()) cycleId: string,
    ) {
        return { data: this.performance.closeCycle(orgId, cycleId) };
    }

    @Post("goals")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async addGoal(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: GoalBody,
    ) {
        return {
            data: this.performance.addGoal(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("goals")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async listGoals(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("cycleId") cycleId?: string,
        @Query("employeeId") employeeId?: string,
    ) {
        return {
            data: this.performance.listGoals(orgId, { cycleId, employeeId }),
        };
    }

    @Get("goals/:goalId")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async getGoal(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("goalId", new ParseUUIDPipe()) goalId: string,
    ) {
        return { data: this.performance.getGoal(orgId, goalId) };
    }

    @Post("reviews")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async createReview(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body()
        body: {
            cycleId: string;
            employeeId: string;
            reviewerId?: string;
            actorId?: string;
        },
    ) {
        return {
            data: this.performance.createReview(orgId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Get("reviews")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async listReviews(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Query("cycleId") cycleId?: string,
        @Query("employeeId") employeeId?: string,
        @Query("page") page?: string,
        @Query("pageSize") pageSize?: string,
    ) {
        return {
            data: this.performance.listReviews(
                orgId,
                { cycleId, employeeId },
                { page, pageSize },
            ),
        };
    }

    @Get("reviews/:reviewId")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async getReview(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("reviewId", new ParseUUIDPipe()) reviewId: string,
    ) {
        return { data: this.performance.getReview(orgId, reviewId) };
    }

    @Post("reviews/:reviewId/self-assessment")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async submitSelfAssessment(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("reviewId", new ParseUUIDPipe()) reviewId: string,
        @Body() body: AssessmentBody,
    ) {
        return {
            data: this.performance.submitSelfAssessment(orgId, reviewId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("reviews/:reviewId/manager-review")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async submitManagerReview(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("reviewId", new ParseUUIDPipe()) reviewId: string,
        @Body() body: AssessmentBody,
    ) {
        return {
            data: this.performance.submitManagerReview(orgId, reviewId, body, {
                actorId: body.actorId,
            }),
        };
    }

    @Post("reviews/:reviewId/complete")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
    async completeReview(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("reviewId", new ParseUUIDPipe()) reviewId: string,
        @Body() body: { actorId?: string; correlationId?: string },
    ) {
        return {
            data: this.performance.completeReview(orgId, reviewId, {
                actorId: body?.actorId,
                correlationId: body?.correlationId,
            }),
        };
    }

    @Get("employees/:employeeId/history")
    @SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
    async getEmployeeHistory(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("employeeId", new ParseUUIDPipe()) employeeId: string,
    ) {
        return { data: this.performance.getEmployeeHistory(orgId, employeeId) };
    }
}
