import { merGet, merPost, type PageResult } from "./api";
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
// Admin upgrade (2027-01-01): server-side search/filter options
// (module/source/result/actor/action), per-record history, retention
// policy + apply, and the filtered server CSV export. The newer event
// fields (actorName/module/source/result/ip/…) are optional so older
// payloads keep rendering.
// ─────────────────────────────────────────────────────────────────────────────

export type AuditTier = "hot" | "cold";
export type AuditResult = "allowed" | "denied" | (string & {});

export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface AuditEvent {
  id: string;
  tenantId: string;
  actorId: string;
  /** Display name of the actor when the backend resolves it. */
  actorName?: string;
  /** Roles the actor held at action time. */
  actorRoles?: string[];
  action: string;
  /** Owning module slug (e.g. "catalog"), when classified. */
  module?: string;
  /** Origin of the action: admin / api / storefront / system / … */
  source?: string;
  /** Permission outcome: allowed / denied. */
  result?: AuditResult;
  ip?: string;
  userAgent?: string;
  branchId?: string;
  branchName?: string;
  objectType: string;
  objectId: string;
  /** Human name of the record (product/customer/…) when resolved. */
  objectName?: string;
  /** Who granted the permission behind a sensitive action, if any. */
  grantedById?: string;
  grantedByName?: string;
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
  actorName?: string;
  objectType: string;
  objectId: string;
  objectName?: string;
  timestamp: number;
}

export interface AuditFilter {
  /** Free-text search; the server matches accent-insensitively. */
  q?: string;
  module?: string;
  source?: string;
  result?: string;
  actorId?: string;
  action?: string;
  objectType?: string;
  objectId?: string;
  /** ISO date (yyyy-mm-dd) lower bound, inclusive. */
  from?: string;
  /** ISO date (yyyy-mm-dd) upper bound, inclusive. */
  to?: string;
}

/** One seeded select option for the filter bar. */
export interface AuditOption {
  value: string;
  label: string;
}

export interface AuditFilterOptions {
  modules: AuditOption[];
  actions: AuditOption[];
  objectTypes: AuditOption[];
  actors: AuditOption[];
  sources: AuditOption[];
  results: AuditOption[];
}

export interface AuditRetention {
  /** Days an event stays in the hot tier before archiving. */
  hotDays: number | null;
  hotCount: number | null;
  coldCount: number | null;
  totalCount: number | null;
  /** Events moved hot → cold by an apply call, when reported. */
  movedCount: number | null;
}

const base = (orgId: string) => `/orgs/${encodeURIComponent(orgId)}/audit-logs`;

export const auditOrgId = (): string => getDefaultOrgId();

/** Shortened identifier for display (never a raw UUID on screen). */
export function shortAuditId(id: string | null | undefined): string {
  const text = String(id ?? "").trim();
  if (!text) return "—";
  return text.length > 12 ? `${text.slice(0, 8)}…` : text;
}

/**
 * Query params for the log list / CSV export: trimmed, blanks dropped
 * so an untouched filter never narrows the result set.
 */
export function buildAuditFilterParams(
  filter: AuditFilter = {}
): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(filter)) {
    const text = typeof value === "string" ? value.trim() : "";
    if (text) params[key] = text;
  }
  return params;
}

/**
 * Normalise one options list from the backend. Accepts plain strings
 * and { value, label } objects (plus id/name shaped actor rows), drops
 * blanks/duplicates, keeps server order.
 */
export function normalizeAuditOptions(raw: unknown): AuditOption[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const options: AuditOption[] = [];
  for (const item of raw) {
    let value = "";
    let label = "";
    if (typeof item === "string" || typeof item === "number") {
      value = String(item).trim();
      label = value;
    } else if (item && typeof item === "object") {
      const row = item as Record<string, unknown>;
      const rawValue = row.value ?? row.id ?? row.actorId ?? row.key;
      const rawLabel =
        row.label ?? row.name ?? row.actorName ?? row.displayName ?? rawValue;
      value = rawValue == null ? "" : String(rawValue).trim();
      label = rawLabel == null ? value : String(rawLabel).trim() || value;
    }
    if (!value || seen.has(value)) continue;
    seen.add(value);
    options.push({ value, label });
  }
  return options;
}

export function normalizeAuditFilterOptions(
  raw: unknown
): AuditFilterOptions {
  const data = (raw ?? {}) as Record<string, unknown>;
  return {
    modules: normalizeAuditOptions(data.modules),
    actions: normalizeAuditOptions(data.actions),
    objectTypes: normalizeAuditOptions(data.objectTypes),
    actors: normalizeAuditOptions(data.actors),
    sources: normalizeAuditOptions(data.sources),
    results: normalizeAuditOptions(data.results),
  };
}

const asCount = (value: unknown): number | null => {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) && value !== null && value !== undefined && value !== ""
    ? num
    : null;
};

