import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let biz: TestActor;
const base = (a: TestActor) => `/orgs/${a.tenantId}/automation`;
const req = (a: TestActor, method: string, path: string, body?: unknown) =>
	api.request(method, `${base(a)}${path}`, { token: a.token, body });

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	staff = await api.createActor(owner.tenantId, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	biz = await api.createActor(api.newTenant(), "owner");
});

test("route matrix: every automation-api route", async () => {
	const routes = await runRouteMatrix(api, "automation-api", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 29);
});

test("api keys: hash-only storage, verify, revoke idempotent, validation", async () => {
	const created = await req(biz, "POST", "/api-keys", {
		name: "Storefront sync",
		scopes: ["orders.read"],
		rateLimitPerMinute: 120,
		actorId: "spoofed-actor",
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assertEnvelope(created.body, "api key");
	const { apiKey, plainKey } = created.body.data;
	assert.ok(plainKey.startsWith("mer_live_"));
	assert.notEqual(apiKey.keyHash, plainKey);
	assert.equal(apiKey.keyHash.length, 64);
	assert.equal(apiKey.prefix, plainKey.slice(0, 13));

	// Plain key never appears in listings.
	const second = await req(biz, "POST", "/api-keys", { name: "Second key" });
	assert.equal(second.status, 201, JSON.stringify(second.body));
	const list = await req(biz, "GET", "/api-keys?page=1&pageSize=10");
	assert.equal(list.body.data.total, 2);
	assert.ok(!JSON.stringify(list.body).includes(plainKey));
	assert.equal(list.body.data.items[0].id, second.body.data.apiKey.id, "newest first");
	const page2 = await req(biz, "GET", "/api-keys?page=2&pageSize=1");
	assert.equal(page2.body.data.items.length, 1);
	assert.equal(page2.body.data.items[0].id, apiKey.id);

	const verified = await req(biz, "POST", "/api-keys/verify", { apiKey: plainKey });
	assert.equal(verified.status, 201, JSON.stringify(verified.body));
	assert.equal(verified.body.data.id, apiKey.id);
	assert.ok(verified.body.data.lastUsedAt !== undefined);
	const wrong = await req(biz, "POST", "/api-keys/verify", { apiKey: "mer_live_deadbeef" });
	assert.ok(wrong.status >= 400 && wrong.status < 500);
	assert.equal(wrong.body.error.code, "API_KEY_INVALID");
	// Key from biz tenant means nothing in other tenant.
	const crossVerify = await req(other, "POST", "/api-keys/verify", { apiKey: plainKey });
	assert.ok(crossVerify.status >= 400);

	const bad = await req(biz, "POST", "/api-keys", { name: "", rateLimitPerMinute: -5 });
	assert.ok(bad.status >= 400 && bad.status < 500, JSON.stringify(bad.body));

	const revoked = await req(biz, "POST", `/api-keys/${apiKey.id}/revoke`, {});
	assert.equal(revoked.body.data.status, "revoked");
	assert.ok((await req(biz, "POST", "/api-keys/verify", { apiKey: plainKey })).status >= 400);
	// Revoking twice is a no-op (idempotent).
	const again = await req(biz, "POST", `/api-keys/${apiKey.id}/revoke`, {});
	assert.equal(again.body.data.status, "revoked");
	assert.equal((await req(biz, "POST", `/api-keys/${randomUUID()}/revoke`, {})).status, 404);
});

test("webhooks + rules: real dispatch ledger, idempotent events, pause/resume", async () => {
	const ok = await req(biz, "POST", "/webhooks", {
		url: "https://hooks.example.com/mer",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-test-1",
	});
	assert.equal(ok.status, 201, JSON.stringify(ok.body));
	assert.equal(ok.body.data.secretHash, undefined, "secret hash never leaves the server");
	assert.equal(ok.body.data.secretCiphertext, undefined);
	assert.equal(ok.body.data.secretConfigured, true);
	assert.ok(!JSON.stringify(ok.body).includes("whsec-test-1"));
	const badHook = await req(biz, "POST", "/webhooks", {
		url: "https://unreachable.example.com/hook",
		eventTypes: ["*"],
		secret: "whsec-test-2",
	});
	assert.equal(badHook.status, 201, JSON.stringify(badHook.body));
	const unknownEvent = await req(biz, "POST", "/webhooks", {
		url: "https://hooks.example.com/x",
		eventTypes: ["not-a-real-event"],
		secret: "whsec-test-3",
	});
	assert.ok(unknownEvent.status >= 400 && unknownEvent.status < 500);
	assert.equal(unknownEvent.body.error.code, "UNKNOWN_EVENT_TYPE");
	const badUrl = await req(biz, "POST", "/webhooks", {
		url: "not-a-url",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-test-4",
	});
	assert.ok(badUrl.status >= 400 && badUrl.status < 500);

	const rule = await req(biz, "POST", "/rules", {
		name: "Log big orders",
		triggerEventType: "pos.order-completed",
		condition: { field: "total", operator: "gte", value: 1_000_000 },
		action: { type: "action-log", message: "Big order {orderId}" },
	});
	assert.equal(rule.status, 201, JSON.stringify(rule.body));
	assert.equal((await req(biz, "GET", `/rules/${rule.body.data.id}`)).body.data.name, "Log big orders");
	assert.equal((await req(biz, "GET", `/webhooks/${ok.body.data.id}`)).body.data.id, ok.body.data.id);

	const event = {
		eventId: "pos.order-completed:order-1",
		type: "pos.order-completed",
		payload: { orderId: "order-1", total: 2_500_000 },
	};
	const handled = await req(biz, "POST", "/events/handle", event);
	assert.equal(handled.status, 201, JSON.stringify(handled.body));
	assert.equal(handled.body.data.deliveries.length, 2);
	const okDelivery = handled.body.data.deliveries.find(
		(d: any) => d.subscriptionId === ok.body.data.id,
	);
	// hooks.example.com is not a real receiver: real dispatch fails
	// honestly (DNS/SSRF guard) instead of simulating success.
	assert.equal(okDelivery.status, "failed");
	assert.ok(okDelivery.error);
	const failed = handled.body.data.deliveries.find(
		(d: any) => d.subscriptionId === badHook.body.data.id,
	);
	assert.equal(failed.status, "failed");
	assert.ok(failed.error);
	assert.equal(handled.body.data.executions.length, 1);
	assert.equal(handled.body.data.executions[0].status, "succeeded");

	// Replay: no second delivery, same execution (idempotent).
	const replay = await req(biz, "POST", "/events/handle", event);
	assert.equal(replay.body.data.deliveries.length, 0);
	assert.equal(replay.body.data.executions[0].id, handled.body.data.executions[0].id);
	assert.equal((await req(biz, "GET", "/webhook-deliveries")).body.data.total, 2);
	assert.equal((await req(biz, "GET", "/executions")).body.data.total, 1);

	// Small order fails the condition -> skipped execution.
	const small = await req(biz, "POST", "/events/handle", {
		eventId: "pos.order-completed:order-small",
		type: "pos.order-completed",
		payload: { orderId: "order-small", total: 50_000 },
	});
	assert.equal(small.body.data.executions[0].status, "skipped");
	const execs = await req(biz, "GET", `/executions?ruleId=${rule.body.data.id}&page=1&pageSize=10`);
	assert.equal(execs.body.data.total, 2);
	assert.equal(execs.body.data.items[0].triggerEventId, "pos.order-completed:order-small", "newest first");

	// Pause webhook + rule: both skipped; resume restores.
	assert.equal((await req(biz, "POST", `/webhooks/${ok.body.data.id}/pause`, {})).body.data.status, "paused");
	assert.equal((await req(biz, "POST", `/rules/${rule.body.data.id}/pause`, {})).body.data.status, "paused");
	const pausedEvent = await req(biz, "POST", "/events/handle", {
		eventId: "pos.order-completed:order-2",
		type: "pos.order-completed",
		payload: { orderId: "order-2", total: 3_000_000 },
	});
	assert.equal(pausedEvent.body.data.deliveries.length, 1, "only unpaused wildcard hook");
	assert.equal(pausedEvent.body.data.executions.length, 0, "paused rule does not run");
	assert.equal((await req(biz, "POST", `/webhooks/${ok.body.data.id}/resume`, {})).body.data.status, "active");
	assert.equal((await req(biz, "POST", `/rules/${rule.body.data.id}/resume`, {})).body.data.status, "active");

	const hooks = await req(biz, "GET", "/webhooks?page=1&pageSize=10");
	assert.equal(hooks.body.data.items[0].id, badHook.body.data.id, "newest first");
	const rules = await req(biz, "GET", "/rules?page=1&pageSize=10");
	assert.ok(rules.body.data.total >= 1);
	assert.equal((await req(biz, "GET", `/rules/${randomUUID()}`)).status, 404);
	assert.equal((await req(biz, "GET", `/webhooks/${randomUUID()}`)).status, 404);

	const badRule = await req(biz, "POST", "/rules", {
		name: "",
		triggerEventType: "not-a-real-event",
		action: { type: "explode" },
	});
	assert.ok(badRule.status >= 400 && badRule.status < 500);
	const badEvent = await req(biz, "POST", "/events/handle", { type: "", payload: null });
	assert.ok(badEvent.status >= 400 && badEvent.status < 500, JSON.stringify(badEvent.body));
});

test("templates, partner subscriptions, dry-run (no side effects)", async () => {
	const templates = await req(biz, "GET", "/templates");
	assert.equal(templates.status, 200);
	assert.ok(templates.body.data.length >= 5);
	const first = templates.body.data[0];
	assert.equal((await req(biz, "GET", `/templates/${first.id}`)).body.data.id, first.id);
	assert.equal((await req(biz, "GET", "/templates/khong-co")).status, 404);

	const rulesBefore = (await req(biz, "GET", "/rules?pageSize=100")).body.data.total;
	const instantiated = await req(biz, "POST", "/templates/big-order-notify/instantiate", {
		name: "Đơn lớn của tôi",
	});
	assert.equal(instantiated.status, 201, JSON.stringify(instantiated.body));
	assert.equal(instantiated.body.data.status, "paused", "templates land paused");
	assert.equal((await req(biz, "GET", "/rules?pageSize=100")).body.data.total, rulesBefore + 1);

	const catalog = await req(biz, "GET", "/partner-events");
	assert.ok(catalog.body.data.eventTypes.includes("pos.order-completed"));
	const partner = await req(biz, "POST", "/partner-subscriptions", {
		partnerName: "Đối tác giao vận",
		url: "https://partner.example.com/hooks",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-partner-1",
		scopes: ["orders.read"],
	});
	assert.equal(partner.status, 201, JSON.stringify(partner.body));
	assert.equal(partner.body.data.partner.partnerName, "Đối tác giao vận");
	const partners = await req(biz, "GET", "/partner-subscriptions");
	assert.ok(partners.body.data.some((p: any) => p.partnerName === "Đối tác giao vận"));
	assert.deepEqual((await req(other, "GET", "/partner-subscriptions")).body.data, []);

	const execBefore = (await req(biz, "GET", "/executions?pageSize=100")).body.data.total;
	const dry = await req(biz, "POST", "/rules/dry-run", {
		templateId: "big-order-notify",
		events: [
			{ type: "pos.order-completed", payload: { orderId: "o1", total: 6_500_000 } },
			{ type: "pos.order-completed", payload: { orderId: "o2", total: 10_000 } },
			{ type: "inventory.low-stock", payload: {} },
		],
	});
	assert.equal(dry.status, 201, JSON.stringify(dry.body));
	assert.equal(dry.body.data.dryRun, true);
	assert.equal(dry.body.data.sideEffects, "none");
	assert.equal(dry.body.data.wouldExecute, 1);
	assert.equal((await req(biz, "GET", "/executions?pageSize=100")).body.data.total, execBefore);
	const dryBad = await req(biz, "POST", "/rules/dry-run", { events: [] });
	assert.ok(dryBad.status >= 400 && dryBad.status < 500);
});

test("tenant isolation, injection-shaped input, malformed body", async () => {
	const cross = await api.request("GET", `${base(biz)}/api-keys`, { token: other.token });
	assert.equal(cross.status, 403);
	assertEnvelope(cross.body, "cross");
	assert.equal((await req(other, "GET", "/api-keys")).body.data.total, 0);
	assert.equal((await req(other, "GET", "/rules")).body.data.total, 0);
	assert.equal((await req(other, "GET", "/webhook-deliveries")).body.data.total, 0);

	const inj = await req(biz, "POST", "/api-keys/verify", { apiKey: "' OR 1=1 --" });
	assert.ok(inj.status >= 400 && inj.status < 500);
	const nullBody = await api.request("POST", `${base(biz)}/api-keys`, {
		token: biz.token,
		rawBody: "null",
	});
	assert.ok(nullBody.status < 500, `null ${nullBody.status}: ${JSON.stringify(nullBody.body)}`);
	assertEnvelope(nullBody.body, "null body");
	const nullRule = await api.request("POST", `${base(biz)}/rules`, {
		token: biz.token,
		rawBody: "null",
	});
	assert.ok(nullRule.status < 500, `null rule ${nullRule.status}`);
});
