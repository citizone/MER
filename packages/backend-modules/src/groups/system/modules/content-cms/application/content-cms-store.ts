import type {
	BlogCategory,
	BlogTag,
	ContentEntry,
	ContentType,
} from "../domain/content-cms";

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
	/** BLOG-01: blog categories and tags, tenant-scoped like entries. */
	upsertCategory(category: BlogCategory): void;
	getCategory(tenantId: string, categoryId: string): BlogCategory | undefined;
	listCategories(tenantId: string): BlogCategory[];
	deleteCategory(tenantId: string, categoryId: string): boolean;
	upsertTag(tag: BlogTag): void;
	getTag(tenantId: string, tagId: string): BlogTag | undefined;
	listTags(tenantId: string): BlogTag[];
	deleteTag(tenantId: string, tagId: string): boolean;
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
	private readonly categories = new Map<string, Map<string, BlogCategory>>();
	private readonly tags = new Map<string, Map<string, BlogTag>>();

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

	upsertCategory(category: BlogCategory): void {
		const key = tenantKey(category.tenantId);
		const byId = this.categories.get(key) ?? new Map();
		byId.set(category.id, clone(category));
		this.categories.set(key, byId);
	}

	getCategory(
		tenantId: string,
		categoryId: string,
	): BlogCategory | undefined {
		const found = this.categories.get(tenantKey(tenantId))?.get(categoryId);
		return found ? clone(found) : undefined;
	}

	listCategories(tenantId: string): BlogCategory[] {
		return [
			...(this.categories.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	deleteCategory(tenantId: string, categoryId: string): boolean {
		return (
			this.categories.get(tenantKey(tenantId))?.delete(categoryId) ?? false
		);
	}

	upsertTag(tag: BlogTag): void {
		const key = tenantKey(tag.tenantId);
		const byId = this.tags.get(key) ?? new Map();
		byId.set(tag.id, clone(tag));
		this.tags.set(key, byId);
	}

	getTag(tenantId: string, tagId: string): BlogTag | undefined {
		const found = this.tags.get(tenantKey(tenantId))?.get(tagId);
		return found ? clone(found) : undefined;
	}

	listTags(tenantId: string): BlogTag[] {
		return [...(this.tags.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	deleteTag(tenantId: string, tagId: string): boolean {
		return this.tags.get(tenantKey(tenantId))?.delete(tagId) ?? false;
	}
}
