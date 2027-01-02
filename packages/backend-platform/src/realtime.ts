// pg is a backend-platform dependency but ships no bundled types.
// @ts-expect-error -- typed locally via PgClientLike below
import { Client as PgClient } from "pg";
import type { DomainEventEnvelope } from "./events/event-registry";

/**
 * Realtime backbone (011-009): domain events appended to the shared
 * outbox in the api process are republished over Postgres
 * LISTEN/NOTIFY to the dedicated `realtime` service, which fans them
 * out to authenticated WebSocket clients scoped to their own tenant.
 *
 * Only an allowlist of event types crosses to browsers. Payloads are
 * ids/amounts by registry contract, but a few carry free text (names,
 * reasons) — those types are deliberately NOT allowlisted. Clients
 * re-read details through REST with their own permissions; the socket
 * is a "something changed" signal, never a data API.
 */
export const REALTIME_NOTIFY_CHANNEL = "mer_realtime_events";

export const REALTIME_EVENT_TYPES: readonly string[] = [
	"pos.order-completed",
	"pos.payment-recorded",
	"pos.shift-closed",
	"inventory.low-stock",
	"inventory.expiry-warning",
	"omni.order-imported",
	"omni.order-ready-for-pickup",
	"omni.order-picked-up",
	"b2b.order-confirmed",
	"fin.payment-received",
	"logistics.shipment-created",
	"logistics.shipment-delivered",
	"logistics.shipment-exception",
	"reporting.alert-triggered",
	"int.payment-succeeded",
	"sup.claim-created",
	"social.conversation-received",
	"social.draft-order-created",
];

export function isRealtimeEventType(type: string): boolean {
	return REALTIME_EVENT_TYPES.includes(type);
}

export interface RealtimeEventMessage {
	eventId: string;
	type: string;
	tenantId: string;
	correlationId: string;
	occurredAt: number;
	payload: Record<string, unknown>;
}

/** NOTIFY payloads cap at ~8KB; keep the envelope small and safe. */
const MAX_NOTIFY_BYTES = 7_500;

export function toRealtimeMessage(
	envelope: DomainEventEnvelope,
): RealtimeEventMessage | null {
	if (!isRealtimeEventType(envelope.type)) return null;
	if (!envelope.tenantId || !envelope.eventId) return null;
	const message: RealtimeEventMessage = {
		eventId: envelope.eventId,
		type: envelope.type,
		tenantId: envelope.tenantId,
		correlationId: envelope.correlationId,
		occurredAt: envelope.occurredAt,
		payload: (envelope.payload ?? {}) as unknown as Record<string, unknown>,
	};
	if (Buffer.byteLength(JSON.stringify(message), "utf8") > MAX_NOTIFY_BYTES) {
		// Oversized payload: send the signal without the payload body;
		// the client refetches through REST.
		message.payload = {};
	}
	return message;
}

export function parseRealtimeMessage(raw: string): RealtimeEventMessage | null {
	try {
		const value = JSON.parse(raw) as Partial<RealtimeEventMessage>;
		if (
			typeof value.eventId !== "string" ||
			typeof value.type !== "string" ||
			typeof value.tenantId !== "string" ||
			!isRealtimeEventType(value.type)
		) {
			return null;
		}
		return {
			eventId: value.eventId,
			type: value.type,
			tenantId: value.tenantId,
			correlationId: String(value.correlationId ?? ""),
			occurredAt: Number(value.occurredAt ?? 0),
			payload:
				value.payload && typeof value.payload === "object"
					? (value.payload as Record<string, unknown>)
					: {},
		};
	} catch {
		return null;
	}
}

interface Queryable {
	query(sql: string, params?: unknown[]): Promise<unknown>;
}

/**
 * Publish one envelope to the realtime service. Fire-and-forget from
 * the caller's perspective: a NOTIFY failure must never fail the
 * business transaction that appended the event.
 */
