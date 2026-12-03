import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/public";
import type {
    Bom,
    BomLine,
    ProductionOrder,
    ProductionOrderStatus,
    QcCheck,
    QcCriterionResult,
    QualityDisposition,
} from "../domain/manufacturing-quality";
import type { ManufacturingQualityStore } from "./manufacturing-quality-store";

export interface ManufacturingQualityServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    inventory: CatalogInventoryService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

function normalizeSku(value: unknown, field = "sku"): string {
    return assertNonEmptyString(value, field).toUpperCase();
}

function assertPositiveInt(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_QUANTITY",
            `${field} must be a positive integer`,
            400,
        );
    }
    return value;
}

function assertNonNegativeInt(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_QUANTITY",
            `${field} must be a non-negative integer`,
            400,
        );
    }
    return value;
}

/**
 * Manufacturing & quality application service (MRP). The inventory
 * ledger is the only place stock moves: starting an order issues the
 * BOM materials for the planned quantity (all-or-nothing), completing
 * it receives the actual finished quantity and records the loss.
 * Quality control gates the receipt — an order that has not passed
 * QC, and above all one sitting on quality hold after a failed check,
 * cannot receive finished goods until the hold is resolved.
 */
export class ManufacturingQualityService {
    constructor(
        private readonly store: ManufacturingQualityStore,
        private readonly deps: ManufacturingQualityServiceDeps,
    ) {}

    // ── Bills of materials ──────────────────────────────────────────────

    createBom(
        tenantId: string,
        input: { productSku: string; lines: BomLine[] },
        options: CallOptions = {},
    ): Bom {
        const productSku = normalizeSku(input.productSku, "productSku");
        if (this.store.findBomByProduct(tenantId, productSku)) {
            throw new ApiError(
                "BOM_ALREADY_EXISTS",
                `A BOM already exists for product ${productSku}`,
                409,
            );
        }
        const lines = this.normalizeLines(input.lines);
        const now = Date.now();
        const bom: Bom = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            productSku,
            lines,
            active: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertBom(bom);
        this.audit(
            tenantId,
            options,
            "manufacturing-quality.bom-created",
            bom.id,
            {
                productSku,
                lineCount: lines.length,
            },
        );
        return bom;
    }

    listBoms(tenantId: string): Bom[] {
        return this.store
            .listBoms(tenantId)
            .sort((a, b) => a.productSku.localeCompare(b.productSku));
    }

    getBom(tenantId: string, bomId: string): Bom {
        const bom = this.store.findBom(tenantId, bomId);
        if (!bom) throw new ApiError("BOM_NOT_FOUND", "BOM not found", 404);
        return bom;
    }

    // ── Production orders ───────────────────────────────────────────────

    createOrder(
        tenantId: string,
        input: {
            bomId: string;
            warehouseId: string;
            plannedQuantity: number;
        },
        options: CallOptions = {},
    ): ProductionOrder {
        const bom = this.getBom(tenantId, input.bomId);
        if (!bom.active) {
            throw new ApiError("BOM_INACTIVE", "BOM is not active", 409, {
                bomId: bom.id,
            });
        }
        this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
        const plannedQuantity = assertPositiveInt(
            input.plannedQuantity,
            "plannedQuantity",
        );
        const now = Date.now();
        const sequence = this.store.nextOrderSequence(tenantId);
        const order: ProductionOrder = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            number: `MO-${String(sequence).padStart(4, "0")}`,
            bomId: bom.id,
            productSku: bom.productSku,
            warehouseId: input.warehouseId,
            plannedQuantity,
            status: "planned",
            qcStatus: "pending",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertOrder(order);
        this.audit(
            tenantId,
            options,
            "manufacturing-quality.order-created",
            order.id,
            {
                number: order.number,
                productSku: order.productSku,
                plannedQuantity,
            },
        );
        return order;
    }

