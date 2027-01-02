import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, Server } from "node:http";
import type { Socket } from "node:net";
import {
	isAllowedRealtimeOrigin,
	isRealtimeEventType,
} from "@mer/backend-platform";
import type { RealtimeEventMessage } from "@mer/backend-platform";

/**
 * Realtime WebSocket gateway (011-009) — runs as its own service
 * (compose `realtime`, localhost 13003, ws.${DOMAIN}/${DOMAIN_ALIAS})
 * so long-lived sockets never share fate with the REST api process.
 *
 * RFC 6455 by hand, same no-dependency approach as
 * dev-console-stream.ts, plus the parts a general gateway needs:
 * masked client-frame decoding, subscribe/unsubscribe, heartbeat
 * ping/pong with dead-peer reaping, and connection caps.
 *
 * Auth: the same session token as REST (api_sessions, sha256 hash),
 * validated before the upgrade completes. A client is bound to its
 * session tenant; subscribing to another org's channel is refused
 * and audited. Events arrive from Postgres NOTIFY (see
 * backend-platform realtime.ts) and are fanned out per tenant.
 */

export interface RealtimeDb {
	query<T>(sql: string, params?: unknown[]): Promise<T>;
}

export interface RealtimeAuditInput {
	tenantId: string;
	actorId: string;
	action: string;
	result: "allowed" | "denied";
	ip?: string;
	metadata?: Record<string, unknown>;
}

export type RealtimeAudit = (input: RealtimeAuditInput) => void;

export interface RealtimeGatewayOptions {
	db: RealtimeDb;
	audit?: RealtimeAudit;
	env?: {
		DOMAIN?: string;
		DOMAIN_ALIAS?: string;
		CORS_ALLOWED_ORIGINS?: string;
		NODE_ENV?: string;
	};
	maxClients?: number;
	maxClientsPerTenant?: number;
	maxClientsPerAccount?: number;
	heartbeatMs?: number;
	logger?: Pick<Console, "error" | "info">;
}

export interface RealtimeGateway {
	server: Server;
	publish(message: RealtimeEventMessage): number;
	clientCount(): number;
	close(): Promise<void>;
}

interface Client {
	socket: Socket;
	tenantId: string;
	accountId: string;
	/** null = all allowlisted types; otherwise the subscribed subset. */
	eventTypes: Set<string> | null;
	subscribed: boolean;
	lastSeenAt: number;
	buffer: Buffer;
}

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_CLIENT_FRAME_BYTES = 16_384;

function encodeFrame(opcode: number, payload: Buffer): Buffer {
	const header =
		payload.length < 126
			? Buffer.from([0x80 | opcode, payload.length])
			: payload.length < 65_536
				? Buffer.from([
						0x80 | opcode,
						126,
						payload.length >> 8,
						payload.length & 0xff,
					])
				: Buffer.from([
						0x80 | opcode,
						127,
						0,
						0,
						0,
						0,
						(payload.length >>> 24) & 0xff,
						(payload.length >>> 16) & 0xff,
						(payload.length >>> 8) & 0xff,
						payload.length & 0xff,
					]);
	return Buffer.concat([header, payload]);
}

function encodeText(text: string): Buffer {
	return encodeFrame(0x1, Buffer.from(text, "utf8"));
}

interface DecodedFrame {
	opcode: number;
	payload: Buffer;
	consumed: number;
}

