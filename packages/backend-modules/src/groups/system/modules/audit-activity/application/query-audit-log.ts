import {
	ApiError,
	paginate,
	parsePageQuery,
	toCsv,
} from "@mer/backend-platform";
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

	/**
	 * CONT-BE-2112 audit export: spreadsheet-safe CSV of the filtered
	 * trail for one tenant, capped at 5,000 events. Before/after diffs
	 * are NOT exported (they can carry sensitive values); the hash
	 * chain columns are, so an exported slice stays verifiable.
	 */
	exportCsv(tenantId: string, filter: AuditQueryFilter): string {
		const rows: unknown[][] = [];
		let pageNo = 1;
		for (;;) {
			const result = this.store.query(tenantId, filter, {
				page: pageNo,
				pageSize: 200,
			});
			for (const event of result.items) {
				rows.push([
					event.id,
					new Date(event.timestamp).toISOString(),
					event.actorId,
					event.action,
					event.objectType,
					event.objectId,
					event.requestId ?? "",
					event.correlationId ?? "",
					event.tier,
					event.prevHash,
					event.hash,
					event.changes.map((change) => change.field).join(";"),
				]);
				if (rows.length >= 5_000) break;
			}
			if (
				rows.length >= 5_000 ||
				result.items.length === 0 ||
				pageNo >= result.totalPages
			)
				break;
			pageNo += 1;
		}
		return toCsv(
			[
				"id", "timestamp", "actorId", "action", "objectType",
				"objectId", "requestId", "correlationId", "tier", "prevHash",
				"hash", "changedFields",
			],
			rows,
		);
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
