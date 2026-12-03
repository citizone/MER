import assert from "node:assert/strict";
import test from "node:test";
import {
    MetricsRegistry,
    TraceStore,
    createCorrelationId,
    createOutboxEnvelope,
    createStructuredLogger,
    traceStep,
} from "../../packages/backend-platform/src/index";
import { GetTrace } from "../../packages/backend-modules/src/groups/system/modules/architecture-operations/application/get-trace";
import { runTracedJob } from "../../apps/worker/src/traced-job";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

test("one transaction leaves api, outbox and worker steps under a single correlation id", async () => {
    const store = new TraceStore();
    const correlationId = createCorrelationId();
    await traceStep(
        store,
        TENANT_A,
        correlationId,
        "POST /orgs/:orgId/orders",
        "api",
        async () => ({ orderId: "o-1" }),
    );
    const envelope = createOutboxEnvelope({
        correlationId,
        tenantId: TENANT_A,
        type: "order.created",
        payload: { orderId: "o-1" },
    });
    await traceStep(
        store,
        envelope.tenantId,
        envelope.correlationId,
        "outbox.publish order.created",
        "outbox",
        async () => undefined,
    );
    await runTracedJob(
        store,
        envelope,
        "worker.process order.created",
        async () => undefined,
    );

    const trace = new GetTrace(store).execute(TENANT_A, correlationId);
    assert.deepEqual(
        trace.steps.map((step) => step.stage),
        ["api", "outbox", "worker"],
    );
    assert.ok(
        trace.steps.every(
            (step) =>
                typeof step.durationMs === "number" && step.durationMs >= 0,
        ),
    );
    assert.equal(trace.lastError, undefined);
});

test("a failing worker job is recorded with its step and classified error", async () => {
    const store = new TraceStore();
    const correlationId = createCorrelationId();
    await traceStep(
        store,
        TENANT_A,
        correlationId,
        "POST /orgs/:orgId/orders",
        "api",
        async () => undefined,
    );
    const envelope = createOutboxEnvelope({
        correlationId,
        tenantId: TENANT_A,
        type: "order.created",
        payload: {},
    });
    await assert.rejects(
        runTracedJob(
            store,
            envelope,
            "worker.process order.created",
            async () => {
                throw new Error("connect ECONNREFUSED 127.0.0.1:6379");
            },
        ),
        /ECONNREFUSED/,
    );
    const trace = new GetTrace(store).execute(TENANT_A, correlationId);
    assert.equal(trace.lastError?.step, "worker.process order.created");
    assert.equal(trace.lastError?.category, "connection");
});

test("structured logs never contain tokens or full payment details", () => {
    const lines: string[] = [];
    const logger = createStructuredLogger((line) => lines.push(line), {
        correlationId: "corr-1",
        tenantId: TENANT_A,
    });
    logger.info("payment authorized", {
        authorization: "Bearer abcdef1234567890token",
        cardNumber: "4242 4242 4242 4242",
        note: "charged card 4242424242424242 via Bearer abcdef1234567890token",
        amount: 150000,
    });
    const output = lines.join("\n");
    assert.ok(
        !output.includes("abcdef1234567890token"),
        "token must be redacted",
    );
    assert.ok(!output.includes("4242"), "card digits must be redacted");
    assert.ok(output.includes("[REDACTED]"));
    assert.ok(output.includes('"amount":150000'));
});

test("a trace is invisible to other tenants", async () => {
    const store = new TraceStore();
    const correlationId = createCorrelationId();
    await traceStep(
        store,
        TENANT_A,
        correlationId,
        "POST /orgs/:orgId/orders",
        "api",
        async () => undefined,
    );
    assert.equal(store.getTrace(TENANT_B, correlationId), undefined);
    assert.throws(
        () => new GetTrace(store).execute(TENANT_B, correlationId),
        /TRACE_NOT_FOUND|No trace found/,
    );
});

test("metrics counters are tenant-labelled and reject sensitive labels", () => {
    const metrics = new MetricsRegistry();
    metrics.increment("api_requests_total", {
        tenantId: TENANT_A,
        route: "orders",
    });
    metrics.increment(
        "api_requests_total",
        { tenantId: TENANT_A, route: "orders" },
        2,
    );
    assert.deepEqual(metrics.snapshot(), [
        {
            name: "api_requests_total",
            labels: { tenantId: TENANT_A, route: "orders" },
            value: 3,
        },
    ]);
    assert.throws(
        () =>
            metrics.increment("api_requests_total", {
                tenantId: TENANT_A,
                accessToken: "x",
            }),
        RangeError,
    );
});
