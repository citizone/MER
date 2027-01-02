import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
	createRealtimeGateway,
	decodeClientFrame,
} from "../../apps/api/src/realtime-gateway";
import type {
	RealtimeAuditInput,
	RealtimeGateway,
} from "../../apps/api/src/realtime-gateway";
import {
	isAllowedRealtimeOrigin,
	parseRealtimeMessage,
	publishRealtimeEvent,
	toRealtimeMessage,
} from "../../packages/backend-platform/src/realtime";
import {
	OutboxStore,
	setOutboxRealtimeSink,
} from "../../packages/backend-platform/src/events/outbox";

/**
 * MER-011-009 realtime gateway: session auth before upgrade, tenant
 * isolation on subscribe + fan-out, audit connect/denied, publish
 * seam (outbox -> NOTIFY payload -> gateway delivery).
 */

const TOKEN_A = "a".repeat(40);
const TOKEN_B = "b".repeat(40);
const hash = (token: string) =>
	createHash("sha256").update(token).digest("hex");

function fakeDb() {
	const sessions = new Map([
		[hash(TOKEN_A), { tenant_id: "org-a", account_id: "user-a" }],
		[hash(TOKEN_B), { tenant_id: "org-b", account_id: "user-b" }],
	]);
	const queries: { sql: string; params?: unknown[] }[] = [];
	return {
		queries,
		async query<T>(sql: string, params?: unknown[]): Promise<T> {
			queries.push({ sql, params });
			if (sql.includes("api_sessions")) {
				const row = sessions.get(String(params?.[0]));
				return (row ? [row] : []) as T;
			}
			return [] as T;
		},
	};
}

async function startGateway(): Promise<{
	gateway: RealtimeGateway;
	port: number;
	audits: RealtimeAuditInput[];
}> {
	const audits: RealtimeAuditInput[] = [];
	const gateway = createRealtimeGateway({
		db: fakeDb(),
		audit: (input) => audits.push(input),
		env: {
			DOMAIN: "mercms.shop",
			DOMAIN_ALIAS: "mercms.com",
			NODE_ENV: "production",
		},
		heartbeatMs: 60_000,
	});
	await new Promise<void>((resolve) =>
		gateway.server.listen(0, "127.0.0.1", resolve),
	);
	const address = gateway.server.address();
	assert.ok(address && typeof address === "object");
	return { gateway, port: address.port, audits };
}

function connect(port: number, token: string): Promise<WebSocket> {
	return new Promise((resolve, reject) => {
		const socket = new WebSocket(
			`ws://127.0.0.1:${port}/ws?token=${token}`,
		);
		socket.addEventListener("open", () => resolve(socket), { once: true });
		socket.addEventListener("error", () => reject(new Error("ws error")), {
			once: true,
		});
	});
}

function nextMessage(socket: WebSocket): Promise<Record<string, unknown>> {
	return new Promise((resolve) => {
		socket.addEventListener(
			"message",
			(event) => resolve(JSON.parse(String(event.data))),
			{ once: true },
		);
	});
}

test("unauthenticated upgrade is rejected, valid session connects + audits", async () => {
	const { gateway, port, audits } = await startGateway();
	try {
		await assert.rejects(connect(port, "x".repeat(40)));
		const socket = await connect(port, TOKEN_A);
		const ready = await nextMessage(socket);
		assert.equal(ready.type, "ready");
		assert.equal(ready.channel, "org:org-a");
		assert.ok(
			audits.some(
				(a) =>
					a.action === "realtime.connect" && a.result === "allowed",
			),
		);
		socket.close();
	} finally {
		await gateway.close();
	}
});

test("org isolation: cross-org subscribe denied+audited, events only to own tenant", async () => {
	const { gateway, port, audits } = await startGateway();
	try {
		const a = await connect(port, TOKEN_A);
		await nextMessage(a); // ready
		const b = await connect(port, TOKEN_B);
		await nextMessage(b);

		const deniedPromise = nextMessage(a);
		a.send(JSON.stringify({ type: "subscribe", channel: "org:org-b" }));
		const denied = await deniedPromise;
		assert.equal(denied.error, "forbidden-channel");
		assert.ok(
			audits.some(
				(entry) =>
					entry.action === "realtime.subscribe" &&
					entry.result === "denied",
			),
		);

		const eventForB = nextMessage(b);
		let aGotEvent = false;
		a.addEventListener("message", () => {
			aGotEvent = true;
		});
		const delivered = gateway.publish({
			eventId: "evt-1",
			type: "pos.order-completed",
			tenantId: "org-b",
			correlationId: "corr-1",
			occurredAt: Date.now(),
			payload: { orderId: "o-1", total: 1000 },
		});
		assert.equal(delivered, 1);
		const received = await eventForB;
		assert.equal(received.type, "event");
		await new Promise((resolve) => setTimeout(resolve, 50));
		assert.equal(aGotEvent, false);
		a.close();
		b.close();
	} finally {
		await gateway.close();
	}
});

