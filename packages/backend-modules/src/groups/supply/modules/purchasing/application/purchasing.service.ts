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
import { CatalogInventoryService } from "../../catalog-inventory/public";
import { priceLine } from "../domain/purchasing";
import type {
    GoodsReceipt,
    PurchaseOrder,
    PurchaseOrderLine,
    Supplier,
} from "../domain/purchasing";
import type { PurchasingStore } from "./purchasing-store";

export interface PurchasingServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    /** Stock moves only through the inventory ledger (INV). */
    inventory: CatalogInventoryService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

export interface PurchaseOrderLineInput {
    sku: string;
    quantity: number;
    unitCost: number;
    /** Defaults to 0.1 (10% VAT). */
    vatRate?: number;
}

function normalizeTenant(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

function normalizeSku(value: unknown): string {
    return assertNonEmptyString(value, "sku").toUpperCase();
}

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

function assertMoney(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

function assertVatRate(value: unknown): number {
    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 1
    ) {
        throw new ApiError(
            "INVALID_VAT_RATE",
            "vatRate must be between 0 and 1",
            400,
        );
    }
    return value;
}

/**
 * Purchasing application service (PUR). Owns suppliers, purchase orders
 * and goods receipts. Receiving goods is the integration point of the
 * supply chain: stock enters through the inventory ledger, and the
 * `pur.goods-received` event lets finance create the payable and post
 * the purchase journal — this service writes neither book itself.
 */
export class PurchasingService {
    constructor(
        private readonly store: PurchasingStore,
        private readonly deps: PurchasingServiceDeps,
    ) {}

    // ── Suppliers ───────────────────────────────────────────────────────

    createSupplier(
        tenantId: string,
        input: {
            code: string;
            name: string;
            taxCode?: string;
            contactName?: string;
            email?: string;
            phone?: string;
            address?: string;
            paymentTermDays?: number;
        },
        options: CallOptions = {},
    ): Supplier {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        if (this.store.findSupplierByCode(tenantId, code)) {
            throw new ApiError(
                "SUPPLIER_CODE_TAKEN",
                `Supplier code already exists: ${code}`,
                409,
            );
        }
        const paymentTermDays = input.paymentTermDays ?? 30;
        if (!Number.isInteger(paymentTermDays) || paymentTermDays < 0) {
            throw new ApiError(
                "INVALID_PAYMENT_TERM",
                "paymentTermDays must be a non-negative integer",
                400,
            );
        }
        const now = Date.now();
        const supplier: Supplier = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            code,
            name: assertNonEmptyString(input.name, "name"),
            taxCode: input.taxCode,
            contactName: input.contactName,
            email: input.email,
            phone: input.phone,
            address: input.address,
            paymentTermDays,
            active: true,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertSupplier(supplier);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: supplier.tenantId,
                actorId: options.actorId ?? "system",
                action: "purchasing.supplier-created",
                objectType: "supplier",
                objectId: supplier.id,
                correlationId: options.correlationId,
                after: { code: supplier.code, name: supplier.name },
            });
        }
        return supplier;
    }

    getSupplier(tenantId: string, supplierId: string): Supplier {
        const supplier = this.store.findSupplier(tenantId, supplierId);
        if (!supplier)
            throw new ApiError("SUPPLIER_NOT_FOUND", "Supplier not found", 404);
        return supplier;
    }

    listSuppliers(
        tenantId: string,
        filter: { search?: string; active?: boolean } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Supplier> {
        const query = parsePageQuery(pageInput ?? {});
        const search = filter.search?.trim().toLowerCase();
        const matched = this.store
            .listSuppliers(tenantId)
            .filter((supplier) => {
                if (
                    filter.active !== undefined &&
                    supplier.active !== filter.active
                )
                    return false;
                if (search !== undefined && search.length > 0) {
                    const haystack =
                        `${supplier.code} ${supplier.name} ${supplier.taxCode ?? ""}`.toLowerCase();
                    if (!haystack.includes(search)) return false;
                }
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    updateSupplier(
        tenantId: string,
        supplierId: string,
        patch: {
            name?: string;
            taxCode?: string;
            contactName?: string;
            email?: string;
            phone?: string;
            address?: string;
            paymentTermDays?: number;
            active?: boolean;
        },
    ): Supplier {
        const supplier = this.getSupplier(tenantId, supplierId);
        if (
            patch.paymentTermDays !== undefined &&
            (!Number.isInteger(patch.paymentTermDays) ||
                patch.paymentTermDays < 0)
        ) {
            throw new ApiError(
                "INVALID_PAYMENT_TERM",
                "paymentTermDays must be a non-negative integer",
                400,
            );
        }
        const updated: Supplier = {
            ...supplier,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : supplier.name,
            taxCode: patch.taxCode ?? supplier.taxCode,
            contactName: patch.contactName ?? supplier.contactName,
            email: patch.email ?? supplier.email,
            phone: patch.phone ?? supplier.phone,
            address: patch.address ?? supplier.address,
            paymentTermDays: patch.paymentTermDays ?? supplier.paymentTermDays,
            active: patch.active ?? supplier.active,
            updatedAt: Date.now(),
        };
        this.store.updateSupplier(updated);
        return updated;
    }

    // ── Purchase orders ─────────────────────────────────────────────────

    createPurchaseOrder(
        tenantId: string,
        input: {
            supplierId: string;
            warehouseId: string;
            lines: PurchaseOrderLineInput[];
            expectedDate?: number;
            note?: string;
        },
        options: CallOptions = {},
    ): PurchaseOrder {
        const supplier = this.getSupplier(tenantId, input.supplierId);
        if (!supplier.active) {
            throw new ApiError(
                "SUPPLIER_INACTIVE",
                "Supplier is inactive",
                409,
                { supplierId: supplier.id },
            );
        }
        this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
        if (!Array.isArray(input.lines) || input.lines.length === 0) {
            throw new ApiError(
                "EMPTY_ORDER",
                "A purchase order needs at least one line",
                400,
            );
        }
        const lines: PurchaseOrderLine[] = input.lines.map((line) => ({
            sku: normalizeSku(line.sku),
            quantity: assertPositiveQuantity(line.quantity),
            unitCost: assertMoney(line.unitCost, "unitCost"),
            vatRate: assertVatRate(line.vatRate ?? 0.1),
            receivedQuantity: 0,
        }));
        let subtotal = 0;
        let vatAmount = 0;
        for (const line of lines) {
            const priced = priceLine(
                line.quantity,
                line.unitCost,
                line.vatRate,
            );
            subtotal += priced.subtotal;
            vatAmount += priced.vatAmount;
        }
        const now = Date.now();
        const sequence = this.store.nextOrderSequence(tenantId);
        const order: PurchaseOrder = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            number: `PO-${String(sequence).padStart(4, "0")}`,
            supplierId: supplier.id,
            warehouseId: input.warehouseId,
            status: "draft",
            lines,
            subtotal,
            vatAmount,
            total: subtotal + vatAmount,
            expectedDate: input.expectedDate,
            note: input.note,
            createdBy: options.actorId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertOrder(order);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: order.tenantId,
                actorId: options.actorId ?? "system",
                action: "purchasing.order-created",
                objectType: "purchase-order",
                objectId: order.id,
                correlationId: options.correlationId,
                after: {
                    number: order.number,
                    supplierId: order.supplierId,
                    total: order.total,
                },
            });
        }
        return order;
    }

    getPurchaseOrder(tenantId: string, orderId: string): PurchaseOrder {
        const order = this.store.findOrder(tenantId, orderId);
        if (!order)
            throw new ApiError(
                "PURCHASE_ORDER_NOT_FOUND",
                "Purchase order not found",
                404,
            );
        return order;
    }

    listPurchaseOrders(
        tenantId: string,
        filter: { supplierId?: string; status?: PurchaseOrder["status"] } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PurchaseOrder> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listOrders(tenantId)
            .filter((order) => {
                if (
                    filter.supplierId !== undefined &&
                    order.supplierId !== filter.supplierId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    order.status !== filter.status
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

    approvePurchaseOrder(
        tenantId: string,
        orderId: string,
        options: CallOptions = {},
    ): PurchaseOrder {
        const order = this.getPurchaseOrder(tenantId, orderId);
        if (order.status !== "draft") {
            throw new ApiError(
                "INVALID_ORDER_STATUS",
                `Only a draft order can be approved (current: ${order.status})`,
                409,
            );
        }
        const updated: PurchaseOrder = {
            ...order,
            status: "approved",
            updatedAt: Date.now(),
        };
        this.store.updateOrder(updated);
        const correlationId = options.correlationId ?? createCorrelationId();
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "purchasing.order-approved",
                objectType: "purchase-order",
                objectId: updated.id,
                correlationId,
                after: { number: updated.number, total: updated.total },
            });
            this.deps.outbox?.append({
                eventId: `pur.order-approved:${updated.id}`,
                type: "pur.order-approved",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    purchaseOrderId: updated.id,
                    supplierId: updated.supplierId,
                    warehouseId: updated.warehouseId,
                    subtotal: updated.subtotal,
                    vatAmount: updated.vatAmount,
                    total: updated.total,
                    lineCount: updated.lines.length,
                },
            });
        }
        return updated;
    }

    cancelPurchaseOrder(
        tenantId: string,
        orderId: string,
        options: CallOptions = {},
    ): PurchaseOrder {
        const order = this.getPurchaseOrder(tenantId, orderId);
        const received = order.lines.reduce(
            (sum, line) => sum + line.receivedQuantity,
            0,
        );
        if (
            (order.status !== "draft" && order.status !== "approved") ||
            received > 0
        ) {
            throw new ApiError(
                "INVALID_ORDER_STATUS",
                "Only an unreceived draft/approved order can be cancelled",
                409,
                {
                    status: order.status,
                    receivedQuantity: received,
                },
            );
        }
        const updated: PurchaseOrder = {
            ...order,
            status: "cancelled",
            updatedAt: Date.now(),
        };
        this.store.updateOrder(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "purchasing.order-cancelled",
                objectType: "purchase-order",
                objectId: updated.id,
                correlationId: options.correlationId,
                after: { number: updated.number },
            });
        }
        return updated;
    }

    // ── Goods receipts ──────────────────────────────────────────────────

    /**
     * Receives goods against an approved order. Every line is validated
     * before any stock moves; stock then enters through the inventory
     * ledger under one receipt id, the order advances to
     * partially-received / received, and `pur.goods-received` is appended
     * to the outbox with a stable event id (the receipt id), so finance
     * can build the payable and the purchase journal exactly once.
     */
    receiveGoods(
        tenantId: string,
        orderId: string,
        input: { lines: { sku: string; quantity: number }[] },
        options: CallOptions = {},
    ): { receipt: GoodsReceipt; order: PurchaseOrder } {
        const order = this.getPurchaseOrder(tenantId, orderId);
        if (
            order.status !== "approved" &&
            order.status !== "partially-received"
        ) {
            throw new ApiError(
                "INVALID_ORDER_STATUS",
                `Cannot receive goods for an order in status ${order.status}`,
                409,
            );
        }
        if (!Array.isArray(input.lines) || input.lines.length === 0) {
            throw new ApiError(
                "EMPTY_RECEIPT",
                "A goods receipt needs at least one line",
                400,
            );
        }
        const requested = new Map<string, number>();
        for (const line of input.lines) {
            const sku = normalizeSku(line.sku);
            requested.set(
                sku,
                (requested.get(sku) ?? 0) +
                    assertPositiveQuantity(line.quantity),
            );
        }
        for (const [sku, quantity] of requested) {
            const orderLine = order.lines.find((line) => line.sku === sku);
            if (!orderLine) {
                throw new ApiError(
                    "RECEIPT_LINE_NOT_IN_ORDER",
                    `SKU was not part of the purchase order: ${sku}`,
                    400,
                );
            }
            if (orderLine.receivedQuantity + quantity > orderLine.quantity) {
                throw new ApiError(
                    "RECEIPT_EXCEEDS_ORDER",
                    "Received quantity exceeds the ordered quantity",
                    409,
                    {
                        sku,
                        ordered: orderLine.quantity,
                        alreadyReceived: orderLine.receivedQuantity,
                        requested: quantity,
                    },
                );
            }
        }

        const correlationId = options.correlationId ?? createCorrelationId();
        const receiptId = randomUUID();
        const receiptLines = [...requested.entries()].map(([sku, quantity]) => {
            const orderLine = order.lines.find((line) => line.sku === sku)!;
            return {
                sku,
                quantity,
                unitCost: orderLine.unitCost,
                vatRate: orderLine.vatRate,
            };
        });
        let subtotal = 0;
        let vatAmount = 0;
        for (const line of receiptLines) {
            const priced = priceLine(
                line.quantity,
                line.unitCost,
                line.vatRate,
            );
            subtotal += priced.subtotal;
            vatAmount += priced.vatAmount;
        }

        for (const line of receiptLines) {
            this.deps.inventory.receiveStock(tenantId, {
                warehouseId: order.warehouseId,
                sku: line.sku,
                quantity: line.quantity,
                referenceType: "goods-receipt",
                referenceId: receiptId,
                actorId: options.actorId,
                correlationId,
            });
        }

        const updatedLines = order.lines.map((line) => ({
            ...line,
            receivedQuantity:
                line.receivedQuantity + (requested.get(line.sku) ?? 0),
        }));
        const fullyReceived = updatedLines.every(
            (line) => line.receivedQuantity >= line.quantity,
        );
        const updated: PurchaseOrder = {
            ...order,
            lines: updatedLines,
            status: fullyReceived ? "received" : "partially-received",
            updatedAt: Date.now(),
        };
        this.store.updateOrder(updated);

        const supplier = this.getSupplier(tenantId, order.supplierId);
        const receipt: GoodsReceipt = {
            id: receiptId,
            tenantId: order.tenantId,
            purchaseOrderId: order.id,
            supplierId: order.supplierId,
            warehouseId: order.warehouseId,
            lines: receiptLines,
            subtotal,
            vatAmount,
            total: subtotal + vatAmount,
            receivedBy: options.actorId,
            createdAt: Date.now(),
        };
        this.store.insertReceipt(receipt);

        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: order.tenantId,
                actorId: options.actorId ?? "system",
                action: "purchasing.goods-received",
                objectType: "goods-receipt",
                objectId: receipt.id,
                correlationId,
                after: {
                    purchaseOrderId: order.id,
                    warehouseId: order.warehouseId,
                    total: receipt.total,
                    lineCount: receipt.lines.length,
                },
            });
            this.deps.outbox?.append({
                eventId: `pur.goods-received:${receipt.id}`,
                type: "pur.goods-received",
                tenantId: order.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    purchaseOrderId: order.id,
                    receiptId: receipt.id,
                    supplierId: order.supplierId,
                    warehouseId: order.warehouseId,
                    paymentTermDays: supplier.paymentTermDays,
                    subtotal: receipt.subtotal,
                    vatAmount: receipt.vatAmount,
                    total: receipt.total,
                    lines: receipt.lines,
                },
            });
        }
        return { receipt, order: updated };
    }

    listReceipts(
        tenantId: string,
        filter: { purchaseOrderId?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<GoodsReceipt> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listReceipts(tenantId)
            .filter(
                (receipt) =>
                    filter.purchaseOrderId === undefined ||
                    receipt.purchaseOrderId === filter.purchaseOrderId,
            )
            .sort((a, b) => b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    getReceipt(tenantId: string, receiptId: string): GoodsReceipt {
        const receipt = this.store.findReceipt(tenantId, receiptId);
        if (!receipt)
            throw new ApiError(
                "GOODS_RECEIPT_NOT_FOUND",
                "Goods receipt not found",
                404,
            );
        return receipt;
    }
}
