import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { DeliveryCodService } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod.service";
import { InMemoryDeliveryCodStore } from "../../packages/backend-modules/src/groups/industry/modules/delivery-cod/application/delivery-cod-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const ORDER_ID = "33333333-3333-4333-8333-333333333333";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
        audit,
        outbox,
        accounting,
    });
    const log = new DeliveryCodService(new InMemoryDeliveryCodStore(), {
        audit,
        outbox,
        hrm,
    });
    return { audit, outbox, accounting, hrm, log };
}

function makeShipper(stack: ReturnType<typeof makeStack>) {
    return stack.hrm.createEmployee(TENANT_A, {
        code: "SHIP-01",
        fullName: "Shipper One",
    });
}

function makeCodDelivery(
    stack: ReturnType<typeof makeStack>,
    shipperId: string,
    codAmount = 1_000_000,
) {
    return stack.log.createDelivery(TENANT_A, {
        sourceType: "b2b-order",
        sourceId: ORDER_ID,
        address: "123 Le Loi, Q1",
        shippingFee: 30_000,
        codAmount,
        shipperId,
    });
}

function driveToDelivered(
    stack: ReturnType<typeof makeStack>,
    deliveryId: string,
) {
    stack.log.markPicked(TENANT_A, deliveryId);
    stack.log.markDispatched(TENANT_A, deliveryId);
    return stack.log.markDelivered(TENANT_A, deliveryId, {
        receiverName: "Nguyen Thi B",
    });
}

test("lifecycle: created -> picked -> in-transit -> delivered with proof and COD collection", () => {
    const s = makeStack();
    const shipper = makeShipper(s);
    const delivery = makeCodDelivery(s, shipper.id);
    assert.equal(delivery.number, "DL-0001");
    assert.equal(delivery.status, "created");
    assert.equal(delivery.codStatus, "pending");
    // Out-of-order transitions are rejected.
    throwsCode(
        () => s.log.markDelivered(TENANT_A, delivery.id, { receiverName: "X" }),
        "DELIVERY_NOT_DELIVERABLE",
    );
    throwsCode(
        () => s.log.markDispatched(TENANT_A, delivery.id),
        "DELIVERY_NOT_DISPATCHABLE",
    );
    const delivered = driveToDelivered(s, delivery.id);
    assert.equal(delivered.status, "delivered");
    assert.equal(delivered.proof?.receiverName, "Nguyen Thi B");
    assert.equal(delivered.codStatus, "collected");
    assert.equal(
        s.outbox.list(TENANT_A, { type: "log.delivery-completed" }).length,
        1,
    );
    assert.equal(
        s.outbox.list(TENANT_A, { type: "log.cod-collected" }).length,
        1,
    );
    // Delivering twice changes nothing and emits nothing twice.
    const again = s.log.markDelivered(TENANT_A, delivery.id, {
        receiverName: "Someone Else",
    });
    assert.equal(again.proof?.receiverName, "Nguyen Thi B");
    assert.equal(
        s.outbox.list(TENANT_A, { type: "log.delivery-completed" }).length,
        1,
    );
});

test("COD reconciliation: summary tracks collected vs remitted, remittance settles exactly", () => {
    const s = makeStack();
    const shipper = makeShipper(s);
    const first = driveToDelivered(
        s,
        makeCodDelivery(s, shipper.id, 1_000_000).id,
    );
    const second = driveToDelivered(
        s,
        makeCodDelivery(s, shipper.id, 500_000).id,
    );
    let summary = s.log.getCodSummary(TENANT_A, { shipperId: shipper.id });
    assert.equal(summary.collected, 1_500_000);
    assert.equal(summary.remitted, 0);
    assert.equal(summary.outstanding, 1_500_000);
    // Remitting an uncollected delivery is refused.
    const pending = makeCodDelivery(s, shipper.id, 200_000);
    throwsCode(
        () =>
            s.log.createRemittance(TENANT_A, {
                shipperId: shipper.id,
                deliveryIds: [pending.id],
                remittedAmount: 200_000,
            }),
        "COD_NOT_COLLECTED",
    );
    const remittance = s.log.createRemittance(TENANT_A, {
        shipperId: shipper.id,
        deliveryIds: [first.id, second.id],
        remittedAmount: 1_500_000,
    });
    assert.equal(remittance.expectedAmount, 1_500_000);
    assert.equal(remittance.difference, 0);
    summary = s.log.getCodSummary(TENANT_A, { shipperId: shipper.id });
    assert.equal(summary.remitted, 1_500_000);
    assert.equal(summary.outstanding, 0);
    assert.equal(s.log.getDelivery(TENANT_A, first.id).codStatus, "remitted");
    // A short remittance records the difference for follow-up.
    const third = driveToDelivered(
        s,
        makeCodDelivery(s, shipper.id, 300_000).id,
    );
    const short = s.log.createRemittance(TENANT_A, {
        shipperId: shipper.id,
        deliveryIds: [third.id],
        remittedAmount: 250_000,
    });
    assert.equal(short.difference, -50_000);
});

test("failed deliveries can be returned; partner shippers reconcile by name", () => {
    const s = makeStack();
    const delivery = s.log.createDelivery(TENANT_A, {
        sourceType: "omni-order",
        sourceId: ORDER_ID,
        address: "456 Nguyen Hue",
        codAmount: 700_000,
        shipperName: "GHN",
    });
    s.log.markPicked(TENANT_A, delivery.id);
    const failed = s.log.markFailed(TENANT_A, delivery.id, {
        reason: "Customer unreachable",
    });
    assert.equal(failed.status, "failed");
    const returned = s.log.markReturned(TENANT_A, delivery.id);
    assert.equal(returned.status, "returned");
    assert.equal(returned.codStatus, "pending");

    const byPartner = s.log.createDelivery(TENANT_A, {
        sourceType: "pos-order",
        sourceId: ORDER_ID,
        address: "789 Hai Ba Trung",
        codAmount: 400_000,
        shipperName: "GHN",
    });
    s.log.markPicked(TENANT_A, byPartner.id);
    s.log.markDispatched(TENANT_A, byPartner.id);
    s.log.markDelivered(TENANT_A, byPartner.id, { receiverName: "Tran Van C" });
    const summary = s.log.getCodSummary(TENANT_A, { shipperName: "GHN" });
    assert.equal(summary.collected, 400_000);
    assert.equal(summary.outstanding, 400_000);
});

test("cross-tenant isolation for deliveries and remittances", () => {
    const s = makeStack();
    const shipper = makeShipper(s);
    const delivery = driveToDelivered(s, makeCodDelivery(s, shipper.id).id);
    s.log.createRemittance(TENANT_A, {
        shipperId: shipper.id,
        deliveryIds: [delivery.id],
        remittedAmount: 1_000_000,
    });
    assert.equal(s.log.listDeliveries(TENANT_B).total, 0);
    assert.equal(s.log.listRemittances(TENANT_B).total, 0);
    throwsCode(
        () => s.log.getDelivery(TENANT_B, delivery.id),
        "DELIVERY_NOT_FOUND",
    );
    const empty = s.log.getCodSummary(TENANT_B, { shipperId: shipper.id });
    assert.equal(empty.collected, 0);
    assert.equal(empty.outstanding, 0);
});
