import type {
	CompareItem,
	ProductReview,
	WishlistItem,
} from "../domain/commerce-reviews";

/**
 * Storage contract for commerce reviews. Everything is keyed by
 * tenant first: a review/wishlist/compare item of another tenant is
 * simply not found (404), never leaked across orgs. The in-memory
 * store is registered through registerPersistentStore so reviews and
 * lists survive API restarts.
 */
export interface CommerceReviewsStore {
	insertReview(record: ProductReview): void;
	updateReview(record: ProductReview): void;
	removeReview(tenantId: string, id: string): boolean;
	getReview(tenantId: string, id: string): ProductReview | undefined;
	listReviews(tenantId: string): ProductReview[];
	insertWishlistItem(record: WishlistItem): void;
	removeWishlistItem(tenantId: string, id: string): boolean;
	listWishlistItems(tenantId: string): WishlistItem[];
	insertCompareItem(record: CompareItem): void;
	removeCompareItem(tenantId: string, id: string): boolean;
	listCompareItems(tenantId: string): CompareItem[];
}

function orgKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

class TenantMap<T extends { id: string; tenantId: string }> {
	private readonly byTenant = new Map<string, Map<string, T>>();

	insert(record: T): void {
		const key = orgKey(record.tenantId);
		const byId = this.byTenant.get(key) ?? new Map<string, T>();
		byId.set(record.id, clone(record));
		this.byTenant.set(key, byId);
	}

	remove(tenantId: string, id: string): boolean {
		return this.byTenant.get(orgKey(tenantId))?.delete(id) ?? false;
	}

	get(tenantId: string, id: string): T | undefined {
		const found = this.byTenant.get(orgKey(tenantId))?.get(id);
		return found ? clone(found) : undefined;
	}

	list(tenantId: string): T[] {
		return [...(this.byTenant.get(orgKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}

/** In-memory CommerceReviewsStore keyed by tenant. Returns copies. */
export class InMemoryCommerceReviewsStore implements CommerceReviewsStore {
	private readonly reviews = new TenantMap<ProductReview>();
	private readonly wishlist = new TenantMap<WishlistItem>();
	private readonly compare = new TenantMap<CompareItem>();

	insertReview(record: ProductReview): void {
		this.reviews.insert(record);
	}
	updateReview(record: ProductReview): void {
		this.reviews.insert(record);
	}
	removeReview(tenantId: string, id: string): boolean {
		return this.reviews.remove(tenantId, id);
	}
	getReview(tenantId: string, id: string): ProductReview | undefined {
		return this.reviews.get(tenantId, id);
	}
	listReviews(tenantId: string): ProductReview[] {
		return this.reviews.list(tenantId);
	}
	insertWishlistItem(record: WishlistItem): void {
		this.wishlist.insert(record);
	}
	removeWishlistItem(tenantId: string, id: string): boolean {
		return this.wishlist.remove(tenantId, id);
	}
	listWishlistItems(tenantId: string): WishlistItem[] {
		return this.wishlist.list(tenantId);
	}
	insertCompareItem(record: CompareItem): void {
		this.compare.insert(record);
	}
	removeCompareItem(tenantId: string, id: string): boolean {
		return this.compare.remove(tenantId, id);
	}
	listCompareItems(tenantId: string): CompareItem[] {
		return this.compare.list(tenantId);
	}
}
