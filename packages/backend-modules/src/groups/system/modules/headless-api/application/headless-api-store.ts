import type { ApiKeyRecord } from "../domain/headless-api";

/**
 * Storage contract for headless-api (HEAD-02): API key records keyed
 * by id, looked up by hash on every public request. Only hashes are
 * stored. Registered through registerPersistentStore so keys survive
 * API restarts; rate-limit counters are deliberately not persisted.
 */
export interface HeadlessApiStore {
	putKey(record: ApiKeyRecord): void;
	getKey(id: string): ApiKeyRecord | undefined;
	findByHash(keyHash: string): ApiKeyRecord | undefined;
	listKeys(tenantId: string, siteId?: string): ApiKeyRecord[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory HeadlessApiStore. */
export class InMemoryHeadlessApiStore implements HeadlessApiStore {
	private readonly keys = new Map<string, ApiKeyRecord>();

	putKey(record: ApiKeyRecord): void {
		this.keys.set(record.id, record);
	}

	getKey(id: string): ApiKeyRecord | undefined {
		return this.keys.get(id);
	}

	findByHash(keyHash: string): ApiKeyRecord | undefined {
		for (const record of this.keys.values()) {
			if (record.keyHash === keyHash) return record;
		}
		return undefined;
	}

	listKeys(tenantId: string, siteId?: string): ApiKeyRecord[] {
		const tenant = tenantKey(tenantId);
		return [...this.keys.values()]
			.filter(
				(record) =>
					tenantKey(record.tenantId) === tenant &&
					(siteId === undefined || record.siteId === siteId),
			)
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
	}
}
