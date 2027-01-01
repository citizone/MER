import {
	Body,
	Controller,
	Get,
	Header,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
	StreamableFile,
} from "@nestjs/common";
import {
	GetAuditEvent,
	GetUserTimeline,
	ListAuditAlerts,
	QueryAuditLogs,
} from "../../application/query-audit-log";
import { Up26AuditService } from "../../application/up26-audit.service";
import { AUDIT_READ_PERMISSION } from "./permission";
import { isAuditResult, isAuditSource } from "@mer/backend-platform";
import type { AuditQueryFilter } from "@mer/backend-platform";

interface AuditLogQuery {
	actorId?: string;
	action?: string;
	objectType?: string;
	objectId?: string;
	module?: string;
	source?: string;
	result?: string;
	q?: string;
	from?: string;
	to?: string;
	page?: string;
	pageSize?: string;
}

/** Shared list/export/history filter; unknown source/result values
 * are ignored rather than erroring the read. */
function toAuditFilter(query: AuditLogQuery): AuditQueryFilter {
	return {
		actorId: query.actorId,
		action: query.action,
		objectType: query.objectType,
		objectId: query.objectId,
		module: query.module,
		source: isAuditSource(query.source) ? query.source : undefined,
		result: isAuditResult(query.result) ? query.result : undefined,
		q: query.q?.slice(0, 200),
		from: parseTimestamp(query.from),
		to: parseTimestamp(query.to),
	};
}

function parseTimestamp(value?: string): number | undefined {
	if (!value) return undefined;
	const parsed = Date.parse(value);
	return Number.isNaN(parsed) ? undefined : parsed;
}

/**
 * Audit trail read API (AUD-03, AUD-04; ARCH-18 additions). Read-only by
 * design: the audit store is append-only, so this controller exposes
 * queries, single-event lookup, the sensitive-action alerts and the user
 * behaviour timeline. The one mutation is anomalies/scan, which
 * persists detected anomalies and therefore requires manage.
 */
@Controller({ path: "orgs/:orgId/audit-logs", version: "1" })
export class AuditLogsController {
	constructor(
		@Inject(QueryAuditLogs) private readonly queryLogs: QueryAuditLogs,
		@Inject(GetUserTimeline) private readonly timeline: GetUserTimeline,
		@Inject(GetAuditEvent) private readonly getEvent: GetAuditEvent,
		@Inject(ListAuditAlerts) private readonly alerts: ListAuditAlerts,
		@Inject(Up26AuditService) private readonly up26: Up26AuditService,
	) {}

	@Get()
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async list(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: AuditLogQuery,
	) {
		return {
			data: this.queryLogs.execute(orgId, toAuditFilter(query), {
				page: query.page,
				pageSize: query.pageSize,
			}),
		};
	}

	@Get("alerts")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async listAlerts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: { page?: string; pageSize?: string },
	) {
		return {
			data: this.alerts.execute(orgId, {
				page: query.page,
				pageSize: query.pageSize,
			}),
		};
	}

	// ── AUD-UP26 ──────────────────────────────────────────────────────

	@Get("alerts/feed")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async sensitiveAlertFeed(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("since") since?: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: this.up26.sensitiveAlertFeed(orgId, {
				since: since === undefined ? undefined : Number(since),
				limit: limit === undefined ? undefined : Number(limit),
			}),
		};
	}

	@Post("trace-package")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async tracePackage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26AuditService["tracePackage"]>[1],
	) {
		return { data: this.up26.tracePackage(orgId, body ?? {}) };
	}

	// Scan persists detected anomalies (listAnomalies reads them back),
	// so it is a write: manage, not read.
	@Post("anomalies/scan")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.manage")
	async scanAnomalies(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26AuditService["scanAnomalies"]>[1],
	) {
		return { data: this.up26.scanAnomalies(orgId, body ?? {}) };
	}

	@Get("anomalies")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async listAnomalies(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listAnomalies(orgId) };
	}

	// CONT-BE-2112: filtered audit export (declared before :eventId).
	// Permission stays audit-activity.read (the role catalog also has
	// .manage, but read-only auditors legitimately export); every
	// export is itself audit-logged as audit.export by the global
	// AuditLogInterceptor.
	@Get("export.csv")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	@Header("Content-Type", "text/csv; charset=utf-8")
	@Header("Content-Disposition", 'attachment; filename="mer-audit-logs.csv"')
	async exportCsv(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: AuditLogQuery,
	) {
		return this.queryLogs.exportCsv(orgId, toAuditFilter(query));
	}

	// Excel twin of export.csv: same filter, permission and
	// audit.export logging (AuditLogInterceptor classifies
	// export.xlsx as an export read). OOXML rendered dependency-free
	// by backend-platform toXlsx; before/after values stay redacted.
	@Get("export.xlsx")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async exportXlsx(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: AuditLogQuery,
	) {
		// StreamableFile: a bare Buffer return is JSON-serialised by
		// Nest instead of being sent as binary.
		return new StreamableFile(
			this.queryLogs.exportXlsx(orgId, toAuditFilter(query)),
			{
				type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
				disposition: 'attachment; filename="mer-audit-logs.xlsx"',
			},
		);
	}

	// Distinct filter values for the admin selects; source/result
	// always carry the full seeded enum.
	@Get("options")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async options(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.queryLogs.options(orgId) };
	}

	// History of one record, newest first (declared before :eventId).
	@Get("records/:objectType/:objectId/history")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async recordHistory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectType") objectType: string,
		@Param("objectId") objectId: string,
		@Query() query: AuditLogQuery,
	) {
		return {
			data: this.queryLogs.recordHistory(
				orgId,
				objectType.slice(0, 128),
				objectId.slice(0, 256),
				toAuditFilter(query),
				{ page: query.page, pageSize: query.pageSize },
			),
		};
	}

	@Get("retention")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async retention(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.queryLogs.retention(orgId) };
	}

	// Retention sweep is a write (hot -> cold marking): manage.
	// Append-only still holds — nothing is updated in place besides
	// the tier marker and nothing is ever deleted.
	@Post("retention/apply")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.manage")
	async applyRetention(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { hotRetentionDays?: number } | undefined,
	) {
		return {
			data: this.queryLogs.applyRetention(orgId, {
				hotRetentionDays: body?.hotRetentionDays,
			}),
		};
	}

	@Get("timeline/:userId")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async userTimeline(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("userId") userId: string,
		@Query() query: { page?: string; pageSize?: string },
	) {
		return {
			data: this.timeline.execute(orgId, userId, {
				page: query.page,
				pageSize: query.pageSize,
			}),
		};
	}

	@Get(":eventId")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	async get(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("eventId", new ParseUUIDPipe()) eventId: string,
	) {
		return { data: this.getEvent.execute(orgId, eventId) };
	}
}
