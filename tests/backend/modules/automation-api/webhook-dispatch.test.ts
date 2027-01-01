import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { ApiError } from "../../../../packages/backend-platform/src/api-standard";
import { AutomationApiService } from "../../../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api.service";
import { InMemoryAutomationApiStore } from "../../../../packages/backend-modules/src/groups/system/modules/automation-api/application/automation-api-store";
import {
	assertWebhookUrl,
	HttpWebhookDispatcher,
	isPublicIp,
} from "../../../../packages/backend-modules/src/groups/system/modules/automation-api/application/webhook-dispatcher";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

interface Received {
	headers: Record<string, string | string[] | undefined>;
	body: string;
}

async function startReceiver(
	handler: (attempt: number) => number,
): Promise<{ server: Server; url: string; received: Received[] }> {
	const received: Received[] = [];
	const server = createServer((req, res) => {
		const chunks: Buffer[] = [];
		req.on("data", (chunk) => chunks.push(chunk as Buffer));
		req.on("end", () => {
			received.push({
				headers: req.headers,
				body: Buffer.concat(chunks).toString("utf8"),
			});
			res.writeHead(handler(received.length), {
				"content-type": "application/json",
			});
			res.end("{}");
		});
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	assert.ok(address && typeof address === "object");
	return {
		server,
		url: `http://127.0.0.1:${address.port}/hook`,
		received,
	};
}

function makeService(dispatcher: HttpWebhookDispatcher) {
	return new AutomationApiService(new InMemoryAutomationApiStore(), {
		dispatcher,
	});
}

test("webhook dispatch: real HTTP POST with verifiable HMAC envelope", async () => {
	const receiver = await startReceiver(() => 200);
	try {
		const aut = makeService(
			new HttpWebhookDispatcher({ allowPrivateHosts: true, sleep: async () => {} }),
		);
		// allowPrivateHosts is dispatcher-test-only; subscription create
		// still applies the public-host guard, so create via a public
		// URL then re-point through the store-free path is not possible:
		// use the dispatcher directly for the loopback receiver and the
		// service for envelope/idempotency assertions below.
		const sub = aut.createSubscription(TENANT, {
			url: "https://hooks.example.com/mer",
			eventTypes: ["pos.order-completed"],
			secret: "whsec-real-1",
		});
		assert.ok(sub.secretCiphertext);
		assert.ok(!JSON.stringify(sub).includes("whsec-real-1"));

		const dispatcher = new HttpWebhookDispatcher({
			allowPrivateHosts: true,
			sleep: async () => {},
		});
		const envelope = {
			id: "pos.order-completed:order-9",
			type: "pos.order-completed",
			tenantId: TENANT,
			apiVersion: "v1" as const,
			createdAt: new Date().toISOString(),
			data: { orderId: "order-9", total: 1_500_000 },
		};
		const result = await dispatcher.dispatch({
			url: receiver.url,
			secret: "whsec-real-1",
			deliveryId: "delivery-9",
			envelope,
		});
		assert.equal(result.status, "succeeded");
		assert.equal(result.attempts, 1);
		assert.equal(result.statusCode, 200);
		assert.equal(receiver.received.length, 1);
		const got = receiver.received[0]!;
		assert.equal(got.headers["x-mer-event-id"], envelope.id);
		assert.equal(got.headers["x-mer-event-type"], envelope.type);
		assert.equal(got.headers["x-mer-delivery-id"], "delivery-9");
		const parsed = JSON.parse(got.body);
		assert.equal(parsed.apiVersion, "v1");
		assert.equal(parsed.data.total, 1_500_000);
		const signature = String(got.headers["x-mer-signature"]);
		const match = signature.match(/^t=(\d+),v1=([0-9a-f]{64})$/);
		assert.ok(match, signature);
		const expected = createHmac("sha256", "whsec-real-1")
			.update(`${match[1]}.${got.body}`, "utf8")
			.digest("hex");
		assert.equal(match[2], expected);
	} finally {
		receiver.server.close();
	}
});

test("webhook dispatch: retries 5xx then succeeds; 4xx fails fast; redirect not followed", async () => {
	const flaky = await startReceiver((attempt) => (attempt < 3 ? 503 : 200));
	const bad = await startReceiver(() => 400);
	const redirect = await startReceiver(() => 302);
	try {
		const dispatcher = new HttpWebhookDispatcher({
			allowPrivateHosts: true,
			sleep: async () => {},
		});
		const envelope = {
			id: "evt-1",
			type: "pos.order-completed",
			tenantId: TENANT,
			apiVersion: "v1" as const,
			createdAt: new Date().toISOString(),
			data: {},
		};
		const retried = await dispatcher.dispatch({
			url: flaky.url,
			secret: "s",
			deliveryId: "d1",
			envelope,
		});
		assert.equal(retried.status, "succeeded");
		assert.equal(retried.attempts, 3);
		assert.equal(flaky.received.length, 3);

		const failedFast = await dispatcher.dispatch({
			url: bad.url,
			secret: "s",
			deliveryId: "d2",
			envelope,
		});
		assert.equal(failedFast.status, "failed");
		assert.equal(failedFast.attempts, 1);
		assert.equal(failedFast.statusCode, 400);

		const notFollowed = await dispatcher.dispatch({
			url: redirect.url,
			secret: "s",
			deliveryId: "d3",
			envelope,
		});
		assert.equal(notFollowed.status, "failed");
		assert.equal(notFollowed.attempts, 1);
		assert.equal(notFollowed.statusCode, 302);
	} finally {
		flaky.server.close();
		bad.server.close();
		redirect.server.close();
	}
});

test("webhook SSRF guard: private, loopback, metadata and credential URLs refused", async () => {
	for (const url of [
		"http://127.0.0.1/hook",
		"http://10.0.0.5/hook",
		"http://192.168.1.10/hook",
		"http://172.16.0.1/hook",
		"http://169.254.169.254/latest/meta-data",
		"http://[::1]/hook",
		"http://[fe80::1]/hook",
		"http://[::ffff:127.0.0.1]/hook",
		"https://localhost/hook",
		"https://db.internal/hook",
		"https://user:pass@hooks.example.com/hook",
		"ftp://hooks.example.com/hook",
	]) {
		assert.throws(
			() => assertWebhookUrl(url),
			(error: unknown) => error instanceof ApiError,
			url,
		);
	}
	assert.equal(isPublicIp("8.8.8.8"), true);
	assert.equal(isPublicIp("198.18.74.6"), false);
	assert.equal(isPublicIp("2606:4700:4700::1111"), true);

	// DNS rebinding to a private address is refused before any fetch.
	let fetched = false;
	const dispatcher = new HttpWebhookDispatcher({
		resolveHost: async () => ["10.1.2.3"],
		fetchImpl: (async () => {
			fetched = true;
			return new Response("{}", { status: 200 });
		}) as typeof fetch,
		sleep: async () => {},
	});
	const blocked = await dispatcher.dispatch({
		url: "https://rebind.example.com/hook",
		secret: "s",
		deliveryId: "d-ssrf",
		envelope: {
			id: "evt-ssrf",
			type: "pos.order-completed",
			tenantId: TENANT,
			apiVersion: "v1",
			createdAt: new Date().toISOString(),
			data: {},
		},
	});
	assert.equal(blocked.status, "failed");
	assert.equal(blocked.attempts, 0);
	assert.equal(fetched, false);

	// Subscription create applies the same guard.
	const aut = makeService(new HttpWebhookDispatcher({ sleep: async () => {} }));
	assert.throws(
		() =>
			aut.createSubscription(TENANT, {
				url: "http://169.254.169.254/hook",
				eventTypes: ["*"],
				secret: "whsec-x",
			}),
		(error: unknown) =>
			error instanceof ApiError && error.code === "WEBHOOK_URL_BLOCKED",
	);
});

test("webhook service: test delivery, redeliver idempotent, payload cap, tenant isolation", async () => {
	const calls: string[] = [];
	let failNext = true;
	const dispatcher = {
		async dispatch(input: { url: string; deliveryId: string }) {
			calls.push(input.deliveryId);
			if (failNext) {
				failNext = false;
				return {
					status: "failed" as const,
					attempts: 3,
					statusCode: 503,
					error: "Receiver responded HTTP 503 after 3 attempts",
				};
			}
			return { status: "succeeded" as const, attempts: 1, statusCode: 200 };
		},
	};
	const aut = new AutomationApiService(new InMemoryAutomationApiStore(), {
		dispatcher,
	});
	const sub = aut.createSubscription(TENANT, {
		url: "https://hooks.example.com/mer",
		eventTypes: ["pos.order-completed"],
		secret: "whsec-service",
	});

	const testDelivery = await aut.sendTestDelivery(TENANT, sub.id);
	assert.equal(testDelivery.eventType, "webhook.test");
	assert.equal(testDelivery.status, "failed");
	assert.equal(testDelivery.attempts, 3);

	const redelivered = await aut.redeliverDelivery(TENANT, testDelivery.id);
	assert.equal(redelivered.status, "succeeded");
	assert.equal(redelivered.id, testDelivery.id);
	assert.equal(calls.length, 2);
	assert.equal(calls[0], calls[1], "same delivery id for receiver dedupe");

	// Redelivering a succeeded delivery is a no-op.
	const again = await aut.redeliverDelivery(TENANT, testDelivery.id);
	assert.equal(again.status, "succeeded");
	assert.equal(calls.length, 2);

	// Another tenant sees nothing.
	assert.throws(
		() => aut.getDelivery(OTHER, testDelivery.id),
		(error: unknown) =>
			error instanceof ApiError && error.code === "DELIVERY_NOT_FOUND",
	);
	assert.equal(aut.listDeliveries(OTHER).total, 0);

	// Oversized payloads fail in the dispatcher before any fetch.
	const big = new HttpWebhookDispatcher({
		allowPrivateHosts: true,
		sleep: async () => {},
		fetchImpl: (async () => {
			throw new Error("must not fetch");
		}) as typeof fetch,
	});
	const oversized = await big.dispatch({
		url: "http://127.0.0.1:9/hook",
		secret: "s",
		deliveryId: "d-big",
		envelope: {
			id: "evt-big",
			type: "pos.order-completed",
			tenantId: TENANT,
			apiVersion: "v1",
			createdAt: new Date().toISOString(),
			data: { blob: "x".repeat(300_000) },
		},
	});
	assert.equal(oversized.status, "failed");
	assert.equal(oversized.attempts, 0);
	assert.match(oversized.error ?? "", /exceeds/);

	// __proto__ payload keys cannot pollute Object.prototype.
	const { deliveries } = await aut.handleEventAsync(TENANT, {
		eventId: "pos.order-completed:proto",
		type: "pos.order-completed",
		payload: JSON.parse('{"__proto__":{"polluted":true},"orderId":"o1"}'),
	});
	assert.equal(deliveries[0]?.status, "succeeded");
	assert.equal(
		(Object.prototype as Record<string, unknown>).polluted,
		undefined,
	);
});
