/**
 * Storage contract for platform-core (PLAT-04): the per-site module
 * enablement registry. Disabling a module only flips its registry
 * state — the module's own data is never touched, so re-enabling
 * restores the site exactly as it was. The same interface is what a
 * persistent (PostgreSQL snapshot) implementation must honour; the
 * in-memory store below is registered through registerPersistentStore
 * so enablement survives API restarts.
 */

export interface ModuleEnablementRecord {
	tenantId: string;
	slug: string;
	enabled: boolean;
	/** True when the module was pulled in as a dependency. */
	autoEnabled: boolean;
	updatedBy?: string;
	updatedAt: number;
}

export interface EnablementHistoryEntry {
	id: string;
	tenantId: string;
	slug: string;
	action: "enabled" | "disabled";
	autoEnabled: boolean;
	actorId?: string;
	reason?: string;
	createdAt: number;
}

export interface PlatformCoreStore {
	getRecord(
		tenantId: string,
		slug: string,
	): ModuleEnablementRecord | undefined;
	listRecords(tenantId: string): ModuleEnablementRecord[];
	putRecord(record: ModuleEnablementRecord): void;
	appendHistory(entry: EnablementHistoryEntry): void;
	listHistory(tenantId: string): EnablementHistoryEntry[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory PlatformCoreStore keyed by tenant, then module slug. */
export class InMemoryPlatformCoreStore implements PlatformCoreStore {
	private readonly records = new Map<
		string,
		Map<string, ModuleEnablementRecord>
	>();
	private readonly history = new Map<string, EnablementHistoryEntry[]>();

	getRecord(
		tenantId: string,
		slug: string,
	): ModuleEnablementRecord | undefined {
		return this.records.get(tenantKey(tenantId))?.get(slug);
	}

	listRecords(tenantId: string): ModuleEnablementRecord[] {
		return [...(this.records.get(tenantKey(tenantId))?.values() ?? [])];
	}

	putRecord(record: ModuleEnablementRecord): void {
		const key = tenantKey(record.tenantId);
		const bySlug = this.records.get(key) ?? new Map();
		bySlug.set(record.slug, record);
		this.records.set(key, bySlug);
	}

	appendHistory(entry: EnablementHistoryEntry): void {
		const key = tenantKey(entry.tenantId);
		const list = this.history.get(key) ?? [];
		list.push(entry);
		this.history.set(key, list);
	}

	listHistory(tenantId: string): EnablementHistoryEntry[] {
		return [...(this.history.get(tenantKey(tenantId)) ?? [])];
	}
}
