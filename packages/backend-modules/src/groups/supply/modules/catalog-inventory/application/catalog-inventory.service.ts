import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
    ConditionStockReport,
    ConditionStockRow,
    StockBalance,
    StockCondition,
    StockMovement,
    StockMovementType,
    Warehouse,
} from "../domain/inventory";
import type { InventoryStore } from "./inventory-store";

/**
 * GAP-13: the slice of the catalog INV reads — resolving a SKU to its
 * condition data. Structurally satisfied by the catalog module's
 * ManageProducts; kept as a narrow local interface so INV never
 * imports the catalog domain model.
 */
export interface InventoryCatalogLookup {
    resolveSkuCondition(
        tenantId: string,
        sku: string,
    ): Promise<
        | { condition?: StockCondition; grading?: string }
        | undefined
    >;
}

export interface InventoryServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    /** GAP-13: catalog condition lookup for the new/used stock split. */
    catalog?: InventoryCatalogLookup;
}

export interface MovementInput {
    warehouseId: string;
    sku: string;
    quantity: number;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
    actorId?: string;
    correlationId?: string;
    /**
     * When false, the caller (e.g. the POS checkout orchestrator) owns
     * audit + event emission for this movement and the service stays
     * silent, so a cross-module flow never double-records.
     */
    emitSideEffects?: boolean;
}

export interface AdjustmentInput extends Omit<MovementInput, "quantity"> {
    /** Signed, non-zero. */
    delta: number;
}

/** Movement fields shared by every stock operation (quantity handled separately). */
type MovementContext = Omit<MovementInput, "quantity"> & { quantity?: number };

function assertPositiveQuantity(value: unknown, field = "quantity"): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_QUANTITY",
            `${field} must be a positive integer`,
            400,
        );
    }
    return value;
}

function normalizeSku(value: unknown): string {
    return assertNonEmptyString(value, "sku").toUpperCase();
}

/**
 * Inventory application service (INV). Owns warehouses and the stock
 * ledger; POS, purchasing and warehouse modules move stock only through
 * here, so availability rules live in exactly one place.
 */
export class CatalogInventoryService {
    constructor(
        private readonly store: InventoryStore,
        private readonly deps: InventoryServiceDeps = {},
    ) {}

    // ── Warehouses ──────────────────────────────────────────────────────

    createWarehouse(
        tenantId: string,
        input: {
            code: string;
            name: string;
            actorId?: string;
            correlationId?: string;
        },
    ): Warehouse {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        const name = assertNonEmptyString(input.name, "name");
        if (this.store.findWarehouseByCode(tenantId, code)) {
            throw new ApiError(
                "WAREHOUSE_CODE_TAKEN",
                `Warehouse code already exists: ${code}`,
                409,
            );
        }
        const now = Date.now();
        const warehouse: Warehouse = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            code,
            name,
            active: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertWarehouse(warehouse);
        this.deps.audit?.append({
            tenantId: warehouse.tenantId,
            actorId: input.actorId ?? "system",
            action: "inventory.warehouse-created",
            objectType: "warehouse",
            objectId: warehouse.id,
            correlationId: input.correlationId,
            after: { code: warehouse.code, name: warehouse.name },
        });
        return warehouse;
    }

    listWarehouses(tenantId: string): Warehouse[] {
        return this.store.listWarehouses(tenantId);
    }

    getWarehouse(tenantId: string, warehouseId: string): Warehouse {
        const warehouse = this.store.findWarehouse(tenantId, warehouseId);
        if (!warehouse)
            throw new ApiError(
                "WAREHOUSE_NOT_FOUND",
                "Warehouse not found",
                404,
            );
        return warehouse;
    }

    // ── Balances ────────────────────────────────────────────────────────

    getBalance(
        tenantId: string,
        warehouseId: string,
        sku: string,
    ): StockBalance {
        const normalizedSku = normalizeSku(sku);
        let onHand = 0;
        let reserved = 0;
        for (const movement of this.store.listMovements(tenantId)) {
            if (
                movement.warehouseId !== warehouseId ||
                movement.sku !== normalizedSku
            )
                continue;
            onHand += movement.quantityDelta;
            reserved += movement.reservedDelta;
        }
        return {
            tenantId: tenantId.trim().toLowerCase(),
            warehouseId,
            sku: normalizedSku,
            onHand,
            reserved,
            available: onHand - reserved,
            lowStockThreshold: this.store.getThreshold(
                tenantId,
                warehouseId,
                normalizedSku,
            ),
        };
    }

