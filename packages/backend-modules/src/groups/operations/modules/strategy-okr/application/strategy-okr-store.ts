import type {
	DecisionRecord,
	KeyResult,
	OkrCheckIn,
	OkrInitiative,
	OkrObjective,
} from "../domain/strategy-okr";

/**
 * Storage contract for the strategy & OKR module. It stores only the
 * module's own artefacts — objectives, key results, check-ins,
 * initiatives and decision records; the figures behind a KR stay
 * with the owning modules (reporting/BI/POS) and are referenced by
 * metric key or evidenced manually at check-in. The same interface
 * is what a persistent (PostgreSQL) implementation must honour.
 */
export interface StrategyOkrStore {
	insertObjective(objective: OkrObjective): void;
	updateObjective(objective: OkrObjective): void;
	listObjectives(tenantId: string): OkrObjective[];
	findObjective(
		tenantId: string,
		objectiveId: string,
	): OkrObjective | undefined;
	deleteObjective(tenantId: string, objectiveId: string): void;
	insertKeyResult(keyResult: KeyResult): void;
	updateKeyResult(keyResult: KeyResult): void;
	listKeyResults(tenantId: string, objectiveId?: string): KeyResult[];
	findKeyResult(tenantId: string, keyResultId: string): KeyResult | undefined;
	deleteKeyResultsOfObjective(tenantId: string, objectiveId: string): void;
	insertCheckIn(checkIn: OkrCheckIn): void;
	listCheckIns(tenantId: string, keyResultId: string): OkrCheckIn[];
	deleteCheckInsOfKeyResults(tenantId: string, keyResultIds: string[]): void;
	insertInitiative(initiative: OkrInitiative): void;
	listInitiatives(tenantId: string, objectiveId: string): OkrInitiative[];
	deleteInitiativesOfObjective(tenantId: string, objectiveId: string): void;
	insertDecision(decision: DecisionRecord): void;
	updateDecision(decision: DecisionRecord): void;
	listDecisions(tenantId: string): DecisionRecord[];
	findDecision(
		tenantId: string,
		decisionId: string,
	): DecisionRecord | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class InMemoryStrategyOkrStore implements StrategyOkrStore {
	private readonly objectives = new Map<string, OkrObjective>();
	private readonly keyResults = new Map<string, KeyResult>();
	private readonly checkIns = new Map<string, OkrCheckIn>();
	private readonly initiatives = new Map<string, OkrInitiative>();
	private readonly decisions = new Map<string, DecisionRecord>();

	insertObjective(objective: OkrObjective): void {
		this.objectives.set(objective.id, objective);
	}

	updateObjective(objective: OkrObjective): void {
		this.objectives.set(objective.id, objective);
	}

	listObjectives(tenantId: string): OkrObjective[] {
		const key = tenantKey(tenantId);
		return [...this.objectives.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findObjective(
		tenantId: string,
		objectiveId: string,
	): OkrObjective | undefined {
		const found = this.objectives.get(objectiveId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteObjective(tenantId: string, objectiveId: string): void {
		if (this.findObjective(tenantId, objectiveId))
			this.objectives.delete(objectiveId);
	}

	insertKeyResult(keyResult: KeyResult): void {
		this.keyResults.set(keyResult.id, keyResult);
	}

	updateKeyResult(keyResult: KeyResult): void {
		this.keyResults.set(keyResult.id, keyResult);
	}

	listKeyResults(tenantId: string, objectiveId?: string): KeyResult[] {
		const key = tenantKey(tenantId);
		return [...this.keyResults.values()].filter(
			(entry) =>
				tenantKey(entry.tenantId) === key &&
				(objectiveId === undefined ||
					entry.objectiveId === objectiveId),
		);
	}

	findKeyResult(
		tenantId: string,
		keyResultId: string,
	): KeyResult | undefined {
		const found = this.keyResults.get(keyResultId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	deleteKeyResultsOfObjective(tenantId: string, objectiveId: string): void {
		for (const keyResult of this.listKeyResults(tenantId, objectiveId))
			this.keyResults.delete(keyResult.id);
	}

	insertCheckIn(checkIn: OkrCheckIn): void {
		this.checkIns.set(checkIn.id, checkIn);
	}

	listCheckIns(tenantId: string, keyResultId: string): OkrCheckIn[] {
		const key = tenantKey(tenantId);
		return [...this.checkIns.values()]
			.filter(
				(entry) =>
					tenantKey(entry.tenantId) === key &&
					entry.keyResultId === keyResultId,
			)
			.sort((a, b) => a.createdAt - b.createdAt);
	}

	deleteCheckInsOfKeyResults(tenantId: string, keyResultIds: string[]): void {
		const ids = new Set(keyResultIds);
		for (const checkIn of [...this.checkIns.values()]) {
			if (
				tenantKey(checkIn.tenantId) === tenantKey(tenantId) &&
				ids.has(checkIn.keyResultId)
			)
				this.checkIns.delete(checkIn.id);
		}
	}

	insertInitiative(initiative: OkrInitiative): void {
		this.initiatives.set(initiative.id, initiative);
	}

	listInitiatives(tenantId: string, objectiveId: string): OkrInitiative[] {
		const key = tenantKey(tenantId);
		return [...this.initiatives.values()].filter(
			(entry) =>
				tenantKey(entry.tenantId) === key &&
				entry.objectiveId === objectiveId,
		);
	}

	deleteInitiativesOfObjective(tenantId: string, objectiveId: string): void {
		for (const initiative of this.listInitiatives(tenantId, objectiveId))
			this.initiatives.delete(initiative.id);
	}

	insertDecision(decision: DecisionRecord): void {
		this.decisions.set(decision.id, decision);
	}

	updateDecision(decision: DecisionRecord): void {
		this.decisions.set(decision.id, decision);
	}

	listDecisions(tenantId: string): DecisionRecord[] {
		const key = tenantKey(tenantId);
		return [...this.decisions.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findDecision(
		tenantId: string,
		decisionId: string,
	): DecisionRecord | undefined {
		const found = this.decisions.get(decisionId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}
}
