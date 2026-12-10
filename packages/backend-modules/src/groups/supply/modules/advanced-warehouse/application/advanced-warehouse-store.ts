import type {
	BinAssignment,
	CountSession,
	PickTask,
	PickWave,
	PutawaySuggestion,
	StorageBin,
	WarehouseZone,
} from "../domain/advanced-warehouse";

/**
 * Storage contract for the advanced warehouse module. Layout and work
 * records only — stock quantities are never stored here (INV owns
 * them). The same interface is what a persistent (PostgreSQL)
 * implementation must honour.
 */
export interface AdvancedWarehouseStore {
	insertZone(zone: WarehouseZone): void;
	updateZone(zone: WarehouseZone): void;
	deleteZone(tenantId: string, zoneId: string): void;
	listZones(tenantId: string): WarehouseZone[];
	findZone(tenantId: string, zoneId: string): WarehouseZone | undefined;
	insertBin(bin: StorageBin): void;
	updateBin(bin: StorageBin): void;
	deleteBin(tenantId: string, binId: string): void;
	listBins(tenantId: string): StorageBin[];
	findBin(tenantId: string, binId: string): StorageBin | undefined;
	insertAssignment(assignment: BinAssignment): void;
	listAssignments(tenantId: string): BinAssignment[];
	insertPutawaySuggestion(suggestion: PutawaySuggestion): void;
	listPutawaySuggestions(tenantId: string): PutawaySuggestion[];
	insertPickTask(task: PickTask): void;
	updatePickTask(task: PickTask): void;
	listPickTasks(tenantId: string): PickTask[];
	findPickTask(tenantId: string, taskId: string): PickTask | undefined;
	insertCountSession(session: CountSession): void;
	updateCountSession(session: CountSession): void;
	listCountSessions(tenantId: string): CountSession[];
	findCountSession(
		tenantId: string,
		sessionId: string,
	): CountSession | undefined;
	/** Next per-tenant cycle count sequence (1-based). */
	insertPickWave(wave: PickWave): void;
	updatePickWave(wave: PickWave): void;
	listPickWaves(tenantId: string): PickWave[];
	findPickWave(tenantId: string, waveId: string): PickWave | undefined;
	nextCountSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory AdvancedWarehouseStore keyed by tenant. */
export class InMemoryAdvancedWarehouseStore implements AdvancedWarehouseStore {
	private readonly zones = new Map<string, WarehouseZone[]>();
	private readonly bins = new Map<string, StorageBin[]>();
	private readonly assignments = new Map<string, BinAssignment[]>();
	private readonly suggestions = new Map<string, PutawaySuggestion[]>();
	private readonly pickTasks = new Map<string, PickTask[]>();
	private readonly countSessions = new Map<string, CountSession[]>();
	private readonly sequences = new Map<string, number>();
	private readonly pickWaves = new Map<string, PickWave[]>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
	}

	private remove<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		id: string,
	): void {
		const key = tenantKey(tenantId);
		map.set(
			key,
			(map.get(key) ?? []).filter((entry) => entry.id !== id),
		);
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertZone(zone: WarehouseZone): void {
		this.push(this.zones, zone.tenantId, zone);
	}
	updateZone(zone: WarehouseZone): void {
		this.replace(this.zones, zone.tenantId, zone);
	}
	deleteZone(tenantId: string, zoneId: string): void {
		this.remove(this.zones, tenantId, zoneId);
	}
	listZones(tenantId: string): WarehouseZone[] {
		return this.all(this.zones, tenantId);
	}
	findZone(tenantId: string, zoneId: string): WarehouseZone | undefined {
		return this.listZones(tenantId).find((zone) => zone.id === zoneId);
	}

	insertBin(bin: StorageBin): void {
		this.push(this.bins, bin.tenantId, bin);
	}
	updateBin(bin: StorageBin): void {
		this.replace(this.bins, bin.tenantId, bin);
	}
	deleteBin(tenantId: string, binId: string): void {
		this.remove(this.bins, tenantId, binId);
	}
	listBins(tenantId: string): StorageBin[] {
		return this.all(this.bins, tenantId);
	}
	findBin(tenantId: string, binId: string): StorageBin | undefined {
		return this.listBins(tenantId).find((bin) => bin.id === binId);
	}

	insertAssignment(assignment: BinAssignment): void {
		this.push(this.assignments, assignment.tenantId, assignment);
	}
	listAssignments(tenantId: string): BinAssignment[] {
		return this.all(this.assignments, tenantId);
	}

	insertPutawaySuggestion(suggestion: PutawaySuggestion): void {
		this.push(this.suggestions, suggestion.tenantId, suggestion);
	}
	listPutawaySuggestions(tenantId: string): PutawaySuggestion[] {
		return this.all(this.suggestions, tenantId);
	}

	insertPickTask(task: PickTask): void {
		this.push(this.pickTasks, task.tenantId, task);
	}
	updatePickTask(task: PickTask): void {
		this.replace(this.pickTasks, task.tenantId, task);
	}
	listPickTasks(tenantId: string): PickTask[] {
		return this.all(this.pickTasks, tenantId);
	}
	findPickTask(tenantId: string, taskId: string): PickTask | undefined {
		return this.listPickTasks(tenantId).find((task) => task.id === taskId);
	}

	insertCountSession(session: CountSession): void {
		this.push(this.countSessions, session.tenantId, session);
	}
	updateCountSession(session: CountSession): void {
		this.replace(this.countSessions, session.tenantId, session);
	}
	listCountSessions(tenantId: string): CountSession[] {
		return this.all(this.countSessions, tenantId);
	}
	findCountSession(
		tenantId: string,
		sessionId: string,
	): CountSession | undefined {
		return this.listCountSessions(tenantId).find(
			(session) => session.id === sessionId,
		);
	}

	nextCountSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}

	insertPickWave(wave: PickWave): void {
		this.push(this.pickWaves, wave.tenantId, wave);
	}
	updatePickWave(wave: PickWave): void {
		this.replace(this.pickWaves, wave.tenantId, wave);
	}
	listPickWaves(tenantId: string): PickWave[] {
		return this.all(this.pickWaves, tenantId);
	}
	findPickWave(tenantId: string, waveId: string): PickWave | undefined {
		return this.listPickWaves(tenantId).find((w) => w.id === waveId);
	}
}