    listBalances(
        tenantId: string,
        filter: { warehouseId?: string; sku?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<StockBalance> {
        const query = parsePageQuery(pageInput ?? {});
        const keys = new Map<string, { warehouseId: string; sku: string }>();
        for (const movement of this.store.listMovements(tenantId)) {
            if (
                filter.warehouseId !== undefined &&
                movement.warehouseId !== filter.warehouseId
            )
                continue;
            if (
                filter.sku !== undefined &&
                movement.sku !== normalizeSku(filter.sku)
            )
                continue;
            keys.set(`${movement.warehouseId}:${movement.sku}`, {
                warehouseId: movement.warehouseId,
                sku: movement.sku,
            });
        }
        const balances = [...keys.values()]
            .map((key) => this.getBalance(tenantId, key.warehouseId, key.sku))
            .sort((a, b) => (a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0));
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            balances.slice(start, start + query.pageSize),
            balances.length,
            query,
        );
    }

    /**
     * GAP-13: every balance split into new vs used stock. Balances are
     * folded from the ledger exactly like listBalances (no pagination —
     * this is a report), then each SKU is classified through the
     * catalog lookup; SKUs unknown to the catalog fall back to the
     * `USED-` prefix convention trade-in buy-ins are received under.
     */
    async listBalancesByCondition(
        tenantId: string,
        filter: { warehouseId?: string } = {},
    ): Promise<ConditionStockReport> {
        const keys = new Map<string, { warehouseId: string; sku: string }>();
        for (const movement of this.store.listMovements(tenantId)) {
            if (
                filter.warehouseId !== undefined &&
                movement.warehouseId !== filter.warehouseId
            )
                continue;
            keys.set(`${movement.warehouseId}:${movement.sku}`, {
                warehouseId: movement.warehouseId,
                sku: movement.sku,
            });
        }
        const rows: ConditionStockRow[] = [];
        const totals: ConditionStockReport["totals"] = {
            new: { onHand: 0, reserved: 0, available: 0 },
            used: { onHand: 0, reserved: 0, available: 0 },
        };
        for (const key of [...keys.values()].sort((a, b) =>
            a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0,
        )) {
            const balance = this.getBalance(
                tenantId,
                key.warehouseId,
                key.sku,
            );
            const { condition, grading } = await this.resolveCondition(
                tenantId,
                key.sku,
            );
            rows.push({ ...balance, condition, grading });
            totals[condition].onHand += balance.onHand;
            totals[condition].reserved += balance.reserved;
            totals[condition].available += balance.available;
        }
        return { rows, totals };
    }

    /** Catalog first, `USED-` prefix convention as the fallback. */
    private async resolveCondition(
        tenantId: string,
        sku: string,
    ): Promise<{ condition: StockCondition; grading?: string }> {
        if (this.deps.catalog) {
            const found = await this.deps.catalog.resolveSkuCondition(
                tenantId,
                sku,
            );
            if (found)
                return {
                    condition: found.condition ?? "new",
                    grading: found.grading,
                };
        }
        return { condition: sku.startsWith("USED-") ? "used" : "new" };
    }

    listMovements(
        tenantId: string,
        filter: {
            warehouseId?: string;
            sku?: string;
            type?: StockMovementType;
            referenceId?: string;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<StockMovement> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listMovements(tenantId)
            .filter((movement) => {
                if (
                    filter.warehouseId !== undefined &&
                    movement.warehouseId !== filter.warehouseId
                )
                    return false;
                if (
                    filter.sku !== undefined &&
                    movement.sku !== normalizeSku(filter.sku)
                )
                    return false;
                if (filter.type !== undefined && movement.type !== filter.type)
                    return false;
                if (
                    filter.referenceId !== undefined &&
                    movement.referenceId !== filter.referenceId
                )
                    return false;
                return true;
            })
            .sort((a, b) => b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    // ── Movements ───────────────────────────────────────────────────────

    receiveStock(
        tenantId: string,
        input: MovementInput,
    ): { movement: StockMovement; balance: StockBalance } {
        return this.applyMovement(
            tenantId,
            "receipt",
            input,
            assertPositiveQuantity(input.quantity),
            0,
        );
    }

    /** Stock returned by a customer (POS return) or a supplier recall reversal. */
    returnStock(
        tenantId: string,
        input: MovementInput,
    ): { movement: StockMovement; balance: StockBalance } {
        return this.applyMovement(
            tenantId,
            "return",
            input,
            assertPositiveQuantity(input.quantity),
            0,
        );
    }

    issueStock(
        tenantId: string,
        input: MovementInput,
    ): { movement: StockMovement; balance: StockBalance } {
        const quantity = assertPositiveQuantity(input.quantity);
        const balance = this.getBalance(tenantId, input.warehouseId, input.sku);
        if (balance.available < quantity) {
            throw new ApiError(
                "INSUFFICIENT_STOCK",
                `Not enough available stock for SKU ${balance.sku}`,
                409,
                {
                    sku: balance.sku,
                    warehouseId: input.warehouseId,
                    available: balance.available,
                    requested: quantity,
                },
            );
        }
        return this.applyMovement(tenantId, "issue", input, -quantity, 0);
    }

    adjustStock(
        tenantId: string,
        input: AdjustmentInput,
    ): { movement: StockMovement; balance: StockBalance } {
        if (!Number.isInteger(input.delta) || input.delta === 0) {
            throw new ApiError(
                "INVALID_QUANTITY",
                "delta must be a non-zero integer",
                400,
            );
        }
        assertNonEmptyString(input.reason, "reason");
        const balance = this.getBalance(tenantId, input.warehouseId, input.sku);
        if (balance.onHand + input.delta < 0) {
            throw new ApiError(
                "INSUFFICIENT_STOCK",
                "Adjustment would drive on-hand stock below zero",
                409,
                {
                    sku: balance.sku,
                    onHand: balance.onHand,
                    delta: input.delta,
                },
            );
        }
        return this.applyMovement(
            tenantId,
            "adjustment",
            input,
            input.delta,
            0,
        );
    }

    transferStock(
        tenantId: string,
        input: {
            fromWarehouseId: string;
            toWarehouseId: string;
            sku: string;
            quantity: number;
            actorId?: string;
            correlationId?: string;
            emitSideEffects?: boolean;
        },
    ): { outMovement: StockMovement; inMovement: StockMovement } {
        if (input.fromWarehouseId === input.toWarehouseId) {
            throw new ApiError(
                "INVALID_TRANSFER",
                "Source and destination warehouses must differ",
                400,
            );
        }
        this.getWarehouse(tenantId, input.fromWarehouseId);
        this.getWarehouse(tenantId, input.toWarehouseId);
        const referenceId = randomUUID();
        const out = this.issueLike(tenantId, "transfer-out", {
            warehouseId: input.fromWarehouseId,
            sku: input.sku,
            quantity: input.quantity,
            referenceType: "stock-transfer",
            referenceId,
            actorId: input.actorId,
            correlationId: input.correlationId,
            emitSideEffects: input.emitSideEffects,
        });
        const inMovement = this.applyMovement(
            tenantId,
            "transfer-in",
            {
                warehouseId: input.toWarehouseId,
                sku: input.sku,
                quantity: input.quantity,
                referenceType: "stock-transfer",
                referenceId,
                actorId: input.actorId,
                correlationId: input.correlationId,
                emitSideEffects: input.emitSideEffects,
            },
            assertPositiveQuantity(input.quantity),
            0,
        );
        return { outMovement: out.movement, inMovement: inMovement.movement };
    }

    /** Reserve stock for an order without moving it out of the warehouse. */
    reserveStock(
        tenantId: string,
        input: MovementInput,
    ): { movement: StockMovement; balance: StockBalance } {
        const quantity = assertPositiveQuantity(input.quantity);
        const balance = this.getBalance(tenantId, input.warehouseId, input.sku);
        if (balance.available < quantity) {
            throw new ApiError(
                "INSUFFICIENT_STOCK",
                `Not enough available stock to reserve SKU ${balance.sku}`,
                409,
                {
                    sku: balance.sku,
                    available: balance.available,
                    requested: quantity,
                },
            );
        }
        return this.applyMovement(tenantId, "reserve", input, 0, quantity);
    }

    releaseStock(
        tenantId: string,
        input: MovementInput,
    ): { movement: StockMovement; balance: StockBalance } {
        const quantity = assertPositiveQuantity(input.quantity);
        const balance = this.getBalance(tenantId, input.warehouseId, input.sku);
        if (balance.reserved < quantity) {
            throw new ApiError(
                "INVALID_RELEASE",
                "Cannot release more than the reserved quantity",
                409,
                {
                    sku: balance.sku,
                    reserved: balance.reserved,
                    requested: quantity,
                },
            );
        }
        return this.applyMovement(tenantId, "release", input, 0, -quantity);
    }

    setLowStockThreshold(
        tenantId: string,
        input: { warehouseId: string; sku: string; threshold: number },
    ): StockBalance {
        if (!Number.isInteger(input.threshold) || input.threshold < 0) {
            throw new ApiError(
                "INVALID_THRESHOLD",
                "threshold must be a non-negative integer",
                400,
            );
        }
        this.getWarehouse(tenantId, input.warehouseId);
        this.store.setThreshold(
            tenantId,
            input.warehouseId,
            normalizeSku(input.sku),
            input.threshold,
        );
        return this.getBalance(tenantId, input.warehouseId, input.sku);
    }

    // ── Internals ───────────────────────────────────────────────────────

    private issueLike(
        tenantId: string,
        type: StockMovementType,
        input: MovementInput,
    ): { movement: StockMovement; balance: StockBalance } {
        const quantity = assertPositiveQuantity(input.quantity);
        const balance = this.getBalance(tenantId, input.warehouseId, input.sku);
        if (balance.available < quantity) {
            throw new ApiError(
                "INSUFFICIENT_STOCK",
                `Not enough available stock for SKU ${balance.sku}`,
                409,
                {
                    sku: balance.sku,
                    available: balance.available,
                    requested: quantity,
                },
            );
        }
        return this.applyMovement(tenantId, type, input, -quantity, 0);
    }

    private applyMovement(
        tenantId: string,
        type: StockMovementType,
        input: MovementContext,
        quantityDelta: number,
        reservedDelta: number,
    ): { movement: StockMovement; balance: StockBalance } {
        this.getWarehouse(tenantId, input.warehouseId);
        const movement: StockMovement = Object.freeze({
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            warehouseId: input.warehouseId,
            sku: normalizeSku(input.sku),
            type,
            quantityDelta,
            reservedDelta,
            referenceType: input.referenceType,
            referenceId: input.referenceId,
            reason: input.reason,
            actorId: input.actorId,
            correlationId: input.correlationId,
            createdAt: Date.now(),
        });
        this.store.appendMovement(movement);
        const balance = this.getBalance(
            tenantId,
            input.warehouseId,
            movement.sku,
        );
        if (input.emitSideEffects !== false)
            this.emitSideEffects(movement, balance, input);
        return { movement, balance };
    }

    private emitSideEffects(
        movement: StockMovement,
        balance: StockBalance,
        input: MovementContext,
    ): void {
        this.deps.audit?.append({
            tenantId: movement.tenantId,
            actorId: input.actorId ?? "system",
            action: "inventory.stock-adjusted",
            objectType: "stock-movement",
            objectId: movement.id,
            correlationId: input.correlationId,
            after: {
                warehouseId: movement.warehouseId,
                sku: movement.sku,
                movementType: movement.type,
                quantityDelta: movement.quantityDelta,
                onHand: balance.onHand,
                available: balance.available,
            },
        });
        if (this.deps.outbox && input.correlationId) {
            this.deps.outbox.append({
                type: "inventory.stock-adjusted",
                tenantId: movement.tenantId,
                correlationId: input.correlationId,
                actorId: input.actorId,
                payload: {
                    movementId: movement.id,
                    warehouseId: movement.warehouseId,
                    sku: movement.sku,
                    movementType: movement.type,
                    quantityDelta: movement.quantityDelta,
                    onHandAfter: balance.onHand,
                    availableAfter: balance.available,
                    referenceType: movement.referenceType,
                    referenceId: movement.referenceId,
                },
            });
            const threshold = balance.lowStockThreshold;
            const availabilityDropped =
                movement.quantityDelta < 0 || movement.reservedDelta > 0;
            if (
                threshold !== undefined &&
                balance.available <= threshold &&
                availabilityDropped
            ) {
                this.deps.outbox.append({
                    type: "inventory.low-stock",
                    tenantId: movement.tenantId,
                    correlationId: input.correlationId,
                    actorId: input.actorId,
                    payload: {
                        warehouseId: movement.warehouseId,
                        sku: movement.sku,
                        threshold,
                        available: balance.available,
                    },
                });
            }
        }
    }
}
