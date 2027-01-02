# Realtime WebSocket service (011-009)

Dedicated realtime gateway, split from the REST api process the same
way Dev Console was split (own service, own localhost port, own
subdomain + SSL). The Dev Console log stream stays on the api
process (`/api/v1/platform/dev-console/stream`, platform session
only); this gateway is the general org-scoped event channel.

## Architecture

```
module appends domain event (shared OutboxStore, api process)
  -> setOutboxRealtimeSink (apps/api/src/main.ts)
  -> publishRealtimeEvent: allowlist + 7.5KB cap
  -> SELECT pg_notify('mer_realtime_events', envelope)
  -> realtime service LISTEN (reconnect w/ backoff)
  -> fan-out to WebSocket clients of the same tenant only
```

- Service: compose `realtime` (always-on, no profile), same app
  image, entry `apps/api/src/realtime-main.ts`, gateway
  `apps/api/src/realtime-gateway.ts`, bus helpers
  `packages/backend-platform/src/realtime.ts`.
- Ports: container `3003`, host `127.0.0.1:13003`
  (`REALTIME_HOST_PORT`). Public only via nginx.
- Hosts: `wss://ws.mercms.com/ws` (primary) and
  `wss://ws.mercms.shop/ws` (legacy, kept until .com cert/SEO
  migration completes). `GET /healthz` unauthenticated liveness.
- Auth: same session token as REST (`?token=`, validated against
  `api_sessions` before upgrade). Origin allowlist = both MER
  domains + `CORS_ALLOWED_ORIGINS`. Client is bound to its session
  tenant; `{"type":"subscribe","channel":"org:<other>"}` is refused
  and audited. Optional `eventTypes` filter on subscribe.
- Caps: 1000 clients / 200 per tenant / 10 per account
  (`REALTIME_MAX_CLIENTS*`). Heartbeat ping 25–30s, dead peers
  reaped. Audit: `realtime.connect/disconnect/subscribe` (denied
  included) into the append-only `audit_events` mirror, module
  `realtime`. No tokens/payloads in logs.
- Events: allowlist in `REALTIME_EVENT_TYPES` (pos/omni/b2b orders,
  low stock, payments, logistics, alerts, …). Payloads are
  ids/amounts only; clients refetch through REST. Types with
  free-text payloads (names, reasons) are deliberately excluded.

## Publishing from a module

Append to the shared outbox as today — nothing else:

```ts
outbox.append({
  type: "pos.order-completed",
  tenantId,
  correlationId,
  payload: { orderId, /* ids/amounts */ },
});
```

To expose a new type to browsers, add it to `REALTIME_EVENT_TYPES`
only after checking its payload carries no free text/PII.

## Frontend

`frontend/src/lib/mer/realtime.ts`: `connectRealtime({ onEvent,
onState, eventTypes })` with backoff reconnect; URL derived from
`NEXT_PUBLIC_MER_API_URL` (`api.<domain>` -> `ws.<domain>`, local
`:3001` -> `:13003`), override `NEXT_PUBLIC_MER_WS_URL`. Wired into
the header notification bell: an org event triggers the existing
`/changes` check immediately; 60s REST polling remains the fallback.

## Deploy / DNS / cert (Peter)

1. DNS A: `ws.mercms.com` and `ws.mercms.shop` -> VPS.
2. `./menu.sh vps ssl-auto --panel-install` — host lists now cover
   14 hosts (apex/www/admin/api/docs/dev/ws x both domains);
   panel-install adds the 9 missing panel hosts. The alias ws
   vhost is stripped until the mercms.com lineage exists, so a
   missing .com cert never blocks nginx or ws.mercms.shop.
3. `./menu.sh vps auto; ./menu.sh vps health` — health checks
   realtime localhost `/healthz` (blocking) and both ws hosts
   (warning-only until DNS/panel/cert land).

## Unverified at handoff

- Live VPS deploy, panel forward + cert for ws hosts, real browser
  socket through panel + MER nginx (needs Peter's VPS run).
- Load behaviour beyond the connection caps (single instance;
  scale-out would need sticky sessions or a shared fan-out tier —
  NOTIFY already supports multiple gateway replicas).
