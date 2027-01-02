import { getAccessToken, MER_API_URL } from "./api";

// Realtime WebSocket client (011-009): dedicated gateway service on
// ws.<domain> (localhost 13003 in dev). The socket is only a
// "something changed in your org" signal — payloads are ids/amounts
// from the domain-event allowlist; screens refetch through REST with
// their own permissions. Every caller keeps its REST polling as the
// fallback, so a down gateway degrades to the old behaviour.

export interface RealtimeEvent {
  eventId: string;
  type: string;
  tenantId: string;
  correlationId: string;
  occurredAt: number;
  payload: Record<string, unknown>;
}

export interface RealtimeHandlers {
  onEvent: (event: RealtimeEvent) => void;
  onState?: (connected: boolean) => void;
  /** Restrict to these event types; omit for the full allowlist. */
  eventTypes?: readonly string[];
}

/**
 * Derive the gateway URL: explicit NEXT_PUBLIC_MER_WS_URL wins;
 * api.<domain> maps to ws.<domain>; local api :3001 maps to the
 * realtime localhost port 13003.
 */
export function realtimeWsUrl(
  apiUrl: string = MER_API_URL,
  override: string | undefined = process.env.NEXT_PUBLIC_MER_WS_URL
): string {
  if (override) return override.replace(/\/$/, "");
  try {
    const url = new URL(apiUrl);
    const protocol = url.protocol === "https:" ? "wss:" : "ws:";
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      return `${protocol}//${url.hostname}:13003/ws`;
    }
    const host = url.hostname.startsWith("api.")
      ? `ws.${url.hostname.slice("api.".length)}`
      : `ws.${url.hostname}`;
    return `${protocol}//${host}/ws`;
  } catch {
    return "ws://localhost:13003/ws";
  }
}

const PING_INTERVAL_MS = 25_000;
const MAX_BACKOFF_MS = 30_000;

/**
 * Connect with exponential-backoff reconnect. Returns a close
 * function; closing stops reconnects. No token = no socket (the
 * caller stays on REST polling).
 */
export function connectRealtime(handlers: RealtimeHandlers): () => void {
  let closed = false;
  let socket: WebSocket | null = null;
  let pingTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let backoffMs = 1_000;

  const clearTimers = () => {
    if (pingTimer !== null) window.clearInterval(pingTimer);
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    pingTimer = null;
    reconnectTimer = null;
  };

  const connect = () => {
    if (closed) return;
    const token = getAccessToken();
    if (!token) {
      handlers.onState?.(false);
      return;
    }
    socket = new WebSocket(
      `${realtimeWsUrl()}?token=${encodeURIComponent(token)}`
    );
    socket.onopen = () => {
      backoffMs = 1_000;
      handlers.onState?.(true);
      socket?.send(
        JSON.stringify({
          type: "subscribe",
          channel: "events",
          ...(handlers.eventTypes
            ? { eventTypes: [...handlers.eventTypes] }
            : {}),
        })
      );
      pingTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: "ping" }));
        }
      }, PING_INTERVAL_MS);
    };
    socket.onmessage = event => {
      try {
        const message = JSON.parse(String(event.data)) as {
          type?: string;
          event?: RealtimeEvent;
        };
        if (message.type === "event" && message.event) {
          handlers.onEvent(message.event);
        }
      } catch {
        // Malformed frame: ignore, REST polling remains the net.
      }
    };
    socket.onclose = () => {
      handlers.onState?.(false);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      pingTimer = null;
      if (closed) return;
      const jitter = Math.random() * 500;
      reconnectTimer = window.setTimeout(connect, backoffMs + jitter);
      backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
    };
    socket.onerror = () => {
      socket?.close();
    };
  };

  connect();
  return () => {
    closed = true;
    clearTimers();
    socket?.close();
    socket = null;
  };
}
