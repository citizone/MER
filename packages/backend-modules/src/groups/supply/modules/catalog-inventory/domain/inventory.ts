/**
 * Inventory domain model (INV): an immutable stock ledger per tenant.
 *
 * Stock is never edited in place. Every change is a StockMovement row in
 * an append-only ledger; balances are folds over that ledger, so the
 * current stock of any SKU in any warehouse can always be re-derived and
 * audited. `available` is what sales may promise: onHand - reserved.
 */

export interface Warehouse {
    id: string;
    tenantId: string;
    code: string;
    name: string;
    active: boolean;
    /** Epoch milliseconds. */
    createdAt: number;
    updatedAt: number;
}

export type StockMovementType =
    | "receipt"
    | "issue"
    | "adjustment"
    | "transfer-out"
    | "transfer-in"
    | "return"
    | "reserve"
    | "release";

/**
 * One immutable ledger entry. `quantityDelta` moves on-hand stock,
 * `reservedDelta` moves the reserved portion (reservations do not change
 * on-hand). Movements are frozen at creation and the store exposes no
 * update or delete operation for them.
 */
export interface StockMovement {
    id: string;
    tenantId: string;
    warehouseId: string;
    sku: string;
    type: StockMovementType;
    quantityDelta: number;
    reservedDelta: number;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
    actorId?: string;
    correlationId?: string;
    /** Epoch milliseconds. */
    createdAt: number;
}

export interface StockBalance {
    tenantId: string;
    warehouseId: string;
    sku: string;
    onHand: number;
    reserved: number;
    available: number;
    lowStockThreshold?: number;
}
