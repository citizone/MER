import type {
	ConfigVersionSnapshot,
	CustomFieldDefinition,
	CustomObjectDefinition,
	CustomObjectRecord,
	CustomRuleDefinition,
	CustomizationHistoryEntry,
	CustomValuesRecord,
} from "../domain/customization-engine";

/**
 * Storage contract for customization-engine. Everything is keyed by
 * tenant first: another tenant's definitions or values are simply
 * not found, never leaked. Customizations live apart from core and
 * blueprint data (CUST-07), in a store registered through
 * registerPersistentStore so they survive API restarts and core
 * upgrades alike.
 */
export interface TenantCustomizationState {
	fields: CustomFieldDefinition[];
	values: CustomValuesRecord[];
	/** Custom object definitions (CUST-02). */
	objects: CustomObjectDefinition[];
	/** Records of custom objects (CUST-02). */
	records: CustomObjectRecord[];
	/** Condition rules (CUST-04). */
	rules: CustomRuleDefinition[];
	/** Configuration snapshots for rollback (CUST-06), newest last. */
	configSnapshots: ConfigVersionSnapshot[];
	/** Config version, bumped on every definition change. */
	version: number;
	history: CustomizationHistoryEntry[];
}

function emptyState(): TenantCustomizationState {
	return {
		fields: [],
		values: [],
		objects: [],
		records: [],
		rules: [],
		configSnapshots: [],
		version: 0,
		history: [],
	};
}

/** Fills arrays missing from snapshots persisted by older versions. */
function normalize(
	state: Partial<TenantCustomizationState>,
): TenantCustomizationState {
	return { ...emptyState(), ...state };
}

export interface CustomizationEngineStore {
	getState(tenantId: string): TenantCustomizationState;
	saveState(tenantId: string, state: TenantCustomizationState): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory CustomizationEngineStore keyed by tenant. Returns copies. */
export class InMemoryCustomizationEngineStore implements CustomizationEngineStore {
	private readonly tenants = new Map<string, TenantCustomizationState>();

	getState(tenantId: string): TenantCustomizationState {
		const found = this.tenants.get(tenantKey(tenantId));
		return found ? normalize(clone(found)) : emptyState();
	}

	saveState(tenantId: string, state: TenantCustomizationState): void {
		this.tenants.set(tenantKey(tenantId), clone(state));
	}
}
