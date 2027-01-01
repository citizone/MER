/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/automation.js");

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/automation.js");
});

test("automation client: api key create/verify/list/revoke mapping", async () => {
	const created: any = await lib.createApiKey(owner.tenantId, {
		name: "Storefront sync",
		scopes: ["orders.read"],
		rateLimitPerMinute: 120,
	});
	// Creation response wraps { apiKey, plainKey }; plain key shown once.
	const plainKey = created.plainKey ?? created.apiKey?.plainKey;
	const keyRow = created.apiKey ?? created;
	assert.ok(String(plainKey).startsWith("mer_live_"), JSON.stringify(created));
	assert.equal(keyRow.name, "Storefront sync");

	const verified: any = await lib.verifyApiKey(owner.tenantId, plainKey);
	assert.equal(verified.id, keyRow.id);
	await assert.rejects(
		lib.verifyApiKey(owner.tenantId, "mer_live_deadbeef"),
		(error: any) => error.code === "API_KEY_INVALID",
	);

	const list = await lib.listApiKeys(owner.tenantId, 1, 10);
	assert.equal(list.total, 1);
	assert.ok(!JSON.stringify(list).includes(plainKey));

	const revoked = await lib.revokeApiKey(owner.tenantId, keyRow.id);
	assert.equal(revoked.status, "revoked");
	await assert.rejects(lib.verifyApiKey(owner.tenantId, plainKey));
});

test("automation client: webhook/rule lifecycle + real delivery ledger", async () => {
	// Real signed HTTP dispatch: hooks.example.com is not a receiver,
	// so delivery fails honestly instead of simulating success.
	const hook = await lib.createWebhook(owner.tenantId, {
		url: "https://hooks.example.com/mer",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-fe-1",
	});
	assert.equal(hook.status, "active");
	assert.ok(!JSON.stringify(hook).includes("whsec-fe-1"));
	assert.equal((await lib.getWebhook(owner.tenantId, hook.id)).id, hook.id);
	assert.equal((await lib.listWebhooks(owner.tenantId)).total, 1);

	const rule = await lib.createRule(owner.tenantId, {
		name: "Log big orders",
		triggerEventType: "pos.order-completed",
		condition: { field: "total", operator: "gte", value: 1_000_000 },
		action: { type: "action-log", message: "Big order {orderId}" },
	});
	assert.equal((await lib.getRule(owner.tenantId, rule.id)).name, "Log big orders");
	assert.equal((await lib.listRules(owner.tenantId)).total, 1);

	const handled: any = await lib.handleEvent(owner.tenantId, {
		eventId: "pos.order-completed:fe-1",
		type: "pos.order-completed",
		payload: { orderId: "fe-1", total: 2_500_000 },
	});
	assert.equal(handled.deliveries.length, 1);
	assert.equal(handled.deliveries[0].status, "failed");
	assert.ok(handled.deliveries[0].error);
	assert.equal(handled.executions[0].status, "succeeded");
	const replay: any = await lib.handleEvent(owner.tenantId, {
		eventId: "pos.order-completed:fe-1",
		type: "pos.order-completed",
		payload: { orderId: "fe-1", total: 2_500_000 },
	});
	assert.equal(replay.deliveries.length, 0, "idempotent replay");

	assert.equal((await lib.listWebhookDeliveries(owner.tenantId)).total, 1);
	assert.equal((await lib.listExecutions(owner.tenantId)).total, 1);

	assert.equal((await lib.setWebhookPaused(owner.tenantId, hook.id, true)).status, "paused");
	assert.equal((await lib.setWebhookPaused(owner.tenantId, hook.id, false)).status, "active");
	assert.equal((await lib.setRulePaused(owner.tenantId, rule.id, true)).status, "paused");
	assert.equal((await lib.setRulePaused(owner.tenantId, rule.id, false)).status, "active");

	// Update (rotate secret), test delivery, redeliver, delete.
	const updated = await lib.updateWebhook(owner.tenantId, hook.id, {
		secret: "whsec-fe-rotated",
	});
	assert.equal(updated.secretConfigured, true);
	assert.ok(!JSON.stringify(updated).includes("whsec-fe-rotated"));
	const testDelivery = await lib.sendTestWebhook(owner.tenantId, hook.id);
	assert.equal(testDelivery.eventType, "webhook.test");
	assert.equal(testDelivery.status, "failed");
	const redelivered = await lib.redeliverWebhookDelivery(
		owner.tenantId,
		testDelivery.id,
	);
	assert.equal(redelivered.id, testDelivery.id);
	const deleted = await lib.deleteWebhook(owner.tenantId, hook.id);
	assert.equal(deleted.id, hook.id);
	assert.equal((await lib.listWebhooks(owner.tenantId)).total, 0);
});

test("automation client: error mapping", async () => {
	await assert.rejects(
		lib.createWebhook(owner.tenantId, {
			url: "https://hooks.example.com/x",
			eventTypes: ["not-a-real-event"],
			secret: "whsec-fe-2",
		}),
		(error: any) => error.code === "UNKNOWN_EVENT_TYPE",
	);
	await assert.rejects(
		lib.getRule(owner.tenantId, randomUUID()),
		(error: any) => error.status === 404,
	);
	await assert.rejects(
		lib.createApiKey(owner.tenantId, { name: "" }),
		(error: any) => error.status >= 400 && typeof error.code === "string",
	);
});
