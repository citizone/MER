import type { ContentEntry, ContentType } from "../domain/content-cms";

/**
 * Storage contract for content-cms. Everything is keyed by tenant
 * first: a content type or entry of another tenant is simply not
 * found (404), never leaked across sites. The in-memory store is
 * registered through registerPersistentStore so content survives API
 * restarts via the snapshot registry.
 */
export interface ContentCmsStore {
	insertType(type: ContentType): void;
	getType(tenantId: string, code: string): ContentType | undefined;
	listTypes(tenantId: string): ContentType[];
	insertEntry(entry: ContentEntry): void;
	updateEntry(entry: ContentEntry): void;
	getEntry(tenantId: string, entryId: string): ContentEntry | undefined;
	listEntries(tenantId: string): ContentEntry[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory ContentCmsStore keyed by tenant. Returns copies. */
export class InMemoryContentCmsStore implements ContentCmsStore {
	private readonly types = new Map<string, Map<string, ContentType>>();
	private readonly entries = new Map<string, Map<string, ContentEntry>>();

	insertType(type: ContentType): void {
		const key = tenantKey(type.tenantId);
		const byCode = this.types.get(key) ?? new Map();
		byCode.set(type.code, clone(type));
		this.types.set(key, byCode);
	}

	getType(tenantId: string, code: string): ContentType | undefined {
		const found = this.types.get(tenantKey(tenantId))?.get(code);
		return found ? clone(found) : undefined;
	}

	listTypes(tenantId: string): ContentType[] {
		return [...(this.types.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	insertEntry(entry: ContentEntry): void {
		const key = tenantKey(entry.tenantId);
		const byId = this.entries.get(key) ?? new Map();
		byId.set(entry.id, clone(entry));
		this.entries.set(key, byId);
	}

	updateEntry(entry: ContentEntry): void {
		this.insertEntry(entry);
	}

	getEntry(tenantId: string, entryId: string): ContentEntry | undefined {
		const found = this.entries.get(tenantKey(tenantId))?.get(entryId);
		return found ? clone(found) : undefined;
	}

	listEntries(tenantId: string): ContentEntry[] {
		return [...(this.entries.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