/** Retention payloads vary by backend revision; read every known key. */
export function normalizeAuditRetention(raw: unknown): AuditRetention {
  const data = (raw ?? {}) as Record<string, unknown>;
  const policy = (data.policy ?? data.retention ?? {}) as Record<
    string,
    unknown
  >;
  const pick = (...keys: string[]): number | null => {
    for (const key of keys) {
      const fromData = asCount(data[key]);
      if (fromData !== null) return fromData;
      const fromPolicy = asCount(policy[key]);
      if (fromPolicy !== null) return fromPolicy;
    }
    return null;
  };
  const hotCount = pick("hotCount", "hot", "hotEvents", "hotTotal");
  const coldCount = pick("coldCount", "cold", "coldEvents", "coldTotal");
  return {
    hotDays: pick("hotDays", "retentionDays", "hotRetentionDays", "days"),
    hotCount,
    coldCount,
    totalCount:
      pick("totalCount", "total", "totalEvents") ??
      (hotCount !== null && coldCount !== null ? hotCount + coldCount : null),
    movedCount: pick("movedCount", "markedCold", "moved", "archivedCount", "archived"),
  };
}

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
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

// ── Queries ────────────────────────────────────────────────────────────────
export async function queryAuditLogs(
  orgId: string,
  filter: AuditFilter = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditEvent>> {
  return toPage<AuditEvent>(
    await merGet<any>(`${base(orgId)}`, {
      params: { ...buildAuditFilterParams(filter), page, pageSize },
    }),
    page,
    pageSize
  );
}

export async function getAuditEvent(
  orgId: string,
  eventId: string
): Promise<AuditEvent> {
  return merGet<AuditEvent>(`${base(orgId)}/${encodeURIComponent(eventId)}`);
}

/** Seeded filter options (modules/actions/actors/sources/results). */
export async function getAuditFilterOptions(
  orgId: string
): Promise<AuditFilterOptions> {
  return normalizeAuditFilterOptions(
    await merGet<unknown>(`${base(orgId)}/options`)
  );
}

/** Full history of one record, newest first. */
export async function getRecordHistory(
  orgId: string,
  objectType: string,
  objectId: string,
  page = 1,
  pageSize = 10
): Promise<PageResult<AuditEvent>> {
  return toPage<AuditEvent>(
    await merGet<any>(
      `${base(orgId)}/records/${encodeURIComponent(objectType)}/${encodeURIComponent(objectId)}/history`,
      { params: { page, pageSize } }
    ),
    page,
    pageSize
  );
}

export async function listAuditAlerts(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditAlert>> {
  return toPage<AuditAlert>(
    await merGet<any>(`${base(orgId)}/alerts`, { params: { page, pageSize } }),
    page,
    pageSize
  );
}

export async function getUserTimeline(
  orgId: string,
  userId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<AuditEvent>> {
  return toPage<AuditEvent>(
    await merGet<any>(
      `${base(orgId)}/timeline/${encodeURIComponent(userId)}`,
      { params: { page, pageSize } }
    ),
    page,
    pageSize
  );
}

// ── Retention ──────────────────────────────────────────────────────────────
export async function getAuditRetention(
  orgId: string
): Promise<AuditRetention> {
  return normalizeAuditRetention(
    await merGet<unknown>(`${base(orgId)}/retention`)
  );
}

/** Archive events past the hot window; returns the refreshed policy. */
export async function applyAuditRetention(
  orgId: string
): Promise<AuditRetention> {
  return normalizeAuditRetention(
    await merPost<unknown>(`${base(orgId)}/retention/apply`, {})
  );
}

// ── Export ─────────────────────────────────────────────────────────────────
/**
 * Server CSV export with the current filter applied. The endpoint
 * answers text/csv; tolerate a JSON envelope carrying the CSV in a
 * csv/content/data field (same pattern as the platform inbox export).
 * Errors propagate — the caller shows them, never a silent empty file.
 */
export async function exportAuditLogsCsv(
  orgId: string,
  filter: AuditFilter = {}
): Promise<string> {
  const data = await merGet<unknown>(`${base(orgId)}/export.csv`, {
    params: buildAuditFilterParams(filter),
    responseType: "text",
  });
  if (typeof data === "string") return data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["csv", "content", "data"]) {
      if (typeof record[key] === "string") return record[key] as string;
    }
  }
  return "";
}

/**
 * Server Excel (.xlsx) export with the current filter applied.
 * Binary response; errors propagate like the CSV export.
 */
export async function exportAuditLogsXlsx(
  orgId: string,
  filter: AuditFilter = {}
): Promise<Blob> {
  const data = await merGet<Blob>(`${base(orgId)}/export.xlsx`, {
    params: buildAuditFilterParams(filter),
    responseType: "blob",
  });
  return data instanceof Blob
    ? data
    : new Blob([data as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
}
