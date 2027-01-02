import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
    ApiError,
    FieldValidator,
    getAuditContext,
    assertNonEmptyString,
    assertNumber,
    matchesSearch,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
    ConditionStockReport,
    ConditionStockRow,
    ExpiryReport,
    ExpiryReportRow,
    ExpiryThresholdRule,
    FefoSuggestion,
    MovementGranularity,
    MovementTimeSeries,
    ReplenishmentReport,
    ReplenishmentSuggestion,
    StockBalance,
    StockCondition,
    StockLot,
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
    /**
     * INV-EXPIRY-01 / INV-BARCODE-01 (Phase-2 Batch 10): catalog facts
     * for one SKU — category (expiry thresholds are configured per
     * category) plus name/price (label payloads). Optional: inventory
     * works without it, falling back to the tenant default threshold
     * and SKU-only labels. Satisfied by ManageProducts.
     */
    resolveSkuCatalogInfo?(
        tenantId: string,
        sku: string,
    ): Promise<
        | {
              productId: string;
              variantId?: string;
              name: string;
              categoryId?: string;
              price?: number;
          }
        | undefined
    >;
    /**
     * PIM-01 (Phase-2 Batch 11): the conversion factor of one trade
     * unit of a SKU into the product's base unit, resolved through
     * the catalog (the unit definitions live on the master record).
     * Optional: without it, unit-expressed balances and movements
     * report UNKNOWN_UNIT instead of guessing a factor. Satisfied
     * by ManageProducts.
     */
    resolveUnitConversion?(
        tenantId: string,
        sku: string,
        unit: string,
    ): Promise<{ factor: number; baseUnit: string } | undefined>;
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
    const sku = assertNonEmptyString(value, "sku").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) {
        throw new ApiError(
            "INVALID_SKU",
            "sku must be 1-64 characters of letters, digits, dashes or underscores",
            400,
        );
    }
    return sku;
}

/**
 * Inventory application service (INV). Owns warehouses and the stock
 * ledger; POS, purchasing and warehouse modules move stock only through
 * here, so availability rules live in exactly one place.
 */
export class CatalogInventoryService {
    /**
     * Running balances folded from the append-only ledger, per tenant.
     * The ledger only ever grows by appends, so a cache entry stays
     * valid while the movements it folded are still the ledger's
     * prefix — verified by identity of the first and last folded
     * movement, which also catches snapshot hydration replacing the
     * ledger wholesale (new movement objects) and direct appends
     * through the store (folded in as the new tail). Only the tail
     * appended since the last fold is scanned, making getBalance
     * O(1) amortized instead of O(ledger) per stock check. The cache
     * lives on the service, never in the store, so the persisted
     * snapshot shape is unchanged; thresholds are read fresh on every
     * balance, never cached.
     */
    private readonly balanceCache = new Map<
        string,
        {
            folded: number;
            first?: StockMovement;
            last?: StockMovement;
            balances: Map<
                string,
                {
                    warehouseId: string;
                    sku: string;
                    onHand: number;
                    reserved: number;
                }
            >;
        }
    >();

    constructor(
        private readonly store: InventoryStore,
        private readonly deps: InventoryServiceDeps = {},
    ) {}

    /** Balances for every warehouse/SKU key, folded in one pass. */
    private foldedBalances(tenantId: string) {
        const movements =
            this.store.movementLedger?.(tenantId) ??
            this.store.listMovements(tenantId);
        const key = tenantId.trim().toLowerCase();
        let cache = this.balanceCache.get(key);
        if (
            !cache ||
            cache.folded > movements.length ||
            (cache.folded > 0 &&
                (movements[0] !== cache.first ||
                    movements[cache.folded - 1] !== cache.last))
        ) {
            cache = { folded: 0, balances: new Map() };
            this.balanceCache.set(key, cache);
        }
        for (let index = cache.folded; index < movements.length; index++) {
            const movement = movements[index]!;
            const balanceKey = `${movement.warehouseId}:${movement.sku}`;
            let balance = cache.balances.get(balanceKey);
            if (!balance) {
                balance = {
                    warehouseId: movement.warehouseId,
                    sku: movement.sku,
                    onHand: 0,
                    reserved: 0,
                };
                cache.balances.set(balanceKey, balance);
            }
            balance.onHand += movement.quantityDelta;
            balance.reserved += movement.reservedDelta;
        }
        cache.folded = movements.length;
        cache.first = movements[0];
        cache.last = movements[movements.length - 1];
        return cache.balances;
    }

