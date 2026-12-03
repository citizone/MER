import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { ServicesBookingService } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";
import { InMemoryServicesBookingStore } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking-store";
import { FnbKitchenService } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen.service";
import { InMemoryFnbKitchenStore } from "../../packages/backend-modules/src/groups/industry/modules/fnb-kitchen/application/fnb-kitchen-store";
import { ManufacturingQualityService } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/manufacturing-quality.service";
import { InMemoryManufacturingQualityStore } from "../../packages/backend-modules/src/groups/industry/modules/manufacturing-quality/application/manufacturing-quality-store";
import { AssetsMaintenanceService } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/assets-maintenance.service";
import { InMemoryAssetsMaintenanceStore } from "../../packages/backend-modules/src/groups/industry/modules/assets-maintenance/application/assets-maintenance-store";
import { DeliveryCodService } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod.service";
import { InMemoryDeliveryCodStore } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod-store";

const TENANT = "11111111-1111-4111-8111-111111111111";
const TENANT_OTHER = "22222222-2222-4222-8222-222222222222";
const B2B_ORDER_ID = "44444444-4444-4444-8444-444444444444";
const HOUR = 3_600_000;
const T0 = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

/**
 * The full batch-4a stack on one shared audit store and one shared
 * outbox: the five industry verticals plug into the same backbone the
 * earlier batches built — HRM people provide services and deliver
 * orders, POS carries the F&B sale, the inventory ledger feeds both
 * the kitchen and the factory, accounting books the revenue, and CRM
 * remembers the customer across all of it.
 */
function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const inventory = new CatalogInventoryService(
        new InMemoryInventoryStore(),
        { audit, outbox },
    );
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
        audit,
        outbox,
    });
    const pos = new PosSalesService(new InMemoryPosStore(), { audit, outbox });
    const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
        audit,
        outbox,
        accounting,
    });
    const svc = new ServicesBookingService(new InMemoryServicesBookingStore(), {
        audit,
        outbox,
        hrm,
        crm,
        accounting,
    });
    const fnb = new FnbKitchenService(new InMemoryFnbKitchenStore(), {
        audit,
        outbox,
        pos,
        inventory,
        accounting,
        crm,
    });
    const mrp = new ManufacturingQualityService(
        new InMemoryManufacturingQualityStore(),
        { audit, outbox, inventory },
    );
    const ast = new AssetsMaintenanceService(
        new InMemoryAssetsMaintenanceStore(),
        { audit, outbox, hrm },
    );
    const log = new DeliveryCodService(new InMemoryDeliveryCodStore(), {
        audit,
        outbox,
        hrm,
    });
    return {
        audit,
        outbox,
        accounting,
        inventory,
        crm,
        pos,
        hrm,
        svc,
        fnb,
        mrp,
        ast,
        log,
    };
}

