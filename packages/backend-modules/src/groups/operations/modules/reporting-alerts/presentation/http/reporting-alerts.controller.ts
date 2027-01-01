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
import { ReportingAlertsService } from "../../application/reporting-alerts.service";
import type {
	AlertOperator,
	AlertRule,
	MetricKey,
	ScheduledReport,
} from "../../domain/reporting-alerts";
import { Up26ReportingService } from "../../application/up26-reporting.service";
import type { AlertTask } from "../../application/up26-reporting.service";
import { REPORTING_ALERTS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Reporting & Alerts API (DATA): metric definitions and the report
 * catalog, report runs with drill-down sources, the dashboard metric
 * feed, scheduled deliveries, alert rules and the alert lifecycle,
 * and purchase suggestions with their quality loop. Every handler
 * declares its permission.
 */
@Controller({ path: "orgs/:orgId/reporting", version: "1" })
export class ReportingAlertsController {
	constructor(
		@Inject(ReportingAlertsService)
		private readonly reporting: ReportingAlertsService,
		@Inject(Up26ReportingService)
		private readonly up26: Up26ReportingService,
	) {}

	// ── Definitions & catalog ──────────────────────────────────────────

	@Post("definitions")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async createDefinition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			name: string;
			nameKey?: string | null;
			category: string;
			metric: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays?: number;
			dashboard?: boolean;
		} & ActorBody,
	) {
		return {
			data: this.reporting.createDefinition(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("definitions")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listDefinitions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("category") category?: string,
		@Query("dashboard") dashboard?: string,
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.reporting.listDefinitions(
				orgId,
				{
					category,
					q,
					dashboard:
						dashboard === undefined
							? undefined
							: dashboard === "true",
				},
				{ page, pageSize },
			),
		};
	}

	@Get("definitions/:definitionId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getDefinition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("definitionId", new ParseUUIDPipe()) definitionId: string,
	) {
		return { data: this.reporting.getDefinition(orgId, definitionId) };
	}

	@Patch("definitions/:definitionId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async updateDefinition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("definitionId", new ParseUUIDPipe()) definitionId: string,
		@Body()
		body: Partial<{
			name: string;
			nameKey?: string | null;
			category: string;
			warehouseId?: string;
			accountCode?: string;
			windowDays: number;
			dashboard: boolean;
			active: boolean;
		}> &
			ActorBody,
	) {
		return {
			data: this.reporting.updateDefinition(orgId, definitionId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("definitions/:definitionId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async deleteDefinition(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("definitionId", new ParseUUIDPipe()) definitionId: string,
		@Body() body: ActorBody = {},
	) {
		this.reporting.deleteDefinition(orgId, definitionId, {
			actorId: body?.actorId,
		});
		return { data: { deleted: true } };
	}

	// ── Runs & drill-down ──────────────────────────────────────────────

	@Post("reports/:definitionId/run")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.run")
	async runReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("definitionId", new ParseUUIDPipe()) definitionId: string,
		@Body() body: { from?: number; to?: number } & ActorBody = {},
	) {
		return {
			data: this.reporting.runReport(
				orgId,
				definitionId,
				{ from: body?.from, to: body?.to },
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("runs")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("definitionId") definitionId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.reporting.listRuns(
				orgId,
				{ definitionId },
				{ page, pageSize },
			),
		};
	}

	@Get("runs/:runId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getRun(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("runId", new ParseUUIDPipe()) runId: string,
	) {
		return { data: this.reporting.getRun(orgId, runId) };
	}

	// ── Dashboard metric feed ──────────────────────────────────────────

	@Get("metrics")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getMetrics(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("metric") metric?: MetricKey,
		@Query("warehouseId") warehouseId?: string,
		@Query("accountCode") accountCode?: string,
		@Query("windowDays") windowDays?: string,
	) {
		return {
			data: this.reporting.getMetrics(orgId, {
				metric,
				warehouseId,
				accountCode,
				windowDays: windowDays ? parseInt(windowDays, 10) : undefined,
			}),
		};
	}

	@Get("metrics/time-series")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getSalesTimeSeries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("days") days?: string,
	) {
		return {
			data: this.reporting.getSalesTimeSeries(orgId, {
				days: days === undefined ? undefined : Number(days),
			}),
		};
	}

	// ── Chart feed (template_admin report/dashboard components) ─────
	// categories+series for line/bar/area/sparkline/heatmap,
	// labels+series for donut/pie/radial, KPI cards with sparkline.
	// granularity=day|week|month|quarter|year, from/to YYYY-MM-DD
	// (to inclusive) / ISO / epoch ms, compare=previous|previousYear.

	@Get("charts/time-series")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getChartTimeSeries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("metrics") metrics?: string,
		@Query("granularity") granularity?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("compare") compare?: string,
		@Query("warehouseId") warehouseId?: string,
	) {
		return {
			data: this.reporting.getChartTimeSeries(orgId, {
				metrics: metrics?.split(","),
				granularity,
				from,
				to,
				compare,
				warehouseId,
			}),
		};
	}

	@Get("charts/breakdown")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getChartBreakdown(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("metric") metric?: string,
		@Query("groupBy") groupBy?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("compare") compare?: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: this.reporting.getChartBreakdown(orgId, {
				metric,
				groupBy,
				from,
				to,
				compare,
				warehouseId,
				limit: limit === undefined ? undefined : Number(limit),
			}),
		};
	}

	@Get("charts/kpis")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getChartKpis(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("metrics") metrics?: string,
		@Query("granularity") granularity?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("compare") compare?: string,
		@Query("warehouseId") warehouseId?: string,
	) {
		return {
			data: this.reporting.getChartKpis(orgId, {
				metrics: metrics?.split(","),
				granularity,
				from,
				to,
				compare,
				warehouseId,
			}),
		};
	}

	// ── Scheduled reports ──────────────────────────────────────────────

	@Post("schedules")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async createSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			definitionId: string;
			name: string;
			nameKey?: string | null;
			frequency: "daily" | "weekly";
			channel: ScheduledReport["channel"];
			recipients: string[];
			nextRunAt?: number;
		} & ActorBody,
	) {
		return {
			data: this.reporting.createSchedule(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("schedules")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listSchedules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.reporting.listSchedules(orgId, { q }),
				page,
				pageSize,
			),
		};
	}

	@Post("schedules/run-due")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.run")
	async runDueSchedules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.reporting.runDueSchedules(orgId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Patch("schedules/:scheduleId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async updateSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("scheduleId", new ParseUUIDPipe()) scheduleId: string,
		@Body()
		body: Partial<{
			name: string;
			nameKey?: string | null;
			frequency: "daily" | "weekly";
			channel: ScheduledReport["channel"];
			recipients: string[];
			nextRunAt: number;
			active: boolean;
		}> &
			ActorBody,
	) {
		return {
			data: this.reporting.updateSchedule(orgId, scheduleId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("schedules/:scheduleId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async deleteSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("scheduleId", new ParseUUIDPipe()) scheduleId: string,
		@Body() body: ActorBody = {},
	) {
		this.reporting.deleteSchedule(orgId, scheduleId, {
			actorId: body?.actorId,
		});
		return { data: { deleted: true } };
	}

	// ── Alert rules & lifecycle ────────────────────────────────────────

	@Post("alert-rules")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async createRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			nameKey?: string | null;
			metric: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays?: number;
			mode?: "threshold" | "anomaly";
			operator?: AlertOperator;
			threshold?: number;
			baselineWindowDays?: number;
			deviationPct?: number;
			severity?: AlertRule["severity"];
			channel?: AlertRule["channel"];
			recipients?: string[];
			cooldownMinutes?: number;
		} & ActorBody,
	) {
		return {
			data: this.reporting.createRule(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("alert-rules")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("q") q?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.reporting.listRules(orgId, { q }),
				page,
				pageSize,
			),
		};
	}

	@Patch("alert-rules/:ruleId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async updateRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body()
		body: Partial<{
			name: string;
			nameKey?: string | null;
			metric: MetricKey;
			warehouseId?: string;
			accountCode?: string;
			windowDays: number;
			mode: AlertRule["mode"];
			operator: AlertOperator;
			threshold: number;
			baselineWindowDays?: number;
			deviationPct: number;
			severity: AlertRule["severity"];
			channel: AlertRule["channel"];
			recipients: string[];
			cooldownMinutes: number;
			active: boolean;
		}> &
			ActorBody,
	) {
		return {
			data: this.reporting.updateRule(orgId, ruleId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("alert-rules/:ruleId")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.manage")
	async deleteRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId", new ParseUUIDPipe()) ruleId: string,
		@Body() body: ActorBody = {},
	) {
		this.reporting.deleteRule(orgId, ruleId, { actorId: body?.actorId });
		return { data: { deleted: true } };
	}

	@Post("alerts/evaluate")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.run")
	async evaluateAlerts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.reporting.evaluateAlerts(orgId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("alerts/instances")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listInstances(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("ruleId") ruleId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.reporting.listInstances(
				orgId,
				{
					status: status as
						| "open"
						| "acknowledged"
						| "escalated"
						| "resolved"
						| undefined,
					ruleId,
				},
				{ page, pageSize },
			),
		};
	}

	@Post("alerts/instances/:instanceId/acknowledge")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async acknowledgeInstance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("instanceId", new ParseUUIDPipe()) instanceId: string,
		@Body() body: { assigneeId?: string; note?: string } & ActorBody = {},
	) {
		return {
			data: this.reporting.acknowledgeInstance(orgId, instanceId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("alerts/instances/:instanceId/escalate")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async escalateInstance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("instanceId", new ParseUUIDPipe()) instanceId: string,
		@Body() body: { note?: string } & ActorBody = {},
	) {
		return {
			data: this.reporting.escalateInstance(orgId, instanceId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("alerts/instances/:instanceId/resolve")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async resolveInstance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("instanceId", new ParseUUIDPipe()) instanceId: string,
		@Body() body: { note?: string } & ActorBody = {},
	) {
		return {
			data: this.reporting.resolveInstance(orgId, instanceId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── Purchase suggestions & quality ─────────────────────────────────

	@Get("purchase-suggestions")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getPurchaseSuggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("windowDays") windowDays?: string,
		@Query("safetyStock") safetyStock?: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.reporting.getPurchaseSuggestions(orgId, {
					windowDays: windowDays
						? parseInt(windowDays, 10)
						: undefined,
					safetyStock: safetyStock
						? parseInt(safetyStock, 10)
						: undefined,
					warehouseId,
				}),
				page,
				pageSize,
			),
		};
	}

	@Post("purchase-suggestions/:suggestionId/feedback")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async recordSuggestionFeedback(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("suggestionId", new ParseUUIDPipe()) suggestionId: string,
		@Body()
		body: {
			decision: "accepted" | "rejected";
			note?: string;
			actualOrderedQuantity?: number;
		} & ActorBody,
	) {
		return {
			data: this.reporting.recordSuggestionFeedback(
				orgId,
				suggestionId,
				body,
				{ actorId: body.actorId },
			),
		};
	}

	@Get("suggestion-quality")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async getSuggestionQuality(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.reporting.getSuggestionQuality(orgId) };
	}

	// ── DATA-UP26 ─────────────────────────────────────────────────────

	@Post("digests/run")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async runDigest(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26ReportingService["runDigest"]>[1],
	) {
		return { data: this.up26.runDigest(orgId, body ?? {}) };
	}

	@Get("digests")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listDigests(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listDigests(orgId) };
	}

	@Post("alerts/instances/:instanceId/assign")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async assignAlertTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("instanceId", new ParseUUIDPipe()) instanceId: string,
		@Body()
		body: Parameters<Up26ReportingService["assignAlertTask"]>[2] &
			ActorBody,
	) {
		return {
			data: this.up26.assignAlertTask(orgId, instanceId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("alert-tasks")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async listAlertTasks(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("assigneeId") assigneeId?: string,
		@Query("status") status?: AlertTask["status"],
	) {
		return {
			data: this.up26.listAlertTasks(orgId, { assigneeId, status }),
		};
	}

	@Post("alert-tasks/:taskId/complete")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.act")
	async completeAlertTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
		@Body() body: ActorBody = {},
	) {
		return {
			data: this.up26.completeAlertTask(orgId, taskId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("revenue/root-cause")
	@SetMetadata(REPORTING_ALERTS_PERMISSION, "reporting.read")
	async revenueRootCause(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("windowDays") windowDays?: string,
	) {
		return {
			data: this.up26.revenueRootCause(orgId, {
				windowDays:
					windowDays === undefined ? undefined : Number(windowDays),
			}),
		};
	}
}
