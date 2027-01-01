import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AutomationApiService } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api.service";
import { InMemoryAutomationApiStore } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	// Deterministic dispatcher: unreachable hosts fail after retries,
	// everything else succeeds — no real network in contract tests.
	const dispatcher = {
		async dispatch(input: { url: string }) {
			return input.url.includes("unreachable")
				? {
						status: "failed" as const,
						attempts: 3,
						statusCode: 503,
						error: "Receiver responded HTTP 503 after 3 attempts",
					}
				: { status: "succeeded" as const, attempts: 1, statusCode: 200 };
		},
	};
	const aut = new AutomationApiService(new InMemoryAutomationApiStore(), {
		audit,
		outbox,
		dispatcher,
	});
	return { audit, outbox, aut };
}

const ORDER_EVENT = {
	eventId: "pos.order-completed:order-1",
	type: "pos.order-completed",
	payload: { orderId: "order-1", total: 2_500_000 },
};

test("api keys: only the hash is stored, wrong or revoked keys are refused", () => {
	const s = makeStack();
	const { apiKey, plainKey } = s.aut.createApiKey(TENANT_A, {
		name: "Storefront sync",
		scopes: ["orders.read"],
		rateLimitPerMinute: 120,
	});
	assert.ok(plainKey.startsWith("mer_live_"));
	assert.notEqual(apiKey.keyHash, plainKey);
	assert.equal(apiKey.keyHash.length, 64);
	assert.ok(!JSON.stringify(apiKey).includes(plainKey.slice(13)));
	assert.equal(apiKey.prefix, plainKey.slice(0, 13));
	const verified = s.aut.verifyApiKey(TENANT_A, plainKey);
	assert.equal(verified.id, apiKey.id);
	assert.ok(verified.lastUsedAt !== undefined);
	throwsCode(
		() => s.aut.verifyApiKey(TENANT_A, "mer_live_deadbeef"),
		"API_KEY_INVALID",
	);
	// A key from tenant A means nothing in tenant B.
	throwsCode(() => s.aut.verifyApiKey(TENANT_B, plainKey), "API_KEY_INVALID");
	s.aut.revokeApiKey(TENANT_A, apiKey.id);
	throwsCode(() => s.aut.verifyApiKey(TENANT_A, plainKey), "API_KEY_INVALID");
	// Revoking twice is a no-op.
	assert.equal(s.aut.revokeApiKey(TENANT_A, apiKey.id).status, "revoked");
	assert.equal(s.aut.listApiKeys(TENANT_B).total, 0);
});

test("webhooks: signed delivery succeeds, unreachable fails with retries", async () => {
	const s = makeStack();
	const ok = s.aut.createSubscription(TENANT_A, {
		url: "https://hooks.example.com/mer",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-test",
	});
	assert.notEqual(ok.secretHash, "whsec-test");
	const bad = s.aut.createSubscription(TENANT_A, {
		url: "https://unreachable.example.com/hook",
		eventTypes: ["*"],
		secret: "whsec-test",
	});
	throwsCode(
		() =>
			s.aut.createSubscription(TENANT_A, {
				url: "https://hooks.example.com/x",
				eventTypes: ["not-a-real-event"],
				secret: "whsec-test",
			}),
		"UNKNOWN_EVENT_TYPE",
	);
	const { deliveries } = await s.aut.handleEventAsync(TENANT_A, ORDER_EVENT);
	assert.equal(deliveries.length, 2);
	const okDelivery = deliveries.find((d) => d.subscriptionId === ok.id);
	assert.equal(okDelivery?.status, "succeeded");
	assert.equal(okDelivery?.attempts, 1);
	assert.equal(okDelivery?.statusCode, 200);
	const badDelivery = deliveries.find((d) => d.subscriptionId === bad.id);
	assert.equal(badDelivery?.status, "failed");
	assert.equal(badDelivery?.attempts, 3);
	// Only the successful delivery emits aut.webhook-delivered.
	assert.equal(
		s.outbox.list(TENANT_A, { type: "aut.webhook-delivered" }).length,
		1,
	);
	// Redelivering the same event produces no second delivery record.
	const replay = s.aut.handleEvent(TENANT_A, ORDER_EVENT);
	assert.equal(replay.deliveries.length, 0);
	assert.equal(s.aut.listDeliveries(TENANT_A).total, 2);
	// Paused subscriptions are skipped entirely.
	s.aut.pauseSubscription(TENANT_A, ok.id);
	const afterPause = await s.aut.handleEventAsync(TENANT_A, {
		...ORDER_EVENT,
		eventId: "pos.order-completed:order-2",
	});
	assert.equal(afterPause.deliveries.length, 1);
	assert.equal(s.aut.listDeliveries(TENANT_B).total, 0);
});