export async function publishRealtimeEvent(
	db: Queryable,
	envelope: DomainEventEnvelope,
): Promise<boolean> {
	const message = toRealtimeMessage(envelope);
	if (!message) return false;
	await db.query("SELECT pg_notify($1, $2)", [
		REALTIME_NOTIFY_CHANNEL,
		JSON.stringify(message),
	]);
	return true;
}

interface PgClientLike {
	connect(): Promise<void>;
	query(sql: string, params?: unknown[]): Promise<unknown>;
	end(): Promise<void>;
	on(event: string, listener: (...args: never[]) => void): void;
}

export interface RealtimeListener {
	close(): Promise<void>;
}

/**
 * Dedicated LISTEN connection for the realtime process (pg is a
 * backend-platform dependency). Reconnects with backoff — a DB
 * restart must not silently kill realtime until the next deploy.
 */
export function listenRealtimeEvents(
	databaseUrl: string,
	onMessage: (message: RealtimeEventMessage) => void,
	options: { logger?: Pick<Console, "error" | "info"> } = {},
): RealtimeListener {
	const logger = options.logger ?? console;
	const Client = PgClient as new (config: {
		connectionString: string;
	}) => PgClientLike;
	let closed = false;
	let client: PgClientLike | null = null;
	let retryMs = 1_000;
	let retryTimer: ReturnType<typeof setTimeout> | null = null;

	const connect = async (): Promise<void> => {
		if (closed) return;
		const next = new Client({ connectionString: databaseUrl });
		client = next;
		next.on(
			"notification",
			(msg: { channel?: string; payload?: string }) => {
				if (msg.channel !== REALTIME_NOTIFY_CHANNEL || !msg.payload)
					return;
				const parsed = parseRealtimeMessage(msg.payload);
				if (parsed) onMessage(parsed);
			},
		);
		next.on("error", () => {
			scheduleReconnect();
		});
		try {
			await next.connect();
			await next.query(`LISTEN ${REALTIME_NOTIFY_CHANNEL}`);
			retryMs = 1_000;
			logger.info("realtime: LISTEN mer_realtime_events connected");
		} catch {
			scheduleReconnect();
		}
	};
	const scheduleReconnect = (): void => {
		if (closed || retryTimer) return;
		const stale = client;
		client = null;
		if (stale) void stale.end().catch(() => undefined);
		retryTimer = setTimeout(() => {
			retryTimer = null;
			void connect();
		}, retryMs);
		retryTimer.unref?.();
		retryMs = Math.min(retryMs * 2, 30_000);
	};
	void connect();
	return {
		async close(): Promise<void> {
			closed = true;
			if (retryTimer) clearTimeout(retryTimer);
			if (client) await client.end().catch(() => undefined);
			client = null;
		},
	};
}

/**
 * Origin allowlist for browser WebSocket upgrades: the two MER
 * domains (apex + role subdomains) plus explicit operator origins.
 * A missing Origin (non-browser client) is allowed — the session
 * token still gates the upgrade; a present-but-foreign Origin is not.
 */
export function isAllowedRealtimeOrigin(
	origin: string | undefined,
	env: {
		DOMAIN?: string;
		DOMAIN_ALIAS?: string;
		CORS_ALLOWED_ORIGINS?: string;
		NODE_ENV?: string;
	},
): boolean {
	if (!origin) return true;
	let url: URL;
	try {
		url = new URL(origin);
	} catch {
		return false;
	}
	const extra = (env.CORS_ALLOWED_ORIGINS ?? "")
		.split(",")
		.map((value) => value.trim())
		.filter(Boolean);
	if (extra.includes(origin)) return true;
	if (
		env.NODE_ENV !== "production" &&
		(url.hostname === "localhost" || url.hostname === "127.0.0.1")
	) {
		return true;
	}
	if (url.protocol !== "https:") return false;
	const domains = [env.DOMAIN, env.DOMAIN_ALIAS ?? "mercms.com"].filter(
		(value): value is string => Boolean(value),
	);
	return domains.some(
		(domain) =>
			url.hostname === domain || url.hostname.endsWith(`.${domain}`),
	);
}
