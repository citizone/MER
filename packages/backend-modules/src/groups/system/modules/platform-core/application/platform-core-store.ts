/**
 * Storage contract for platform-core: the per-site module enablement
 * registry (PLAT-04), module lifecycle records (PLAT-05), config
 * schemas + tenant config overrides (PLAT-06) and feature flags
 * (PLAT-07). Disabling or uninstalling a module only flips its
 * registry state — the module's own data is never touched, so
 * re-enabling restores the site exactly as it was. The same interface
 * is what a persistent (PostgreSQL snapshot) implementation must
 * honour; the in-memory store below is registered through
 * registerPersistentStore so all of this state survives API restarts.
 * Every collection is a plain Map of plain data, which is exactly
 * what the snapshot serializer round-trips.
 */
import type {
	FeatureFlag,
	ModuleConfigSchema,
	ModuleLifecycleRecord,
	TenantConfigRecord,
} from "../domain/platform-core";
import type {
	ComposedSolution,
	TenantEntitlementRecord,
} from "../domain/package-entitlements";
import type {
	SettingScope,
	SettingValue,
} from "@mer/backend-platform";

/** One stored setting override (migration 020 mer_settings row). */
export interface SettingRecord {
	scopeType: SettingScope;
	/** '' for global, org id for org, branch id for branch. */
	scopeId: string;
	/** Org the branch belongs to (branch scope only). */
	orgId?: string;
	module: string;
	key: string;
	value: SettingValue;
	version: number;
	updatedBy?: string;
	updatedAt: number;
}

/** Append-only setting change (migration 020 mer_settings_history). */
export interface SettingHistoryEntry {
	id: string;
	scopeType: SettingScope;
	scopeId: string;
	orgId?: string;
	module: string;
	key: string;
	action: "set" | "reset";
	before: SettingValue;
	after: SettingValue;
	actorId?: string;
	version: number;
	createdAt: number;
}

/** A solution-composer configuration saved by an admin (Platform P0). */
export interface SavedSolution {
	id: string;
	tenantId: string;
	name: string;
	note: string;
	solution: ComposedSolution;
	/** CRM lead created from the contact block, when supplied. */
	crmLeadId: string | null;
	crmCustomerId: string | null;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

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
	// PLAT-05 lifecycle
	getLifecycle(
		tenantId: string,
		slug: string,
	): ModuleLifecycleRecord | undefined;
	listLifecycle(tenantId: string): ModuleLifecycleRecord[];
	putLifecycle(record: ModuleLifecycleRecord): void;
	// PLAT-06 config schema + tenant overrides
	getConfigSchema(moduleSlug: string): ModuleConfigSchema | undefined;
	putConfigSchema(schema: ModuleConfigSchema): void;
	getTenantConfig(
		tenantId: string,
		moduleSlug: string,
	): TenantConfigRecord | undefined;
	putTenantConfig(record: TenantConfigRecord): void;
	// PLAT-07 feature flags (global definitions, per-tenant overrides)
	getFlag(key: string): FeatureFlag | undefined;
	listFlags(): FeatureFlag[];
	putFlag(flag: FeatureFlag): void;
	// Platform P0: package-entitlement overrides + saved solutions
	getEntitlements(tenantId: string): TenantEntitlementRecord | undefined;
	putEntitlements(record: TenantEntitlementRecord): void;
	listSolutions(tenantId: string): SavedSolution[];
	getSolution(tenantId: string, id: string): SavedSolution | undefined;
	putSolution(solution: SavedSolution): void;
	deleteSolution(tenantId: string, id: string): boolean;
	// Settings registry overrides + history (migration 020)
	getSetting(
		scopeType: SettingScope,
		scopeId: string,
		key: string,
	): SettingRecord | undefined;
	listSettings(): SettingRecord[];
	putSetting(record: SettingRecord): void;
	deleteSetting(scopeType: SettingScope, scopeId: string, key: string): boolean;
	appendSettingHistory(entry: SettingHistoryEntry): void;
	listSettingHistory(key?: string): SettingHistoryEntry[];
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
	private readonly lifecycle = new Map<
		string,
		Map<string, ModuleLifecycleRecord>
	>();
	private readonly configSchemas = new Map<string, ModuleConfigSchema>();
	private readonly tenantConfigs = new Map<
		string,
		Map<string, TenantConfigRecord>
	>();
	private readonly flags = new Map<string, FeatureFlag>();
	private readonly entitlements = new Map<string, TenantEntitlementRecord>();
	private readonly solutions = new Map<string, Map<string, SavedSolution>>();
	private readonly settings = new Map<string, SettingRecord>();
	private readonly settingHistory: SettingHistoryEntry[] = [];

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

