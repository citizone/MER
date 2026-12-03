import assert from "node:assert/strict";
import test from "node:test";
import {
    DOMAIN_EVENT_TYPES,
    isDomainEventType,
} from "../../packages/backend-platform/src/events/event-registry";
import type { DomainEventEnvelope } from "../../packages/backend-platform/src/events/event-registry";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

test("the registry declares every batch-1 integration event", () => {
    for (const type of [
        "pos.order-completed",
        "pos.payment-recorded",
        "pos.shift-closed",
        "inventory.stock-adjusted",
        "inventory.low-stock",
        "crm.customer-created",
        "crm.customer-merged",
        "accounting.journal-posted",
    ]) {
        assert.ok(
            (DOMAIN_EVENT_TYPES as readonly string[]).includes(type),
            `missing event type ${type}`,
        );
        assert.equal(isDomainEventType(type), true);
    }
    assert.equal(isDomainEventType("pos.unknown"), false);
});

test("append requires tenant and correlation id and stamps the envelope", () => {
    const outbox = new OutboxStore();
    assert.throws(
        () =>
            outbox.append({
                type: "crm.customer-created",
                tenantId: TENANT_A,
                correlationId: "",
                payload: {
                    customerId: "c1",
                    customerType: "individual",
                    name: "A",
                },
            }),
        /correlationId is required/,
    );
    const envelope = outbox.append({
        type: "crm.customer-created",
        tenantId: TENANT_A,
        correlationId: "corr-1",
        actorId: "user-1",
        payload: { customerId: "c1", customerType: "individual", name: "A" },
    });
    assert.equal(envelope.tenantId, TENANT_A);
    assert.equal(envelope.correlationId, "corr-1");
    assert.equal(envelope.type, "crm.customer-created");
    assert.ok(envelope.eventId.length > 0);
    assert.equal(outbox.count(TENANT_A), 1);
});

test("append is idempotent by eventId so publisher retries never duplicate", () => {
    const outbox = new OutboxStore();
    const input = {
        eventId: "evt-fixed-1",
        type: "inventory.low-stock" as const,
        tenantId: TENANT_A,
        correlationId: "corr-1",
        payload: {
            warehouseId: "w1",
            sku: "SKU-1",
            threshold: 5,
            available: 3,
        },
    };
    const first = outbox.append(input);
    const second = outbox.append(input);
    assert.equal(second.eventId, first.eventId);
    assert.equal(outbox.count(TENANT_A), 1);
});

test("dispatch delivers in append order and marks records dispatched", async () => {
    const outbox = new OutboxStore();
    const seen: string[] = [];
    outbox.subscribe("*", (envelope: DomainEventEnvelope) => {
        seen.push(envelope.type);
    });
    outbox.append({
        type: "pos.payment-recorded",
        tenantId: TENANT_A,
        correlationId: "c",
        payload: { orderId: "o1", paymentMethod: "cash", amount: 100 },
    });
    outbox.append({
        type: "pos.order-completed",
        tenantId: TENANT_A,
        correlationId: "c",
        payload: {
            orderId: "o1",
            shiftId: "s1",
            customerId: "cu1",
            warehouseId: "w1",
            subtotal: 90,
            discountTotal: 0,
            vatRate: 0.1,
            vatAmount: 10,
            total: 100,
            paymentMethod: "cash",
            lineCount: 1,
        },
    });
    const result = await outbox.dispatchPending();
    assert.deepEqual(result, { dispatched: 2, failed: 0 });
    assert.deepEqual(seen, ["pos.payment-recorded", "pos.order-completed"]);
    assert.ok(
        outbox.list(TENANT_A).every((record) => record.status === "dispatched"),
    );
});

test("a failing handler marks only its record failed and a later dispatch retries it", async () => {
    const outbox = new OutboxStore();
    let shouldFail = true;
    outbox.subscribe("crm.customer-created", () => {
        if (shouldFail) throw new Error("consumer unavailable");
    });
    outbox.append({
        type: "crm.customer-created",
        tenantId: TENANT_A,
        correlationId: "c",
        payload: { customerId: "c1", customerType: "individual", name: "A" },
    });
    outbox.append({
        type: "crm.customer-merged",
        tenantId: TENANT_A,
        correlationId: "c",
        payload: {
            primaryCustomerId: "c1",
            duplicateCustomerId: "c2",
            movedPurchases: 0,
            movedPoints: 0,
        },
    });
    const first = await outbox.dispatchPending();
    assert.deepEqual(first, { dispatched: 1, failed: 1 });
    const failed = outbox.list(TENANT_A, { status: "failed" });
    assert.equal(failed.length, 1);
    assert.equal(failed[0]?.envelope.type, "crm.customer-created");
    shouldFail = false;
    const second = await outbox.dispatchPending();
    assert.deepEqual(second, { dispatched: 1, failed: 0 });
    assert.equal(outbox.list(TENANT_A, { status: "dispatched" }).length, 2);
});

test("outbox records never leak across tenants", async () => {
    const outbox = new OutboxStore();
    outbox.append({
        type: "pos.shift-closed",
        tenantId: TENANT_A,
        correlationId: "c",
        payload: {
            shiftId: "s1",
            cashierId: "u1",
            openingCash: 0,
            expectedCash: 0,
            closingCash: null,
            orderCount: 0,
            totalSales: 0,
        },
    });
    await outbox.dispatchPending();
    assert.equal(outbox.count(TENANT_B), 0);
    assert.equal(outbox.list(TENANT_B).length, 0);
});
