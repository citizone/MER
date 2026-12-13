import type {
	ShippingMethod,
	ShippingZone,
	TaxClass,
} from "../domain/commerce-shipping-tax";

/**
 * Storage contract for commerce shipping & tax. Everything is keyed by
 * tenant first: a zone/method/tax class of another tenant is simply
 * not found (404), never leaked across orgs. The in-memory store is
 * registered through registerPersistentStore so configuration survives
 * API restarts via the snapshot registry (mer_store_snapshots).
 */
export interface CommerceShippingTaxStore {
	insertZone(record: ShippingZone): void;
	updateZone(record: ShippingZone): void;
	removeZone(tenantId: string, id: string): boolean;
	getZone(tenantId: string, id: string): ShippingZone | undefined;
	listZones(tenantId: string): ShippingZone[];
	insertMethod(record: ShippingMethod): void;
	updateMethod(record: ShippingMethod): void;
	removeMethod(tenantId: string, id: string): boolean;
	getMethod(tenantId: string, id: string): ShippingMethod | undefined;
	listMethods(tenantId: string): ShippingMethod[];
	insertTaxClass(record: TaxClass): void;
	updateTaxClass(record: TaxClass): void;
	removeTaxClass(tenantId: string, id: string): boolean;
	getTaxClass(tenantId: string, id: string): TaxClass | undefined;
	listTaxClasses(tenantId: string): TaxClass[];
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

/** In-memory CommerceShippingTaxStore keyed by tenant. Returns copies. */
export class InMemoryCommerceShippingTaxStore implements CommerceShippingTaxStore {
	private readonly zones = new TenantMap<ShippingZone>();
	private readonly methods = new TenantMap<ShippingMethod>();
	private readonly taxClasses = new TenantMap<TaxClass>();

	insertZone(record: ShippingZone): void {
		this.zones.insert(record);
	}
	updateZone(record: ShippingZone): void {
		this.zones.insert(record);
	}
	removeZone(tenantId: string, id: string): boolean {
		return this.zones.remove(tenantId, id);
	}
	getZone(tenantId: string, id: string): ShippingZone | undefined {
		return this.zones.get(tenantId, id);
	}
	listZones(tenantId: string): ShippingZone[] {
		return this.zones.list(tenantId);
	}
	insertMethod(record: ShippingMethod): void {
		this.methods.insert(record);
	}
	updateMethod(record: ShippingMethod): void {
		this.methods.insert(record);
	}
	removeMethod(tenantId: string, id: string): boolean {
		return this.methods.remove(tenantId, id);
	}
	getMethod(tenantId: string, id: string): ShippingMethod | undefined {
		return this.methods.get(tenantId, id);
	}
	listMethods(tenantId: string): ShippingMethod[] {
		return this.methods.list(tenantId);
	}
	insertTaxClass(record: TaxClass): void {
		this.taxClasses.insert(record);
	}
	updateTaxClass(record: TaxClass): void {
		this.taxClasses.insert(record);
	}
	removeTaxClass(tenantId: string, id: string): boolean {
		return this.taxClasses.remove(tenantId, id);
	}
	getTaxClass(tenantId: string, id: string): TaxClass | undefined {
		return this.taxClasses.get(tenantId, id);
	}
	listTaxClasses(tenantId: string): TaxClass[] {
		return this.taxClasses.list(tenantId);
	}
}
