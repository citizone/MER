import { Module } from "@nestjs/common";
import {
	AuditStore,
	DATABASE,
	InMemoryAlertSink,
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

/**
 * Mirrors appended events into the audit_events table (migration 019)
 * when a database is wired. The snapshot-backed AuditStore remains
 * the read source today; this is a write-only mirror for future
 * query offload. First failure (e.g. migration not yet applied on an
 * old production database) disables the sink for the process —
 * auditing never fails the business request and never logs secrets
 * (events are already redacted by AuditStore.append).
 */
export function createAuditEventsSink(
	db: AuditEventsDatabase | undefined,
): ((event: AuditEvent) => Promise<void>) | undefined {
	if (!db || typeof db.query !== "function") return undefined;
	let disabled = false;
	return async (event: AuditEvent) => {
		if (disabled) return;
		try {
			await db.query(
				`INSERT INTO audit_events (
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
				) ON CONFLICT (id) DO NOTHING`,
				[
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
				],
			);
		} catch {
			disabled = true;
		}
	};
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
				store.setAppendSink(createAuditEventsSink(db));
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
