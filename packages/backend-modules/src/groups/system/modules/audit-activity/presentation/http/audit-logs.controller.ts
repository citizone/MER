import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, SetMetadata } from '@nestjs/common';
import { GetUserTimeline, QueryAuditLogs } from '../../application/query-audit-log';
import { AUDIT_READ_PERMISSION } from './permission';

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
 * Audit trail read API (AUD-03, AUD-04). Read-only by design: the audit
 * store is append-only, so this controller exposes queries and the user
 * behaviour timeline — never a mutation endpoint.
 */
@Controller({ path: 'orgs/:orgId/audit-logs', version: '1' })
export class AuditLogsController {
  constructor(
    @Inject(QueryAuditLogs) private readonly queryLogs: QueryAuditLogs,
    @Inject(GetUserTimeline) private readonly timeline: GetUserTimeline,
  ) {}

  @Get()
  @SetMetadata(AUDIT_READ_PERMISSION, 'audit-activity.read')
  async list(@Param('orgId', new ParseUUIDPipe()) orgId: string, @Query() query: AuditLogQuery) {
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

  @Get('timeline/:userId')
  @SetMetadata(AUDIT_READ_PERMISSION, 'audit-activity.read')
  async userTimeline(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('userId') userId: string,
    @Query() query: { page?: string; pageSize?: string },
  ) {
    return { data: this.timeline.execute(orgId, userId, { page: query.page, pageSize: query.pageSize }) };
  }
}
