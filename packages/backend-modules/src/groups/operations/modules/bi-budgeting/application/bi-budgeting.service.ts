import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	matchesSearch,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { AccountingService } from "../../../../finance/modules/accounting/application/accounting.service";
import type { PosSalesService } from "../../../../sales/modules/pos-sales/application/pos-sales.service";
import type { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import {
	isKpiKind,
	SEEDED_BUDGET_CATEGORY_KEYS,
	seededBiNameKey,
	type Budget,
	type BudgetLine,
	type BudgetVariance,
	type BudgetWithLines,
	type DashboardWidget,
	type KpiDefinition,
	type KpiQuality,
	type KpiValue,
	type Scenario,
	type ScenarioProjection,
	type ScenarioProjectionLine,
} from "../domain/bi-budgeting";
import type { BiBudgetingStore } from "./bi-budgeting-store";

export interface BiBudgetingServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Actuals + KPI ledger figures via the accounting service. */
	accounting?: AccountingService;
	/** Sales KPI figures via the POS service. */
	posSales?: PosSalesService;
	/** Stock KPI figures via the inventory service. */
	inventory?: CatalogInventoryService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

/** Only system locale keys may be attached to a record name/title. */
const NAME_KEY_PATTERN = /^mer\.system\.[a-zA-Z][\w.]*$/;

function assertNameKey(value: unknown): string | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== "string" || !NAME_KEY_PATTERN.test(value)) {
		throw new ApiError(
			"INVALID_NAME_KEY",
			"nameKey must be a mer.system.* locale key",
			400,
		);
	}
	return value;
}

/**
 * Attach the seeded-name locale key to a record that predates nameKey
 * (or was created without one). User-entered names derive nothing and
 * stay verbatim; the stored record is never mutated on read.
 */
function withSeededNameKey<
	T extends { name: string; nameKey?: string | null; key?: string },
>(record: T): T {
	if (record.nameKey) return record;
	const nameKey = seededBiNameKey(record);
	return nameKey ? { ...record, nameKey } : record;
}

function withSeededTitleKey<T extends { title: string; titleKey?: string }>(
	record: T,
): T {
	if (record.titleKey) return record;
	const titleKey = seededBiNameKey(record);
	return titleKey ? { ...record, titleKey } : record;
}

function withSeededCategoryKey<
	T extends { category?: string; categoryKey?: string },
>(record: T): T {
	if (record.categoryKey || !record.category) return record;
	const categoryKey = SEEDED_BUDGET_CATEGORY_KEYS[record.category];
	return categoryKey ? { ...record, categoryKey } : record;
}

/** nameKey/titleKey for an update: explicit wins, a rename re-derives. */
function updatedNameKey(
	current: {
		name?: string;
		title?: string;
		nameKey?: string | null;
		titleKey?: string | null;
		key?: string;
	},
	input: {
		name?: string;
		title?: string;
		nameKey?: string | null;
		titleKey?: string | null;
	},
): string | undefined {
	const explicit =
		input.nameKey !== undefined ? input.nameKey : input.titleKey;
	if (explicit !== undefined) return assertNameKey(explicit);
	const renamed =
		(input.name !== undefined && input.name !== current.name) ||
		(input.title !== undefined && input.title !== current.title);
	if (renamed) {
		// A rename makes the name user-entered: derive only from the new
		// name/title itself, never from the record's seeded key.
		return seededBiNameKey({ name: input.name, title: input.title });
	}
	return current.nameKey ?? current.titleKey ?? seededBiNameKey(current);
}

/** Revenue account the sales KPI reconciles against (BI-08-T2). */
const REVENUE_ACCOUNT = "511";

/** Accent/whitespace/case-insensitive match for admin auto-search (`q`). */
function matchesQuery(
	query: string | undefined,
	...fields: (string | undefined)[]
): boolean {
	return matchesSearch(query, ...fields);
}

function assertPeriod(value: unknown, field: string): string {
	if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
		throw new ApiError(
			"INVALID_PERIOD",
			`${field} must be a calendar month in YYYY-MM form`,
			400,
		);
	}
	return value;
}

function assertAmount(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertPct(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		throw new ApiError(
			"INVALID_PERCENT",
			`${field} must be a non-negative number`,
			400,
		);
	}
	return value;
}

