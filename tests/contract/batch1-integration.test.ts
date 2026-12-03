import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { TraceStore } from "../../packages/backend-platform/src/observability/tracing";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

/**
 * The batch-1 stack, wired exactly as the modules are meant to run
 * together: one shared AuditStore, one shared OutboxStore, one shared
 * TraceStore, and the POS checkout orchestrator on top.
 */
function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const traces = new TraceStore();
    const inventory = new CatalogInventoryService(
        new InMemoryInventoryStore(),
        { audit, outbox },
    );
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
        audit,
        outbox,
    });
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
    const checkout = new PosCheckoutService({
        pos,
        inventory,
        crm,
        accounting,
        outbox,
        audit,
        traces,
    });
    return { audit, outbox, traces, inventory, crm, accounting, pos, checkout };
}

function flowAudit(audit: AuditStore, tenantId: string, correlationId: string) {
    return audit
        .query(tenantId, {}, { page: 1, pageSize: 200 })
        .items.filter((event) => event.correlationId === correlationId);
}

test("one POS sale flows through inventory, accounting, CRM and audit under a single correlation id", async () => {
    const s = makeStack();
    const warehouse = s.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main warehouse",
    });
    s.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 10,
        actorId: "manager-1",
    });
    const customer = s.crm.createCustomer(
        TENANT_A,
        { type: "individual", name: "Nguyen Van A", phone: "0901234567" },
        { actorId: "staff-1", correlationId: "corr-setup" },
    );
    const shift = s.pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 500_000,
    });

    const CORR = "corr-sale-1";
    const { order, journalEntryId } = await s.checkout.checkout(TENANT_A, {
        shiftId: shift.id,
        warehouseId: warehouse.id,
        customerId: customer.id,
        lines: [{ sku: "SKU-TEE", quantity: 2, unitPrice: 150_000 }],
        paymentMethod: "cash",
        actorId: "cashier-1",
        correlationId: CORR,
    });
    assert.equal(order.subtotal, 300_000);
    assert.equal(order.vatAmount, 30_000);
    assert.equal(order.total, 330_000);

    // Inventory: stock went down by exactly the sold quantity.
    const balance = s.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE");
    assert.equal(balance.onHand, 8);
    assert.equal(balance.available, 8);

    // Accounting: a balanced journal that traces back to the order.
    assert.ok(journalEntryId, "checkout returns the posted journal entry id");
    const entry = s.accounting.getEntry(TENANT_A, journalEntryId!);
    assert.equal(entry.totalDebit, 330_000);
    assert.equal(entry.totalCredit, 330_000);
    assert.equal(entry.referenceType, "pos-order");
    assert.equal(entry.referenceId, order.id);
    const lines = new Map(entry.lines.map((line) => [line.accountCode, line]));
    assert.equal(lines.get("111")?.debit, 330_000);
    assert.equal(lines.get("511")?.credit, 300_000);
    assert.equal(lines.get("3331")?.credit, 30_000);
    assert.equal(
        s.accounting.getLedger(TENANT_A, "511").closingBalance,
        300_000,
    );

    // CRM: loyalty points and purchase history were recorded.
    const updatedCustomer = s.crm.getCustomer(TENANT_A, customer.id);
    assert.equal(updatedCustomer.loyaltyPoints, 33);
    const history = s.crm.getPurchaseHistory(TENANT_A, customer.id);
    assert.equal(history.total, 1);
    assert.equal(history.items[0]?.total, 330_000);
    assert.equal(history.items[0]?.orderId, order.id);

    // Audit: all four modules left records under the same correlation id.
    const actions = new Set(
        flowAudit(s.audit, TENANT_A, CORR).map((event) => event.action),
    );
    for (const action of [
        "pos.order-completed",
        "pos.payment-recorded",
        "inventory.stock-adjusted",
        "accounting.journal-posted",
        "crm.purchase-recorded",
    ]) {
        assert.ok(actions.has(action), `missing audit action ${action}`);
    }

    // Tracing: the checkout steps are visible under the same id.
    const trace = s.traces.getTrace(TENANT_A, CORR);
    assert.ok(trace);
    assert.ok(trace.steps.some((step) => step.name === "outbox.dispatch"));

    // Outbox: the sale event was dispatched to its consumers.
    const saleEvents = s.outbox.list(TENANT_A, { type: "pos.order-completed" });
    assert.equal(saleEvents.length, 1);
    assert.equal(saleEvents[0]?.status, "dispatched");

    // Replay safety: delivering the same event again changes nothing.
    s.outbox.append({
        type: "pos.order-completed",
        tenantId: TENANT_A,
        correlationId: CORR,
        actorId: "cashier-1",
        payload: {
            orderId: order.id,
            shiftId: shift.id,
            customerId: customer.id,
            warehouseId: warehouse.id,
            subtotal: 300_000,
            discountTotal: 0,
            vatRate: 0.1,
            vatAmount: 30_000,
            total: 330_000,
            paymentMethod: "cash",
            lineCount: 1,
        },
    });
    await s.outbox.dispatchPending();
    assert.equal(
        s.accounting.listEntries(TENANT_A, { referenceId: order.id }).total,
        1,
        "revenue is never double-booked",
    );
    assert.equal(
        s.crm.getCustomer(TENANT_A, customer.id).loyaltyPoints,
        33,
        "points are never double-granted",
    );
});

