import {
	ApiError,
	paginate,
	parsePageQuery,
	toCsv,
	toXlsx,
} from "@mer/backend-platform";
import type {
	AuditAlert,
	AuditEvent,
	AuditFilterOptions,
	AuditQueryFilter,
	AuditRetentionStats,
	AuditStore,
	InMemoryAlertSink,
	PaginatedResult,
} from "@mer/backend-platform";

const EXPORT_HEADER = [
	"id",
	"timestamp",
	"actorId",
	"actorName",
	"action",
	"module",
	"objectType",
	"objectId",
	"objectName",
	"source",
	"result",
	"ip",
	"branchId",
	"requestId",
	"correlationId",
	"tier",
	"prevHash",
	"hash",
	"changedFields",
] as const;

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
		return toCsv(EXPORT_HEADER, this.exportRows(tenantId, filter));
	}

	/**
	 * Excel twin of exportCsv: same filtered rows, same 5,000 cap,
	 * same redaction (no before/after values, hash chain included).
	 * Rendered by the dependency-free OOXML writer in backend-platform.
	 */
	exportXlsx(tenantId: string, filter: AuditQueryFilter): Buffer {
		return toXlsx(
			EXPORT_HEADER,
			this.exportRows(tenantId, filter),
			"Audit logs",
		);
	}

	private exportRows(
		tenantId: string,
		filter: AuditQueryFilter,
	): unknown[][] {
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
					event.actorName ?? "",
					event.action,
					event.module ?? "",
					event.objectType,
					event.objectId,
					event.objectName ?? "",
					event.source ?? "",
					event.result ?? "",
					event.ip ?? "",
					event.branchId ?? "",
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
		return rows;
	}

	/** Distinct filter values for the admin selects (seeded enums
	 * for source/result, observed values for the rest). */
	options(tenantId: string): AuditFilterOptions {
		return this.store.options(tenantId);
	}

	/**
	 * Full history of one record (objectType + objectId), newest
	 * first, paginated, tenant-isolated. Extra filters (q, action,
	 * actor, source, result, window) narrow within the record.
	 */
	recordHistory(
		tenantId: string,
		objectType: string,
		objectId: string,
		filter: AuditQueryFilter = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AuditEvent> {
		return this.store.query(
			tenantId,
			{ ...filter, objectType, objectId },
			pageInput,
		);
	}

	/** Retention policy + hot/cold counts for one tenant. */
	retention(tenantId: string): AuditRetentionStats {
		return this.store.retentionStats(tenantId);
	}

	/**
	 * Runs the retention sweep for one tenant (hot -> cold marking,
	 * never deletion). Optionally updates the hot window first.
	 */
	applyRetention(
		tenantId: string,
		input: { hotRetentionDays?: number; now?: number } = {},
	): AuditRetentionStats & { markedCold: number } {
		if (input.hotRetentionDays !== undefined) {
			if (
				!Number.isFinite(input.hotRetentionDays) ||
				input.hotRetentionDays < 1 ||
				input.hotRetentionDays > 3650
			) {
				throw new ApiError(
					"INVALID_RETENTION",
					"hotRetentionDays must be between 1 and 3650",
					400,
				);
			}
			this.store.setRetentionPolicy(tenantId, {
				hotRetentionDays: input.hotRetentionDays,
			});
		}
		const markedCold = this.store.applyRetention(
			input.now ?? Date.now(),
			tenantId,
		);
		return { ...this.store.retentionStats(tenantId), markedCold };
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