test("event type filter + ping/pong + healthz", async () => {
	const { gateway, port } = await startGateway();
	try {
		const health = await fetch(`http://127.0.0.1:${port}/healthz`);
		assert.equal(health.status, 200);
		const socket = await connect(port, TOKEN_A);
		await nextMessage(socket);
		const subscribed = nextMessage(socket);
		socket.send(
			JSON.stringify({
				type: "subscribe",
				channel: "events",
				eventTypes: ["inventory.low-stock"],
			}),
		);
		assert.equal((await subscribed).type, "subscribed");
		const delivered = gateway.publish({
			eventId: "evt-2",
			type: "pos.order-completed",
			tenantId: "org-a",
			correlationId: "corr-2",
			occurredAt: Date.now(),
			payload: {},
		});
		assert.equal(delivered, 0);
		const pong = nextMessage(socket);
		socket.send(JSON.stringify({ type: "ping" }));
		assert.equal((await pong).type, "pong");
		socket.close();
	} finally {
		await gateway.close();
	}
});

test("publish seam: allowlist, NOTIFY payload round-trip, outbox sink", async () => {
	const envelope = {
		eventId: "evt-3",
		type: "pos.order-completed" as const,
		tenantId: "org-a",
		correlationId: "corr-3",
		occurredAt: 123,
		payload: {
			orderId: "o-9",
			shiftId: "s-1",
			customerId: "c-1",
			warehouseId: "w-1",
			subtotal: 100,
			discountTotal: 0,
			vatRate: 0.1,
			vatAmount: 10,
			total: 110,
			paymentMethod: "cash",
			lineCount: 1,
		},
	};
	const message = toRealtimeMessage(envelope);
	assert.ok(message);
	assert.deepEqual(parseRealtimeMessage(JSON.stringify(message)), message);
	// Non-allowlisted type (free-text payload) never crosses.
	assert.equal(
		toRealtimeMessage({
			...envelope,
			type: "crm.customer-created" as never,
			payload: {
				customerId: "c",
				customerType: "retail",
				name: "Secret",
			} as never,
		}),
		null,
	);

	const notified: unknown[][] = [];
	const db = {
		async query(_sql: string, params?: unknown[]) {
			notified.push(params ?? []);
			return [];
		},
	};
	assert.equal(await publishRealtimeEvent(db, envelope), true);
	assert.equal(notified[0]?.[0], "mer_realtime_events");

	// Outbox append fires the registered sink once (not on replay).
	const seen: string[] = [];
	setOutboxRealtimeSink((event) => {
		seen.push(event.eventId);
	});
	try {
		const outbox = new OutboxStore();
		outbox.append({
			eventId: "evt-4",
			type: "inventory.low-stock",
			tenantId: "org-a",
			correlationId: "corr-4",
			payload: {
				warehouseId: "w",
				sku: "SKU",
				threshold: 5,
				available: 2,
			},
		});
		outbox.append({
			eventId: "evt-4",
			type: "inventory.low-stock",
			tenantId: "org-a",
			correlationId: "corr-4",
			payload: {
				warehouseId: "w",
				sku: "SKU",
				threshold: 5,
				available: 2,
			},
		});
		assert.deepEqual(seen, ["evt-4"]);
	} finally {
		setOutboxRealtimeSink(undefined);
	}
});

test("origin allowlist + masked frame decoding", () => {
	const env = {
		DOMAIN: "mercms.shop",
		DOMAIN_ALIAS: "mercms.com",
		NODE_ENV: "production",
	};
	assert.equal(
		isAllowedRealtimeOrigin("https://admin.mercms.com", env),
		true,
	);
	assert.equal(
		isAllowedRealtimeOrigin("https://admin.mercms.shop", env),
		true,
	);
	assert.equal(isAllowedRealtimeOrigin("https://evil.example", env), false);
	assert.equal(
		isAllowedRealtimeOrigin("http://admin.mercms.com", env),
		false,
	);
	assert.equal(isAllowedRealtimeOrigin(undefined, env), true);

	// Masked text frame "hi" with mask 01 02 03 04.
	const frame = Buffer.from([0x81, 0x82, 1, 2, 3, 4, 0x68 ^ 1, 0x69 ^ 2]);
	const decoded = decodeClientFrame(frame);
	assert.equal(decoded?.opcode, 0x1);
	assert.equal(decoded?.payload.toString("utf8"), "hi");
	assert.throws(() =>
		decodeClientFrame(Buffer.from([0x81, 0x02, 0x68, 0x69])),
	);
});
