import type {
	SiteOperation,
	UpgradeWave,
} from "../domain/site-operations";

/**
 * Storage contract for site-operations. Everything is keyed by tenant
 * first: another tenant's operation records or upgrade waves are
 * simply not found, never leaked. Records live in a store registered
 * through registerPersistentStore so operations state survives API
 * restarts.
 */
export interface TenantOperationsState {
	operations: SiteOperation[];
	upgradeWaves: UpgradeWave[];
}

export interface SiteOperationsStore {
	getState(tenantId: string): TenantOperationsState;
	saveState(tenantId: string, state: TenantOperationsState): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory SiteOperationsStore keyed by tenant. Returns copies. */
export class InMemorySiteOperationsStore implements SiteOperationsStore {
	private readonly tenants = new Map<string, TenantOperationsState>();

	getState(tenantId: string): TenantOperationsState {
		const found = this.tenants.get(tenantKey(tenantId));
		return found
			? clone(found)
			: { operations: [], upgradeWaves: [] };
	}

	saveState(tenantId: string, state: TenantOperationsState): void {
		this.tenants.set(tenantKey(tenantId), clone(state));
	}
}