test("batch-4a end-to-end: booking -> table order -> production -> asset care -> COD delivery", () => {
    const s = makeStack();

    // ── People and customer master data ──
    const department = s.hrm.createDepartment(TENANT, {
        code: "OPS",
        name: "Operations",
    });
    const provider = s.hrm.createEmployee(TENANT, {
        code: "NV-001",
        fullName: "Provider One",
        departmentId: department.id,
    });
    const shipper = s.hrm.createEmployee(TENANT, {
        code: "NV-002",
        fullName: "Shipper Two",
        departmentId: department.id,
    });
    const customer = s.crm.createCustomer(TENANT, {
        type: "individual",
        name: "Khach Hang A",
    });
    const warehouse = s.inventory.createWarehouse(TENANT, {
        code: "MAIN",
        name: "Main warehouse",
    });

    // ── SVC: a booked hour with the provider, completed for revenue ──
    const offering = s.svc.createOffering(TENANT, {
        name: "Home spa session",
        durationMinutes: 60,
        price: 500_000,
    });
    const booking = s.svc.createBooking(TENANT, {
        serviceId: offering.id,
        employeeId: provider.id,
        customerId: customer.id,
        startsAt: T0,
    });
    // The same provider cannot be in two places at once.
    throwsCode(
        () =>
            s.svc.createBooking(TENANT, {
                serviceId: offering.id,
                employeeId: provider.id,
                startsAt: T0 + HOUR / 2,
            }),
        "BOOKING_CONFLICT",
    );
    s.svc.confirmBooking(TENANT, booking.id);
    const doneBooking = s.svc.completeBooking(TENANT, booking.id, {
        paymentMethod: "cash",
    });
    assert.equal(doneBooking.status, "done");
    const bookingEntries = s.accounting.listEntries(TENANT, {
        referenceId: booking.id,
    });
    assert.equal(bookingEntries.total, 1);
    assert.equal(bookingEntries.items[0]?.totalDebit, 550_000);
    assert.equal(s.crm.getCustomer(TENANT, customer.id).loyaltyPoints, 55);

    // ── Stock the kitchen and the factory from one ledger ──
    s.inventory.receiveStock(TENANT, {
        warehouseId: warehouse.id,
        sku: "FLOUR",
        quantity: 100,
    });
    s.inventory.receiveStock(TENANT, {
        warehouseId: warehouse.id,
        sku: "EGG",
        quantity: 100,
    });

    // ── FNB: a table order whose ticket eats ingredients ──
    const area = s.fnb.createArea(TENANT, { name: "Main hall" });
    const table = s.fnb.createTable(TENANT, {
        areaId: area.id,
        code: "T1",
        seats: 4,
    });
    const shift = s.pos.openShift(TENANT, {
        cashierId: "cashier-1",
        openingCash: 1_000_000,
    });
    s.fnb.upsertRecipe(TENANT, {
        dishSku: "BREAD",
        ingredients: [
            { sku: "FLOUR", quantity: 2 },
            { sku: "EGG", quantity: 1 },
        ],
    });
    const fnbOrder = s.fnb.openOrder(TENANT, {
        tableId: table.id,
        shiftId: shift.id,
        warehouseId: warehouse.id,
        customerId: customer.id,
        lines: [{ sku: "BREAD", quantity: 2, unitPrice: 40_000 }],
        paymentMethod: "cash",
    });
    assert.equal(fnbOrder.total, 88_000);
    const ticket = s.fnb.getTicket(TENANT, fnbOrder.ticketIds[0]!);
    s.fnb.startTicket(TENANT, ticket.id);
    s.fnb.completeTicket(TENANT, ticket.id);
    // 2 breads x (2 flour + 1 egg).
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, "FLOUR").onHand,
        96,
    );
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, "EGG").onHand,
        98,
    );
    assert.equal(s.fnb.closeTable(TENANT, table.id).status, "free");
    // The F&B visit also landed in the customer's history: 88.000 -> +8 points.
    assert.equal(s.crm.getCustomer(TENANT, customer.id).loyaltyPoints, 63);

    // ── MRP: bake cakes from what is left; a failed batch is held ──
    const bom = s.mrp.createBom(TENANT, {
        productSku: "CAKE",
        lines: [{ sku: "FLOUR", quantity: 3 }],
    });
    const mo1 = s.mrp.createOrder(TENANT, {
        bomId: bom.id,
        warehouseId: warehouse.id,
        plannedQuantity: 10,
    });
    s.mrp.startOrder(TENANT, mo1.id);
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, "FLOUR").onHand,
        66,
    );
    s.mrp.recordQc(TENANT, mo1.id, {
        criteria: [{ name: "Weight", result: "pass" }],
    });
    const mo1Done = s.mrp.completeOrder(TENANT, mo1.id, {
        producedQuantity: 9,
    });
    assert.equal(mo1Done.lossQuantity, 1);
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, "CAKE").onHand,
        9,
    );

    const mo2 = s.mrp.createOrder(TENANT, {
        bomId: bom.id,
        warehouseId: warehouse.id,
        plannedQuantity: 5,
    });
    s.mrp.startOrder(TENANT, mo2.id);
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, "FLOUR").onHand,
        51,
    );
    s.mrp.recordQc(TENANT, mo2.id, {
        criteria: [{ name: "Safety", result: "fail" }],
    });
    throwsCode(
        () => s.mrp.completeOrder(TENANT, mo2.id, { producedQuantity: 5 }),
        "QUALITY_HOLD",
    );
    // Held stock never reached the shelf.
    assert.equal(
        s.inventory.getBalance(TENANT, warehouse.id, "CAKE").onHand,
        9,
    );

    // ── AST: the delivery bike depreciates and gets its service ──
    const bike = s.ast.createAsset(TENANT, {
        code: "BIKE-01",
        name: "Delivery motorbike",
        category: "vehicle",
        purchasedAt: Date.UTC(2026, 0, 15),
        purchasePrice: 36_000_000,
        depreciationMonths: 36,
        departmentId: department.id,
    });
    const snapshot = s.ast.getDepreciation(
        TENANT,
        bike.id,
        Date.UTC(2026, 3, 15),
    );
    assert.equal(snapshot.elapsedMonths, 3);
    assert.equal(snapshot.bookValue, 33_000_000);
    const schedule = s.ast.createSchedule(TENANT, {
        assetId: bike.id,
        intervalMonths: 3,
    });
    const due = s.ast.checkMaintenanceDue(TENANT, {
        at: Date.UTC(2026, 3, 15),
    });
    assert.equal(due.length, 1);
    const work = s.ast.createTicket(TENANT, {
        assetId: bike.id,
        scheduleId: schedule.id,
        title: "Quarterly service",
        assigneeId: provider.id,
    });
    s.ast.startTicket(TENANT, work.id);
    const workDone = s.ast.completeTicket(TENANT, work.id, { cost: 450_000 });
    assert.equal(workDone.status, "done");
    assert.equal(workDone.cost, 450_000);

    // ── LOG: the B2B order goes out and its COD comes back clean ──
    const delivery = s.log.createDelivery(TENANT, {
        sourceType: "b2b-order",
        sourceId: B2B_ORDER_ID,
        address: "123 Le Loi, Quan 1",
        shippingFee: 30_000,
        codAmount: 2_640_000,
        shipperId: shipper.id,
    });
    s.log.markPicked(TENANT, delivery.id);
    s.log.markDispatched(TENANT, delivery.id);
    const delivered = s.log.markDelivered(TENANT, delivery.id, {
        receiverName: "Nguyen Thi B",
        note: "Left at reception",
    });
    assert.equal(delivered.status, "delivered");
    assert.equal(delivered.codStatus, "collected");
    let summary = s.log.getCodSummary(TENANT, { shipperId: shipper.id });
    assert.equal(summary.collected, 2_640_000);
    assert.equal(summary.outstanding, 2_640_000);
    const remittance = s.log.createRemittance(TENANT, {
        shipperId: shipper.id,
        deliveryIds: [delivery.id],
        remittedAmount: 2_640_000,
    });
    assert.equal(remittance.difference, 0);
    summary = s.log.getCodSummary(TENANT, { shipperId: shipper.id });
    assert.equal(summary.outstanding, 0);

    // ── Cross-cutting: balanced books, one event per module, isolation ──
    const trial = s.accounting.getTrialBalance(TENANT);
    assert.equal(trial.totalDebit, trial.totalCredit);
    assert.ok(trial.totalDebit > 0);
    for (const type of [
        "svc.booking-completed",
        "fnb.ticket-completed",
        "mrp.production-completed",
        "ast.maintenance-due",
        "log.delivery-completed",
        "log.cod-collected",
    ] as const) {
        assert.equal(s.outbox.list(TENANT, { type }).length, 1, type);
    }
    assert.equal(s.svc.listBookings(TENANT_OTHER).total, 0);
    assert.equal(s.fnb.listTickets(TENANT_OTHER).total, 0);
    assert.equal(s.mrp.listOrders(TENANT_OTHER).total, 0);
    assert.equal(s.ast.listAssets(TENANT_OTHER).total, 0);
    assert.equal(s.log.listDeliveries(TENANT_OTHER).total, 0);
});
