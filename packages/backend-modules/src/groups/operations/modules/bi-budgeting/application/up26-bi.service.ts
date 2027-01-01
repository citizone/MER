import type { AuditStore } from "@mer/backend-platform";
import { ApiError, assertNumber } from "@mer/backend-platform";
import type { AccountingService } from "../../../../finance/modules/accounting/application/accounting.service";
import type { PosSalesService } from "../../../../sales/modules/pos-sales/application/pos-sales.service";
import type { BiBudgetingStore } from "./bi-budgeting-store";
import type { BiBudgetingService } from "./bi-budgeting.service";

/**
 * BI-UP26 (P1): three-scenario revenue / cash-flow forecast from a
 * real budget, budget variance grouped by branch/department with
 * overrun alerts, and KPI confidence + drill-down to source documents.
 *
 * Org-unit actuals: the ledger has no branch/department dimension, so
 * an account's actual is allocated to its budget lines pro-rata to the
 * planned amounts and labelled `allocated-estimate` — never presented
 * as a measured org-unit actual.
 */

export interface ForecastScenarioInput {
	revenueGrowthPct: number;
	costGrowthPct: number;
}

function round2(value: number): number {
	return Math.round(value * 100) / 100;
}

function addPeriod(period: string, months: number): string {
	const [year, month] = period.split("-").map(Number) as [number, number];
	const date = new Date(Date.UTC(year, month - 1 + months, 1));
	return date.toISOString().slice(0, 7);
}

