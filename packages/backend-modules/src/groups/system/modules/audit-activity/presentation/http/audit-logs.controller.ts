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
} from "@nestjs/common";
import {
	GetAuditEvent,
	GetUserTimeline,
	ListAuditAlerts,
	QueryAuditLogs,
} from "../../application/query-audit-log";
import { Up26AuditService } from "../../application/up26-audit.service";
import { AUDIT_READ_PERMISSION } from "./permission";

interface AuditLogQuery {
	actorId?: string;
	action?: string;
	objectType?: string;
	objectId?: string;
	from?: string;
	to?: string;
	page?: string;
	pageSize?: string;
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
			data: this.queryLogs.execute(
				orgId,
				{
					actorId: query.actorId,
					action: query.action,
					objectType: query.objectType,
					objectId: query.objectId,
					from: parseTimestamp(query.from),
					to: parseTimestamp(query.to),
				},
				{ page: query.page, pageSize: query.pageSize },
			),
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
	@Get("export.csv")
	@SetMetadata(AUDIT_READ_PERMISSION, "audit-activity.read")
	@Header("Content-Type", "text/csv; charset=utf-8")
	@Header(
		"Content-Disposition",
		'attachment; filename="mer-audit-logs.csv"',
	)
	async exportCsv(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: AuditLogQuery,
	) {
		return this.queryLogs.exportCsv(orgId, {
			actorId: query.actorId,
			action: query.action,
			objectType: query.objectType,
			objectId: query.objectId,
			from: parseTimestamp(query.from),
			to: parseTimestamp(query.to),
		});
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