function assertGrowthPct(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value <= -100) {
		throw new ApiError(
			"INVALID_PERCENT",
			`${field} must be a number greater than -100`,
			400,
		);
	}
	return value;
}

function previousPeriod(period: string): string {
	const [year = Number.NaN, month = Number.NaN] = period
		.split("-")
		.map((part) => parseInt(part, 10));
	const date = new Date(Date.UTC(year, month - 2, 1));
	return date.toISOString().slice(0, 7);
}

function periodRange(period: string): { from: number; to: number } {
	const [year = Number.NaN, month = Number.NaN] = period
		.split("-")
		.map((part) => parseInt(part, 10));
	return {
		from: Date.UTC(year, month - 1, 1),
		to: Date.UTC(year, month, 1),
	};
}

function round2(value: number): number {
	return Math.round(value * 100) / 100;
}

/**
 * BI & Budgeting application service (BI). Budgets and KPI
 * definitions are plans and dictionary entries owned by this
 * module; every actual is computed live through accounting and POS
 * at evaluation time, so a variance or a KPI can always be traced
 * back to the ledger and the orders behind it — and carries the
 * quality block that says how fresh and how well covered it is.
 */
export class BiBudgetingService {
	constructor(
		private readonly store: BiBudgetingStore,
		private readonly deps: BiBudgetingServiceDeps = {},
	) {}

	// ── Budgets (BI-03) ────────────────────────────────────────────────

	createBudget(
		tenantId: string,
		input: {
			name: string;
			nameKey?: string | null;
			period: string;
			version?: number;
			varianceThresholdPct?: number;
		},
		options: CallOptions = {},
	): Budget {
		const now = Date.now();
		const budget: Budget = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			nameKey:
				assertNameKey(input.nameKey) ??
				seededBiNameKey({ name: input.name }),
			period: assertPeriod(input.period, "period"),
			version:
				input.version === undefined
					? 1
					: assertAmount(input.version, "version"),
			status: "draft",
			varianceThresholdPct:
				input.varianceThresholdPct === undefined
					? 10
					: assertPct(
							input.varianceThresholdPct,
							"varianceThresholdPct",
						),
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertBudget(budget);
		this.audit(
			tenantId,
			options,
			"bi.budget-created",
			budget.id,
			this.snapshot(budget),
		);
		return budget;
	}

	listBudgets(
		tenantId: string,
		filter: { period?: string; status?: Budget["status"]; q?: string } = {},
	): BudgetWithLines[] {
		return (
			this.store
				.listBudgets(tenantId)
				.filter((entry) => {
					if (
						filter.period !== undefined &&
						entry.period !== filter.period
					)
						return false;
					if (
						filter.status !== undefined &&
						entry.status !== filter.status
					)
						return false;
					return matchesQuery(filter.q, entry.name, entry.period);
				})
				// Newest period first, then newest version/creation.
				.sort(
					(a, b) =>
						b.period.localeCompare(a.period) ||
						b.version - a.version ||
						b.createdAt - a.createdAt,
				)
				.map((budget) => this.withLines(tenantId, budget))
		);
	}

	getBudget(tenantId: string, budgetId: string): BudgetWithLines {
		return this.withLines(tenantId, this.requireBudget(tenantId, budgetId));
	}