export class Up26BiService {
	constructor(
		private readonly store: BiBudgetingStore,
		private readonly bi: BiBudgetingService,
		private readonly deps: {
			accounting?: AccountingService;
			posSales?: PosSalesService;
		} = {},
		private readonly auditStore?: AuditStore,
	) {}
	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"address",
					"name",
					"message",
					"text",
					"body",
					"bodyLines",
					"subject",
					"subjectParams",
					"recipients",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"qrPayload",
					"imageRef",
					"extractedFields",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "validRows" && Array.isArray(entry)) {
				out.validRowCount = entry.length;
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "bi-budgeting",
			objectId,
			module: "bi-budgeting",
			result,
			before,
			after,
		});
	}

	// ── Three-scenario forecast ─────────────────────────────────────────

	threeScenarioForecast(
		tenantId: string,
		input: {
			budgetId: string;
			months?: number;
			openingCash?: number;
			scenarios?: {
				pessimistic?: ForecastScenarioInput;
				base?: ForecastScenarioInput;
				optimistic?: ForecastScenarioInput;
			};
		},
	) {
		const budget = this.bi.getBudget(tenantId, input?.budgetId);
		const months =
			input.months === undefined
				? 6
				: assertNumber(input.months, "months", {
						integer: true,
						min: 1,
						max: 24,
					});
		const openingCash = input.openingCash ?? 0;
		assertNumber(openingCash, "openingCash");
		const lines = this.store.listLines(tenantId, budget.id);
		const baseRevenue = lines
			.filter(
				(line) =>
					line.accountCode.startsWith("5") ||
					line.accountCode.startsWith("7"),
			)
			.reduce((sum, line) => sum + line.amount, 0);
		const baseCost = lines
			.filter(
				(line) =>
					line.accountCode.startsWith("6") ||
					line.accountCode.startsWith("8"),
			)
			.reduce((sum, line) => sum + line.amount, 0);
		if (baseRevenue === 0 && baseCost === 0) {
			this.audit(
				tenantId,
				"bi-budgeting.forecast-generated",
				budget.id,
				{
					months,
					openingCash,
					baseRevenue,
					baseCost,
					reasonCode: "FORECAST_NO_BASE",
				},
				this.snapshot(budget),
				"denied",
			);
			throw new ApiError(
				"FORECAST_NO_BASE",
				"Budget has no revenue (5/7) or expense (6/8) lines to forecast",
				400,
			);
		}
		const definitions = {
			pessimistic: input.scenarios?.pessimistic ?? {
				revenueGrowthPct: -10,
				costGrowthPct: 5,
			},
			base: input.scenarios?.base ?? {
				revenueGrowthPct: 0,
				costGrowthPct: 0,
			},
			optimistic: input.scenarios?.optimistic ?? {
				revenueGrowthPct: 15,
				costGrowthPct: -3,
			},
		};
		const scenarios = Object.entries(definitions).map(([name, def]) => {
			assertNumber(def.revenueGrowthPct, `${name}.revenueGrowthPct`, {
				min: -99,
			});
			assertNumber(def.costGrowthPct, `${name}.costGrowthPct`, {
				min: -99,
			});
			let cash = openingCash;
			const monthly = Array.from({ length: months }, (_, index) => {
				const revenue = Math.round(
					baseRevenue *
						Math.pow(1 + def.revenueGrowthPct / 100, index + 1),
				);
				const cost = Math.round(
					baseCost * Math.pow(1 + def.costGrowthPct / 100, index + 1),
				);
				const netCashFlow = revenue - cost;
				cash += netCashFlow;
				return {
					period: addPeriod(budget.period, index + 1),
					revenue,
					cost,
					netCashFlow,
					cumulativeCash: cash,
				};
			});
			return {
				name,
				assumptions: def,
				monthly,
				totalRevenue: monthly.reduce(
					(sum, row) => sum + row.revenue,
					0,
				),
				totalCost: monthly.reduce((sum, row) => sum + row.cost, 0),
				endingCash: cash,
				minimumCash: Math.min(
					openingCash,
					...monthly.map((row) => row.cumulativeCash),
				),
			};
		});
		this.audit(
			tenantId,
			"bi-budgeting.forecast-generated",
			budget.id,
			{
				basePeriod: budget.period,
				months,
				openingCash,
				baseRevenue,
				baseCost,
				scenarios: scenarios.map((s) => ({
					name: s.name,
					assumptions: s.assumptions,
					totalRevenue: s.totalRevenue,
					totalCost: s.totalCost,
					endingCash: s.endingCash,
					minimumCash: s.minimumCash,
				})),
			},
			this.snapshot(budget),
		);
		return {
			budgetId: budget.id,
			basePeriod: budget.period,
			baseRevenue,
			baseCost,
			openingCash,
			months,
			scenarios,
			generatedAt: Date.now(),
		};
	}

	// ── Org-unit budget variance + overrun alerts ───────────────────────

	orgUnitVariance(
		tenantId: string,
		budgetId: string,
		input: { alertThresholdPct?: number } = {},
	) {
		const budget = this.bi.getBudget(tenantId, budgetId);
		const variance = this.bi.getBudgetVariance(tenantId, budgetId, {
			emitSideEffects: false,
		});
		const lines = this.store.listLines(tenantId, budgetId);
		const actualByAccount = new Map(
			variance.lines.map((line) => [line.accountCode, line.actualAmount]),
		);
		const plannedByAccount = new Map<string, number>();
		for (const line of lines) {
			plannedByAccount.set(
				line.accountCode,
				(plannedByAccount.get(line.accountCode) ?? 0) + line.amount,
			);
		}
		const threshold =
			input.alertThresholdPct ?? budget.varianceThresholdPct;
		const groups = new Map<
			string,
			{
				branchId?: string;
				departmentId?: string;
				planned: number;
				allocatedActual: number;
				lines: number;
			}
		>();
		for (const line of lines) {
			const key = `${line.branchId ?? "-"}:${line.departmentId ?? "-"}`;
			const plannedTotal = plannedByAccount.get(line.accountCode) ?? 0;
			const share = plannedTotal > 0 ? line.amount / plannedTotal : 0;
			const allocated = Math.round(
				(actualByAccount.get(line.accountCode) ?? 0) * share,
			);
			const group = groups.get(key) ?? {
				branchId: line.branchId,
				departmentId: line.departmentId,
				planned: 0,
				allocatedActual: 0,
				lines: 0,
			};
			group.planned += line.amount;
			group.allocatedActual += allocated;
			group.lines += 1;
			groups.set(key, group);
		}
		const units = [...groups.values()].map((group) => {
			const varianceAmount = group.allocatedActual - group.planned;
			const variancePct =
				group.planned === 0
					? null
					: round2((varianceAmount / group.planned) * 100);
			return {
				...group,
				variance: varianceAmount,
				variancePct,
				actualBasis: "allocated-estimate" as const,
				overrun: variancePct !== null && variancePct > threshold,
			};
		});
		return {
			budgetId: budget.id,
			period: budget.period,
			alertThresholdPct: threshold,
			units,
			alerts: units
				.filter((unit) => unit.overrun)
				.map((unit) => ({
					branchId: unit.branchId,
					departmentId: unit.departmentId,
					message: `Over budget by ${unit.variancePct}% — threshold ${threshold}%`,
					messageKey: "mer.system.bi.overBudget",
					messageParams: { v0: unit.variancePct, v1: threshold },
					variancePct: unit.variancePct,
				})),
			evaluatedAt: Date.now(),
		};
	}

	// ── KPI confidence + drill-down ─────────────────────────────────────

	kpiConfidence(
		tenantId: string,
		key: string,
		input: { period?: string } = {},
	) {
		const definition = this.bi.getKpi(tenantId, key);
		const value = this.bi.getKpiValue(tenantId, key, input);
		const quality = value.quality;
		let score = quality.coveragePct;
		const reasonItems: {
			key: string;
			params: Record<string, string | number>;
			text: string;
		}[] = [];
		if (quality.coveragePct < 100) {
			reasonItems.push({
				key: "mer.system.bi.confidenceCoverage",
				params: { v0: quality.coveragePct },
				text: `Data source coverage ${quality.coveragePct}%`,
			});
		}
		if (quality.reconciliation) {
			const diffPct =
				quality.reconciliation.ledgerValue === 0
					? quality.reconciliation.difference === 0
						? 0
						: 100
					: Math.abs(
							(quality.reconciliation.difference /
								quality.reconciliation.ledgerValue) *
								100,
						);
			if (!quality.reconciliation.reconciled) {
				score -= Math.min(40, Math.round(diffPct));
				reasonItems.push({
					key: "mer.system.bi.confidenceReconciliation",
					params: {
						v0: quality.reconciliation.difference,
						v1: round2(diffPct),
					},
					text: `Reconciliation difference ${quality.reconciliation.difference}đ (${round2(diffPct)}%)`,
				});
			}
		}
		if (quality.freshnessMinutes > 60) {
			score -= 10;
			reasonItems.push({
				key: "mer.system.bi.confidenceStale",
				params: { v0: quality.freshnessMinutes },
				text: `Data is stale by ${quality.freshnessMinutes} minutes`,
			});
		}
		score = Math.max(0, Math.min(100, Math.round(score)));

		const drilldown: { type: string; id: string; detail: string }[] = [];
		if (
			definition.kind === "ledger.balance" &&
			definition.accountCode &&
			this.deps.accounting
		) {
			const ledger = this.deps.accounting.getLedger(
				tenantId,
				definition.accountCode,
				{ period: value.period },
			);
			for (const line of ledger.lines.slice(0, 100)) {
				drilldown.push({
					type: "journal-entry",
					id: line.entryId,
					detail: `${line.memo} · Debit ${line.debit} / Credit ${line.credit}`,
				});
			}
		}
		if (
			(definition.kind === "sales.total" ||
				definition.kind === "sales.orders") &&
			this.deps.posSales
		) {
			const [year, month] = value.period.split("-").map(Number) as [
				number,
				number,
			];
			const from = Date.UTC(year, month - 1, 1);
			const to = Date.UTC(year, month, 1);
			let page = 1;
			for (;;) {
				const result = this.deps.posSales.listOrders(
					tenantId,
					{},
					{ page, pageSize: 200 },
				);
				for (const order of result.items) {
					if (order.createdAt < from || order.createdAt >= to)
						continue;
					if (order.status === "returned") continue;
					if (drilldown.length < 100) {
						drilldown.push({
							type: "pos-order",
							id: order.id,
							detail: `Order ${order.total}đ · ${order.status}`,
						});
					}
				}
				if (result.items.length === 0 || page * 200 >= result.total)
					break;
				page += 1;
			}
		}
		return {
			key,
			period: value.period,
			value: value.value,
			confidenceScore: score,
			confidenceLevel:
				score >= 85 ? "high" : score >= 60 ? "medium" : "low",
			reasons: reasonItems.map((reason) => reason.text),
			reasonItems,
			quality,
			drilldown,
		};
	}
}