test("overselling is rejected cleanly: no order, no journal, no loyalty change, no sale audit", async () => {
    const s = makeStack();
    const warehouse = s.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main warehouse",
    });
    s.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 3,
    });
    const shift = s.pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 0,
    });

    await assert.rejects(
        () =>
            s.checkout.checkout(TENANT_A, {
                shiftId: shift.id,
                warehouseId: warehouse.id,
                lines: [{ sku: "SKU-TEE", quantity: 5, unitPrice: 100_000 }],
                paymentMethod: "cash",
                actorId: "cashier-1",
                correlationId: "corr-oversell",
            }),
        /Not enough available stock/,
    );
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        3,
        "stock is untouched",
    );
    assert.equal(s.pos.listOrders(TENANT_A).total, 0, "no order was recorded");
    assert.equal(
        s.accounting.listEntries(TENANT_A).total,
        0,
        "no journal was posted",
    );
    assert.equal(
        flowAudit(s.audit, TENANT_A, "corr-oversell").length,
        0,
        "no sale audit trail was written",
    );
});

test("a return restores stock, reverses the journal and claws back loyalty points", async () => {
    const s = makeStack();
    const warehouse = s.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main warehouse",
    });
    s.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 10,
    });
    const customer = s.crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Nguyen Van A",
    });
    const shift = s.pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 500_000,
    });
    const { order } = await s.checkout.checkout(TENANT_A, {
        shiftId: shift.id,
        warehouseId: warehouse.id,
        customerId: customer.id,
        lines: [{ sku: "SKU-TEE", quantity: 2, unitPrice: 150_000 }],
        paymentMethod: "cash",
        actorId: "cashier-1",
        correlationId: "corr-sale-2",
    });

    const { record, journalEntryId } = await s.checkout.processReturn(
        TENANT_A,
        {
            orderId: order.id,
            lines: [{ sku: "SKU-TEE", quantity: 1 }],
            reason: "Wrong size",
            actorId: "cashier-1",
            correlationId: "corr-return-1",
        },
    );
    assert.equal(record.refundSubtotal, 150_000);
    assert.equal(record.vatRefund, 15_000);
    assert.equal(record.refundTotal, 165_000);
    assert.equal(
        s.inventory.getBalance(TENANT_A, warehouse.id, "SKU-TEE").onHand,
        9,
        "one unit is back in stock",
    );
    assert.ok(journalEntryId);
    const reversal = s.accounting.getEntry(TENANT_A, journalEntryId!);
    assert.equal(reversal.referenceType, "pos-return");
    assert.equal(reversal.totalDebit, 165_000);
    assert.equal(reversal.totalCredit, 165_000);
    assert.equal(
        s.accounting.getLedger(TENANT_A, "511").closingBalance,
        150_000,
        "revenue keeps only the kept unit",
    );
    assert.equal(
        s.crm.getCustomer(TENANT_A, customer.id).loyaltyPoints,
        17,
        "33 earned - 16 clawed back",
    );
    assert.equal(
        s.pos.getOrder(TENANT_A, order.id).status,
        "partially-returned",
    );
    const returnAudit = flowAudit(s.audit, TENANT_A, "corr-return-1").map(
        (event) => event.action,
    );
    assert.ok(returnAudit.includes("pos.order-returned"));
    assert.ok(returnAudit.includes("accounting.journal-posted"));

    // Returning more than was sold is rejected.
    await assert.rejects(
        () =>
            s.checkout.processReturn(TENANT_A, {
                orderId: order.id,
                lines: [{ sku: "SKU-TEE", quantity: 2 }],
                reason: "Too many",
                actorId: "cashier-1",
            }),
        /Returned quantity exceeds/,
    );

    // Shift reconciliation sees the cash sale minus the cash refund.
    const closed = s.pos.closeShift(
        TENANT_A,
        shift.id,
        { closingCash: 665_000 },
        { correlationId: "corr-close" },
    );
    assert.equal(closed.expectedCash, 665_000);
});