    private toBalance(
        tenantId: string,
        warehouseId: string,
        sku: string,
        folded?: { onHand: number; reserved: number },
    ): StockBalance {
        const onHand = folded?.onHand ?? 0;
        const reserved = folded?.reserved ?? 0;
        return {
            tenantId: tenantId.trim().toLowerCase(),
            warehouseId,
            sku,
            onHand,
            reserved,
            available: onHand - reserved,
            lowStockThreshold: this.store.getThreshold(
                tenantId,
                warehouseId,
                sku,
            ),
        };
    }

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
            module: "catalog-inventory",
            objectType: "warehouse",
            objectId: warehouse.id,
            correlationId: input.correlationId,
            after: { code: warehouse.code, name: warehouse.name },
        });
        return warehouse;
    }

    listWarehouses(tenantId: string): Warehouse[] {
        return this.store
            .listWarehouses(tenantId)
            .map((warehouse, index) => ({ warehouse, index }))
            .sort(
                (a, b) =>
                    b.warehouse.createdAt - a.warehouse.createdAt ||
                    b.index - a.index,
            )
            .map(({ warehouse }) => warehouse);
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

    /**
     * WS-D: rename a warehouse and/or toggle its active flag. The code
     * is immutable (stock history and labels reference it).
     */
    updateWarehouse(
        tenantId: string,
        warehouseId: string,
        input: { name?: string; active?: boolean; actorId?: string },
    ): Warehouse {
        const warehouse = this.getWarehouse(tenantId, warehouseId);
        if (warehouse.active && input.active === false) {
            // Deactivating (via PATCH or DELETE) must never strand stock.
            const skus = new Set(
                this.store
                    .listMovements(tenantId)
                    .filter(
                        (movement) => movement.warehouseId === warehouseId,
                    )
                    .map((movement) => movement.sku),
            );
            const stranded = [...skus]
                .map((sku) => this.getBalance(tenantId, warehouseId, sku))
                .filter(
                    (balance) =>
                        balance.onHand !== 0 || balance.reserved !== 0,
                );
            if (stranded.length > 0) {
                throw new ApiError(
                    "WAREHOUSE_HAS_STOCK",
                    "Warehouse still holds stock and cannot be deactivated",
                    409,
                );
            }
        }
        const updated: Warehouse = {
            ...warehouse,
            name:
                input.name !== undefined
                    ? assertNonEmptyString(input.name, "name")
                    : warehouse.name,
            active:
                input.active !== undefined ? input.active : warehouse.active,
            updatedAt: Date.now(),
        };
        this.store.updateWarehouse(updated);
        this.deps.audit?.append({
            tenantId: updated.tenantId,
            actorId: input.actorId ?? "system",
            action: "inventory.warehouse-updated",
            module: "catalog-inventory",
            objectType: "warehouse",
            objectId: updated.id,
            before: { name: warehouse.name, active: warehouse.active },
            after: { name: updated.name, active: updated.active },
        });
        return updated;
    }

    /**
     * WS-D soft delete: deactivates the warehouse. Refused while stock
     * is still on hand or reserved there, so inventory never ends up
     * stranded in a closed location. Idempotent when already inactive.
     */
    deleteWarehouse(
        tenantId: string,
        warehouseId: string,
        input: { actorId?: string } = {},
    ): Warehouse {
        const warehouse = this.getWarehouse(tenantId, warehouseId);
        if (!warehouse.active) return warehouse;
        return this.updateWarehouse(tenantId, warehouseId, {
            active: false,
            actorId: input.actorId,
        });
    }

    // ── Balances ────────────────────────────────────────────────────────

    getBalance(
        tenantId: string,
        warehouseId: string,
        sku: string,
    ): StockBalance {
        const normalizedSku = normalizeSku(sku);
        const folded = this.foldedBalances(tenantId).get(
            `${warehouseId}:${normalizedSku}`,
        );
        return this.toBalance(tenantId, warehouseId, normalizedSku, folded);
    }

    /**
     * PIM-01: one balance expressed in a trade unit of the SKU. The
     * ledger always counts base units; this view divides by the
     * catalog conversion factor (quantities in the trade unit may be
     * fractional — half a box on hand is a fact, not an error) and
     * keeps the base figures alongside for audit.
     */
    async getBalanceInUnit(
        tenantId: string,
        warehouseId: string,
        sku: string,
        unit: string,
    ): Promise<StockBalance & { unit: string; baseUnit: string; factor: number; onHandInUnit: number; reservedInUnit: number; availableInUnit: number }> {
        const balance = this.getBalance(tenantId, warehouseId, sku);
        const conversion = await this.resolveConversion(tenantId, balance.sku, unit);
        return {
            ...balance,
            unit,
            baseUnit: conversion.baseUnit,
            factor: conversion.factor,
            onHandInUnit: balance.onHand / conversion.factor,
            reservedInUnit: balance.reserved / conversion.factor,
            availableInUnit: balance.available / conversion.factor,
        };
    }

    /**
     * PIM-01: a goods receipt whose quantity is expressed in a trade
     * unit ("3 boxes"). The movement itself is recorded in base
     * units — the conversion must land on a whole number of base
     * units, otherwise the receipt is refused as inexact instead of
     * silently rounding stock.
     */
    async receiveStockInUnit(
        tenantId: string,
        input: MovementInput & { unit: string },
    ): Promise<{ movement: StockMovement; balance: StockBalance }> {
        const quantity = await this.toBaseQuantity(tenantId, input.sku, input.quantity, input.unit);
        return this.receiveStock(tenantId, { ...input, quantity });
    }

    /** PIM-01: a goods issue in a trade unit; same exactness rule. */
    async issueStockInUnit(
        tenantId: string,
        input: MovementInput & { unit: string },
    ): Promise<{ movement: StockMovement; balance: StockBalance }> {
        const quantity = await this.toBaseQuantity(tenantId, input.sku, input.quantity, input.unit);
        return this.issueStock(tenantId, { ...input, quantity });
    }

    private async resolveConversion(
        tenantId: string,
        sku: string,
        unit: string,
    ): Promise<{ factor: number; baseUnit: string }> {
        const conversion = await this.deps.catalog?.resolveUnitConversion?.(tenantId, sku, unit);
        if (!conversion) {
            throw new ApiError(
                "UNKNOWN_UNIT",
                `SKU ${sku} has no unit conversion for ${unit}`,
                400,
                { sku, unit },
            );
        }
        return conversion;
    }

    private async toBaseQuantity(
        tenantId: string,
        sku: string,
        quantity: number,
        unit: string,
    ): Promise<number> {
        assertPositiveQuantity(quantity);
        const conversion = await this.resolveConversion(tenantId, normalizeSku(sku), unit);
        const baseQuantity = quantity * conversion.factor;
        if (!Number.isInteger(baseQuantity) || baseQuantity <= 0) {
            throw new ApiError(
                "UNIT_CONVERSION_INEXACT",
                `${quantity} ${unit} is not a whole number of base units (${conversion.baseUnit}) for SKU ${sku}`,
                400,
                { sku, unit, quantity, factor: conversion.factor },
            );
        }
        return baseQuantity;
    }

    listBalances(
        tenantId: string,
        filter: { warehouseId?: string; sku?: string; search?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<StockBalance> {
        const query = parsePageQuery(pageInput ?? {});
        // One fold for every key (see foldedBalances) instead of a
        // full ledger scan per balance. Insertion order matches
        // first-movement order, so the stable SKU sort below yields
        // exactly the previous ordering.
        const balances: StockBalance[] = [];
        let normalizedSku: string | undefined;
        for (const folded of this.foldedBalances(tenantId).values()) {
            if (
                filter.warehouseId !== undefined &&
                folded.warehouseId !== filter.warehouseId
            )
                continue;
            if (filter.sku !== undefined) {
                // Normalized lazily, as before: an invalid SKU filter
                // only throws once a balance passes the warehouse
                // filter.
                normalizedSku ??= normalizeSku(filter.sku);
                if (folded.sku !== normalizedSku) continue;
            }
            // Free-text search over SKU/warehouse; the exact `sku`
            // filter above keeps its exact normalized-SKU rule.
            if (!matchesSearch(filter.search, folded.sku, folded.warehouseId))
                continue;
            balances.push(
                this.toBalance(
                    tenantId,
                    folded.warehouseId,
                    folded.sku,
                    folded,
                ),
            );
        }
        balances.sort((a, b) => (a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0));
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
        const rows: ConditionStockRow[] = [];
        const totals: ConditionStockReport["totals"] = {
            new: { onHand: 0, reserved: 0, available: 0 },
            used: { onHand: 0, reserved: 0, available: 0 },
        };
        const folded = [...this.foldedBalances(tenantId).values()]
            .filter(
                (balance) =>
                    filter.warehouseId === undefined ||
                    balance.warehouseId === filter.warehouseId,
            )
            .sort((a, b) => (a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0));
        for (const entry of folded) {
            const balance = this.toBalance(
                tenantId,
                entry.warehouseId,
                entry.sku,
                entry,
            );
            const { condition, grading } = await this.resolveCondition(
                tenantId,
                entry.sku,
            );
            rows.push({ ...balance, condition, grading });
            totals[condition].onHand += balance.onHand;
            totals[condition].reserved += balance.reserved;
            totals[condition].available += balance.available;
        }
        return { rows, totals };
    }


    /**
     * INV-UP26: replenishment suggestions from the trailing 28 days
     * of outbound movements (issue + transfer-out). A SKU is listed
     * only when its available stock runs out within the supplier
     * lead time; the suggested quantity then covers lead time plus
     * the requested cover days at the current daily usage rate.
     * Query parameters are validated with the shared FieldValidator
     * so every invalid field is reported in one 400 response.
     */
    getReplenishmentSuggestions(
        tenantId: string,
        input: {
            warehouseId?: unknown;
            leadTimeDays?: unknown;
            coverDays?: unknown;
        } = {},
        now: number = Date.now(),
    ): ReplenishmentReport {
        const validator = new FieldValidator();
        let leadTimeDays = getNumberSetting(tenantId, "inventory.defaultLeadTimeDays", 7);
        let coverDays = getNumberSetting(tenantId, "inventory.replenishmentCoverDays", 14);
        let warehouseId: string | undefined;
        if (input.leadTimeDays !== undefined) {
            validator.check(() => {
                leadTimeDays = assertNumber(input.leadTimeDays, "leadTimeDays", {
                    integer: true,
                    min: 0,
                    max: 90,
                });
            });
        }
        if (input.coverDays !== undefined) {
            validator.check(() => {
                coverDays = assertNumber(input.coverDays, "coverDays", {
                    integer: true,
                    min: 1,
                    max: 180,
                });
            });
        }
        if (input.warehouseId !== undefined) {
            if (
                typeof input.warehouseId !== "string" ||
                input.warehouseId.trim().length === 0
            ) {
                validator.add(
                    "warehouseId",
                    "REQUIRED",
                    "warehouseId is required",
                );
            } else {
                warehouseId = input.warehouseId.trim();
            }
        }
        validator.throwIfInvalid();
        if (warehouseId !== undefined) this.getWarehouse(tenantId, warehouseId);

        const windowDays = getNumberSetting(tenantId, "inventory.salesWindowDays", 28);
        const windowStart = now - windowDays * 86_400_000;
        const issued = new Map<string, number>();
        const keys = new Map<string, { warehouseId: string; sku: string }>();
        for (const movement of this.store.listMovements(tenantId)) {
            if (
                warehouseId !== undefined &&
                movement.warehouseId !== warehouseId
            )
                continue;
            const key = `${movement.warehouseId}:${movement.sku}`;
            keys.set(key, {
                warehouseId: movement.warehouseId,
                sku: movement.sku,
            });
            if (
                (movement.type === "issue" ||
                    movement.type === "transfer-out") &&
                movement.createdAt >= windowStart &&
                movement.createdAt <= now
            ) {
                issued.set(
                    key,
                    (issued.get(key) ?? 0) + Math.abs(movement.quantityDelta),
                );
            }
        }
        const rows: ReplenishmentSuggestion[] = [];
        for (const [key, ref] of keys) {
            const issuedLast28Days = issued.get(key) ?? 0;
            if (issuedLast28Days <= 0) continue;
            const dailyUsage = issuedLast28Days / windowDays;
            const balance = this.getBalance(tenantId, ref.warehouseId, ref.sku);
            const daysUntilStockout = balance.available / dailyUsage;
            if (daysUntilStockout > leadTimeDays) continue;
            rows.push({
                warehouseId: ref.warehouseId,
                sku: ref.sku,
                onHand: balance.onHand,
                reserved: balance.reserved,
                available: balance.available,
                issuedLast28Days,
                dailyUsage: Math.round(dailyUsage * 10_000) / 10_000,
                daysUntilStockout:
                    Math.round(daysUntilStockout * 100) / 100,
                estimatedStockoutAt: Math.round(
                    now + daysUntilStockout * 86_400_000,
                ),
                suggestedQuantity: Math.max(
                    1,
                    Math.ceil(
                        dailyUsage * (leadTimeDays + coverDays) -
                            balance.available,
                    ),
                ),
                lowStockThreshold: balance.lowStockThreshold,
            });
        }
        rows.sort(
            (a, b) =>
                a.daysUntilStockout - b.daysUntilStockout ||
                (a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0),
        );
        return { generatedAt: now, windowDays, leadTimeDays, coverDays, rows };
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
            search?: string;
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
                return matchesSearch(
                    filter.search,
                    movement.sku,
                    movement.warehouseId,
                    movement.referenceId,
                );
            })
            .sort((a, b) => b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }


    /**
     * Stock in/out/net chart series by day/week/month/quarter/year,
     * folded from the movement ledger. Read-only; empty buckets are
     * real zeros so the chart axis never invents a gap.
     */
    getMovementTimeSeries(
        tenantId: string,
        input: {
            granularity?: string;
            from?: string;
            to?: string;
            warehouseId?: string;
            sku?: string;
            type?: string;
        } = {},
    ): MovementTimeSeries {
        const granularity = assertMovementGranularity(input.granularity);
        const range = resolveMovementRange(input, granularity);
        const buckets = buildMovementBuckets(range, granularity);
        const indexByKey = new Map(buckets.map((b, i) => [b.key, i]));
        const data = {
            in: buckets.map(() => 0),
            out: buckets.map(() => 0),
            net: buckets.map(() => 0),
            movements: buckets.map(() => 0),
        };
        const type = assertMovementType(input.type);
        for (const movement of this.store.listMovements(tenantId)) {
            if (movement.createdAt < range.from || movement.createdAt >= range.to)
                continue;
            if (input.warehouseId && movement.warehouseId !== input.warehouseId)
                continue;
            if (input.sku && movement.sku !== normalizeSku(input.sku)) continue;
            if (type && movement.type !== type) continue;
            const index = indexByKey.get(
                movementBucketKey(movement.createdAt, granularity),
            );
            if (index === undefined) continue;
            if (movement.quantityDelta > 0)
                data.in[index] = (data.in[index] ?? 0) + movement.quantityDelta;
            if (movement.quantityDelta < 0)
                data.out[index] = (data.out[index] ?? 0) - movement.quantityDelta;
            data.net[index] = (data.net[index] ?? 0) + movement.quantityDelta;
            data.movements[index] = (data.movements[index] ?? 0) + 1;
        }
        const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
        return {
            granularity,
            timezone: "UTC",
            range,
            categories: buckets,
            series: [
                { key: "in", unit: "units", data: data.in },
                { key: "out", unit: "units", data: data.out },
                { key: "net", unit: "units", data: data.net },
                { key: "movements", unit: "count", data: data.movements },
            ],
            totals: {
                in: sum(data.in),
                out: sum(data.out),
                net: sum(data.net),
                movements: sum(data.movements),
            },
        };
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

    /**
     * Pre-flight for multi-line issues (B2B delivery, POS basket):
     * throws exactly what issueStock would throw for this SKU —
     * insufficient available, or only expired lots left — without
     * moving stock, so callers can validate every line before the
     * first one is issued and never deliver half an order.
     */
    assertSellable(
        tenantId: string,
        warehouseId: string,
        sku: string,
        quantityInput: number,
    ): StockBalance {
        const quantity = assertPositiveQuantity(quantityInput);
        const balance = this.getBalance(tenantId, warehouseId, sku);
        if (balance.available < quantity) {
            throw new ApiError(
                "INSUFFICIENT_STOCK",
                `Not enough available stock for SKU ${balance.sku}`,
                409,
                {
                    sku: balance.sku,
                    warehouseId,
                    available: balance.available,
                    requested: quantity,
                },
            );
        }
        const expired = this.expiredLotQuantity(
            tenantId,
            warehouseId,
            balance.sku,
            Date.now(),
        );
        if (expired > 0 && quantity > balance.available - expired) {
            throw new ApiError(
                "STOCK_EXPIRED",
                `Available stock for SKU ${balance.sku} includes ${expired} expired unit(s) that cannot be sold`,
                409,
                {
                    sku: balance.sku,
                    warehouseId,
                    available: balance.available,
                    expiredQuantity: expired,
                    sellableQuantity: balance.available - expired,
                    requested: quantity,
                },
            );
        }
        return balance;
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
        // INV-EXPIRY-01: expired lot stock is physically present but
        // must never be sold. This is the check the POS checkout path
        // inherits, because checkout issues stock through here — the
        // sale is blocked with a precise reason instead of silently
        // promising dead stock.
        const expired = this.expiredLotQuantity(
            tenantId,
            input.warehouseId,
            balance.sku,
            Date.now(),
        );
        if (expired > 0 && quantity > balance.available - expired) {
            throw new ApiError(
                "STOCK_EXPIRED",
                `Available stock for SKU ${balance.sku} includes ${expired} expired unit(s) that cannot be sold`,
                409,
                {
                    sku: balance.sku,
                    warehouseId: input.warehouseId,
                    available: balance.available,
                    expiredQuantity: expired,
                    sellableQuantity: balance.available - expired,
                    requested: quantity,
                },
            );
        }
        const result = this.applyMovement(tenantId, "issue", input, -quantity, 0);
        this.consumeLotsFefo(
            tenantId,
            input.warehouseId,
            balance.sku,
            quantity,
            Date.now(),
        );
        return result;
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
        // Reserved stock is promised to orders: an adjustment may not
        // pull on-hand below the reserved quantity either, or
        // `available` goes negative while reservations still stand.
        if (balance.onHand + input.delta < balance.reserved) {
            throw new ApiError(
                "INSUFFICIENT_STOCK",
                "Adjustment would drive available stock below zero",
                409,
                {
                    sku: balance.sku,
                    onHand: balance.onHand,
                    reserved: balance.reserved,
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
        // INV-EXPIRY-01: lots travel with the stock — consume the
        // source lots (FEFO, expired included: a transfer may move
        // dead stock to a disposal warehouse) and re-create the same
        // lot slices at the destination so expiry reporting stays
        // attached to the warehouse that physically holds the goods.
        const slices = this.consumeLotsFefo(
            tenantId,
            input.fromWarehouseId,
            out.movement.sku,
            input.quantity,
            Date.now(),
            true,
        );
        for (const slice of slices) {
            this.store.insertLot({
                id: randomUUID(),
                tenantId: tenantId.trim().toLowerCase(),
                warehouseId: input.toWarehouseId,
                sku: slice.lot.sku,
                lotCode: slice.lot.lotCode,
                expiryDate: slice.lot.expiryDate,
                receivedQuantity: slice.quantity,
                consumedQuantity: 0,
                referenceType: "stock-transfer",
                referenceId,
                createdAt: Date.now(),
            });
        }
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
        const sku = normalizeSku(input.sku);
        const before = this.getBalance(tenantId, input.warehouseId, sku);
        this.store.setThreshold(
            tenantId,
            input.warehouseId,
            sku,
            input.threshold,
        );
        const balance = this.getBalance(tenantId, input.warehouseId, sku);
        this.deps.audit?.append({
            tenantId: balance.tenantId,
            actorId: getAuditContext()?.actorId ?? "system",
            action: "inventory.low-stock-threshold-updated",
            module: "catalog-inventory",
            objectType: "stock-balance",
            objectId: `${input.warehouseId}:${sku}`,
            objectName: sku,
            result: "allowed",
            before: {
                warehouseId: input.warehouseId,
                sku,
                lowStockThreshold: before.lowStockThreshold,
            },
            after: {
                warehouseId: input.warehouseId,
                sku,
                lowStockThreshold: balance.lowStockThreshold,
            },
        });
        return balance;
    }

    // ── INV-EXPIRY-01: lots, thresholds, FEFO (Phase-2 Batch 10) ────

    /**
     * Receive stock under a dated lot: the aggregate receipt movement
     * is recorded exactly like receiveStock, and the lot carries the
     * expiry dimension the ledger itself does not model.
     */
    receiveLotStock(
        tenantId: string,
        input: MovementInput & { lotCode: string; expiryDate: number },
    ): { movement: StockMovement; balance: StockBalance; lot: StockLot } {
        const lotCode = assertNonEmptyString(input.lotCode, "lotCode");
        if (
            typeof input.expiryDate !== "number" ||
            !Number.isFinite(input.expiryDate) ||
            input.expiryDate <= 0
        ) {
            throw new ApiError(
                "INVALID_EXPIRY_DATE",
                "expiryDate must be epoch milliseconds in the future",
                400,
            );
        }
        const duplicate = this.store
            .listLots(tenantId)
            .find(
                (lot) =>
                    lot.warehouseId === input.warehouseId &&
                    lot.sku === normalizeSku(input.sku) &&
                    lot.lotCode === lotCode,
            );
        if (duplicate) {
            throw new ApiError(
                "LOT_CODE_TAKEN",
                `Lot ${lotCode} already exists for SKU ${duplicate.sku} in this warehouse`,
                409,
            );
        }
        const result = this.receiveStock(tenantId, input);
        const lot: StockLot = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            warehouseId: input.warehouseId,
            sku: result.movement.sku,
            lotCode,
            expiryDate: input.expiryDate,
            receivedQuantity: result.movement.quantityDelta,
            consumedQuantity: 0,
            referenceType: input.referenceType,
            referenceId: input.referenceId,
            createdAt: Date.now(),
        };
        this.store.insertLot(lot);
        if (input.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: lot.tenantId,
                actorId: input.actorId ?? getAuditContext()?.actorId ?? "system",
                action: "inventory.lot-created",
                module: "catalog-inventory",
                objectType: "stock-lot",
                objectId: lot.id,
                objectName: lot.lotCode,
                result: "allowed",
                correlationId: input.correlationId,
                after: {
                    warehouseId: lot.warehouseId,
                    sku: lot.sku,
                    lotCode: lot.lotCode,
                    expiryDate: lot.expiryDate,
                    receivedQuantity: lot.receivedQuantity,
                },
            });
        }
        return { ...result, lot };
    }

    listLots(
        tenantId: string,
        filter: { warehouseId?: string; sku?: string; search?: string } = {},
    ): (StockLot & { remainingQuantity: number })[] {
        return this.store
            .listLots(tenantId)
            .filter((lot) => {
                if (
                    filter.warehouseId !== undefined &&
                    lot.warehouseId !== filter.warehouseId
                )
                    return false;
                if (
                    filter.sku !== undefined &&
                    lot.sku !== normalizeSku(filter.sku)
                )
                    return false;
                return matchesSearch(filter.search, lot.sku, lot.warehouseId, lot.id);
            })
            .sort((a, b) => a.expiryDate - b.expiryDate)
            .map((lot) => ({
                ...lot,
                remainingQuantity: lot.receivedQuantity - lot.consumedQuantity,
            }));
    }

    /** Upsert the warning window for one category ("*" = tenant default). */
    setExpiryThreshold(
        tenantId: string,
        input: { categoryId: string; warningDays: number },
    ): ExpiryThresholdRule {
        const categoryId = assertNonEmptyString(input.categoryId, "categoryId");
        if (
            !Number.isInteger(input.warningDays) ||
            input.warningDays < 0 ||
            input.warningDays > 3650
        ) {
            throw new ApiError(
                "INVALID_THRESHOLD",
                "warningDays must be an integer between 0 and 3650",
                400,
            );
        }
        const existing = this.store
            .listExpiryThresholdRules(tenantId)
            .find((rule) => rule.categoryId === categoryId);
        const now = Date.now();
        const rule: ExpiryThresholdRule = {
            id: existing?.id ?? randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            categoryId,
            warningDays: input.warningDays,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
        };
        this.store.upsertExpiryThresholdRule(rule);
        this.deps.audit?.append({
            tenantId: rule.tenantId,
            actorId: "system",
            action: "inventory.expiry-threshold-updated",
            module: "catalog-inventory",
            objectType: "expiry-threshold",
            objectId: rule.id,
            before: existing
                ? { categoryId, warningDays: existing.warningDays }
                : undefined,
            after: { categoryId, warningDays: input.warningDays },
        });
        return rule;
    }

    listExpiryThresholds(tenantId: string): ExpiryThresholdRule[] {
        return this.store.listExpiryThresholdRules(tenantId);
    }

    deleteExpiryThreshold(tenantId: string, categoryId: string): void {
        const key = assertNonEmptyString(categoryId, "categoryId");
        const existing = this.store
            .listExpiryThresholdRules(tenantId)
            .find((rule) => rule.categoryId === key);
        const removed = this.store.deleteExpiryThresholdRule(tenantId, key);
        if (!removed || !existing) {
            throw new ApiError(
                "EXPIRY_THRESHOLD_NOT_FOUND",
                "Expiry threshold rule not found",
                404,
            );
        }
        this.deps.audit?.append({
            tenantId: existing.tenantId,
            actorId: getAuditContext()?.actorId ?? "system",
            action: "inventory.expiry-threshold-deleted",
            module: "catalog-inventory",
            objectType: "expiry-threshold",
            objectId: existing.id,
            objectName: existing.categoryId,
            result: "allowed",
            before: {
                categoryId: existing.categoryId,
                warningDays: existing.warningDays,
            },
        });
    }

    /**
     * The expiry report: every lot with stock remaining that is
     * already expired or inside its category's warning window,
     * nearest expiry first. Thresholds resolve per lot at read time —
     * category rule, else the "*" default rule, else the caller's
     * `withinDays`, else 30 days — so a threshold change is visible
     * on the very next report (the card's acceptance criterion).
     */
    async getExpiryReport(
        tenantId: string,
        filter: { warehouseId?: string; withinDays?: number } = {},
        now: number = Date.now(),
    ): Promise<ExpiryReport> {
        const rows: ExpiryReportRow[] = [];
        const counts = { expired: 0, expiring: 0 };
        for (const lot of this.store.listLots(tenantId)) {
            if (
                filter.warehouseId !== undefined &&
                lot.warehouseId !== filter.warehouseId
            )
                continue;
            const remaining = lot.receivedQuantity - lot.consumedQuantity;
            if (remaining <= 0) continue;
            const info = await this.resolveCatalogInfo(tenantId, lot.sku);
            const thresholdDays = this.expiryThresholdFor(
                tenantId,
                info?.categoryId,
                filter.withinDays,
            );
            const daysToExpiry = Math.floor(
                (lot.expiryDate - now) / 86_400_000,
            );
            const bucket =
                lot.expiryDate <= now
                    ? ("expired" as const)
                    : daysToExpiry <= thresholdDays
                      ? ("expiring" as const)
                      : undefined;
            if (!bucket) continue;
            counts[bucket] += 1;
            rows.push({
                lotId: lot.id,
                warehouseId: lot.warehouseId,
                sku: lot.sku,
                lotCode: lot.lotCode,
                categoryId: info?.categoryId,
                expiryDate: lot.expiryDate,
                daysToExpiry,
                bucket,
                remainingQuantity: remaining,
                thresholdDays,
            });
        }
        rows.sort(
            (a, b) =>
                a.expiryDate - b.expiryDate ||
                (a.lotCode < b.lotCode ? -1 : 1),
        );
        return { generatedAt: now, rows, counts };
    }

    /**
     * FEFO suggestion for a pick: allocate the requested quantity
     * across the warehouse's lots, earliest expiry first, never
     * touching expired lots. Read-only — the actual issue still goes
     * through issueStock, which consumes lots in the same order.
     */
    suggestFefoAllocation(
        tenantId: string,
        input: { warehouseId: string; sku: string; quantity: number },
        now: number = Date.now(),
    ): FefoSuggestion {
        const quantity = assertPositiveQuantity(input.quantity);
        this.getWarehouse(tenantId, input.warehouseId);
        const sku = normalizeSku(input.sku);
        let expiredSkipped = 0;
        let stillNeeded = quantity;
        const allocations: FefoSuggestion["allocations"] = [];
        for (const lot of this.sortedLots(tenantId, input.warehouseId, sku)) {
            const remaining = lot.receivedQuantity - lot.consumedQuantity;
            if (remaining <= 0) continue;
            if (lot.expiryDate <= now) {
                expiredSkipped += remaining;
                continue;
            }
            if (stillNeeded <= 0) continue;
            const take = Math.min(remaining, stillNeeded);
            allocations.push({
                lotId: lot.id,
                lotCode: lot.lotCode,
                expiryDate: lot.expiryDate,
                quantity: take,
            });
            stillNeeded -= take;
        }
        return {
            warehouseId: input.warehouseId,
            sku,
            requested: quantity,
            allocations,
            shortfall: stillNeeded,
            expiredSkipped,
        };
    }

    /**
     * Evaluate the expiry report and emit one `inventory.expiry-warning`
     * event per newly-warning lot (the store remembers warned lots, so
     * re-running the scan never duplicates an alert). Returns the rows
     * this scan warned about.
     */
    async scanExpiryWarnings(
        tenantId: string,
        input: { actorId?: string; correlationId?: string } = {},
        now: number = Date.now(),
    ): Promise<{ warned: ExpiryReportRow[] }> {
        const report = await this.getExpiryReport(tenantId, {}, now);
        const warned: ExpiryReportRow[] = [];
        for (const row of report.rows) {
            if (this.store.hasExpiryWarning(tenantId, row.lotId)) continue;
            this.store.markExpiryWarning(tenantId, row.lotId);
            warned.push(row);
            this.deps.audit?.append({
                tenantId: tenantId.trim().toLowerCase(),
                actorId: input.actorId ?? "system",
                action: "inventory.expiry-warning",
                module: "catalog-inventory",
                objectType: "stock-lot",
                objectId: row.lotId,
                correlationId: input.correlationId,
                after: {
                    sku: row.sku,
                    lotCode: row.lotCode,
                    bucket: row.bucket,
                    daysToExpiry: row.daysToExpiry,
                    remainingQuantity: row.remainingQuantity,
                },
            });
            if (this.deps.outbox && input.correlationId) {
                this.deps.outbox.append({
                    type: "inventory.expiry-warning",
                    tenantId: tenantId.trim().toLowerCase(),
                    correlationId: input.correlationId,
                    actorId: input.actorId,
                    payload: {
                        lotId: row.lotId,
                        warehouseId: row.warehouseId,
                        sku: row.sku,
                        lotCode: row.lotCode,
                        categoryId: row.categoryId,
                        expiryDate: row.expiryDate,
                        daysToExpiry: row.daysToExpiry,
                        bucket: row.bucket,
                        remainingQuantity: row.remainingQuantity,
                        thresholdDays: row.thresholdDays,
                    },
                });
            }
        }
        return { warned };
    }

    /** Lots of one warehouse + SKU in FEFO order (expiry, then receipt). */
    private sortedLots(
        tenantId: string,
        warehouseId: string,
        sku: string,
    ): StockLot[] {
        return this.store
            .listLots(tenantId)
            .filter(
                (lot) => lot.warehouseId === warehouseId && lot.sku === sku,
            )
            .sort(
                (a, b) =>
                    a.expiryDate - b.expiryDate || a.createdAt - b.createdAt,
            );
    }

    /** Remaining quantity sitting in lots already expired at `now`. */
    private expiredLotQuantity(
        tenantId: string,
        warehouseId: string,
        sku: string,
        now: number,
    ): number {
        let total = 0;
        for (const lot of this.sortedLots(tenantId, warehouseId, sku)) {
            if (lot.expiryDate <= now)
                total += lot.receivedQuantity - lot.consumedQuantity;
        }
        return total;
    }

    /**
     * Consume up to `quantity` from the lots in FEFO order, skipping
     * lots expired at `now` unless `includeExpired` is set (transfers
     * may legitimately move dead stock). Returns the consumed slices.
     */
    private consumeLotsFefo(
        tenantId: string,
        warehouseId: string,
        sku: string,
        quantity: number,
        now: number,
        includeExpired = false,
    ): { lot: StockLot; quantity: number }[] {
        const slices: { lot: StockLot; quantity: number }[] = [];
        let stillNeeded = quantity;
        for (const lot of this.sortedLots(tenantId, warehouseId, sku)) {
            if (stillNeeded <= 0) break;
            if (!includeExpired && lot.expiryDate <= now) continue;
            const remaining = lot.receivedQuantity - lot.consumedQuantity;
            if (remaining <= 0) continue;
            const take = Math.min(remaining, stillNeeded);
            const updated: StockLot = {
                ...lot,
                consumedQuantity: lot.consumedQuantity + take,
            };
            this.store.updateLot(updated);
            slices.push({ lot: updated, quantity: take });
            stillNeeded -= take;
        }
        return slices;
    }

    private expiryThresholdFor(
        tenantId: string,
        categoryId: string | undefined,
        withinDays: number | undefined,
    ): number {
        const rules = this.store.listExpiryThresholdRules(tenantId);
        if (categoryId !== undefined) {
            const byCategory = rules.find(
                (rule) => rule.categoryId === categoryId,
            );
            if (byCategory) return byCategory.warningDays;
        }
        const fallback = rules.find((rule) => rule.categoryId === "*");
        if (fallback) return fallback.warningDays;
        return withinDays ?? 30;
    }

    private async resolveCatalogInfo(
        tenantId: string,
        sku: string,
    ): Promise<
        | {
              productId: string;
              variantId?: string;
              name: string;
              categoryId?: string;
              price?: number;
          }
        | undefined
    > {
        if (!this.deps.catalog?.resolveSkuCatalogInfo) return undefined;
        return this.deps.catalog.resolveSkuCatalogInfo(tenantId, sku);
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
        const warehouse = this.getWarehouse(tenantId, input.warehouseId);
        if (!warehouse.active) {
            throw new ApiError(
                "WAREHOUSE_INACTIVE",
                "Warehouse is deactivated and cannot move stock",
                409,
            );
        }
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
        // Balance before the movement, for the audit before/after
        // pair (adjustments previously logged only the after side).
        const balanceBefore = this.getBalance(
            tenantId,
            input.warehouseId,
            movement.sku,
        );
        this.store.appendMovement(movement);
        const balance = this.getBalance(
            tenantId,
            input.warehouseId,
            movement.sku,
        );
        if (input.emitSideEffects !== false)
            this.emitSideEffects(movement, balance, input, balanceBefore);
        return { movement, balance };
    }

    private emitSideEffects(
        movement: StockMovement,
        balance: StockBalance,
        input: MovementContext,
        balanceBefore?: StockBalance,
    ): void {
        this.deps.audit?.append({
            tenantId: movement.tenantId,
            actorId: input.actorId ?? "system",
            action: "inventory.stock-adjusted",
            module: "catalog-inventory",
            objectType: "stock-movement",
            objectId: movement.id,
            correlationId: input.correlationId,
            before: balanceBefore
                ? {
                      warehouseId: movement.warehouseId,
                      sku: movement.sku,
                      onHand: balanceBefore.onHand,
                      reserved: balanceBefore.reserved,
                      available: balanceBefore.available,
                  }
                : undefined,
            after: {
                warehouseId: movement.warehouseId,
                sku: movement.sku,
                movementType: movement.type,
                quantityDelta: movement.quantityDelta,
                reservedDelta: movement.reservedDelta,
                reason: movement.reason,
                referenceType: movement.referenceType,
                referenceId: movement.referenceId,
                onHand: balance.onHand,
                reserved: balance.reserved,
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
            void this.deps.outbox.dispatchPending();
        }
    }
}

// ── Movement chart bucketing (UTC calendar buckets) ─────────────────

const MOVEMENT_GRANULARITIES: readonly MovementGranularity[] = [
    "day",
    "week",
    "month",
    "quarter",
    "year",
];
const MOVEMENT_MAX_BUCKETS: Record<MovementGranularity, number> = {
    day: 366,
    week: 260,
    month: 120,
    quarter: 80,
    year: 50,
};
const MOVEMENT_DEFAULT_BUCKETS: Record<MovementGranularity, number> = {
    day: 30,
    week: 12,
    month: 12,
    quarter: 8,
    year: 5,
};
const DAY_MS = 86_400_000;

function assertMovementGranularity(
    value: string | undefined,
): MovementGranularity {
    if (value === undefined || value === "") return "day";
    if ((MOVEMENT_GRANULARITIES as readonly string[]).includes(value)) {
        return value as MovementGranularity;
    }
    throw new ApiError(
        "INVALID_GRANULARITY",
        `granularity must be one of ${MOVEMENT_GRANULARITIES.join("|")}`,
        400,
    );
}

function assertMovementType(
    value: string | undefined,
): StockMovementType | undefined {
    if (value === undefined || value === "") return undefined;
    const types: readonly StockMovementType[] = [
        "receipt",
        "issue",
        "adjustment",
        "transfer-out",
        "transfer-in",
        "return",
        "reserve",
        "release",
    ];
    if (!types.includes(value as StockMovementType)) {
        throw new ApiError(
            "INVALID_TYPE",
            `type must be one of ${types.join("|")}`,
            400,
        );
    }
    return value as StockMovementType;
}

function parseMovementBound(
    value: string | undefined,
    field: "from" | "to",
): number | undefined {
    if (value === undefined || value.trim() === "") return undefined;
    const text = value.trim();
    if (/^\d+$/.test(text)) return Number(text);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        const ms = Date.parse(`${text}T00:00:00.000Z`);
        if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== text) {
            throw new ApiError("INVALID_DATE", `${field} is not a real date`, 400);
        }
        return field === "to" ? ms + DAY_MS : ms;
    }
    const ms = Date.parse(text);
    if (!Number.isFinite(ms)) {
        throw new ApiError(
            "INVALID_DATE",
            `${field} must be YYYY-MM-DD, ISO datetime, or epoch ms`,
            400,
        );
    }
    return ms;
}

function movementBucketStart(ms: number, g: MovementGranularity): number {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    switch (g) {
        case "day":
            return Date.UTC(y, m, d.getUTCDate());
        case "week": {
            const day = Date.UTC(y, m, d.getUTCDate());
            return day - ((new Date(day).getUTCDay() + 6) % 7) * DAY_MS;
        }
        case "month":
            return Date.UTC(y, m, 1);
        case "quarter":
            return Date.UTC(y, Math.floor(m / 3) * 3, 1);
        case "year":
            return Date.UTC(y, 0, 1);
    }
}

function nextMovementBucket(start: number, g: MovementGranularity): number {
    const d = new Date(start);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    switch (g) {
        case "day":
            return start + DAY_MS;
        case "week":
            return start + 7 * DAY_MS;
        case "month":
            return Date.UTC(y, m + 1, 1);
        case "quarter":
            return Date.UTC(y, m + 3, 1);
        case "year":
            return Date.UTC(y + 1, 0, 1);
    }
}

function previousMovementBucket(start: number, g: MovementGranularity): number {
    const d = new Date(start);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    switch (g) {
        case "day":
            return start - DAY_MS;
        case "week":
            return start - 7 * DAY_MS;
        case "month":
            return Date.UTC(y, m - 1, 1);
        case "quarter":
            return Date.UTC(y, m - 3, 1);
        case "year":
            return Date.UTC(y - 1, 0, 1);
    }
}

function movementBucketKey(ms: number, g: MovementGranularity): string {
    const start = movementBucketStart(ms, g);
    const iso = new Date(start).toISOString();
    if (g === "day" || g === "week") return iso.slice(0, 10);
    if (g === "month") return iso.slice(0, 7);
    if (g === "year") return iso.slice(0, 4);
    return `${iso.slice(0, 4)}-Q${Math.floor(new Date(start).getUTCMonth() / 3) + 1}`;
}

function resolveMovementRange(
    input: { from?: string; to?: string },
    g: MovementGranularity,
): { from: number; to: number } {
    let to = parseMovementBound(input.to, "to");
    let from = parseMovementBound(input.from, "from");
    if (to === undefined) {
        to = nextMovementBucket(movementBucketStart(Date.now(), g), g);
    }
    if (from === undefined) {
        from = to;
        for (let i = 0; i < MOVEMENT_DEFAULT_BUCKETS[g]; i++) {
            from = previousMovementBucket(from, g);
        }
    }
    if (from >= to) {
        throw new ApiError("INVALID_RANGE", "from must be before to", 400);
    }
    return {
        from: movementBucketStart(from, g),
        to: nextMovementBucket(movementBucketStart(to - 1, g), g),
    };
}

function buildMovementBuckets(
    range: { from: number; to: number },
    g: MovementGranularity,
): { key: string; label: string; bucketStart: number }[] {
    const buckets: { key: string; label: string; bucketStart: number }[] = [];
    let start = movementBucketStart(range.from, g);
    while (start < range.to) {
        if (buckets.length >= MOVEMENT_MAX_BUCKETS[g]) {
            throw new ApiError(
                "INVALID_RANGE",
                `range exceeds ${MOVEMENT_MAX_BUCKETS[g]} ${g} buckets`,
                400,
            );
        }
        const d = new Date(start);
        const dd = String(d.getUTCDate()).padStart(2, "0");
        const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
        const label =
            g === "day" || g === "week"
                ? `${dd}/${mm}`
                : g === "month"
                  ? `${mm}/${d.getUTCFullYear()}`
                  : g === "quarter"
                    ? `Q${Math.floor(d.getUTCMonth() / 3) + 1}/${d.getUTCFullYear()}`
                    : `${d.getUTCFullYear()}`;
        buckets.push({ key: movementBucketKey(start, g), label, bucketStart: start });
        start = nextMovementBucket(start, g);
    }
    return buckets;
}
