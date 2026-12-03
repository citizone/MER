/**
 * Storefront category tree (SEO-02). Categories form a parent/child tree
 * per tenant; products reference categories by id on the product record.
 */
export interface Category {
    id: string;
    tenantId: string;
    parentId?: string;
    slug: string;
    name: string;
    description?: string;
    createdAt: number;
    updatedAt: number;
}

export interface CategoryStore {
    upsert(category: Category): Category;
    getById(tenantId: string, id: string): Category | undefined;
    getBySlug(tenantId: string, slug: string): Category | undefined;
    listByTenant(tenantId: string): Category[];
}

export class InMemoryCategoryStore implements CategoryStore {
    private readonly byId = new Map<string, Category>();

    upsert(category: Category): Category {
        this.byId.set(category.id, category);
        return category;
    }

    getById(tenantId: string, id: string): Category | undefined {
        const category = this.byId.get(id);
        return category && category.tenantId === tenantId
            ? category
            : undefined;
    }

    getBySlug(tenantId: string, slug: string): Category | undefined {
        for (const category of this.byId.values()) {
            if (category.tenantId === tenantId && category.slug === slug)
                return category;
        }
        return undefined;
    }

    listByTenant(tenantId: string): Category[] {
        return [...this.byId.values()].filter(
            (category) => category.tenantId === tenantId,
        );
    }
}

/**
 * Breadcrumb chain for a category, root first, the category itself last.
 * Stops safely on a missing parent or a cycle in the tree data.
 */
export function buildCategoryBreadcrumb(
    categories: readonly Category[],
    categoryId: string,
): Category[] {
    const byId = new Map(categories.map((category) => [category.id, category]));
    const chain: Category[] = [];
    const visited = new Set<string>();
    let current = byId.get(categoryId);
    while (current && !visited.has(current.id)) {
        visited.add(current.id);
        chain.unshift(current);
        current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return chain;
}

/** Ids of a category plus every descendant (used for category listings). */
export function collectCategorySubtreeIds(
    categories: readonly Category[],
    rootId: string,
): Set<string> {
    const ids = new Set<string>([rootId]);
    let grew = true;
    while (grew) {
        grew = false;
        for (const category of categories) {
            if (
                category.parentId &&
                ids.has(category.parentId) &&
                !ids.has(category.id)
            ) {
                ids.add(category.id);
                grew = true;
            }
        }
    }
    return ids;
}
