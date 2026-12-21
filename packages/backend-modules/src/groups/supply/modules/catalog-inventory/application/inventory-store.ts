import type {
	ExpiryThresholdRule,
	StockLot,
	StockMovement,
	Warehouse,
} from "../domain/inventory";

/**
 * Storage contract for the inventory module. The ledger is append-only:
 * there is deliberately no update or delete for movements. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour — rows are only ever visible to their own tenant.
 */
export interface InventoryStore {
	insertWarehouse(warehouse: Warehouse): void;
	updateWarehouse(warehouse: Warehouse): void;
	listWarehouses(tenantId: string): Warehouse[];
	findWarehouse(tenantId: string, warehouseId: string): Warehouse | undefined;
	findWarehouseByCode(tenantId: string, code: string): Warehouse | undefined;
	appendMovement(movement: StockMovement): void;
	listMovements(tenantId: string): StockMovement[];
	/**
	 * Optional fast path: the tenant's live append-only ledger without
	 * copying it. Callers must treat the array and its movements as
	 * read-only; new movements may be appended to it in place. Stores
	 * that cannot offer a stable live view omit this and callers fall
	 * back to listMovements.
	 */
	movementLedger?(tenantId: string): readonly StockMovement[];
	setThreshold(
		tenantId: string,
		warehouseId: string,
		sku: string,
		threshold: number,
	): void;
	getThreshold(
		tenantId: string,
		warehouseId: string,
		sku: string,
	): number | undefined;
	// INV-EXPIRY-01 (Phase-2 Batch 10): lots + per-category thresholds.
	insertLot(lot: StockLot): void;
	updateLot(lot: StockLot): void;
	listLots(tenantId: string): StockLot[];
	upsertExpiryThresholdRule(rule: ExpiryThresholdRule): void;
	listExpiryThresholdRules(tenantId: string): ExpiryThresholdRule[];
	deleteExpiryThresholdRule(tenantId: string, categoryId: string): boolean;
	/** True once an expiry warning was emitted for the lot (dedupe). */
	hasExpiryWarning(tenantId: string, lotId: string): boolean;
	markExpiryWarning(tenantId: string, lotId: string): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory InventoryStore keyed by tenant. */
export class InMemoryInventoryStore implements InventoryStore {
	private readonly warehouses = new Map<string, Warehouse[]>();
	private readonly movements = new Map<string, StockMovement[]>();
	private readonly thresholds = new Map<string, number>();
	private readonly lots = new Map<string, StockLot[]>();
	private readonly expiryRules = new Map<string, ExpiryThresholdRule[]>();
	private readonly expiryWarnings = new Set<string>();

	insertWarehouse(warehouse: Warehouse): void {
		const key = tenantKey(warehouse.tenantId);
		const list = this.warehouses.get(key) ?? [];
		list.push(warehouse);
		this.warehouses.set(key, list);
	}

	updateWarehouse(warehouse: Warehouse): void {
		const list = this.warehouses.get(tenantKey(warehouse.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === warehouse.id);
		if (index >= 0) list[index] = warehouse;
	}

	listWarehouses(tenantId: string): Warehouse[] {
		return [...(this.warehouses.get(tenantKey(tenantId)) ?? [])];
	}

	findWarehouse(
		tenantId: string,
		warehouseId: string,
	): Warehouse | undefined {
		return this.listWarehouses(tenantId).find(
			(warehouse) => warehouse.id === warehouseId,
		);
	}

	findWarehouseByCode(tenantId: string, code: string): Warehouse | undefined {
		return this.listWarehouses(tenantId).find(
			(warehouse) => warehouse.code === code,
		);
	}

	appendMovement(movement: StockMovement): void {
		const key = tenantKey(movement.tenantId);
		const list = this.movements.get(key) ?? [];
		list.push(movement);
		this.movements.set(key, list);
	}

	listMovements(tenantId: string): StockMovement[] {
		return [...(this.movements.get(tenantKey(tenantId)) ?? [])];
	}

	movementLedger(tenantId: string): readonly StockMovement[] {
		return this.movements.get(tenantKey(tenantId)) ?? [];
	}

	setThreshold(
		tenantId: string,
		warehouseId: string,
		sku: string,
		threshold: number,
	): void {
		this.thresholds.set(
			`${tenantKey(tenantId)}:${warehouseId}:${sku}`,
			threshold,
		);
	}

	getThreshold(
		tenantId: string,
		warehouseId: string,
		sku: string,
	): number | undefined {
		return this.thresholds.get(
			`${tenantKey(tenantId)}:${warehouseId}:${sku}`,
		);
	}

	insertLot(lot: StockLot): void {
		const key = tenantKey(lot.tenantId);
		const list = this.lots.get(key) ?? [];
		list.push(lot);
		this.lots.set(key, list);
	}

	updateLot(lot: StockLot): void {
		const list = this.lots.get(tenantKey(lot.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === lot.id);
		if (index >= 0) list[index] = lot;
	}

	listLots(tenantId: string): StockLot[] {
		return [...(this.lots.get(tenantKey(tenantId)) ?? [])];
	}

	upsertExpiryThresholdRule(rule: ExpiryThresholdRule): void {
		const key = tenantKey(rule.tenantId);
		const list = this.expiryRules.get(key) ?? [];
		const index = list.findIndex(
			(entry) => entry.categoryId === rule.categoryId,
		);
		if (index >= 0) list[index] = rule;
		else list.push(rule);
		this.expiryRules.set(key, list);
	}

	listExpiryThresholdRules(tenantId: string): ExpiryThresholdRule[] {
		return [...(this.expiryRules.get(tenantKey(tenantId)) ?? [])];
	}

	deleteExpiryThresholdRule(tenantId: string, categoryId: string): boolean {
		const key = tenantKey(tenantId);
		const list = this.expiryRules.get(key) ?? [];
		const next = list.filter((entry) => entry.categoryId !== categoryId);
		if (next.length === list.length) return false;
		this.expiryRules.set(key, next);
		return true;
	}

	hasExpiryWarning(tenantId: string, lotId: string): boolean {
		return this.expiryWarnings.has(`${tenantKey(tenantId)}:${lotId}`);
	}

	markExpiryWarning(tenantId: string, lotId: string): void {
		this.expiryWarnings.add(`${tenantKey(tenantId)}:${lotId}`);
	}
}
