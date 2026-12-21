import type {
	AlertInstance,
	AlertRule,
	MetricSnapshot,
	PurchaseSuggestion,
	ReportDefinition,
	ReportRun,
	ScheduledReport,
} from "../domain/reporting-alerts";

/**
 * Storage contract for the reporting & alerts module. The module
 * stores only its own artefacts — definitions, runs, schedules,
 * rules, alert instances, snapshots and suggestions; business data
 * stays with the owning modules. The same interface is what a
 * persistent (PostgreSQL) implementation must honour.
 */
export interface ReportingAlertsStore {
	insertDefinition(definition: ReportDefinition): void;
	updateDefinition(definition: ReportDefinition): void;
	listDefinitions(tenantId: string): ReportDefinition[];
	findDefinition(
		tenantId: string,
		definitionId: string,
	): ReportDefinition | undefined;
	findDefinitionByCode(
		tenantId: string,
		code: string,
	): ReportDefinition | undefined;
	deleteDefinition(tenantId: string, definitionId: string): void;
	insertRun(run: ReportRun): void;
	listRuns(tenantId: string): ReportRun[];
	findRun(tenantId: string, runId: string): ReportRun | undefined;
	insertSchedule(schedule: ScheduledReport): void;
	updateSchedule(schedule: ScheduledReport): void;
	listSchedules(tenantId: string): ScheduledReport[];
	findSchedule(
		tenantId: string,
		scheduleId: string,
	): ScheduledReport | undefined;
	deleteSchedule(tenantId: string, scheduleId: string): void;
	insertRule(rule: AlertRule): void;
	updateRule(rule: AlertRule): void;
	listRules(tenantId: string): AlertRule[];
	findRule(tenantId: string, ruleId: string): AlertRule | undefined;
	deleteRule(tenantId: string, ruleId: string): void;
	insertInstance(instance: AlertInstance): void;
	updateInstance(instance: AlertInstance): void;
	listInstances(tenantId: string): AlertInstance[];
	findInstance(
		tenantId: string,
		instanceId: string,
	): AlertInstance | undefined;
	findInstanceByKey(
		tenantId: string,
		dedupeKey: string,
	): AlertInstance | undefined;
	insertSnapshot(snapshot: MetricSnapshot): void;
	listSnapshots(tenantId: string): MetricSnapshot[];
	insertSuggestion(suggestion: PurchaseSuggestion): void;
	updateSuggestion(suggestion: PurchaseSuggestion): void;
	listSuggestions(tenantId: string): PurchaseSuggestion[];
	findSuggestion(
		tenantId: string,
		suggestionId: string,
	): PurchaseSuggestion | undefined;
	findOpenSuggestion(
		tenantId: string,
		sku: string,
		warehouseId: string | undefined,
	): PurchaseSuggestion | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class InMemoryReportingAlertsStore implements ReportingAlertsStore {
	private readonly definitions = new Map<string, ReportDefinition>();
	private readonly runs = new Map<string, ReportRun>();
	private readonly schedules = new Map<string, ScheduledReport>();
	private readonly rules = new Map<string, AlertRule>();
	private readonly instances = new Map<string, AlertInstance>();
	private readonly snapshots: MetricSnapshot[] = [];
	private readonly suggestions = new Map<string, PurchaseSuggestion>();

	insertDefinition(definition: ReportDefinition): void {
		this.definitions.set(definition.id, definition);
	}

	updateDefinition(definition: ReportDefinition): void {
		this.definitions.set(definition.id, definition);
	}

	listDefinitions(tenantId: string): ReportDefinition[] {
		const key = tenantKey(tenantId);
		return [...this.definitions.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findDefinition(
		tenantId: string,
		definitionId: string,
	): ReportDefinition | undefined {
		const found = this.definitions.get(definitionId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	findDefinitionByCode(
		tenantId: string,
		code: string,
	): ReportDefinition | undefined {
		return this.listDefinitions(tenantId).find(
			(entry) => entry.code === code,
		);
	}

	deleteDefinition(tenantId: string, definitionId: string): void {
		if (this.findDefinition(tenantId, definitionId))
			this.definitions.delete(definitionId);
	}

	insertRun(run: ReportRun): void {
		this.runs.set(run.id, run);
	}

	listRuns(tenantId: string): ReportRun[] {
		const key = tenantKey(tenantId);
		return [...this.runs.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findRun(tenantId: string, runId: string): ReportRun | undefined {
		const found = this.runs.get(runId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	insertSchedule(schedule: ScheduledReport): void {
		this.schedules.set(schedule.id, schedule);
	}

	updateSchedule(schedule: ScheduledReport): void {
		this.schedules.set(schedule.id, schedule);
	}

	listSchedules(tenantId: string): ScheduledReport[] {
		const key = tenantKey(tenantId);
		return [...this.schedules.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findSchedule(
		tenantId: string,
		scheduleId: string,
	): ScheduledReport | undefined {
		const found = this.schedules.get(scheduleId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteSchedule(tenantId: string, scheduleId: string): void {
		if (this.findSchedule(tenantId, scheduleId))
			this.schedules.delete(scheduleId);
	}

	insertRule(rule: AlertRule): void {
		this.rules.set(rule.id, rule);
	}

	updateRule(rule: AlertRule): void {
		this.rules.set(rule.id, rule);
	}

	listRules(tenantId: string): AlertRule[] {
		const key = tenantKey(tenantId);
		return [...this.rules.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findRule(tenantId: string, ruleId: string): AlertRule | undefined {
		const found = this.rules.get(ruleId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteRule(tenantId: string, ruleId: string): void {
		if (this.findRule(tenantId, ruleId)) this.rules.delete(ruleId);
	}

	insertInstance(instance: AlertInstance): void {
		this.instances.set(instance.id, instance);
	}

	updateInstance(instance: AlertInstance): void {
		this.instances.set(instance.id, instance);
	}

	listInstances(tenantId: string): AlertInstance[] {
		const key = tenantKey(tenantId);
		return [...this.instances.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findInstance(
		tenantId: string,
		instanceId: string,
	): AlertInstance | undefined {
		const found = this.instances.get(instanceId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	findInstanceByKey(
		tenantId: string,
		dedupeKey: string,
	): AlertInstance | undefined {
		return this.listInstances(tenantId).find(
			(entry) => entry.dedupeKey === dedupeKey,
		);
	}

	insertSnapshot(snapshot: MetricSnapshot): void {
		this.snapshots.push(snapshot);
	}

	listSnapshots(tenantId: string): MetricSnapshot[] {
		const key = tenantKey(tenantId);
		return this.snapshots.filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	insertSuggestion(suggestion: PurchaseSuggestion): void {
		this.suggestions.set(suggestion.id, suggestion);
	}

	updateSuggestion(suggestion: PurchaseSuggestion): void {
		this.suggestions.set(suggestion.id, suggestion);
	}

	listSuggestions(tenantId: string): PurchaseSuggestion[] {
		const key = tenantKey(tenantId);
		return [...this.suggestions.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findSuggestion(
		tenantId: string,
		suggestionId: string,
	): PurchaseSuggestion | undefined {
		const found = this.suggestions.get(suggestionId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	findOpenSuggestion(
		tenantId: string,
		sku: string,
		warehouseId: string | undefined,
	): PurchaseSuggestion | undefined {
		return this.listSuggestions(tenantId).find(
			(entry) =>
				entry.sku === sku &&
				entry.warehouseId === warehouseId &&
				entry.status === "open",
		);
	}
}
