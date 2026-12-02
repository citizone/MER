import type { AuditEvent, AuditQueryFilter, AuditStore, PaginatedResult } from '@mer/backend-platform';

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