	updateBudget(
		tenantId: string,
		budgetId: string,
		input: Partial<{
			name: string;
			nameKey: string | null;
			status: Budget["status"];
			varianceThresholdPct: number;
		}>,
		options: CallOptions = {},
	): BudgetWithLines {
		const current = this.requireBudget(tenantId, budgetId);
		const updated: Budget = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			nameKey: updatedNameKey(current, input),
			status: input.status ?? current.status,
			varianceThresholdPct:
				input.varianceThresholdPct === undefined
					? current.varianceThresholdPct
					: assertPct(
							input.varianceThresholdPct,
							"varianceThresholdPct",
						),
			updatedAt: Date.now(),
		};
		this.store.updateBudget(updated);
		this.audit(
			tenantId,
			options,
			"bi.budget-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(current),
		);
		return this.withLines(tenantId, updated);
	}

	deleteBudget(
		tenantId: string,
		budgetId: string,
		options: CallOptions = {},
	): void {
		const existing = this.requireBudget(tenantId, budgetId);
		const beforeLines = this.store
			.listLines(tenantId, budgetId)
			.map((line) => this.snapshot(line));
		this.store.deleteLinesOfBudget(tenantId, budgetId);
		this.store.deleteBudget(tenantId, budgetId);
		this.audit(
			tenantId,
			options,
			"bi.budget-deleted",
			budgetId,
			{ deleted: true },
			{ ...this.snapshot(existing), lines: beforeLines },
		);
	}

	addBudgetLine(
		tenantId: string,
		budgetId: string,
		input: {
			accountCode: string;
			category?: string;
			categoryKey?: string | null;
			branchId?: string;
			departmentId?: string;
			amount: number;
			note?: string;
		},
		options: CallOptions = {},
	): BudgetWithLines {
		const budget = this.requireBudget(tenantId, budgetId);
		if (budget.status === "closed") {
			this.audit(
				tenantId,
				options,
				"bi.budget-line-added",
				budgetId,
				{
					accountCode: input.accountCode,
					amount: input.amount,
					reasonCode: "BUDGET_CLOSED",
				},
				this.snapshot(budget),
				"denied",
			);
			throw new ApiError(
				"BUDGET_CLOSED",
				"Lines cannot be added to a closed budget",
				409,
			);
		}
		const accountCode = assertNonEmptyString(
			input.accountCode,
			"accountCode",
		);
		// The account must exist in the tenant's chart — budgets plan
		// against real ledger accounts, never free-text codes.
		this.deps.accounting?.getAccount(tenantId, accountCode);
		const duplicate = this.store
			.listLines(tenantId, budgetId)
			.some(
				(line) =>
					line.accountCode === accountCode &&
					(line.branchId ?? undefined) ===
						(input.branchId ?? undefined) &&
					(line.departmentId ?? undefined) ===
						(input.departmentId ?? undefined),
			);
		if (duplicate) {
			this.audit(
				tenantId,
				options,
				"bi.budget-line-added",
				budgetId,
				{
					accountCode,
					amount: input.amount,
					reasonCode: "BUDGET_LINE_EXISTS",
				},
				this.snapshot(budget),
				"denied",
			);
			throw new ApiError(
				"BUDGET_LINE_EXISTS",
				`Budget already has a line for account ${accountCode}`,
				409,
			);
		}
		const now = Date.now();
		const line: BudgetLine = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			budgetId,
			accountCode,
			category: input.category,
			categoryKey:
				assertNameKey(input.categoryKey) ??
				(input.category
					? SEEDED_BUDGET_CATEGORY_KEYS[input.category]
					: undefined),
			branchId: input.branchId,
			departmentId: input.departmentId,
			amount: assertAmount(input.amount, "amount"),
			note: input.note,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertLine(line);
		this.audit(
			tenantId,
			options,
			"bi.budget-line-added",
			budgetId,
			this.snapshot(line),
			this.snapshot(budget),
		);
		return this.withLines(tenantId, budget);
	}

	// ── Variance (BI-05) ───────────────────────────────────────────────

	/**
	 * Budget vs actual, evaluated live against the ledger. Lines
	 * beyond the budget's variance threshold emit
	 * `bi.budget-variance-breach` (idempotent per budget + line).
	 */
	getBudgetVariance(
		tenantId: string,
		budgetId: string,
		options: CallOptions = {},
	): BudgetVariance {
		const budget = this.requireBudget(tenantId, budgetId);
		if (!this.deps.accounting) {
			throw new ApiError(
				"ACTUALS_UNAVAILABLE",
				"accounting service is not wired",
				409,
			);
		}
		const lines = this.store.listLines(tenantId, budgetId);
		const varianceLines = lines.map((line) => {
			const ledger = this.deps.accounting!.getLedger(
				tenantId,
				line.accountCode,
				{ period: budget.period },
			);
			const actual = ledger.closingBalance;
			const variance = actual - line.amount;
			const variancePct =
				line.amount === 0
					? null
					: round2((variance / line.amount) * 100);
			const breached =
				variancePct === null
					? actual !== 0
					: Math.abs(variancePct) > budget.varianceThresholdPct;
			return {
				accountCode: line.accountCode,
				category: line.category,
				categoryKey:
					line.categoryKey ??
					(line.category
						? SEEDED_BUDGET_CATEGORY_KEYS[line.category]
						: undefined),
				budgetAmount: line.amount,
				actualAmount: actual,
				variance,
				variancePct,
				breached,
				lineId: line.id,
			};
		});
		const result: BudgetVariance = {
			budgetId: budget.id,
			period: budget.period,
			lines: varianceLines.map(({ lineId: _lineId, ...rest }) => rest),
			totalBudget: lines.reduce((sum, line) => sum + line.amount, 0),
			totalActual: varianceLines.reduce(
				(sum, line) => sum + line.actualAmount,
				0,
			),
			totalVariance: varianceLines.reduce(
				(sum, line) => sum + line.variance,
				0,
			),
			evaluatedAt: Date.now(),
		};
		if (options.emitSideEffects !== false) {
			for (const line of varianceLines) {
				if (!line.breached) continue;
				this.deps.outbox?.append({
					eventId: `bi.budget-variance-breach:${budget.id}:${line.lineId}`,
					type: "bi.budget-variance-breach",
					tenantId: tenantId.trim().toLowerCase(),
					correlationId:
						options.correlationId ?? createCorrelationId(),
					actorId: options.actorId,
					payload: {
						budgetId: budget.id,
						period: budget.period,
						accountCode: line.accountCode,
						budgetAmount: line.budgetAmount,
						actualAmount: line.actualAmount,
						variancePct: line.variancePct ?? 0,
						thresholdPct: budget.varianceThresholdPct,
					},
				});
			}
		}
		return result;
	}

	// ── Scenarios (BI-04) ──────────────────────────────────────────────

	createScenario(
		tenantId: string,
		input: {
			budgetId: string;
			name: string;
			nameKey?: string | null;
			revenueGrowthPct?: number;
			costGrowthPct?: number;
			accountAdjustments?: { accountCode: string; deltaPct: number }[];
		},
		options: CallOptions = {},
	): Scenario {
		this.requireBudget(tenantId, input.budgetId);
		const now = Date.now();
		const scenario: Scenario = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			budgetId: input.budgetId,
			name: assertNonEmptyString(input.name, "name"),
			nameKey:
				assertNameKey(input.nameKey) ??
				seededBiNameKey({ name: input.name }),
			revenueGrowthPct:
				input.revenueGrowthPct === undefined
					? 0
					: assertGrowthPct(
							input.revenueGrowthPct,
							"revenueGrowthPct",
						),
			costGrowthPct:
				input.costGrowthPct === undefined
					? 0
					: assertGrowthPct(input.costGrowthPct, "costGrowthPct"),
			accountAdjustments: (input.accountAdjustments ?? []).map(
				(adjustment) => ({
					accountCode: assertNonEmptyString(
						adjustment.accountCode,
						"accountCode",
					),
					deltaPct: assertGrowthPct(adjustment.deltaPct, "deltaPct"),
				}),
			),
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertScenario(scenario);
		this.audit(
			tenantId,
			options,
			"bi.scenario-created",
			scenario.id,
			this.snapshot(scenario),
		);
		return scenario;
	}

	listScenarios(
		tenantId: string,
		filter: { budgetId?: string; q?: string } = {},
	): Scenario[] {
		return this.store
			.listScenarios(tenantId)
			.filter(
				(entry) =>
					(filter.budgetId === undefined ||
						entry.budgetId === filter.budgetId) &&
					matchesQuery(filter.q, entry.name),
			)
			.sort(
				(a, b) =>
					b.createdAt - a.createdAt || a.name.localeCompare(b.name),
			)
			.map((entry) => withSeededNameKey(entry));
	}

	getScenario(tenantId: string, scenarioId: string): Scenario {
		const scenario = this.store.findScenario(tenantId, scenarioId);
		if (!scenario) {
			throw new ApiError("SCENARIO_NOT_FOUND", "Scenario not found", 404);
		}
		return withSeededNameKey(scenario);
	}

	updateScenario(
		tenantId: string,
		scenarioId: string,
		input: Partial<{
			name: string;
			nameKey: string | null;
			revenueGrowthPct: number;
			costGrowthPct: number;
			accountAdjustments: { accountCode: string; deltaPct: number }[];
		}>,
		options: CallOptions = {},
	): Scenario {
		const current = this.getScenario(tenantId, scenarioId);
		const updated: Scenario = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			nameKey: updatedNameKey(current, input),
			revenueGrowthPct:
				input.revenueGrowthPct === undefined
					? current.revenueGrowthPct
					: assertGrowthPct(
							input.revenueGrowthPct,
							"revenueGrowthPct",
						),
			costGrowthPct:
				input.costGrowthPct === undefined
					? current.costGrowthPct
					: assertGrowthPct(input.costGrowthPct, "costGrowthPct"),
			accountAdjustments:
				input.accountAdjustments === undefined
					? current.accountAdjustments
					: input.accountAdjustments.map((adjustment) => ({
							accountCode: assertNonEmptyString(
								adjustment.accountCode,
								"accountCode",
							),
							deltaPct: assertGrowthPct(
								adjustment.deltaPct,
								"deltaPct",
							),
						})),
			updatedAt: Date.now(),
		};
		this.store.updateScenario(updated);
		this.audit(
			tenantId,
			options,
			"bi.scenario-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(current),
		);
		return updated;
	}

	deleteScenario(
		tenantId: string,
		scenarioId: string,
		options: CallOptions = {},
	): void {
		const existing = this.getScenario(tenantId, scenarioId);
		this.store.deleteScenario(tenantId, scenarioId);
		this.audit(
			tenantId,
			options,
			"bi.scenario-deleted",
			scenarioId,
			{ deleted: true },
			this.snapshot(existing),
		);
	}

	/** Deterministic projection of the base budget under a scenario. */
	projectScenario(
		tenantId: string,
		scenarioId: string,
		options: CallOptions = {},
	): ScenarioProjection {
		const scenario = this.getScenario(tenantId, scenarioId);
		const budget = this.requireBudget(tenantId, scenario.budgetId);
		const adjustments = new Map(
			scenario.accountAdjustments.map((entry) => [
				entry.accountCode,
				entry.deltaPct,
			]),
		);
		const lines: ScenarioProjectionLine[] = this.store
			.listLines(tenantId, scenario.budgetId)
			.map((line) => {
				let appliedPct = 0;
				let basis: ScenarioProjectionLine["basis"] = "flat";
				const adjustment = adjustments.get(line.accountCode);
				if (adjustment !== undefined) {
					appliedPct = adjustment;
					basis = "adjustment";
				} else if (
					line.accountCode.startsWith("5") ||
					line.accountCode.startsWith("7")
				) {
					appliedPct = scenario.revenueGrowthPct;
					basis = "revenue";
				} else if (
					line.accountCode.startsWith("6") ||
					line.accountCode.startsWith("8")
				) {
					appliedPct = scenario.costGrowthPct;
					basis = "cost";
				}
				return {
					accountCode: line.accountCode,
					category: line.category,
					categoryKey:
						line.categoryKey ??
						(line.category
							? SEEDED_BUDGET_CATEGORY_KEYS[line.category]
							: undefined),
					baseAmount: line.amount,
					projectedAmount: Math.round(
						line.amount * (1 + appliedPct / 100),
					),
					appliedPct,
					basis,
				};
			});
		const projection: ScenarioProjection = {
			scenarioId: scenario.id,
			budgetId: budget.id,
			period: budget.period,
			lines,
			totalBase: lines.reduce((sum, line) => sum + line.baseAmount, 0),
			totalProjected: lines.reduce(
				(sum, line) => sum + line.projectedAmount,
				0,
			),
			projectedAt: Date.now(),
		};
		this.audit(
			tenantId,
			options,
			"bi.scenario-projected",
			scenario.id,
			{
				totalBase: projection.totalBase,
				totalProjected: projection.totalProjected,
				lines: projection.lines,
			},
			this.snapshot(scenario),
		);
		return projection;
	}

	// ── KPI dictionary + values (BI-01 / BI-06 / BI-08) ────────────────

	createKpi(
		tenantId: string,
		input: {
			key: string;
			name: string;
			nameKey?: string | null;
			kind: KpiDefinition["kind"];
			accountCode?: string;
			unit?: "VND" | "count";
			target?: number;
		},
		options: CallOptions = {},
	): KpiDefinition {
		const key = assertNonEmptyString(input.key, "key").toLowerCase();
		if (!/^[a-z0-9][a-z0-9-]*$/.test(key)) {
			throw new ApiError(
				"INVALID_KPI_KEY",
				"KPI key must be a lowercase slug",
				400,
			);
		}
		const existingKpi = this.store.findKpi(tenantId, key);
		if (existingKpi) {
			this.audit(
				tenantId,
				options,
				"bi.kpi-created",
				existingKpi.id,
				{ key, kind: input.kind, reasonCode: "KPI_KEY_TAKEN" },
				this.snapshot(existingKpi),
				"denied",
			);
			throw new ApiError(
				"KPI_KEY_TAKEN",
				`KPI key already exists: ${key}`,
				409,
			);
		}
		if (!isKpiKind(input.kind)) {
			throw new ApiError(
				"INVALID_KPI_KIND",
				`Unknown KPI kind: ${String(input.kind)}`,
				400,
			);
		}
		if (input.kind === "ledger.balance" && !input.accountCode) {
			throw new ApiError(
				"KPI_CONFIG_INVALID",
				"ledger.balance KPIs require an accountCode",
				400,
			);
		}
		const now = Date.now();
		const definition: KpiDefinition = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			key,
			name: assertNonEmptyString(input.name, "name"),
			nameKey:
				assertNameKey(input.nameKey) ??
				seededBiNameKey({ key, name: input.name }),
			kind: input.kind,
			accountCode: input.accountCode,
			unit:
				input.unit ??
				(input.kind === "sales.orders" ||
				input.kind === "inventory.lowStockCount"
					? "count"
					: "VND"),
			target:
				input.target === undefined
					? undefined
					: assertAmount(input.target, "target"),
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertKpi(definition);
		this.audit(
			tenantId,
			options,
			"bi.kpi-created",
			definition.id,
			this.snapshot(definition),
		);
		return definition;
	}

	listKpis(tenantId: string, filter: { q?: string } = {}): KpiDefinition[] {
		return this.store
			.listKpis(tenantId)
			.filter((entry) => matchesQuery(filter.q, entry.name, entry.key))
			.sort(
				(a, b) =>
					b.createdAt - a.createdAt || a.key.localeCompare(b.key),
			)
			.map((entry) => withSeededNameKey(entry));
	}

	getKpi(tenantId: string, key: string): KpiDefinition {
		const definition = this.store.findKpi(tenantId, key.toLowerCase());
		if (!definition) {
			throw new ApiError(
				"KPI_NOT_FOUND",
				"KPI definition not found",
				404,
			);
		}
		return withSeededNameKey(definition);
	}

	updateKpi(
		tenantId: string,
		key: string,
		input: Partial<{
			name: string;
			nameKey: string | null;
			kind: KpiDefinition["kind"];
			accountCode?: string;
			unit: "VND" | "count";
			target?: number;
		}>,
		options: CallOptions = {},
	): KpiDefinition {
		const current = this.getKpi(tenantId, key);
		const kind = input.kind ?? current.kind;
		if (!isKpiKind(kind)) {
			throw new ApiError(
				"INVALID_KPI_KIND",
				`Unknown KPI kind: ${String(kind)}`,
				400,
			);
		}
		const accountCode =
			input.accountCode === undefined
				? current.accountCode
				: input.accountCode;
		if (kind === "ledger.balance" && !accountCode) {
			throw new ApiError(
				"KPI_CONFIG_INVALID",
				"ledger.balance KPIs require an accountCode",
				400,
			);
		}
		const updated: KpiDefinition = {
			...current,
			name:
				input.name === undefined
					? current.name
					: assertNonEmptyString(input.name, "name"),
			nameKey: updatedNameKey(current, input),
			kind,
			accountCode,
			unit:
				input.unit ??
				(kind === current.kind
					? current.unit
					: kind === "sales.orders" ||
						  kind === "inventory.lowStockCount"
						? "count"
						: "VND"),
			target:
				input.target === undefined
					? current.target
					: assertAmount(input.target, "target"),
			updatedAt: Date.now(),
		};
		this.store.updateKpi(updated);
		this.audit(
			tenantId,
			options,
			"bi.kpi-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(current),
		);
		return updated;
	}

	deleteKpi(tenantId: string, key: string, options: CallOptions = {}): void {
		const existing = this.getKpi(tenantId, key);
		this.store.deleteKpi(tenantId, key.toLowerCase());
		this.audit(
			tenantId,
			options,
			"bi.kpi-deleted",
			key.toLowerCase(),
			{ deleted: true, key: existing.key },
			this.snapshot(existing),
		);
	}

	/**
	 * The KPI value for a period, its previous-period comparison
	 * (BI-06) and the quality block (BI-08): live computation means
	 * freshness is zero and coverage reflects the sources that
	 * actually reported; sales totals reconcile against the revenue
	 * ledger (BI-08-T2).
	 */
	getKpiValue(
		tenantId: string,
		key: string,
		input: { period?: string } = {},
	): KpiValue {
		const definition = this.getKpi(tenantId, key);
		const period =
			input.period === undefined
				? new Date().toISOString().slice(0, 7)
				: assertPeriod(input.period, "period");
		const prev = previousPeriod(period);
		const current = this.computeKpi(tenantId, definition, period);
		const previous = this.computeKpi(tenantId, definition, prev);
		return {
			key: definition.key,
			period,
			value: current.value,
			previousPeriod: prev,
			previousValue: previous.value,
			deltaPct:
				previous.value === 0
					? null
					: round2(
							((current.value - previous.value) /
								previous.value) *
								100,
						),
			target: definition.target,
			quality: current.quality,
		};
	}

	private computeKpi(
		tenantId: string,
		definition: KpiDefinition,
		period: string,
	): { value: number; quality: KpiQuality } {
		const computedAt = Date.now();
		switch (definition.kind) {
			case "ledger.balance": {
				if (!this.deps.accounting || !definition.accountCode) {
					return {
						value: 0,
						quality: {
							computedAt,
							freshnessMinutes: 0,
							coveragePct: 0,
							sources: [
								{
									name: "accounting",
									value: 0,
									status: "unavailable",
								},
							],
						},
					};
				}
				const ledger = this.deps.accounting.getLedger(
					tenantId,
					definition.accountCode,
					{ period },
				);
				return {
					value: ledger.closingBalance,
					quality: {
						computedAt,
						freshnessMinutes: 0,
						coveragePct: 100,
						sources: [
							{
								name: "accounting",
								value: ledger.closingBalance,
								status: "ok",
							},
						],
					},
				};
			}
			case "sales.total":
			case "sales.orders": {
				const { from, to } = periodRange(period);
				let value = 0;
				let posOk = false;
				if (this.deps.posSales) {
					posOk = true;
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
							value +=
								definition.kind === "sales.total"
									? order.total
									: 1;
						}
						if (
							result.items.length === 0 ||
							page * 200 >= result.total
						)
							break;
						page += 1;
					}
				}
				const quality: KpiQuality = {
					computedAt,
					freshnessMinutes: 0,
					coveragePct: posOk ? 100 : 0,
					sources: [
						{
							name: "pos-sales",
							value,
							status: posOk ? "ok" : "unavailable",
						},
					],
				};
				if (definition.kind === "sales.total" && this.deps.accounting) {
					const ledgerValue = this.deps.accounting.getLedger(
						tenantId,
						REVENUE_ACCOUNT,
						{ period },
					).closingBalance;
					quality.sources.push({
						name: "accounting",
						value: ledgerValue,
						status: "ok",
					});
					quality.reconciliation = {
						sourceValue: value,
						ledgerValue,
						difference: value - ledgerValue,
						reconciled: value === ledgerValue,
					};
				}
				return { value, quality };
			}
			case "inventory.lowStockCount": {
				let value = 0;
				let ok = false;
				if (this.deps.inventory) {
					ok = true;
					let page = 1;
					for (;;) {
						const result = this.deps.inventory.listBalances(
							tenantId,
							{},
							{ page, pageSize: 200 },
						);
						for (const balance of result.items) {
							if (
								balance.lowStockThreshold !== undefined &&
								balance.available <= balance.lowStockThreshold
							)
								value += 1;
						}
						if (
							result.items.length === 0 ||
							page * 200 >= result.total
						)
							break;
						page += 1;
					}
				}
				return {
					value,
					quality: {
						computedAt,
						freshnessMinutes: 0,
						coveragePct: ok ? 100 : 0,
						sources: [
							{
								name: "catalog-inventory",
								value,
								status: ok ? "ok" : "unavailable",
							},
						],
					},
				};
			}
		}
	}

	// ── Dashboard widgets (BI-02 / BI-07) ──────────────────────────────

	createWidget(
		tenantId: string,
		input: {
			role: string;
			type: DashboardWidget["type"];
			title: string;
			titleKey?: string | null;
			kpiKey?: string;
			budgetId?: string;
			config?: Record<string, unknown>;
			position?: number;
		},
		options: CallOptions = {},
	): DashboardWidget {
		if (input.kpiKey !== undefined) this.getKpi(tenantId, input.kpiKey);
		if (input.budgetId !== undefined)
			this.requireBudget(tenantId, input.budgetId);
		const now = Date.now();
		const widget: DashboardWidget = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			role: assertNonEmptyString(input.role, "role"),
			type: input.type,
			title: assertNonEmptyString(input.title, "title"),
			titleKey:
				assertNameKey(input.titleKey) ??
				seededBiNameKey({ title: input.title }),
			kpiKey: input.kpiKey,
			budgetId: input.budgetId,
			config: input.config,
			position:
				input.position === undefined
					? this.store.listWidgets(tenantId).length
					: assertAmount(input.position, "position"),
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertWidget(widget);
		this.audit(
			tenantId,
			options,
			"bi.widget-created",
			widget.id,
			this.snapshot(widget),
		);
		return widget;
	}

	listWidgets(
		tenantId: string,
		filter: { role?: string; q?: string } = {},
	): DashboardWidget[] {
		return (
			this.store
				.listWidgets(tenantId)
				.filter(
					(entry) =>
						(filter.role === undefined ||
							entry.role === filter.role) &&
						matchesQuery(filter.q, entry.title, entry.role),
				)
				// Position is the dashboard layout order, kept ascending.
				.sort(
					(a, b) =>
						a.position - b.position || b.createdAt - a.createdAt,
				)
				.map((entry) => withSeededTitleKey(entry))
		);
	}

	updateWidget(
		tenantId: string,
		widgetId: string,
		input: Partial<{
			title: string;
			titleKey: string | null;
			kpiKey?: string;
			budgetId?: string;
			config?: Record<string, unknown>;
			position: number;
		}>,
		options: CallOptions = {},
	): DashboardWidget {
		const current = this.store.findWidget(tenantId, widgetId);
		if (!current) {
			throw new ApiError(
				"WIDGET_NOT_FOUND",
				"Dashboard widget not found",
				404,
			);
		}
		const updated: DashboardWidget = {
			...current,
			title:
				input.title === undefined
					? current.title
					: assertNonEmptyString(input.title, "title"),
			titleKey: updatedNameKey(current, input),
			kpiKey: input.kpiKey === undefined ? current.kpiKey : input.kpiKey,
			budgetId:
				input.budgetId === undefined
					? current.budgetId
					: input.budgetId,
			config: input.config === undefined ? current.config : input.config,
			position:
				input.position === undefined
					? current.position
					: assertAmount(input.position, "position"),
			updatedAt: Date.now(),
		};
		this.store.updateWidget(updated);
		this.audit(
			tenantId,
			options,
			"bi.widget-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(current),
		);
		return updated;
	}

	deleteWidget(
		tenantId: string,
		widgetId: string,
		options: CallOptions = {},
	): void {
		const existing = this.store.findWidget(tenantId, widgetId);
		if (!existing) {
			throw new ApiError(
				"WIDGET_NOT_FOUND",
				"Dashboard widget not found",
				404,
			);
		}
		this.store.deleteWidget(tenantId, widgetId);
		this.audit(
			tenantId,
			options,
			"bi.widget-deleted",
			widgetId,
			{ deleted: true },
			this.snapshot(existing),
		);
	}

	// ── Helpers ────────────────────────────────────────────────────────

	private requireBudget(tenantId: string, budgetId: string): Budget {
		const budget = this.store.findBudget(tenantId, budgetId);
		if (!budget) {
			throw new ApiError("BUDGET_NOT_FOUND", "Budget not found", 404);
		}
		return budget;
	}

	private withLines(tenantId: string, budget: Budget): BudgetWithLines {
		return {
			...withSeededNameKey(budget),
			lines: this.store
				.listLines(tenantId, budget.id)
				.sort((a, b) => a.accountCode.localeCompare(b.accountCode))
				.map((line) => withSeededCategoryKey(line)),
		};
	}

	/** Snapshot without tenant/timestamps; store redacts sensitive keys. */
	private snapshot(entity: object): Record<string, unknown> {
		const {
			tenantId: _t,
			createdAt: _c,
			updatedAt: _u,
			...rest
		} = entity as Record<string, unknown>;
		return rest;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "bi-budgeting",
			objectId,
			module: "bi-budgeting",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