    listOrders(
        tenantId: string,
        filter: { status?: ProductionOrderStatus } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<ProductionOrder> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listOrders(tenantId)
            .filter(
                (order) =>
                    filter.status === undefined ||
                    order.status === filter.status,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getOrder(tenantId: string, orderId: string): ProductionOrder {
        const order = this.store.findOrder(tenantId, orderId);
        if (!order) {
            throw new ApiError(
                "PRODUCTION_ORDER_NOT_FOUND",
                "Production order not found",
                404,
            );
        }
        return order;
    }

    /**
     * Starting an order issues every BOM material for the planned
     * quantity. Availability is checked for the whole demand first, so
     * a shortage leaves the order planned and the ledger untouched.
     */
    startOrder(
        tenantId: string,
        orderId: string,
        options: CallOptions = {},
    ): ProductionOrder {
        const order = this.getOrder(tenantId, orderId);
        if (order.status !== "planned") {
            throw new ApiError(
                "ORDER_NOT_STARTABLE",
                `Order in status ${order.status} cannot be started`,
                409,
                { orderId, status: order.status },
            );
        }
        const bom = this.getBom(tenantId, order.bomId);
        const demand = new Map<string, number>();
        for (const line of bom.lines) {
            demand.set(
                line.sku,
                (demand.get(line.sku) ?? 0) +
                    line.quantity * order.plannedQuantity,
            );
        }
        for (const [sku, quantity] of demand) {
            const balance = this.deps.inventory.getBalance(
                tenantId,
                order.warehouseId,
                sku,
            );
            if (balance.available < quantity) {
                throw new ApiError(
                    "INSUFFICIENT_STOCK",
                    `Not enough available stock for SKU ${sku}`,
                    409,
                    {
                        sku,
                        warehouseId: order.warehouseId,
                        available: balance.available,
                        requested: quantity,
                    },
                );
            }
        }
        const correlationId = options.correlationId ?? createCorrelationId();
        for (const [sku, quantity] of demand) {
            this.deps.inventory.issueStock(tenantId, {
                warehouseId: order.warehouseId,
                sku,
                quantity,
                referenceType: "production-order",
                referenceId: order.id,
                reason: "production-start",
                actorId: options.actorId,
                correlationId,
                emitSideEffects: false,
            });
        }
        const updated: ProductionOrder = {
            ...order,
            status: "in-progress",
            startedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateOrder(updated);
        this.audit(
            tenantId,
            options,
            "manufacturing-quality.order-started",
            updated.id,
            { number: updated.number },
        );
        return updated;
    }

    // ── Quality control ─────────────────────────────────────────────────

    /**
     * Records one QC check against an in-progress order. A single
     * failing criterion fails the check and puts the order on quality
     * hold; a clean check marks the order QC-passed.
     */
    recordQc(
        tenantId: string,
        orderId: string,
        input: { criteria: QcCriterionResult[]; checkedBy?: string },
        options: CallOptions = {},
    ): QcCheck {
        const order = this.getOrder(tenantId, orderId);
        if (order.status !== "in-progress") {
            throw new ApiError(
                "ORDER_NOT_IN_PRODUCTION",
                "QC can only be recorded while the order is in progress",
                409,
                { orderId, status: order.status },
            );
        }
        if (!Array.isArray(input.criteria) || input.criteria.length === 0) {
            throw new ApiError(
                "QC_CRITERIA_EMPTY",
                "A QC check needs at least one criterion",
                400,
            );
        }
        const criteria = input.criteria.map((criterion) => {
            if (criterion.result !== "pass" && criterion.result !== "fail") {
                throw new ApiError(
                    "INVALID_QC_RESULT",
                    "Each criterion result must be pass or fail",
                    400,
                );
            }
            return {
                name: assertNonEmptyString(criterion.name, "criterion name"),
                result: criterion.result,
                notes: criterion.notes,
            };
        });
        const result = criteria.some((criterion) => criterion.result === "fail")
            ? ("fail" as const)
            : ("pass" as const);
        const check: QcCheck = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            productionOrderId: order.id,
            criteria,
            result,
            checkedBy: input.checkedBy,
            createdAt: Date.now(),
        };
        this.store.insertQcCheck(check);
        this.store.updateOrder({
            ...order,
            qcStatus: result === "fail" ? "quality-hold" : "passed",
            updatedAt: Date.now(),
        });
        this.audit(
            tenantId,
            options,
            result === "fail"
                ? "manufacturing-quality.qc-failed"
                : "manufacturing-quality.qc-passed",
            order.id,
            { checkId: check.id, result },
        );
        return check;
    }

    listQcChecks(tenantId: string, orderId: string): QcCheck[] {
        this.getOrder(tenantId, orderId);
        return this.store
            .listQcChecks(tenantId, orderId)
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    /**
     * Resolves a quality hold: accept lets the batch through (QC is
     * considered passed), rework sends it back for another check, and
     * scrap cancels the order — its materials stay issued and its loss
     * is the whole planned quantity.
     */
    resolveQualityHold(
        tenantId: string,
        orderId: string,
        input: { disposition: QualityDisposition },
        options: CallOptions = {},
    ): ProductionOrder {
        const order = this.getOrder(tenantId, orderId);
        if (
            order.qcStatus !== "quality-hold" ||
            order.status !== "in-progress"
        ) {
            throw new ApiError(
                "ORDER_NOT_ON_HOLD",
                "Only an in-progress order on quality hold can be resolved",
                409,
                { orderId, qcStatus: order.qcStatus, status: order.status },
            );
        }
        let updated: ProductionOrder;
        if (input.disposition === "accept") {
            updated = { ...order, qcStatus: "passed", updatedAt: Date.now() };
        } else if (input.disposition === "rework") {
            updated = { ...order, qcStatus: "pending", updatedAt: Date.now() };
        } else if (input.disposition === "scrap") {
            updated = {
                ...order,
                status: "cancelled",
                producedQuantity: 0,
                lossQuantity: order.plannedQuantity,
                updatedAt: Date.now(),
            };
        } else {
            throw new ApiError(
                "INVALID_DISPOSITION",
                "disposition must be accept, rework or scrap",
                400,
            );
        }
        this.store.updateOrder(updated);
        this.audit(
            tenantId,
            options,
            "manufacturing-quality.hold-resolved",
            updated.id,
            { disposition: input.disposition },
        );
        return updated;
    }

    // ── Completion & cancellation ───────────────────────────────────────

    /**
     * Completing an order receives the actual finished quantity into
     * stock and records the production loss. The QC gate is absolute:
     * no passed check, no receipt — and a quality hold blocks even a
     * previously passed order until it is resolved. Completing twice
     * is a no-op, so finished goods are never received twice.
     */
    completeOrder(
        tenantId: string,
        orderId: string,
        input: { producedQuantity: number },
        options: CallOptions = {},
    ): ProductionOrder {
        const order = this.getOrder(tenantId, orderId);
        if (order.status === "completed") return order;
        if (order.status !== "in-progress") {
            throw new ApiError(
                "ORDER_NOT_COMPLETABLE",
                `Order in status ${order.status} cannot be completed`,
                409,
                { orderId, status: order.status },
            );
        }
        if (order.qcStatus === "quality-hold") {
            throw new ApiError(
                "QUALITY_HOLD",
                "Order is on quality hold; resolve the hold before completing",
                409,
                { orderId },
            );
        }
        if (order.qcStatus !== "passed") {
            throw new ApiError(
                "QC_NOT_PASSED",
                "Order must pass QC before finished goods can be received",
                409,
                { orderId, qcStatus: order.qcStatus },
            );
        }
        const producedQuantity = assertNonNegativeInt(
            input.producedQuantity,
            "producedQuantity",
        );
        if (producedQuantity > order.plannedQuantity) {
            throw new ApiError(
                "PRODUCED_EXCEEDS_PLANNED",
                "producedQuantity cannot exceed the planned quantity",
                400,
                { orderId, plannedQuantity: order.plannedQuantity },
            );
        }
        const lossQuantity = order.plannedQuantity - producedQuantity;
        const correlationId = options.correlationId ?? createCorrelationId();
        if (producedQuantity > 0) {
            this.deps.inventory.receiveStock(tenantId, {
                warehouseId: order.warehouseId,
                sku: order.productSku,
                quantity: producedQuantity,
                referenceType: "production-order",
                referenceId: order.id,
                reason: "production-complete",
                actorId: options.actorId,
                correlationId,
                emitSideEffects: false,
            });
        }
        const updated: ProductionOrder = {
            ...order,
            status: "completed",
            producedQuantity,
            lossQuantity,
            completedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateOrder(updated);
        if (options.emitSideEffects !== false) {
            this.audit(
                tenantId,
                options,
                "manufacturing-quality.order-completed",
                updated.id,
                { producedQuantity, lossQuantity },
            );
            this.deps.outbox?.append({
                eventId: `mrp.production-completed:${updated.id}`,
                type: "mrp.production-completed",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    productionOrderId: updated.id,
                    productSku: updated.productSku,
                    warehouseId: updated.warehouseId,
                    producedQuantity,
                    lossQuantity,
                },
            });
        }
        return updated;
    }

    cancelOrder(
        tenantId: string,
        orderId: string,
        options: CallOptions = {},
    ): ProductionOrder {
        const order = this.getOrder(tenantId, orderId);
        if (order.status !== "planned") {
            throw new ApiError(
                "ORDER_NOT_CANCELLABLE",
                "Only a planned order can be cancelled; started orders end via completion or a scrap disposition",
                409,
                { orderId, status: order.status },
            );
        }
        const updated: ProductionOrder = {
            ...order,
            status: "cancelled",
            updatedAt: Date.now(),
        };
        this.store.updateOrder(updated);
        this.audit(
            tenantId,
            options,
            "manufacturing-quality.order-cancelled",
            updated.id,
            {},
        );
        return updated;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private normalizeLines(lines: BomLine[]): BomLine[] {
        if (!Array.isArray(lines) || lines.length === 0) {
            throw new ApiError(
                "BOM_EMPTY",
                "A BOM needs at least one material line",
                400,
            );
        }
        return lines.map((line) => ({
            sku: normalizeSku(line.sku),
            quantity: assertPositiveInt(line.quantity, "quantity"),
        }));
    }

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "manufacturing-quality",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
