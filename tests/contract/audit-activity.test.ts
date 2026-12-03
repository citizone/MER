import assert from "node:assert/strict";
import test from "node:test";
import {
    InMemoryAlertSink,
    isSensitiveAction,
} from "../../packages/backend-platform/src/audit/audit-event";
import {
    AuditStore,
    verifyAuditChain,
} from "../../packages/backend-platform/src/audit/audit-store";
import { diffObjects } from "../../packages/backend-platform/src/audit/diff";
import {
    GetUserTimeline,
    QueryAuditLogs,
} from "../../packages/backend-modules/src/groups/system/modules/audit-activity/application/query-audit-log";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function append(store: AuditStore, overrides: Record<string, unknown> = {}) {
    return store.append({
        tenantId: TENANT_A,
        actorId: "user-1",
        action: "record.updated",
        objectType: "order",
        objectId: "order-1",
        ...overrides,
    } as Parameters<AuditStore["append"]>[0]);
}

test("diff reports only changed fields and redacts sensitive values", () => {
    const changes = diffObjects(
        {
            name: "Old name",
            price: 100,
            password: "secret-one",
            note: "paid with card 4242424242424242",
        },
        {
            name: "New name",
            price: 100,
            password: "secret-two",
            note: "paid with card 4242424242424242",
        },
    );
    assert.deepEqual(
        changes.map((change) => change.field),
        ["name", "password"],
    );
    const name = changes.find((change) => change.field === "name")!;
    assert.equal(name.from, "Old name");
    assert.equal(name.to, "New name");
    const password = changes.find((change) => change.field === "password")!;
    assert.equal(password.from, "[REDACTED]");
    assert.equal(password.to, "[REDACTED]");
    const added = diffObjects({ a: 1 }, { a: 1, b: "x" });
    assert.deepEqual(added, [{ field: "b", from: undefined, to: "x" }]);
});

test("hash chain verifies intact and fails when an event is tampered with", () => {
    const store = new AuditStore();
    append(store, { timestamp: 1000, action: "order.created" });
    append(store, { timestamp: 2000, action: "order.updated" });
    append(store, { timestamp: 3000, action: "order.paid" });
    assert.equal(store.verifyChain(TENANT_A), true);

    const chainOrder = new GetUserTimeline(store).execute(TENANT_A, "user-1", {
        pageSize: 50,
    }).items;
    assert.equal(verifyAuditChain(chainOrder), true);
    const tampered = chainOrder.map((event, index) =>
        index === 1 ? { ...event, action: "order.refunded" } : event,
    );
    assert.equal(verifyAuditChain(tampered), false);
    assert.equal(
        store.verifyChain(TENANT_A),
        true,
        "the stored chain is untouched by tampering with copies",
    );
});

test("the store is append-only: no update or delete operations exist", () => {
    const store = new AuditStore();
    append(store);
    const asRecord = store as unknown as Record<string, unknown>;
    assert.equal(asRecord["delete"], undefined);
    assert.equal(asRecord["remove"], undefined);
    assert.equal(asRecord["update"], undefined);
    assert.equal(asRecord["deleteEvent"], undefined);
    assert.equal(store.count(TENANT_A), 1);
});

test("behaviour timeline returns one user's events in time order", () => {
    const store = new AuditStore();
    append(store, { timestamp: 3000, action: "c.third" });
    append(store, { timestamp: 1000, action: "a.first" });
    append(store, { timestamp: 2000, action: "b.second" });
    append(store, { timestamp: 1500, actorId: "user-2", action: "other.user" });
    const timeline = new GetUserTimeline(store).execute(TENANT_A, "user-1");
    assert.deepEqual(
        timeline.items.map((event) => event.action),
        ["a.first", "b.second", "c.third"],
    );
    assert.equal(timeline.total, 3);
});

test("queries filter, paginate and never leak across tenants", () => {
    const store = new AuditStore();
    for (let i = 0; i < 5; i += 1)
        append(store, {
            action: "order.created",
            objectId: `order-${i}`,
            timestamp: 1000 + i,
        });
    for (let i = 0; i < 2; i += 1)
        append(store, { action: "order.cancelled", timestamp: 2000 + i });
    const page = new QueryAuditLogs(store).execute(
        TENANT_A,
        { action: "order.created" },
        { page: 1, pageSize: 2 },
    );
    assert.equal(page.total, 5);
    assert.equal(page.items.length, 2);
    assert.equal(page.totalPages, 3);
    assert.equal(new QueryAuditLogs(store).execute(TENANT_B, {}).total, 0);
    assert.equal(
        new GetUserTimeline(store).execute(TENANT_B, "user-1").total,
        0,
    );
});

test("sensitive actions raise alerts through the sink", () => {
    const sink = new InMemoryAlertSink();
    const store = new AuditStore(sink);
    append(store, { action: "data.export" });
    append(store, { action: "record.updated" });
    append(store, { action: "permission.change" });
    assert.equal(sink.alerts.length, 2);
    assert.deepEqual(
        sink.alerts.map((alert) => alert.action),
        ["data.export", "permission.change"],
    );
    assert.equal(isSensitiveAction("auth.login_failed"), true);
    assert.equal(isSensitiveAction("record.delete"), true);
    assert.equal(isSensitiveAction("record.updated"), false);
});

test("retention marks old events cold without deleting them or breaking the chain", () => {
    const store = new AuditStore();
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    store.setRetentionPolicy(TENANT_A, { hotRetentionDays: 30 });
    append(store, { timestamp: now - 40 * day, action: "old.event" });
    append(store, { timestamp: now, action: "fresh.event" });
    assert.equal(store.applyRetention(now), 1);
    assert.equal(
        store.count(TENANT_A),
        2,
        "events are archived, never hard-deleted",
    );
    const cold = store.query(TENANT_A, { tier: "cold" });
    assert.equal(cold.total, 1);
    assert.equal(cold.items[0]?.action, "old.event");
    assert.equal(store.verifyChain(TENANT_A), true);
});
