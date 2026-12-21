import type {
	Budget,
	BudgetLine,
	DashboardWidget,
	KpiDefinition,
	Scenario,
} from "../domain/bi-budgeting";

/**
 * Storage contract for the BI & budgeting module. It stores plans
 * and definitions only — budgets, scenarios, KPI definitions and
 * widget layouts; actuals stay in accounting/POS and are read live.
 * The same interface is what a persistent (PostgreSQL)
 * implementation must honour.
 */
export interface BiBudgetingStore {
	insertBudget(budget: Budget): void;
	updateBudget(budget: Budget): void;
	listBudgets(tenantId: string): Budget[];
	findBudget(tenantId: string, budgetId: string): Budget | undefined;
	deleteBudget(tenantId: string, budgetId: string): void;
	insertLine(line: BudgetLine): void;
	listLines(tenantId: string, budgetId: string): BudgetLine[];
	deleteLinesOfBudget(tenantId: string, budgetId: string): void;
	insertScenario(scenario: Scenario): void;
	updateScenario(scenario: Scenario): void;
	listScenarios(tenantId: string): Scenario[];
	findScenario(tenantId: string, scenarioId: string): Scenario | undefined;
	deleteScenario(tenantId: string, scenarioId: string): void;
	insertKpi(definition: KpiDefinition): void;
	updateKpi(definition: KpiDefinition): void;
	listKpis(tenantId: string): KpiDefinition[];
	findKpi(tenantId: string, key: string): KpiDefinition | undefined;
	deleteKpi(tenantId: string, key: string): void;
	insertWidget(widget: DashboardWidget): void;
	updateWidget(widget: DashboardWidget): void;
	listWidgets(tenantId: string): DashboardWidget[];
	findWidget(tenantId: string, widgetId: string): DashboardWidget | undefined;
	deleteWidget(tenantId: string, widgetId: string): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class InMemoryBiBudgetingStore implements BiBudgetingStore {
	private readonly budgets = new Map<string, Budget>();
	private readonly lines = new Map<string, BudgetLine>();
	private readonly scenarios = new Map<string, Scenario>();
	private readonly kpis = new Map<string, KpiDefinition>();
	private readonly widgets = new Map<string, DashboardWidget>();

	insertBudget(budget: Budget): void {
		this.budgets.set(budget.id, budget);
	}

	updateBudget(budget: Budget): void {
		this.budgets.set(budget.id, budget);
	}

	listBudgets(tenantId: string): Budget[] {
		const key = tenantKey(tenantId);
		return [...this.budgets.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findBudget(tenantId: string, budgetId: string): Budget | undefined {
		const found = this.budgets.get(budgetId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteBudget(tenantId: string, budgetId: string): void {
		if (this.findBudget(tenantId, budgetId)) this.budgets.delete(budgetId);
	}

	insertLine(line: BudgetLine): void {
		this.lines.set(line.id, line);
	}

	listLines(tenantId: string, budgetId: string): BudgetLine[] {
		const key = tenantKey(tenantId);
		return [...this.lines.values()].filter(
			(entry) =>
				tenantKey(entry.tenantId) === key &&
				entry.budgetId === budgetId,
		);
	}

	deleteLinesOfBudget(tenantId: string, budgetId: string): void {
		for (const line of this.listLines(tenantId, budgetId))
			this.lines.delete(line.id);
	}

	insertScenario(scenario: Scenario): void {
		this.scenarios.set(scenario.id, scenario);
	}

	updateScenario(scenario: Scenario): void {
		this.scenarios.set(scenario.id, scenario);
	}

	listScenarios(tenantId: string): Scenario[] {
		const key = tenantKey(tenantId);
		return [...this.scenarios.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findScenario(tenantId: string, scenarioId: string): Scenario | undefined {
		const found = this.scenarios.get(scenarioId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteScenario(tenantId: string, scenarioId: string): void {
		if (this.findScenario(tenantId, scenarioId))
			this.scenarios.delete(scenarioId);
	}

	insertKpi(definition: KpiDefinition): void {
		this.kpis.set(definition.id, definition);
	}

	updateKpi(definition: KpiDefinition): void {
		this.kpis.set(definition.id, definition);
	}

	listKpis(tenantId: string): KpiDefinition[] {
		const key = tenantKey(tenantId);
		return [...this.kpis.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findKpi(tenantId: string, key: string): KpiDefinition | undefined {
		return this.listKpis(tenantId).find((entry) => entry.key === key);
	}

	deleteKpi(tenantId: string, key: string): void {
		const found = this.findKpi(tenantId, key);
		if (found) this.kpis.delete(found.id);
	}

	insertWidget(widget: DashboardWidget): void {
		this.widgets.set(widget.id, widget);
	}

	updateWidget(widget: DashboardWidget): void {
		this.widgets.set(widget.id, widget);
	}

	listWidgets(tenantId: string): DashboardWidget[] {
		const key = tenantKey(tenantId);
		return [...this.widgets.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findWidget(
		tenantId: string,
		widgetId: string,
	): DashboardWidget | undefined {
		const found = this.widgets.get(widgetId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteWidget(tenantId: string, widgetId: string): void {
		if (this.findWidget(tenantId, widgetId)) this.widgets.delete(widgetId);
	}
}
