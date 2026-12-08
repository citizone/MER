import { merGet, USE_MOCK, type PageResult } from "./api";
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const EV1 = "ae111111-1111-4111-8111-111111111111";
const EV2 = "ae222222-2222-4222-8222-222222222222";
const EV3 = "ae333333-3333-4333-8333-333333333333";
const T0 = 1733500000000;

const mockEvents: AuditEvent[] = [
  {
    id: EV1,
    tenantId: "mock",
    actorId: "ua111111-1111-4111-8111-111111111111",
    action: "permission.granted",
    objectType: "user-account",
    objectId: "ua222222-2222-4222-8222-222222222222",
    correlationId: "corr-mock-1",
    timestamp: T0 + 7200000,
    changes: [{ field: "jobRoles", from: ["cashier"], to: ["cashier", "salesperson"] }],
    prevHash: "0".repeat(16),
    hash: "a1b2c3d4e5f6a7b8",
    tier: "hot",
  },
  {
    id: EV2,
    tenantId: "mock",
    actorId: "ua111111-1111-4111-8111-111111111111",
    action: "product.price.updated",
    objectType: "product",
    objectId: "DT-XIAOMI-14",
    timestamp: T0 + 3600000,
    before: { price: 6990000 },
    after: { price: 6490000 },
    changes: [{ field: "price", from: 6990000, to: 6490000 }],
    prevHash: "f0e1d2c3b4a59687",
    hash: "0".repeat(16),
    tier: "hot",
  },
  {
    id: EV3,
    tenantId: "mock",
    actorId: "ua999999-9999-4999-8999-999999999999",
    action: "auth.login_failed",
    objectType: "user-account",
    objectId: "ua222222-2222-4222-8222-222222222222",
    timestamp: T0,
    changes: [],
    metadata: { attempts: 3 },
    prevHash: "1234567890abcdef",
    hash: "f0e1d2c3b4a59687",
    tier: "hot",
  },
];

const mockAlerts: AuditAlert[] = [
  {
    tenantId: "mock",
    eventId: EV1,
    action: "permission.granted",
    actorId: "ua111111-1111-4111-8111-111111111111",
    objectType: "user-account",
    objectId: "ua222222-2222-4222-8222-222222222222",
    timestamp: T0 + 7200000,
  },
  {
    tenantId: "mock",
    eventId: EV3,
    action: "auth.login_failed",
    actorId: "ua999999-9999-4999-8999-999999999999",
    objectType: "user-account",
    objectId: "ua222222-2222-4222-8222-222222222222",
    timestamp: T0,
  },
];

// ── Queries ────────────────────────────────────────────────────────────────
export async function queryAuditLogs(
  orgId: string,
  filter: AuditFilter = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditEvent>> {
  if (USE_MOCK) {
    const all = mockEvents.filter(
      e =>
        (!filter.actorId || e.actorId === filter.actorId) &&
        (!filter.action || e.action.includes(filter.action)) &&
        (!filter.objectType || e.objectType === filter.objectType) &&
        (!filter.objectId || e.objectId === filter.objectId)
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
  return pageOf<AuditEvent>(base(orgId), { ...filter, page, pageSize });
}

export async function getAuditEvent(
  orgId: string,
  eventId: string
): Promise<AuditEvent> {
  if (USE_MOCK) {
    return mockDelay(mockEvents.find(e => e.id === eventId) ?? mockEvents[0]);
  }
  return merGet<AuditEvent>(`${base(orgId)}/${eventId}`);
}

export async function listAuditAlerts(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditAlert>> {
  if (USE_MOCK) return mockDelay(mockPage(mockAlerts, page, pageSize));
  return pageOf<AuditAlert>(`${base(orgId)}/alerts`, { page, pageSize });
}

export async function getUserTimeline(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditEvent>> {
  if (USE_MOCK) {
    return mockDelay(
      mockPage(mockEvents.filter(e => e.actorId === userId), page, pageSize)
    );
  }
  return pageOf<AuditEvent>(`${base(orgId)}/timeline/${userId}`, {
    page,
    pageSize,
  });
}