	getLifecycle(
		tenantId: string,
		slug: string,
	): ModuleLifecycleRecord | undefined {
		const record = this.lifecycle.get(tenantKey(tenantId))?.get(slug);
		return record ? structuredClone(record) : undefined;
	}

	listLifecycle(tenantId: string): ModuleLifecycleRecord[] {
		return [
			...(this.lifecycle.get(tenantKey(tenantId))?.values() ?? []),
		].map((record) => structuredClone(record));
	}

	putLifecycle(record: ModuleLifecycleRecord): void {
		const key = tenantKey(record.tenantId);
		const bySlug = this.lifecycle.get(key) ?? new Map();
		bySlug.set(record.slug, structuredClone(record));
		this.lifecycle.set(key, bySlug);
	}

	getConfigSchema(moduleSlug: string): ModuleConfigSchema | undefined {
		const schema = this.configSchemas.get(moduleSlug);
		return schema ? structuredClone(schema) : undefined;
	}

	putConfigSchema(schema: ModuleConfigSchema): void {
		this.configSchemas.set(schema.moduleSlug, structuredClone(schema));
	}

	getTenantConfig(
		tenantId: string,
		moduleSlug: string,
	): TenantConfigRecord | undefined {
		const record = this.tenantConfigs
			.get(tenantKey(tenantId))
			?.get(moduleSlug);
		return record ? structuredClone(record) : undefined;
	}

	putTenantConfig(record: TenantConfigRecord): void {
		const key = tenantKey(record.tenantId);
		const bySlug = this.tenantConfigs.get(key) ?? new Map();
		bySlug.set(record.moduleSlug, structuredClone(record));
		this.tenantConfigs.set(key, bySlug);
	}

	getFlag(key: string): FeatureFlag | undefined {
		const flag = this.flags.get(key);
		return flag ? structuredClone(flag) : undefined;
	}

	listFlags(): FeatureFlag[] {
		return [...this.flags.values()].map((flag) => structuredClone(flag));
	}

	putFlag(flag: FeatureFlag): void {
		this.flags.set(flag.key, structuredClone(flag));
	}

	getEntitlements(tenantId: string): TenantEntitlementRecord | undefined {
		const record = this.entitlements.get(tenantKey(tenantId));
		return record ? structuredClone(record) : undefined;
	}

	putEntitlements(record: TenantEntitlementRecord): void {
		this.entitlements.set(
			tenantKey(record.tenantId),
			structuredClone(record),
		);
	}

	listSolutions(tenantId: string): SavedSolution[] {
		return [...(this.solutions.get(tenantKey(tenantId))?.values() ?? [])].map(
			(solution) => structuredClone(solution),
		);
	}

	getSolution(tenantId: string, id: string): SavedSolution | undefined {
		const solution = this.solutions.get(tenantKey(tenantId))?.get(id);
		return solution ? structuredClone(solution) : undefined;
	}

	putSolution(solution: SavedSolution): void {
		const key = tenantKey(solution.tenantId);
		const byId = this.solutions.get(key) ?? new Map();
		byId.set(solution.id, structuredClone(solution));
		this.solutions.set(key, byId);
	}

	deleteSolution(tenantId: string, id: string): boolean {
		return this.solutions.get(tenantKey(tenantId))?.delete(id) ?? false;
	}

	private settingKey(
		scopeType: SettingScope,
		scopeId: string,
		key: string,
	): string {
		return `${scopeType}\0${scopeId.trim().toLowerCase()}\0${key}`;
	}

	getSetting(
		scopeType: SettingScope,
		scopeId: string,
		key: string,
	): SettingRecord | undefined {
		const record = this.settings.get(this.settingKey(scopeType, scopeId, key));
		return record ? structuredClone(record) : undefined;
	}

	listSettings(): SettingRecord[] {
		return [...this.settings.values()].map((r) => structuredClone(r));
	}

	putSetting(record: SettingRecord): void {
		this.settings.set(
			this.settingKey(record.scopeType, record.scopeId, record.key),
			structuredClone(record),
		);
	}

	deleteSetting(
		scopeType: SettingScope,
		scopeId: string,
		key: string,
	): boolean {
		return this.settings.delete(this.settingKey(scopeType, scopeId, key));
	}

	appendSettingHistory(entry: SettingHistoryEntry): void {
		this.settingHistory.push(structuredClone(entry));
	}

	listSettingHistory(key?: string): SettingHistoryEntry[] {
		return this.settingHistory
			.filter((e) => !key || e.key === key)
			.map((e) => structuredClone(e));
	}
}