/** Decode one masked client frame; null = need more bytes. */
export function decodeClientFrame(buffer: Buffer): DecodedFrame | null {
	if (buffer.length < 2) return null;
	const opcode = buffer[0]! & 0x0f;
	const masked = (buffer[1]! & 0x80) !== 0;
	let length = buffer[1]! & 0x7f;
	let offset = 2;
	if (length === 126) {
		if (buffer.length < offset + 2) return null;
		length = buffer.readUInt16BE(offset);
		offset += 2;
	} else if (length === 127) {
		if (buffer.length < offset + 8) return null;
		const big = buffer.readBigUInt64BE(offset);
		if (big > BigInt(MAX_CLIENT_FRAME_BYTES)) {
			throw new RangeError("client frame too large");
		}
		length = Number(big);
		offset += 8;
	}
	if (length > MAX_CLIENT_FRAME_BYTES) {
		throw new RangeError("client frame too large");
	}
	if (!masked) throw new RangeError("client frame must be masked");
	if (buffer.length < offset + 4 + length) return null;
	const mask = buffer.subarray(offset, offset + 4);
	const payload = Buffer.alloc(length);
	for (let i = 0; i < length; i += 1) {
		payload[i] = buffer[offset + 4 + i]! ^ mask[i % 4]!;
	}
	return { opcode, payload, consumed: offset + 4 + length };
}

function clientIp(req: IncomingMessage): string | undefined {
	const forwarded = req.headers["x-forwarded-for"];
	if (typeof forwarded === "string" && forwarded.trim()) {
		// Last entry is the one our nginx appended (same trust rule as
		// the api audit context); earlier entries are client-claimed.
		const parts = forwarded.split(",").map((part) => part.trim());
		return parts[parts.length - 1];
	}
	return req.socket.remoteAddress ?? undefined;
}

function reject(socket: Socket, status: string): void {
	socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
	socket.destroy();
}

