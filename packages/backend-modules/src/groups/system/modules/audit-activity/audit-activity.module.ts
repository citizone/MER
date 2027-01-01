import { Module } from "@nestjs/common";
import {
	AuditStore,
	DATABASE,
	InMemoryAlertSink,
	flushPersistentStore,
	isSensitiveAction,
	registerPersistentStore,
} from "@mer/backend-platform";
import type { AuditEvent } from "@mer/backend-platform";
import {
	GetAuditEvent,
	GetUserTimeline,
	ListAuditAlerts,
	QueryAuditLogs,
} from "./application/query-audit-log";
import { AuditLogsController } from "./presentation/http/audit-logs.controller";
import { Up26AuditService } from "./application/up26-audit.service";

interface AuditEventsDatabase {
	query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

export interface AuditEventsSinkHealth {
	state: "ok" | "degraded";
	queued: number;
	dropped: number;
	failures: number;
	consecutiveFailures: number;
	lastErrorAt: number | null;
	lastSuccessAt: number | null;
	nextRetryAt: number | null;
}

export interface AuditEventsSinkOptions {
	/** Bounded retry queue; overflow drops the newest event and alerts. */
	maxQueue?: number;
	baseRetryMs?: number;
	maxRetryMs?: number;
	now?: () => number;
	/** Called once when an outage starts (first failure). */
	onFailure?: (health: AuditEventsSinkHealth, event: AuditEvent) => void;
	/** Called once when the queue drains after an outage. */
	onRecovered?: (health: AuditEventsSinkHealth) => void;
	logger?: Pick<Console, "error" | "info">;
}

export type AuditEventsSink = ((event: AuditEvent) => Promise<void>) & {
	health: () => AuditEventsSinkHealth;
	/** Force a drain now, ignoring the retry cooldown. */
	flush: () => Promise<void>;
};

const AUDIT_EVENTS_INSERT_SQL = `INSERT INTO audit_events (
	id, tenant_id, actor_id, actor_name, actor_roles,
	actor_permissions, branch_id, action, module,
	object_type, object_id, object_name, granted_by_id,
	source, result, ip, user_agent, request_id,
	correlation_id, before, after, changes, metadata,
	prev_hash, hash, tier, created_at
) VALUES (
	$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
	$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,
	to_timestamp($27 / 1000.0)
) ON CONFLICT (id) DO NOTHING`;

function auditEventParams(event: AuditEvent): unknown[] {
	return [
		event.id,
		event.tenantId,
		event.actorId,
		event.actorName ?? null,
		JSON.stringify(event.actorRoles ?? null),
		JSON.stringify(event.actorPermissions ?? null),
		event.branchId ?? null,
		event.action,
		event.module ?? null,
		event.objectType,
		event.objectId,
		event.objectName ?? null,
		event.grantedById ?? null,
		event.source ?? null,
		event.result ?? null,
		event.ip ?? null,
		event.userAgent ?? null,
		event.requestId ?? null,
		event.correlationId ?? null,
		JSON.stringify(event.before ?? null),
		JSON.stringify(event.after ?? null),
		JSON.stringify(event.changes),
		JSON.stringify(event.metadata ?? null),
		event.prevHash,
		event.hash,
		event.tier,
		event.timestamp,
	];
}

/**
 * Mirrors appended events into the audit_events table (migration 019)
 * when a database is wired. The snapshot-backed AuditStore remains
 * the read source today; this is a write-only mirror for future
 * query offload.
 *
 * Durability (Muse 006 work 003): a failure no longer disables the
 * sink for the process. Events queue in a bounded FIFO and retry
 * with exponential backoff, so a transient outage (DB restart,
 * migration applied late) backfills instead of silently losing the
 * mirror. The first failure and the recovery raise an alert + a
 * console line; queue overflow drops the newest event, counts it,
 * and alerts — loss is never silent. Auditing still never fails
 * the business request and never logs secrets (events are already
 * redacted by AuditStore.append; error text is not echoed).
 */
export function createAuditEventsSink(
	db: AuditEventsDatabase | undefined,
	options: AuditEventsSinkOptions = {},
): AuditEventsSink | undefined {
	if (!db || typeof db.query !== "function") return undefined;
	const maxQueue = Math.max(1, options.maxQueue ?? 1_000);
	const baseRetryMs = Math.max(1, options.baseRetryMs ?? 1_000);
	const maxRetryMs = Math.max(baseRetryMs, options.maxRetryMs ?? 60_000);
	const now = options.now ?? Date.now;
	const logger = options.logger ?? console;
	const queue: AuditEvent[] = [];
	const queuedIds = new Set<string>();
	let draining: Promise<void> | null = null;
	let retryTimer: ReturnType<typeof setTimeout> | null = null;
	let dropped = 0;
	let failures = 0;
	let consecutiveFailures = 0;
	let lastErrorAt: number | null = null;
	let lastSuccessAt: number | null = null;
	let nextRetryAt: number | null = null;
	let outageAlerted = false;

	const health = (): AuditEventsSinkHealth => ({
		state: consecutiveFailures > 0 ? "degraded" : "ok",
		queued: queue.length,
		dropped,
		failures,
		consecutiveFailures,
		lastErrorAt,
		lastSuccessAt,
		nextRetryAt,
	});

	const scheduleRetry = (): void => {
		if (retryTimer || nextRetryAt === null) return;
		const delay = Math.max(0, nextRetryAt - now());
		retryTimer = setTimeout(() => {
			retryTimer = null;
			void drain(false);
		}, delay);
		retryTimer.unref?.();
	};

	const drain = (force: boolean): Promise<void> => {
		if (draining) return draining;
		if (!force && nextRetryAt !== null && now() < nextRetryAt) {
			scheduleRetry();
			return Promise.resolve();
		}
		draining = (async () => {
			while (queue.length > 0) {
				const event = queue[0]!;
				try {
					await db.query(AUDIT_EVENTS_INSERT_SQL, auditEventParams(event));
				} catch {
					failures += 1;
					consecutiveFailures += 1;
					lastErrorAt = now();
					const backoff = Math.min(
						maxRetryMs,
						baseRetryMs * 2 ** (consecutiveFailures - 1),
					);
					nextRetryAt = lastErrorAt + backoff;
					if (!outageAlerted) {
						outageAlerted = true;
						logger.error(
							`audit_events sink failing (queued=${queue.length}); ` +
								"retrying with backoff, snapshot remains the read source",
						);
						try {
							options.onFailure?.(health(), event);
						} catch {
							// Alerting must never break the sink.
						}
					}
					scheduleRetry();
					return;
				}
				queue.shift();
				queuedIds.delete(event.id);
				lastSuccessAt = now();
				if (consecutiveFailures > 0) {
					consecutiveFailures = 0;
					nextRetryAt = null;
					if (outageAlerted) {
						outageAlerted = false;
						logger.info(
							`audit_events sink recovered (queued=${queue.length}, dropped=${dropped})`,
						);
						try {
							options.onRecovered?.(health());
						} catch {
							// Alerting must never break the sink.
						}
					}
				}
			}
		})().finally(() => {
			draining = null;
		});
		return draining;
	};

	const sink = (async (event: AuditEvent): Promise<void> => {
		if (queuedIds.has(event.id)) return;
		if (queue.length >= maxQueue) {
			dropped += 1;
			if (dropped === 1 || dropped % 100 === 0) {
				logger.error(
					`audit_events sink queue full (${maxQueue}); dropped=${dropped}`,
				);
				try {
					options.onFailure?.(health(), event);
				} catch {
					// Alerting must never break the sink.
				}
			}
			return;
		}
		queue.push(event);
		queuedIds.add(event.id);
		await drain(false);
	}) as AuditEventsSink;
	sink.health = health;
	sink.flush = () => drain(true);
	return sink;
}

/**
 * Owns the shared AuditStore instance for the API process: modules that
 * emit audit events (e.g. user-accounts) import this module and inject
 * the same store the audit-log endpoints read from.
 */
@Module({
	controllers: [AuditLogsController],
	providers: [
		{
			provide: InMemoryAlertSink,
			useFactory: () =>
				registerPersistentStore(
					"audit-activity:InMemoryAlertSink",
					new InMemoryAlertSink(),
				),
		},
		{
			provide: AuditStore,
			inject: [InMemoryAlertSink, { token: DATABASE, optional: true }],
			useFactory: (sink: InMemoryAlertSink, db?: AuditEventsDatabase) => {
				const store = registerPersistentStore(
					"audit-activity:AuditStore",
					new AuditStore(sink),
				);
				// Durability: the snapshot is the read source, so a
				// sensitive event (or a degraded mirror) checkpoints
				// it within ~250ms instead of waiting for the 5s
				// interval pass — a hard crash then loses at most
				// that window for the events that matter most.
				let flushTimer: ReturnType<typeof setTimeout> | null = null;
				const checkpointSoon = (): void => {
					if (flushTimer) return;
					flushTimer = setTimeout(() => {
						flushTimer = null;
						void flushPersistentStore("audit-activity:AuditStore").catch(
							(error) =>
								console.error("audit snapshot flush failed:", error),
						);
					}, 250);
					flushTimer.unref?.();
				};
				const mirror = createAuditEventsSink(db, {
					onFailure: (health, event) => {
						sink.notify({
							tenantId: event.tenantId,
							eventId: event.id,
							action: "audit.sink_failed",
							actorId: "system",
							objectType: "audit-sink",
							objectId: `queued:${health.queued}`,
							timestamp: Date.now(),
						});
						checkpointSoon();
					},
					onRecovered: (health) => {
						sink.notify({
							tenantId: "platform",
							eventId: "audit-sink",
							action: "audit.sink_recovered",
							actorId: "system",
							objectType: "audit-sink",
							objectId: `dropped:${health.dropped}`,
							timestamp: Date.now(),
						});
					},
				});
				store.setAppendSink((event) => {
					if (isSensitiveAction(event.action)) checkpointSoon();
					return mirror?.(event);
				});
				return store;
			},
		},
		{
			provide: QueryAuditLogs,
			inject: [AuditStore],
			useFactory: (store: AuditStore) => new QueryAuditLogs(store),
		},
		{
			provide: GetUserTimeline,
			inject: [AuditStore],
			useFactory: (store: AuditStore) => new GetUserTimeline(store),
		},
		{
			provide: GetAuditEvent,
			inject: [AuditStore],
			useFactory: (store: AuditStore) => new GetAuditEvent(store),
		},
		{
			provide: Up26AuditService,
			inject: [AuditStore, InMemoryAlertSink],
			useFactory: (store: AuditStore, sink: InMemoryAlertSink) =>
				registerPersistentStore(
					"audit-activity:Up26AuditService",
					new Up26AuditService(store, sink),
				),
		},
		{
			provide: ListAuditAlerts,
			inject: [InMemoryAlertSink],
			useFactory: (sink: InMemoryAlertSink) => new ListAuditAlerts(sink),
		},
	],
	exports: [AuditStore, InMemoryAlertSink, Up26AuditService],
})
export class AuditActivityModule {}
