import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PerformanceService } from "../../application/performance.service";
import type {
	ImprovementCheckInInput,
	ImprovementPlanInput,
	QuickAssessmentInput,
} from "../../application/performance.service";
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

interface CommissionRuleBody {
	name: string;
	ratePercent: number;
	categoryId?: string;
	minOrderTotal?: number;
	actorId?: string;
}

interface CommissionRulePatchBody {
	name?: string;
	ratePercent?: number;
	categoryId?: string;
	minOrderTotal?: number;
	active?: boolean;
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
				actorId: body?.actorId,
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
				actorId: body?.actorId,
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
				actorId: body?.actorId,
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
				actorId: body?.actorId,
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
				actorId: body?.actorId,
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

	// ── Commission rules & sales KPI (Phase-2 Batch 1) ─────────────────

	@Post("commission-rules")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async createCommissionRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CommissionRuleBody,
	) {
		return {
			data: this.performance.createCommissionRule(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("commission-rules")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async listCommissionRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.performance.listCommissionRules(orgId) };
	}

	@Get("commission-rules/:ruleId")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async getCommissionRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
	) {
		return { data: this.performance.getCommissionRule(orgId, ruleId) };
	}

	@Patch("commission-rules/:ruleId")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async updateCommissionRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body() body: CommissionRulePatchBody,
	) {
		return {
			data: this.performance.updateCommissionRule(orgId, ruleId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("commission-rules/:ruleId")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async deleteCommissionRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.performance.deleteCommissionRule(orgId, ruleId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("commission-accruals")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async listCommissionAccruals(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("salespersonId") salespersonId?: string,
		@Query("period") period?: string,
		@Query("status") status?: "accrued" | "included-in-payroll",
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.performance.listCommissionAccruals(
				orgId,
				{ salespersonId, period, status },
				{ page, pageSize },
			),
		};
	}

	@Get("salespeople/:employeeId/sales-kpi")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async getSalesKpi(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("employeeId", new ParseUUIDPipe()) employeeId: string,
		@Query("period") period?: string,
	) {
		return {
			data: this.performance.getSalesKpi(orgId, employeeId, period),
		};
	}

	// ── PERF-UP26: auto KPI, alerts, light review, improvement ─────────

	@Get("kpi/employees")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async listEmployeeKpiSummaries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("period") period?: string,
	) {
		return {
			data: this.performance.listEmployeeKpiSummaries(orgId, { period }),
		};
	}

	@Get("kpi/employees/:employeeId")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async getEmployeeKpiSummary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("employeeId", new ParseUUIDPipe()) employeeId: string,
		@Query("period") period?: string,
	) {
		return {
			data: this.performance.getEmployeeKpiSummary(orgId, employeeId, {
				period,
			}),
		};
	}

	@Get("alerts")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async getPerformanceAlerts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("type") type?: "outstanding" | "resignation-risk",
		@Query("period") period?: string,
	) {
		return {
			data: this.performance.getPerformanceAlerts(orgId, {
				type,
				period,
			}),
		};
	}

	@Post("quick-assessments")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async submitQuickAssessment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: QuickAssessmentInput & { actorId?: string },
	) {
		return {
			data: this.performance.submitQuickAssessment(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("quick-assessments")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async listQuickAssessments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("employeeId") employeeId?: string,
	) {
		return {
			data: this.performance.listQuickAssessments(orgId, { employeeId }),
		};
	}

	@Post("improvement-plans")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async createImprovementPlan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ImprovementPlanInput & { actorId?: string },
	) {
		return {
			data: this.performance.createImprovementPlan(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("improvement-plans")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async listImprovementPlans(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("employeeId") employeeId?: string,
		@Query("status") status?: "active" | "completed" | "cancelled",
	) {
		return {
			data: this.performance.listImprovementPlans(orgId, {
				employeeId,
				status,
			}),
		};
	}

	@Get("improvement-plans/:planId")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.read")
	async getImprovementPlan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("planId", new ParseUUIDPipe()) planId: string,
	) {
		return { data: this.performance.getImprovementPlan(orgId, planId) };
	}

	@Post("improvement-plans/:planId/check-ins")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async addImprovementCheckIn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("planId", new ParseUUIDPipe()) planId: string,
		@Body() body: ImprovementCheckInInput & { actorId?: string },
	) {
		return {
			data: this.performance.addImprovementCheckIn(orgId, planId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("improvement-plans/:planId/complete")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async completeImprovementPlan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("planId", new ParseUUIDPipe()) planId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.performance.completeImprovementPlan(orgId, planId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("improvement-plans/:planId/cancel")
	@SetMetadata(PERFORMANCE_PERMISSION, "performance.manage")
	async cancelImprovementPlan(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("planId", new ParseUUIDPipe()) planId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.performance.cancelImprovementPlan(orgId, planId, {
				actorId: body?.actorId,
			}),
		};
	}
}
