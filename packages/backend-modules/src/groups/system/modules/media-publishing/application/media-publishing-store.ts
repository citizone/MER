import type {
	BreakingNews,
	EditorialAssignment,
	HomepageSlot,
	NewsCategory,
} from "../domain/media-publishing";

/**
 * Storage contract for media-publishing. Everything is keyed by
 * tenant first: a category, breaking flag, homepage slot or
 * assignment of another tenant is simply not found (404), never
 * leaked across newsrooms. The in-memory store is registered
 * through registerPersistentStore so newsroom state survives API
 * restarts via the snapshot registry.
 */
export interface MediaPublishingStore {
	insertCategory(category: NewsCategory): void;
	updateCategory(category: NewsCategory): void;
	getCategory(tenantId: string, code: string): NewsCategory | undefined;
	listCategories(tenantId: string): NewsCategory[];
	upsertBreaking(breaking: BreakingNews): void;
	getBreaking(tenantId: string, articleRef: string): BreakingNews | undefined;
	deleteBreaking(tenantId: string, articleRef: string): boolean;
	listBreaking(tenantId: string): BreakingNews[];
	upsertSlot(slot: HomepageSlot): void;
	getSlot(tenantId: string, slot: string): HomepageSlot | undefined;
	listSlots(tenantId: string): HomepageSlot[];
	insertAssignment(assignment: EditorialAssignment): void;
	updateAssignment(assignment: EditorialAssignment): void;
	getAssignment(
		tenantId: string,
		assignmentId: string,
	): EditorialAssignment | undefined;
	listAssignments(tenantId: string): EditorialAssignment[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory MediaPublishingStore keyed by tenant. Returns copies. */
export class InMemoryMediaPublishingStore implements MediaPublishingStore {
	private readonly categories = new Map<string, Map<string, NewsCategory>>();
	private readonly breaking = new Map<string, Map<string, BreakingNews>>();
	private readonly slots = new Map<string, Map<string, HomepageSlot>>();
	private readonly assignments = new Map<
		string,
		Map<string, EditorialAssignment>
	>();

	insertCategory(category: NewsCategory): void {
		const key = tenantKey(category.tenantId);
		const byCode = this.categories.get(key) ?? new Map();
		byCode.set(category.code, clone(category));
		this.categories.set(key, byCode);
	}

	updateCategory(category: NewsCategory): void {
		this.insertCategory(category);
	}

	getCategory(tenantId: string, code: string): NewsCategory | undefined {
		const found = this.categories.get(tenantKey(tenantId))?.get(code);
		return found ? clone(found) : undefined;
	}

	listCategories(tenantId: string): NewsCategory[] {
		return [...(this.categories.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	upsertBreaking(breaking: BreakingNews): void {
		const key = tenantKey(breaking.tenantId);
		const byRef = this.breaking.get(key) ?? new Map();
		byRef.set(breaking.articleRef, clone(breaking));
		this.breaking.set(key, byRef);
	}

	getBreaking(
		tenantId: string,
		articleRef: string,
	): BreakingNews | undefined {
		const found = this.breaking.get(tenantKey(tenantId))?.get(articleRef);
		return found ? clone(found) : undefined;
	}

	deleteBreaking(tenantId: string, articleRef: string): boolean {
		return this.breaking.get(tenantKey(tenantId))?.delete(articleRef) ?? false;
	}

	listBreaking(tenantId: string): BreakingNews[] {
		return [...(this.breaking.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	upsertSlot(slot: HomepageSlot): void {
		const key = tenantKey(slot.tenantId);
		const bySlot = this.slots.get(key) ?? new Map();
		bySlot.set(slot.slot, clone(slot));
		this.slots.set(key, bySlot);
	}

	getSlot(tenantId: string, slot: string): HomepageSlot | undefined {
		const found = this.slots.get(tenantKey(tenantId))?.get(slot);
		return found ? clone(found) : undefined;
	}

	listSlots(tenantId: string): HomepageSlot[] {
		return [...(this.slots.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	insertAssignment(assignment: EditorialAssignment): void {
		const key = tenantKey(assignment.tenantId);
		const byId = this.assignments.get(key) ?? new Map();
		byId.set(assignment.id, clone(assignment));
		this.assignments.set(key, byId);
	}

	updateAssignment(assignment: EditorialAssignment): void {
		this.insertAssignment(assignment);
	}

	getAssignment(
		tenantId: string,
		assignmentId: string,
	): EditorialAssignment | undefined {
		const found = this.assignments.get(tenantKey(tenantId))?.get(assignmentId);
		return found ? clone(found) : undefined;
	}

	listAssignments(tenantId: string): EditorialAssignment[] {
		return [...(this.assignments.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
