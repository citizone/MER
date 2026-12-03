import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import {
    computeOrderTotals,
    PosSalesService,
} from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

test("order totals: line discounts, subtotal, VAT on top", () => {
    const totals = computeOrderTotals(
        [
            {
                sku: "SKU-1",
                quantity: 2,
                unitPrice: 150_000,
                discountAmount: 10_000,
            },
            { sku: "SKU-2", quantity: 1, unitPrice: 50_000 },
        ],
        0.1,
    );
    assert.equal(totals.lines[0]?.lineTotal, 290_000);
    assert.equal(totals.subtotal, 340_000);
    assert.equal(totals.discountTotal, 10_000);
    assert.equal(totals.vatAmount, 34_000);
    assert.equal(totals.total, 374_000);
});

test("order totals reject empty orders, bad quantities and over-discounts", () => {
    throwsCode(() => computeOrderTotals([], 0.1), "EMPTY_ORDER");
    throwsCode(
        () =>
            computeOrderTotals(
                [{ sku: "S", quantity: 0, unitPrice: 100 }],
                0.1,
            ),
        "INVALID_QUANTITY",
    );
    throwsCode(
        () =>
            computeOrderTotals(
                [
                    {
                        sku: "S",
                        quantity: 1,
                        unitPrice: 100,
                        discountAmount: 101,
                    },
                ],
                0.1,
            ),
        "INVALID_DISCOUNT",
    );
});

test("a cashier can hold only one open shift per tenant", () => {
    const pos = new PosSalesService(new InMemoryPosStore());
    const shift = pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 500_000,
    });
    assert.equal(shift.status, "open");
    throwsCode(
        () =>
            pos.openShift(TENANT_A, { cashierId: "cashier-1", openingCash: 0 }),
        "SHIFT_ALREADY_OPEN",
    );
    const other = pos.openShift(TENANT_A, {
        cashierId: "cashier-2",
        openingCash: 0,
    });
    assert.notEqual(other.id, shift.id);
    assert.equal(pos.listShifts(TENANT_B).total, 0);
});

test("closing a shift reconciles expected cash from cash sales minus cash refunds", () => {
    const pos = new PosSalesService(new InMemoryPosStore());
    const shift = pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 500_000,
    });
    const cashOrder = pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: "walk-in",
        warehouseId: "wh-1",
        lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 340_000 }],
        vatRate: 0.1,
        paymentMethod: "cash",
        correlationId: "corr-1",
    });
    pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: "walk-in",
        warehouseId: "wh-1",
        lines: [{ sku: "SKU-2", quantity: 1, unitPrice: 100_000 }],
        vatRate: 0.1,
        paymentMethod: "card",
        correlationId: "corr-2",
    });
    pos.recordReturn(TENANT_A, {
        orderId: cashOrder.id,
        lines: [{ sku: "SKU-1", quantity: 1 }],
        refundSubtotal: 340_000,
        vatRefund: 34_000,
        reason: "Changed mind",
        correlationId: "corr-3",
    });
    const closed = pos.closeShift(TENANT_A, shift.id, { closingCash: 500_000 });
    // 500,000 float + 374,000 cash sale - 374,000 cash refund; the card sale never touches the drawer.
    assert.equal(closed.expectedCash, 500_000);
    assert.equal(closed.status, "closed");
    throwsCode(
        () => pos.closeShift(TENANT_A, shift.id),
        "SHIFT_ALREADY_CLOSED",
    );
});

test("closing a shift emits pos.shift-closed with the reconciliation figures", () => {
    const outbox = new OutboxStore();
    const pos = new PosSalesService(new InMemoryPosStore(), { outbox });
    const shift = pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 100_000,
    });
    pos.closeShift(
        TENANT_A,
        shift.id,
        { closingCash: 100_000 },
        { correlationId: "corr-close" },
    );
    const events = outbox.list(TENANT_A, { type: "pos.shift-closed" });
    assert.equal(events.length, 1);
    const payload = events[0]?.envelope.payload as {
        expectedCash: number;
        orderCount: number;
    };
    assert.equal(payload.expectedCash, 100_000);
    assert.equal(payload.orderCount, 0);
});

test("returns move the order status from completed to partially-returned to returned", () => {
    const pos = new PosSalesService(new InMemoryPosStore());
    const shift = pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 0,
    });
    const order = pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: "walk-in",
        warehouseId: "wh-1",
        lines: [{ sku: "SKU-1", quantity: 2, unitPrice: 100_000 }],
        vatRate: 0.1,
        paymentMethod: "cash",
        correlationId: "corr-1",
    });
    pos.recordReturn(TENANT_A, {
        orderId: order.id,
        lines: [{ sku: "SKU-1", quantity: 1 }],
        refundSubtotal: 100_000,
        vatRefund: 10_000,
        reason: "Wrong size",
        correlationId: "corr-2",
    });
    assert.equal(pos.getOrder(TENANT_A, order.id).status, "partially-returned");
    pos.recordReturn(TENANT_A, {
        orderId: order.id,
        lines: [{ sku: "SKU-1", quantity: 1 }],
        refundSubtotal: 100_000,
        vatRefund: 10_000,
        reason: "Wrong size",
        correlationId: "corr-3",
    });
    assert.equal(pos.getOrder(TENANT_A, order.id).status, "returned");
    const receipt = pos.getReceipt(TENANT_A, order.id);
    assert.equal(receipt.returns.length, 2);
    assert.equal(receipt.shift.id, shift.id);
});

test("orders and shifts never leak across tenants", () => {
    const pos = new PosSalesService(new InMemoryPosStore());
    const shift = pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 0,
    });
    const order = pos.recordCompletedOrder(TENANT_A, {
        shiftId: shift.id,
        customerId: "walk-in",
        warehouseId: "wh-1",
        lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100_000 }],
        vatRate: 0.1,
        paymentMethod: "cash",
        correlationId: "corr-1",
    });
    throwsCode(() => pos.getOrder(TENANT_B, order.id), "ORDER_NOT_FOUND");
    throwsCode(() => pos.getShift(TENANT_B, shift.id), "SHIFT_NOT_FOUND");
    assert.equal(pos.listOrders(TENANT_B).total, 0);
});
