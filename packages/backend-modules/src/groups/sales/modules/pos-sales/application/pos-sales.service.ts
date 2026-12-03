import { randomUUID } from "node:crypto";
import { ApiError, paginate, parsePageQuery } from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
    OrderLineInput,
    OrderTotals,
    PaymentMethod,
    PosOrder,
    PosReturn,
    Shift,
} from "../domain/order";
import type { PosStore } from "./pos-store";

export interface PosServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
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

/**
 * The one place order totals are computed (POS): line totals, order
 * discount, VAT on top at the order rate. Every surface (checkout,
 * receipt, returns) uses these numbers, never recomputed variants.
 */
export function computeOrderTotals(
    lines: OrderLineInput[],
    vatRate: number,
): OrderTotals {
    if (!Array.isArray(lines) || lines.length === 0) {
        throw new ApiError(
            "EMPTY_ORDER",
            "An order needs at least one line",
            400,
        );
    }
    if (typeof vatRate !== "number" || !(vatRate >= 0) || vatRate > 1) {
        throw new ApiError(
            "INVALID_VAT_RATE",
            "vatRate must be between 0 and 1",
            400,
        );
    }
    let subtotal = 0;
    let discountTotal = 0;
    const computed = lines.map((line) => {
        if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
            throw new ApiError(
                "INVALID_QUANTITY",
                "quantity must be a positive integer",
                400,
            );
        }
        const unitPrice = assertMoney(line.unitPrice, "unitPrice");
        const discountAmount = assertMoney(
            line.discountAmount ?? 0,
            "discountAmount",
        );
        const gross = line.quantity * unitPrice;
        if (discountAmount > gross) {
            throw new ApiError(
                "INVALID_DISCOUNT",
                "discountAmount cannot exceed the line gross amount",
                400,
            );
        }
        const lineTotal = gross - discountAmount;
        subtotal += lineTotal;
        discountTotal += discountAmount;
        return { ...line, discountAmount, lineTotal };
    });
    const vatAmount = Math.round(subtotal * vatRate);
    return {
        lines: computed,
        subtotal,
        discountTotal,
        vatAmount,
        total: subtotal + vatAmount,
    };
}

/**
 * POS application service: shifts and the order/return records. The
 * cross-module sale itself (stock, journal, loyalty) is orchestrated
 * by PosCheckoutService; this service owns POS-local state and rules.
 */
export class PosSalesService {
    constructor(
        private readonly store: PosStore,
        private readonly deps: PosServiceDeps = {},
    ) {}

    // ── Shifts ──────────────────────────────────────────────────────────

