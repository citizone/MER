import type { AttributeSet, ProductProfile } from "../domain/product-pim";

/**
 * Storage contract for the product-pim module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface ProductPimStore {
    insertAttributeSet(set: AttributeSet): void;
    updateAttributeSet(set: AttributeSet): void;
    listAttributeSets(tenantId: string): AttributeSet[];
    findAttributeSet(tenantId: string, setId: string): AttributeSet | undefined;
    insertProfile(profile: ProductProfile): void;
    updateProfile(profile: ProductProfile): void;
    listProfiles(tenantId: string): ProductProfile[];
    findProfile(
        tenantId: string,
        profileId: string,
    ): ProductProfile | undefined;
    findProfileByProduct(
        tenantId: string,
        productId: string,
    ): ProductProfile | undefined;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory ProductPimStore keyed by tenant. */
export class InMemoryProductPimStore implements ProductPimStore {
    private readonly attributeSets = new Map<string, AttributeSet[]>();
    private readonly profiles = new Map<string, ProductProfile[]>();

    private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
        const key = tenantKey(tenantId);
        const list = map.get(key) ?? [];
        list.push(row);
        map.set(key, list);
    }

    private replace<T extends { id: string }>(
        map: Map<string, T[]>,
        tenantId: string,
        row: T,
    ): void {
        const list = map.get(tenantKey(tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === row.id);
        if (index >= 0) list[index] = row;
    }

    private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
        return [...(map.get(tenantKey(tenantId)) ?? [])];
    }

    insertAttributeSet(set: AttributeSet): void {
        this.push(this.attributeSets, set.tenantId, set);
    }
    updateAttributeSet(set: AttributeSet): void {
        this.replace(this.attributeSets, set.tenantId, set);
    }
    listAttributeSets(tenantId: string): AttributeSet[] {
        return this.all(this.attributeSets, tenantId);
    }
    findAttributeSet(
        tenantId: string,
        setId: string,
    ): AttributeSet | undefined {
        return this.listAttributeSets(tenantId).find((set) => set.id === setId);
    }

    insertProfile(profile: ProductProfile): void {
        this.push(this.profiles, profile.tenantId, profile);
    }
    updateProfile(profile: ProductProfile): void {
        this.replace(this.profiles, profile.tenantId, profile);
    }
    listProfiles(tenantId: string): ProductProfile[] {
        return this.all(this.profiles, tenantId);
    }
    findProfile(
        tenantId: string,
        profileId: string,
    ): ProductProfile | undefined {
        return this.listProfiles(tenantId).find(
            (profile) => profile.id === profileId,
        );
    }
    findProfileByProduct(
        tenantId: string,
        productId: string,
    ): ProductProfile | undefined {
        return this.listProfiles(tenantId).find(
            (profile) => profile.productId === productId,
        );
    }
}
