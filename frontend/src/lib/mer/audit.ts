import { merGet, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// audit-activity API surface (frontend Phase 6 — FE-15 system screens).
//
// Read-only by design (AUD-03/AUD-04): the audit store is append-only,
// so this surface exposes the filtered log query, single-event lookup,
// the sensitive-action alerts (AUD-07) and the per-user behaviour
// timeline. Mirrors packages/backend-platform/src/audit/audit-event.ts
// and the audit-logs controller 1:1. Events link into a per-tenant
// hash chain; before/after snapshots are stored redacted.
//
// ─────────────────────────────────────────────────────────────────────────────

export type AuditTier = "hot" | "cold";

export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface AuditEvent {
  id: string;
  tenantId: string;
  actorId: string;
  action: string;
  objectType: string;
  objectId: string;
  requestId?: string;
  correlationId?: string;
  timestamp: number;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  changes: FieldChange[];
  metadata?: Record<string, unknown>;
  prevHash: string;
  hash: string;
  tier: AuditTier;
}

export interface AuditAlert {
  tenantId: string;
  eventId: string;
  action: string;
  actorId: string;
  objectType: string;
  objectId: string;
  timestamp: number;
}

export interface AuditFilter {
  actorId?: string;
  action?: string;
  objectType?: string;
  objectId?: string;
  from?: string;
  to?: string;
}

const base = (orgId: string) => `/orgs/${orgId}/audit-logs`;

export const auditOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

const EV1 = "ae111111-1111-4111-8111-111111111111";
const EV2 = "ae222222-2222-4222-8222-222222222222";
const EV3 = "ae333333-3333-4333-8333-333333333333";
const T0 = 1733500000000;

// ── Queries ────────────────────────────────────────────────────────────────
export async function queryAuditLogs(
  orgId: string,
  filter: AuditFilter = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditEvent>> {
    return pageOf<AuditEvent>(base(orgId), { ...filter, page, pageSize });
}

export async function getAuditEvent(
  orgId: string,
  eventId: string
): Promise<AuditEvent> {
    return merGet<AuditEvent>(`${base(orgId)}/${eventId}`);
}

export async function listAuditAlerts(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditAlert>> {
    return pageOf<AuditAlert>(`${base(orgId)}/alerts`, { page, pageSize });
}

export async function getUserTimeline(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditEvent>> {
    return pageOf<AuditEvent>(`${base(orgId)}/timeline/${userId}`, {
    page,
    pageSize,
  });
}
