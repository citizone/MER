import { Module } from "@nestjs/common";
import { AuditStore, InMemoryAlertSink } from "@mer/backend-platform";
import {
    GetAuditEvent,
    GetUserTimeline,
    ListAuditAlerts,
    QueryAuditLogs,
} from "./application/query-audit-log";
import { AuditLogsController } from "./presentation/http/audit-logs.controller";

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
            useFactory: () => new InMemoryAlertSink(),
        },
        {
            provide: AuditStore,
            inject: [InMemoryAlertSink],
            useFactory: (sink: InMemoryAlertSink) => new AuditStore(sink),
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
            provide: ListAuditAlerts,
            inject: [InMemoryAlertSink],
            useFactory: (sink: InMemoryAlertSink) => new ListAuditAlerts(sink),
        },
    ],
    exports: [AuditStore, InMemoryAlertSink],
})
export class AuditActivityModule {}
