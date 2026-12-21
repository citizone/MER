/**
 * Product tags (SEO-03). Tag assignment is many-to-many via `tagIds` on
 * the product record. Index policy: a tag page is only worth indexing
 * once it lists enough published products; thinner tag pages are served
 * with `noindex,follow` so crawl budget is not wasted on them.
 */
export interface Tag {
	id: string;
	tenantId: string;
	slug: string;
	name: string;
	description?: string;
	seoTitle?: string;
	seoDescription?: string;
	createdAt: number;
	updatedAt: number;
}

/** Minimum published products for a tag page to be indexable (SEO-03). */
export const MIN_PRODUCTS_FOR_INDEX = 3;

export function isTagIndexable(publishedProductCount: number): boolean {
	return publishedProductCount >= MIN_PRODUCTS_FOR_INDEX;
}

export interface TagStore {
	upsert(tag: Tag): Tag;
	getById(tenantId: string, id: string): Tag | undefined;
	getBySlug(tenantId: string, slug: string): Tag | undefined;
	listByTenant(tenantId: string): Tag[];
	delete(tenantId: string, id: string): boolean;
}

export class InMemoryTagStore implements TagStore {
	private readonly byId = new Map<string, Tag>();

	upsert(tag: Tag): Tag {
		this.byId.set(tag.id, tag);
		return tag;
	}

	getById(tenantId: string, id: string): Tag | undefined {
		const tag = this.byId.get(id);
		return tag && tag.tenantId === tenantId ? tag : undefined;
	}

	getBySlug(tenantId: string, slug: string): Tag | undefined {
		for (const tag of this.byId.values()) {
			if (tag.tenantId === tenantId && tag.slug === slug) return tag;
		}
		return undefined;
	}

	listByTenant(tenantId: string): Tag[] {
		return [...this.byId.values()].filter(
			(tag) => tag.tenantId === tenantId,
		);
	}

	delete(tenantId: string, id: string): boolean {
		const tag = this.byId.get(id);
		if (!tag || tag.tenantId !== tenantId) return false;
		return this.byId.delete(id);
	}
}
