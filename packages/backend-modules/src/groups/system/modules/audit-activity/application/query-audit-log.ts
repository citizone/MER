import { ApiError, paginate, parsePageQuery } from "@mer/backend-platform";
import type {
    AuditAlert,
    AuditEvent,
    AuditQueryFilter,
    AuditStore,
    InMemoryAlertSink,
    PaginatedResult,
} from "@mer/backend-platform";

/** Filtered audit-log query for one tenant (AUD-03). */
export class QueryAuditLogs {
    constructor(private readonly store: AuditStore) {}

    execute(
        tenantId: string,
        filter: AuditQueryFilter,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AuditEvent> {
        return this.store.query(tenantId, filter, pageInput);
    }
}

/** Behaviour timeline for one user inside a tenant (AUD-04). */
export class GetUserTimeline {
    constructor(private readonly store: AuditStore) {}

    execute(
        tenantId: string,
        userId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AuditEvent> {
        return this.store.timeline(tenantId, userId, pageInput);
    }
}

/** Single audit event lookup for one tenant (ARCH-18). */
export class GetAuditEvent {
    constructor(private readonly store: AuditStore) {}

    execute(tenantId: string, eventId: string): AuditEvent {
        const event = this.store.getById(tenantId, eventId);
        if (!event)
            throw new ApiError(
                "AUDIT_EVENT_NOT_FOUND",
                "Audit event not found",
                404,
            );
        return event;
    }
}

/**
 * Sensitive-action alerts raised for one tenant (ARCH-18), newest first.
 * Reads the same alert sink the AuditStore publishes to, filtered to the
 * requesting tenant.
 */
export class ListAuditAlerts {
    constructor(private readonly sink: InMemoryAlertSink) {}

    execute(
        tenantId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AuditAlert> {
        const query = parsePageQuery(pageInput ?? {});
        const normalized = tenantId.toLowerCase();
        const matched = this.sink.alerts
            .filter((alert) => alert.tenantId === normalized)
            .sort((a, b) => b.timestamp - a.timestamp);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }
}