export function createRealtimeGateway(
	options: RealtimeGatewayOptions,
): RealtimeGateway {
	const env = options.env ?? process.env;
	const audit: RealtimeAudit = options.audit ?? (() => undefined);
	const logger = options.logger ?? console;
	const maxClients = options.maxClients ?? 1_000;
	const maxPerTenant = options.maxClientsPerTenant ?? 200;
	const maxPerAccount = options.maxClientsPerAccount ?? 10;
	const heartbeatMs = options.heartbeatMs ?? 30_000;
	const clients = new Set<Client>();
	const startedAt = Date.now();

	const countWhere = (predicate: (client: Client) => boolean): number => {
		let count = 0;
		for (const client of clients) if (predicate(client)) count += 1;
		return count;
	};

	const drop = (client: Client, reason: string): void => {
		if (!clients.delete(client)) return;
		audit({
			tenantId: client.tenantId,
			actorId: client.accountId,
			action: "realtime.disconnect",
			result: "allowed",
			metadata: { reason },
		});
		try {
			client.socket.destroy();
		} catch {
			// Already gone.
		}
	};

	const send = (client: Client, message: unknown): void => {
		try {
			client.socket.write(encodeText(JSON.stringify(message)));
		} catch {
			drop(client, "write-error");
		}
	};

	const handleClientMessage = (client: Client, raw: string): void => {
		let message: { type?: string; channel?: string; eventTypes?: unknown };
		try {
			message = JSON.parse(raw) as typeof message;
		} catch {
			send(client, { type: "error", error: "invalid-json" });
			return;
		}
		if (message.type === "ping") {
			send(client, { type: "pong", at: Date.now() });
			return;
		}
		if (message.type === "unsubscribe") {
			client.subscribed = false;
			send(client, { type: "unsubscribed" });
			return;
		}
		if (message.type !== "subscribe") {
			send(client, { type: "error", error: "unknown-message" });
			return;
		}
		// Channel forms: "events" (own org) or "org:<tenantId>".
		// Anything naming another tenant is refused + audited.
		const channel = String(message.channel ?? "events");
		const orgMatch = /^org:(.+)$/.exec(channel);
		if (channel !== "events" && !orgMatch) {
			send(client, { type: "error", error: "unknown-channel" });
			return;
		}
		if (orgMatch && orgMatch[1] !== client.tenantId) {
			audit({
				tenantId: client.tenantId,
				actorId: client.accountId,
				action: "realtime.subscribe",
				result: "denied",
				metadata: { channel },
			});
			send(client, { type: "error", error: "forbidden-channel" });
			return;
		}
		if (Array.isArray(message.eventTypes)) {
			const requested = message.eventTypes.filter(
				(value): value is string =>
					typeof value === "string" && isRealtimeEventType(value),
			);
			client.eventTypes = new Set(requested);
		} else {
			client.eventTypes = null;
		}
		client.subscribed = true;
		send(client, {
			type: "subscribed",
			channel: `org:${client.tenantId}`,
			eventTypes: client.eventTypes ? [...client.eventTypes] : null,
		});
	};

	const handleUpgrade = async (
		req: IncomingMessage,
		socket: Socket,
	): Promise<void> => {
		const url = new URL(req.url ?? "", "http://localhost");
		if (url.pathname !== "/ws" && url.pathname !== "/") {
			reject(socket, "404 Not Found");
			return;
		}
		if (!isAllowedRealtimeOrigin(req.headers.origin, env)) {
			reject(socket, "403 Forbidden");
			return;
		}
		const token = url.searchParams.get("token") ?? "";
		const key = req.headers["sec-websocket-key"];
		if (!/^[A-Za-z0-9_-]{32,256}$/.test(token) || typeof key !== "string") {
			reject(socket, "401 Unauthorized");
			return;
		}
		let row: { tenant_id: string; account_id: string | null } | undefined;
		try {
			const rows = await options.db.query<
				{ tenant_id: string; account_id: string | null }[]
			>(
				"SELECT tenant_id, account_id FROM api_sessions WHERE token_hash = $1 AND expires_at > now()",
				[createHash("sha256").update(token).digest("hex")],
			);
			row = rows[0];
		} catch {
			reject(socket, "500 Internal Server Error");
			return;
		}
		if (!row) {
			reject(socket, "401 Unauthorized");
			return;
		}
		const tenantId = row.tenant_id;
		const accountId = row.account_id ?? "unknown";
		if (
			clients.size >= maxClients ||
			countWhere((client) => client.tenantId === tenantId) >=
				maxPerTenant ||
			countWhere((client) => client.accountId === accountId) >=
				maxPerAccount
		) {
			audit({
				tenantId,
				actorId: accountId,
				action: "realtime.connect",
				result: "denied",
				ip: clientIp(req),
				metadata: { reason: "connection-cap" },
			});
			reject(socket, "503 Service Unavailable");
			return;
		}
		const accept = createHash("sha1")
			.update(`${key}${WS_GUID}`)
			.digest("base64");
		socket.write(
			"HTTP/1.1 101 Switching Protocols\r\n" +
				"Upgrade: websocket\r\nConnection: Upgrade\r\n" +
				`Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
		);
		const client: Client = {
			socket,
			tenantId,
			accountId,
			eventTypes: null,
			subscribed: true,
			lastSeenAt: Date.now(),
			buffer: Buffer.alloc(0),
		};
		clients.add(client);
		audit({
			tenantId,
			actorId: accountId,
			action: "realtime.connect",
			result: "allowed",
			ip: clientIp(req),
		});
		send(client, {
			type: "ready",
			channel: `org:${tenantId}`,
			serverTime: Date.now(),
		});
		socket.on("data", (chunk: Buffer) => {
			client.lastSeenAt = Date.now();
			client.buffer = Buffer.concat([client.buffer, chunk]);
			try {
				for (;;) {
					const frame = decodeClientFrame(client.buffer);
					if (!frame) break;
					client.buffer = client.buffer.subarray(frame.consumed);
					if (frame.opcode === 0x9) {
						socket.write(encodeFrame(0xa, frame.payload));
					} else if (frame.opcode === 0xa) {
						// pong: lastSeenAt already refreshed
					} else if (frame.opcode === 0x8) {
						drop(client, "client-close");
						return;
					} else if (frame.opcode === 0x1) {
						handleClientMessage(
							client,
							frame.payload.toString("utf8"),
						);
					}
				}
			} catch {
				drop(client, "protocol-error");
			}
		});
		socket.on("close", () => drop(client, "socket-close"));
		socket.on("error", () => drop(client, "socket-error"));
	};

	const server = createServer((req, res) => {
		const url = new URL(req.url ?? "", "http://localhost");
		if (url.pathname === "/healthz" || url.pathname === "/api/v1/health") {
			res.writeHead(200, { "content-type": "application/json" });
			res.end(
				JSON.stringify({
					status: "ok",
					service: "realtime",
					clients: clients.size,
					uptimeMs: Date.now() - startedAt,
				}),
			);
			return;
		}
		res.writeHead(426, { "content-type": "application/json" });
		res.end(JSON.stringify({ error: "websocket upgrade required" }));
	});
	server.on("upgrade", (req, socket) => {
		void handleUpgrade(req, socket as Socket);
	});

	const heartbeat = setInterval(() => {
		const now = Date.now();
		for (const client of [...clients]) {
			if (now - client.lastSeenAt > heartbeatMs * 2.5) {
				drop(client, "heartbeat-timeout");
				continue;
			}
			try {
				client.socket.write(encodeFrame(0x9, Buffer.alloc(0)));
			} catch {
				drop(client, "write-error");
			}
		}
	}, heartbeatMs);
	heartbeat.unref?.();

	return {
		server,
		publish(message: RealtimeEventMessage): number {
			let delivered = 0;
			for (const client of clients) {
				if (!client.subscribed) continue;
				if (client.tenantId !== message.tenantId) continue;
				if (client.eventTypes && !client.eventTypes.has(message.type)) {
					continue;
				}
				send(client, { type: "event", event: message });
				delivered += 1;
			}
			return delivered;
		},
		clientCount: () => clients.size,
		async close(): Promise<void> {
			clearInterval(heartbeat);
			for (const client of [...clients]) drop(client, "server-close");
			await new Promise<void>((resolve) => server.close(() => resolve()));
		},
	};
}

/**
 * Audit writer for the realtime process: appends to the same
 * append-only audit_events mirror (migration 019) the api sink
 * writes, chaining prev_hash from the tenant's latest row. Failures
 * are logged without payloads and never break a connection.
 */
export function createRealtimeAuditWriter(
	db: RealtimeDb,
	logger: Pick<Console, "error"> = console,
): RealtimeAudit {
	let chain: Promise<unknown> = Promise.resolve();
	return (input) => {
		chain = chain
			.then(async () => {
				const rows = await db.query<{ hash: string }[]>(
					"SELECT hash FROM audit_events WHERE tenant_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1",
					[input.tenantId],
				);
				const prevHash = rows[0]?.hash ?? "0".repeat(64);
				const id = randomUUID();
				const timestamp = Date.now();
				const hash = createHash("sha256")
					.update(
						JSON.stringify({
							prevHash,
							id,
							tenantId: input.tenantId,
							actorId: input.actorId,
							action: input.action,
							result: input.result,
							timestamp,
						}),
					)
					.digest("hex");
				await db.query(
					`INSERT INTO audit_events (
						id, tenant_id, actor_id, action, module, object_type,
						object_id, source, result, ip, changes, metadata,
						prev_hash, hash, tier, created_at
					) VALUES ($1,$2,$3,$4,'realtime','realtime-connection',$5,
						'admin',$6,$7,'[]'::jsonb,$8,$9,$10,'hot',
						to_timestamp($11 / 1000.0))
					ON CONFLICT (id) DO NOTHING`,
					[
						id,
						input.tenantId,
						input.actorId,
						input.action,
						input.actorId,
						input.result,
						input.ip ?? null,
						JSON.stringify(input.metadata ?? null),
						prevHash,
						hash,
						timestamp,
					],
				);
			})
			.catch(() => {
				logger.error(
					"realtime: audit write failed (connection unaffected)",
				);
			});
	};
}
