import type { StockMovement, Warehouse } from "../domain/inventory";

/**
 * Storage contract for the inventory module. The ledger is append-only:
 * there is deliberately no update or delete for movements. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour — rows are only ever visible to their own tenant.
 */
export interface InventoryStore {
    insertWarehouse(warehouse: Warehouse): void;
    listWarehouses(tenantId: string): Warehouse[];
    findWarehouse(tenantId: string, warehouseId: string): Warehouse | undefined;
    findWarehouseByCode(tenantId: string, code: string): Warehouse | undefined;
    appendMovement(movement: StockMovement): void;
    listMovements(tenantId: string): StockMovement[];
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
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory InventoryStore keyed by tenant. */
export class InMemoryInventoryStore implements InventoryStore {
    private readonly warehouses = new Map<string, Warehouse[]>();
    private readonly movements = new Map<string, StockMovement[]>();
    private readonly thresholds = new Map<string, number>();

    insertWarehouse(warehouse: Warehouse): void {
        const key = tenantKey(warehouse.tenantId);
        const list = this.warehouses.get(key) ?? [];
        list.push(warehouse);
        this.warehouses.set(key, list);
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
}