test("an anonymous walk-in sale works and earns no loyalty points", async () => {
    const s = makeStack();
    const warehouse = s.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main warehouse",
    });
    s.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 5,
    });
    const shift = s.pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 0,
    });
    const { order } = await s.checkout.checkout(TENANT_A, {
        shiftId: shift.id,
        warehouseId: warehouse.id,
        lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 200_000 }],
        paymentMethod: "card",
        actorId: "cashier-1",
        correlationId: "corr-walk-in",
    });
    const walkIn = s.crm.getCustomer(TENANT_A, order.customerId);
    assert.equal(walkIn.isWalkIn, true);
    assert.equal(walkIn.loyaltyPoints, 0);
    assert.equal(s.crm.getPurchaseHistory(TENANT_A, walkIn.id).total, 1);
    const entry = s.accounting.listEntries(TENANT_A, { referenceId: order.id })
        .items[0];
    assert.equal(
        entry?.lines.find((line) => line.accountCode === "112")?.debit,
        220_000,
        "card sales debit the bank account",
    );
});

test("the whole flow is tenant-isolated at every module boundary", async () => {
    const s = makeStack();
    const warehouse = s.inventory.createWarehouse(TENANT_A, {
        code: "MAIN",
        name: "Main warehouse",
    });
    s.inventory.receiveStock(TENANT_A, {
        warehouseId: warehouse.id,
        sku: "SKU-TEE",
        quantity: 5,
    });
    const customer = s.crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Tenant A customer",
    });
    const shift = s.pos.openShift(TENANT_A, {
        cashierId: "cashier-1",
        openingCash: 0,
    });
    const { order, journalEntryId } = await s.checkout.checkout(TENANT_A, {
        shiftId: shift.id,
        warehouseId: warehouse.id,
        customerId: customer.id,
        lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 100_000 }],
        paymentMethod: "cash",
        actorId: "cashier-1",
        correlationId: "corr-tenant-a",
    });

    assert.equal(s.inventory.listMovements(TENANT_B).total, 0);
    assert.throws(
        () => s.crm.getCustomer(TENANT_B, customer.id),
        /Customer not found/,
    );
    assert.throws(
        () => s.accounting.getEntry(TENANT_B, journalEntryId!),
        /Journal entry not found/,
    );
    assert.throws(() => s.pos.getOrder(TENANT_B, order.id), /Order not found/);
    assert.equal(s.audit.query(TENANT_B, {}).total, 0);
    await assert.rejects(
        () =>
            s.checkout.checkout(TENANT_B, {
                shiftId: shift.id,
                warehouseId: warehouse.id,
                lines: [{ sku: "SKU-TEE", quantity: 1, unitPrice: 100_000 }],
                paymentMethod: "cash",
                actorId: "cashier-9",
            }),
        /Shift not found/,
        "tenant B cannot check out against tenant A's shift",
    );
});