    openShift(
        tenantId: string,
        input: { cashierId: string; openingCash: number },
        options: CallOptions = {},
    ): Shift {
        const openingCash = assertMoney(input.openingCash, "openingCash");
        const existing = this.store
            .listShifts(tenantId)
            .find(
                (shift) =>
                    shift.cashierId === input.cashierId &&
                    shift.status === "open",
            );
        if (existing) {
            throw new ApiError(
                "SHIFT_ALREADY_OPEN",
                "This cashier already has an open shift",
                409,
                {
                    shiftId: existing.id,
                },
            );
        }
        const shift: Shift = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            cashierId: input.cashierId,
            status: "open",
            openingCash,
            openedAt: Date.now(),
        };
        this.store.insertShift(shift);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: shift.tenantId,
                actorId: options.actorId ?? input.cashierId,
                action: "pos.shift-opened",
                objectType: "pos-shift",
                objectId: shift.id,
                correlationId: options.correlationId,
                after: { cashierId: shift.cashierId, openingCash },
            });
        }
        return shift;
    }

    getShift(tenantId: string, shiftId: string): Shift {
        const shift = this.store.findShift(tenantId, shiftId);
        if (!shift)
            throw new ApiError("SHIFT_NOT_FOUND", "Shift not found", 404);
        return shift;
    }

    listShifts(
        tenantId: string,
        filter: { cashierId?: string; status?: "open" | "closed" } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Shift> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listShifts(tenantId)
            .filter((shift) => {
                if (
                    filter.cashierId !== undefined &&
                    shift.cashierId !== filter.cashierId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    shift.status !== filter.status
                )
                    return false;
                return true;
            })
            .sort((a, b) => b.openedAt - a.openedAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    closeShift(
        tenantId: string,
        shiftId: string,
        input: { closingCash?: number } = {},
        options: CallOptions = {},
    ): Shift {
        const shift = this.getShift(tenantId, shiftId);
        if (shift.status === "closed") {
            throw new ApiError(
                "SHIFT_ALREADY_CLOSED",
                "Shift is already closed",
                409,
            );
        }
        const orders = this.store
            .listOrders(tenantId)
            .filter((order) => order.shiftId === shiftId);
        const returns = this.store
            .listReturns(tenantId)
            .filter((record) =>
                orders.some((order) => order.id === record.orderId),
            );
        const cashIn = orders
            .filter((order) => order.paymentMethod === "cash")
            .reduce((sum, order) => sum + order.total, 0);
        const orderById = new Map(orders.map((order) => [order.id, order]));
        const cashOut = returns
            .filter(
                (record) =>
                    orderById.get(record.orderId)?.paymentMethod === "cash",
            )
            .reduce((sum, record) => sum + record.refundTotal, 0);
        const closed: Shift = {
            ...shift,
            status: "closed",
            closedAt: Date.now(),
            closingCash:
                input.closingCash !== undefined
                    ? assertMoney(input.closingCash, "closingCash")
                    : undefined,
            expectedCash: shift.openingCash + cashIn - cashOut,
        };
        this.store.updateShift(closed);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: closed.tenantId,
                actorId: options.actorId ?? closed.cashierId,
                action: "pos.shift-closed",
                objectType: "pos-shift",
                objectId: closed.id,
                correlationId: options.correlationId,
                after: {
                    expectedCash: closed.expectedCash,
                    closingCash: closed.closingCash,
                },
            });
            if (this.deps.outbox && options.correlationId) {
                this.deps.outbox.append({
                    type: "pos.shift-closed",
                    tenantId: closed.tenantId,
                    correlationId: options.correlationId,
                    actorId: options.actorId,
                    payload: {
                        shiftId: closed.id,
                        cashierId: closed.cashierId,
                        openingCash: closed.openingCash,
                        expectedCash: closed.expectedCash ?? 0,
                        closingCash: closed.closingCash ?? null,
                        orderCount: orders.length,
                        totalSales: orders.reduce(
                            (sum, order) => sum + order.total,
                            0,
                        ),
                    },
                });
            }
        }
        return closed;
    }

    // ── Orders & returns (records; orchestration lives in checkout) ────

    recordCompletedOrder(
        tenantId: string,
        input: {
            id?: string;
            shiftId: string;
            customerId: string;
            warehouseId: string;
            lines: OrderLineInput[];
            vatRate: number;
            paymentMethod: PaymentMethod;
            correlationId: string;
            createdBy?: string;
        },
    ): PosOrder {
        const totals = computeOrderTotals(input.lines, input.vatRate);
        const order: PosOrder = {
            id: input.id ?? randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            shiftId: input.shiftId,
            customerId: input.customerId,
            warehouseId: input.warehouseId,
            lines: totals.lines,
            subtotal: totals.subtotal,
            discountTotal: totals.discountTotal,
            vatRate: input.vatRate,
            vatAmount: totals.vatAmount,
            total: totals.total,
            paymentMethod: input.paymentMethod,
            status: "completed",
            correlationId: input.correlationId,
            createdBy: input.createdBy,
            createdAt: Date.now(),
        };
        this.store.insertOrder(order);
        return order;
    }

    getOrder(tenantId: string, orderId: string): PosOrder {
        const order = this.store.findOrder(tenantId, orderId);
        if (!order)
            throw new ApiError("ORDER_NOT_FOUND", "Order not found", 404);
        return order;
    }

    listOrders(
        tenantId: string,
        filter: { shiftId?: string; customerId?: string; status?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PosOrder> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listOrders(tenantId)
            .filter((order) => {
                if (
                    filter.shiftId !== undefined &&
                    order.shiftId !== filter.shiftId
                )
                    return false;
                if (
                    filter.customerId !== undefined &&
                    order.customerId !== filter.customerId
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

    recordReturn(
        tenantId: string,
        input: {
            id?: string;
            orderId: string;
            lines: { sku: string; quantity: number }[];
            refundSubtotal: number;
            vatRefund: number;
            reason: string;
            correlationId: string;
            createdBy?: string;
        },
    ): PosReturn {
        const record: PosReturn = {
            id: input.id ?? randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            orderId: input.orderId,
            lines: input.lines,
            refundSubtotal: input.refundSubtotal,
            vatRefund: input.vatRefund,
            refundTotal: input.refundSubtotal + input.vatRefund,
            reason: input.reason,
            correlationId: input.correlationId,
            createdBy: input.createdBy,
            createdAt: Date.now(),
        };
        this.store.insertReturn(record);
        const order = this.getOrder(tenantId, input.orderId);
        const returned = this.returnedQuantities(tenantId, input.orderId);
        const fullyReturned = order.lines.every(
            (line) => (returned.get(line.sku) ?? 0) >= line.quantity,
        );
        const anyReturned = [...returned.values()].some(
            (quantity) => quantity > 0,
        );
        const status = fullyReturned
            ? "returned"
            : anyReturned
              ? "partially-returned"
              : order.status;
        if (status !== order.status)
            this.store.updateOrder({ ...order, status });
        return record;
    }

    listReturns(tenantId: string, orderId: string): PosReturn[] {
        this.getOrder(tenantId, orderId);
        return this.store
            .listReturns(tenantId)
            .filter((record) => record.orderId === orderId)
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    /** Total returned quantity per SKU for one order. */
    returnedQuantities(tenantId: string, orderId: string): Map<string, number> {
        const totals = new Map<string, number>();
        for (const record of this.store.listReturns(tenantId)) {
            if (record.orderId !== orderId) continue;
            for (const line of record.lines) {
                totals.set(
                    line.sku,
                    (totals.get(line.sku) ?? 0) + line.quantity,
                );
            }
        }
        return totals;
    }

    /** Receipt view of an order: the document a customer walks away with. */
    getReceipt(
        tenantId: string,
        orderId: string,
    ): {
        order: PosOrder;
        shift: Shift;
        returns: PosReturn[];
    } {
        const order = this.getOrder(tenantId, orderId);
        return {
            order,
            shift: this.getShift(tenantId, order.shiftId),
            returns: this.listReturns(tenantId, orderId),
        };
    }
}