test("rules: condition gates execution, executions are idempotent per event", () => {
	const s = makeStack();
	const rule = s.aut.createRule(TENANT_A, {
		name: "Log big orders",
		triggerEventType: "pos.order-completed",
		condition: { field: "total", operator: "gte", value: 1_000_000 },
		action: { type: "action-log", message: "Big order {orderId}" },
	});
	const { executions } = s.aut.handleEvent(TENANT_A, ORDER_EVENT);
	assert.equal(executions.length, 1);
	assert.equal(executions[0]?.status, "succeeded");
	assert.equal(executions[0]?.actionType, "action-log");
	assert.equal(
		s.outbox.list(TENANT_A, { type: "aut.rule-executed" }).length,
		1,
	);
	// Same event again: the original execution is returned, no duplicate.
	const replay = s.aut.handleEvent(TENANT_A, ORDER_EVENT);
	assert.equal(replay.executions[0]?.id, executions[0]?.id);
	assert.equal(s.aut.listExecutions(TENANT_A).total, 1);
	// A small order fails the condition and is recorded as skipped.
	const small = s.aut.handleEvent(TENANT_A, {
		eventId: "pos.order-completed:order-small",
		type: "pos.order-completed",
		payload: { orderId: "order-small", total: 50_000 },
	});
	assert.equal(small.executions[0]?.status, "skipped");
	assert.equal(s.aut.listExecutions(TENANT_A, { ruleId: rule.id }).total, 2);
	assert.equal(s.aut.listRules(TENANT_B).total, 0);
});

test("outbox fan-out: registerOutboxHandlers delivers appended events", async () => {
	const s = makeStack();
	s.aut.createSubscription(TENANT_A, {
		url: "https://hooks.example.com/mer",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-test",
	});
	s.aut.registerOutboxHandlers(s.outbox);
	s.outbox.append({
		eventId: "pos.order-completed:order-77",
		type: "pos.order-completed",
		tenantId: TENANT_A,
		correlationId: "corr-1",
		payload: {
			orderId: "order-77",
			shiftId: "shift-1",
			customerId: "cust-1",
			warehouseId: "wh-1",
			subtotal: 900_000,
			discountTotal: 0,
			vatRate: 0.1,
			vatAmount: 90_000,
			total: 990_000,
			paymentMethod: "qr",
			lineCount: 1,
		},
	});
	const result = await s.outbox.dispatchPending();
	assert.equal(result.failed, 0);
	assert.ok(result.dispatched >= 1);
	await s.aut.settleDeliveries();
	const deliveries = s.aut.listDeliveries(TENANT_A);
	assert.equal(deliveries.total, 1);
	assert.equal(deliveries.items[0]?.eventType, "pos.order-completed");
	assert.equal(deliveries.items[0]?.status, "succeeded");
});

test("webhooks: updateSubscription re-points URL in place, keeps secret hash", () => {
	const s = makeStack();
	const legacy = s.aut.createSubscription(TENANT_A, {
		url: "https://example.vn/seed-ext-webhook",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-legacy",
	});
	const updated = s.aut.updateSubscription(TENANT_A, legacy.id, {
		url: "https://api.mercms.shop/api/v1/health",
	});
	assert.equal(updated.id, legacy.id);
	assert.equal(updated.url, "https://api.mercms.shop/api/v1/health");
	assert.equal(updated.secretHash, legacy.secretHash);
	assert.deepEqual(updated.eventTypes, ["pos.order-completed"]);
	throwsCode(
		() => s.aut.updateSubscription(TENANT_A, legacy.id, { url: "ftp://x.vn" }),
		"WEBHOOK_URL_INVALID",
	);
	throwsCode(
		() =>
			s.aut.updateSubscription(TENANT_A, legacy.id, {
				eventTypes: ["khong-ton-tai"],
			}),
		"UNKNOWN_EVENT_TYPE",
	);
	throwsCode(
		() =>
			s.aut.updateSubscription(TENANT_B, legacy.id, {
				url: "https://api.mercms.shop/api/v1/health",
			}),
		"SUBSCRIPTION_NOT_FOUND",
	);
});
