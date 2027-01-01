import { createHash } from "node:crypto";
import type { IncomingMessage, Server } from "node:http";
import type { Socket } from "node:net";
import {
	PLATFORM_TENANT_ID,
	requestTraceInsights,
	subscribeRequestTraces,
} from "@mer/backend-platform";

/**
 * Dev Console WebSocket stream (RFC 6455, no extra dependency):
 * pushes every traced request + a 1s insights tick to the admin
 * Dev Console so charts/logs update in real time. Auth: the same
 * session token as REST, platform scope + platform.tenants.read —
 * anything else is refused before the upgrade completes.
 */

interface SessionDb {
	query<T>(sql: string, params?: unknown[]): Promise<T>;
}

const clients = new Set<Socket>();

function encodeFrame(text: string): Buffer {
	const payload = Buffer.from(text, "utf8");
	const header =
		payload.length < 126
			? Buffer.from([0x81, payload.length])
			: payload.length < 65_536
				? Buffer.from([0x81, 126, payload.length >> 8, payload.length & 0xff])
				: Buffer.from([0x81, 127, 0, 0, 0, 0,
						(payload.length >>> 24) & 0xff,
						(payload.length >>> 16) & 0xff,
						(payload.length >>> 8) & 0xff,
						payload.length & 0xff]);
	return Buffer.concat([header, payload]);
}

function broadcast(message: unknown): void {
	const frame = encodeFrame(JSON.stringify(message));
	for (const socket of clients) {
		try {
			socket.write(frame);
		} catch {
			clients.delete(socket);
		}
	}
}

let subscribed = false;

export function attachDevConsoleStream(server: Server, db: SessionDb): void {
	if (!subscribed) {
		subscribed = true;
		subscribeRequestTraces((entry) => broadcast({ type: "request", entry }));
		setInterval(() => {
			if (clients.size > 0) {
				broadcast({ type: "insights", insights: requestTraceInsights() });
			}
		}, 1000).unref?.();
	}
	server.on("upgrade", (req: IncomingMessage, socket: Socket) => {
		void handleUpgrade(req, socket, db);
	});
}

async function handleUpgrade(
	req: IncomingMessage,
	socket: Socket,
	db: SessionDb,
): Promise<void> {
	const url = new URL(req.url ?? "", "http://localhost");
	if (url.pathname !== "/api/v1/platform/dev-console/stream") return;
	const token = url.searchParams.get("token") ?? "";
	const key = req.headers["sec-websocket-key"];
	if (!/^[A-Za-z0-9_-]{32,256}$/.test(token) || typeof key !== "string") {
		socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
		socket.destroy();
		return;
	}
	try {
		const rows = await db.query<
			{ tenant_id: string; permissions: string[] }[]
		>(
			"SELECT tenant_id, permissions FROM api_sessions WHERE token_hash = $1 AND expires_at > now()",
			[createHash("sha256").update(token).digest("hex")],
		);
		const row = rows[0];
		if (
			!row ||
			row.tenant_id !== PLATFORM_TENANT_ID ||
			!Array.isArray(row.permissions) ||
			!row.permissions.includes("platform.tenants.read")
		) {
			socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
			socket.destroy();
			return;
		}
	} catch {
		socket.write("HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\n\r\n");
		socket.destroy();
		return;
	}
	const accept = createHash("sha1")
		.update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
		.digest("base64");
	socket.write(
		"HTTP/1.1 101 Switching Protocols\r\n" +
			"Upgrade: websocket\r\nConnection: Upgrade\r\n" +
			`Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
	);
	clients.add(socket);
	socket.write(
		encodeFrame(
			JSON.stringify({ type: "insights", insights: requestTraceInsights() }),
		),
	);
	socket.on("data", (chunk: Buffer) => {
		// Client frames: answer ping (0x9) with pong (0xA), close on 0x8.
		const opcode = chunk[0] !== undefined ? chunk[0] & 0x0f : 0;
		if (opcode === 0x9) socket.write(Buffer.from([0x8a, 0]));
		if (opcode === 0x8) socket.end();
	});
	const drop = () => clients.delete(socket);
	socket.on("close", drop);
	socket.on("error", drop);
}
