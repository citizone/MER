import assert from "node:assert/strict";
import test from "node:test";
import {
    createErrorEnvelope,
    isValidIdempotencyKey,
    paginate,
    parsePageQuery,
    requireIdempotencyKey,
    resolveRequestId,
} from "../../packages/backend-platform/src/api-standard";

test("error envelope always carries code, message and requestId", () => {
    const envelope = createErrorEnvelope(
        "VALIDATION_FAILED",
        "SKU is required",
        "req-12345678",
    );
    assert.deepEqual(envelope, {
        error: {
            code: "VALIDATION_FAILED",
            message: "SKU is required",
            requestId: "req-12345678",
        },
    });
});

test("request id echoes a safe header value and regenerates an unsafe one", () => {
    assert.equal(resolveRequestId("order-2026-0001"), "order-2026-0001");
    const generated = resolveRequestId("bad id with spaces");
    assert.match(generated, /^[0-9a-f-]{36}$/);
    assert.notEqual(resolveRequestId(undefined), resolveRequestId(undefined));
});

test("pagination defaults to page 1 x 50 and clamps pageSize to 200", () => {
    assert.deepEqual(parsePageQuery({}), { page: 1, pageSize: 50 });
    assert.deepEqual(parsePageQuery({ page: "3", pageSize: "5000" }), {
        page: 3,
        pageSize: 200,
    });
    assert.deepEqual(parsePageQuery({ page: "-2", pageSize: "x" }), {
        page: 1,
        pageSize: 50,
    });
    const result = paginate(["a", "b"], 120, { page: 2, pageSize: 50 });
    assert.equal(result.totalPages, 3);
    assert.equal(result.total, 120);
});

test("idempotency keys must be 16-128 safe characters", () => {
    assert.equal(isValidIdempotencyKey("checkout-7f3a-0001"), true);
    assert.equal(isValidIdempotencyKey("short"), false);
    assert.equal(
        requireIdempotencyKey("checkout-7f3a-0001"),
        "checkout-7f3a-0001",
    );
    assert.throws(() => requireIdempotencyKey(undefined), RangeError);
});
