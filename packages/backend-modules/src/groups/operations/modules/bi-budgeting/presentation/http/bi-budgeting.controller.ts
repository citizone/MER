import { paginateListIfRequested } from "@mer/backend-platform";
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
import { BiBudgetingService } from "../../application/bi-budgeting.service";
import type {
	Budget,
	DashboardWidget,
	KpiDefinition,
} from "../../domain/bi-budgeting";
import { Up26BiService } from "../../application/up26-bi.service";
import { BI_BUDGETING_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * BI & Budgeting API (BI): the KPI dictionary, budgets and their
 * lines, live budget-vs-actual variance, scenarios with
 * deterministic projection, KPI values with period comparison and
 * the data-quality block, and role dashboard widgets (the report
 * builder surface). Every handler declares its permission.
 */
@Controller({ path: "orgs/:orgId/bi", version: "1" })
export class BiBudgetingController {
	constructor(
		@Inject(BiBudgetingService)
		private readonly bi: BiBudgetingService,
		@Inject(Up26BiService)
		private readonly up26: Up26BiService,
	) {}

	// ── Budgets & lines ────────────────────────────────────────────────

	@Post("budgets")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async createBudget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			nameKey?: string | null;
			period: string;
			version?: number;
			varianceThresholdPct?: number;
		} & ActorBody,
	) {
		return {
			data: this.bi.createBudget(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("budgets")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async listBudgets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("period") period?: string,
		@Query("status") status?: Budget["status"],
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.bi.listBudgets(orgId, { period, status, q }),
				page,
				pageSize,
			),
		};
	}

	@Get("budgets/:budgetId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async getBudget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("budgetId", new ParseUUIDPipe()) budgetId: string,
	) {
		return { data: this.bi.getBudget(orgId, budgetId) };
	}

	@Patch("budgets/:budgetId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async updateBudget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("budgetId", new ParseUUIDPipe()) budgetId: string,
		@Body()
		body: Partial<{
			name: string;
			nameKey?: string | null;
			status: Budget["status"];
			varianceThresholdPct: number;
		}> &
			ActorBody,
	) {
		return {
			data: this.bi.updateBudget(orgId, budgetId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("budgets/:budgetId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async deleteBudget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("budgetId", new ParseUUIDPipe()) budgetId: string,
		@Body() body: ActorBody = {},
	) {
		this.bi.deleteBudget(orgId, budgetId, { actorId: body?.actorId });
		return { data: { deleted: true } };
	}

	@Post("budgets/:budgetId/lines")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async addBudgetLine(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("budgetId", new ParseUUIDPipe()) budgetId: string,
		@Body()
		body: {
			accountCode: string;
			category?: string;
			categoryKey?: string;
			branchId?: string;
			departmentId?: string;
			amount: number;
			note?: string;
		} & ActorBody,
	) {
		return {
			data: this.bi.addBudgetLine(orgId, budgetId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("budgets/:budgetId/variance")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async getBudgetVariance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("budgetId", new ParseUUIDPipe()) budgetId: string,
	) {
		return { data: this.bi.getBudgetVariance(orgId, budgetId) };
	}

	// ── Scenarios ──────────────────────────────────────────────────────

	@Post("scenarios")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async createScenario(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			budgetId: string;
			name: string;
			nameKey?: string | null;
			revenueGrowthPct?: number;
			costGrowthPct?: number;
			accountAdjustments?: { accountCode: string; deltaPct: number }[];
		} & ActorBody,
	) {
		return {
			data: this.bi.createScenario(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("scenarios")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async listScenarios(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("budgetId") budgetId?: string,
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.bi.listScenarios(orgId, { budgetId, q }),
				page,
				pageSize,
			),
		};
	}

	@Get("scenarios/:scenarioId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async getScenario(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("scenarioId", new ParseUUIDPipe()) scenarioId: string,
	) {
		return { data: this.bi.getScenario(orgId, scenarioId) };
	}

	@Patch("scenarios/:scenarioId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async updateScenario(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("scenarioId", new ParseUUIDPipe()) scenarioId: string,
		@Body()
		body: Partial<{
			name: string;
			nameKey?: string | null;
			revenueGrowthPct: number;
			costGrowthPct: number;
			accountAdjustments: { accountCode: string; deltaPct: number }[];
		}> &
			ActorBody,
	) {
		return {
			data: this.bi.updateScenario(orgId, scenarioId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("scenarios/:scenarioId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async deleteScenario(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("scenarioId", new ParseUUIDPipe()) scenarioId: string,
		@Body() body: ActorBody = {},
	) {
		this.bi.deleteScenario(orgId, scenarioId, { actorId: body?.actorId });
		return { data: { deleted: true } };
	}

	@Post("scenarios/:scenarioId/project")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.run")
	async projectScenario(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("scenarioId", new ParseUUIDPipe()) scenarioId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.bi.projectScenario(orgId, scenarioId, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── KPI dictionary & values ────────────────────────────────────────

	@Post("kpis")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async createKpi(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			key: string;
			name: string;
			nameKey?: string | null;
			kind: KpiDefinition["kind"];
			accountCode?: string;
			unit?: "VND" | "count";
			target?: number;
		} & ActorBody,
	) {
		return {
			data: this.bi.createKpi(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("kpis")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async listKpis(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.bi.listKpis(orgId, { q }),
				page,
				pageSize,
			),
		};
	}

	@Get("kpis/:key/value")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async getKpiValue(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Query("period") period?: string,
	) {
		return { data: this.bi.getKpiValue(orgId, key, { period }) };
	}

	@Patch("kpis/:key")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async updateKpi(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Body()
		body: Partial<{
			name: string;
			nameKey?: string | null;
			kind: KpiDefinition["kind"];
			accountCode?: string;
			unit: "VND" | "count";
			target?: number;
		}> &
			ActorBody,
	) {
		return {
			data: this.bi.updateKpi(orgId, key, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("kpis/:key")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async deleteKpi(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Body() body: ActorBody = {},
	) {
		this.bi.deleteKpi(orgId, key, { actorId: body?.actorId });
		return { data: { deleted: true } };
	}

	// ── Dashboard widgets (report builder) ─────────────────────────────

	@Post("widgets")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async createWidget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			role: string;
			type: DashboardWidget["type"];
			title: string;
			titleKey?: string | null;
			kpiKey?: string;
			budgetId?: string;
			config?: Record<string, unknown>;
			position?: number;
		} & ActorBody,
	) {
		return {
			data: this.bi.createWidget(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("widgets")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async listWidgets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("role") role?: string,
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.bi.listWidgets(orgId, { role, q }),
				page,
				pageSize,
			),
		};
	}

	@Patch("widgets/:widgetId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async updateWidget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("widgetId", new ParseUUIDPipe()) widgetId: string,
		@Body()
		body: Partial<{
			title: string;
			titleKey?: string | null;
			kpiKey?: string;
			budgetId?: string;
			config?: Record<string, unknown>;
			position: number;
		}> &
			ActorBody,
	) {
		return {
			data: this.bi.updateWidget(orgId, widgetId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("widgets/:widgetId")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.manage")
	async deleteWidget(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("widgetId", new ParseUUIDPipe()) widgetId: string,
		@Body() body: ActorBody = {},
	) {
		this.bi.deleteWidget(orgId, widgetId, { actorId: body?.actorId });
		return { data: { deleted: true } };
	}

	// ── BI-UP26 ───────────────────────────────────────────────────────

	@Post("forecasts/three-scenarios")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.run")
	async threeScenarioForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26BiService["threeScenarioForecast"]>[1],
	) {
		return { data: this.up26.threeScenarioForecast(orgId, body) };
	}

	@Get("budgets/:budgetId/org-unit-variance")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async orgUnitVariance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("budgetId", new ParseUUIDPipe()) budgetId: string,
		@Query("alertThresholdPct") alertThresholdPct?: string,
	) {
		return {
			data: this.up26.orgUnitVariance(orgId, budgetId, {
				alertThresholdPct:
					alertThresholdPct === undefined
						? undefined
						: Number(alertThresholdPct),
			}),
		};
	}

	@Get("kpis/:key/confidence")
	@SetMetadata(BI_BUDGETING_PERMISSION, "bi.read")
	async kpiConfidence(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Query("period") period?: string,
	) {
		return { data: this.up26.kpiConfidence(orgId, key, { period }) };
	}
}
