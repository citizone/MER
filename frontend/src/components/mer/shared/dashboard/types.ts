// ─────────────────────────────────────────────────────────────────────────────
// Shared per-module dashboard kit — types + pure aggregation helpers.
//
// Data honesty contract (docs/admin-ui-principles.md):
//  • Every number rendered by the kit is aggregated from a real API
//    response fetched for the signed-in organisation. Nothing is mocked,
//    seeded in the frontend, or invented.
//  • List endpoints are fetched once with page=1&pageSize=100 (the ARCH-03
//    page cap is 200). KPI totals use the server-reported `total` when the
//    envelope carries one; status breakdowns, trends and money sums cover
//    the fetched page only and are labelled as such in the UI whenever the
//    server total is larger than the fetched page.
//  • Rows are treated generically (status / createdAt-like / title-like
//    fields are detected, never assumed): a module whose rows carry no
//    status simply gets no donut, and one with no dates gets no trend —
//    the dashboard degrades instead of fabricating a series.
// ─────────────────────────────────────────────────────────────────────────────

export type DashboardRow = Record<string, unknown>;

/** One real list source feeding a module dashboard. */
export interface DashboardSource {
  /** Submenu id in module-menus (also the section route segment). */
  sectionId: string;
  /** English fallback label (from the curated menu label). */
  label: string;
  /** i18n key for the label; render via t(labelKey). */
  labelKey?: string;
  /** Admin route of the section list screen. */
  href: string;
  /** API path template; `:orgId` is substituted at fetch time. */
  path: string;
  /** Remix icon class for the KPI card. */
  icon: string;
}

export interface SourceResult {
  source: DashboardSource;
  rows: DashboardRow[];
  /** Server-reported total (falls back to rows.length). */
  total: number;
  /** True when total > rows.length: breakdowns cover the fetched page. */
  capped: boolean;
  error: string | null;
}

export interface StatusSlice {
  status: string;
  label: string;
  count: number;
}

export interface TrendPoint {
  label: string;
  count: number;
}

export interface RecentItem {
  title: string;
  status: string | null;
  statusLabel: string | null;
  at: number | null;
  sourceLabel: string;
  href: string;
}

export interface ActionItem {
  label: string;
  count: number;
  href: string;
  tone: "warning" | "danger" | "info";
}

/** Velzon palette (template_admin SCSS variables). */
export const DASHBOARD_COLORS = [
  "#405189",
  "#0ab39c",
  "#f7b84b",
  "#f06548",
  "#299cdb",
  "#6559cc",
  "#e83e8c",
  "#74788d",
] as const;

const STATUS_FIELDS = ["status", "state", "stage", "lifecycleStatus"];
const DATE_FIELDS = [
  "createdAt",
  "created_at",
  "updatedAt",
  "occurredAt",
  "timestamp",
  "date",
];
const TITLE_FIELDS = [
  "name",
  "title",
  "label",
  "code",
  "number",
  "reference",
  "subject",
  "fullName",
  "customerName",
  "sku",
];
const MONEY_FIELDS = [
  "total",
  "grandTotal",
  "totalAmount",
  "amount",
  "outstanding",
  "revenue",
];

/**
 * Generic status labels: English fallback data here, Vietnamese in
 * vi.json under mer.status.<status>. Unknown statuses are humanised
 * (snake/kebab → words) rather than shown as raw codes.
 */
const STATUS_LABELS_EN: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  enabled: "Enabled",
  disabled: "Disabled",
  draft: "Draft",
  pending: "Pending",
  pending_approval: "Pending approval",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
  published: "Published",
  archived: "Archived",
  completed: "Completed",
  complete: "Completed",
  done: "Done",
  open: "Open",
  closed: "Closed",
  cancelled: "Cancelled",
  canceled: "Cancelled",
  failed: "Failed",
  error: "Error",
  success: "Success",
  succeeded: "Succeeded",
  running: "Running",
  in_progress: "In progress",
  processing: "Processing",
  confirmed: "Confirmed",
  paid: "Paid",
  unpaid: "Unpaid",
  overdue: "Overdue",
  delivered: "Delivered",
  shipped: "Shipped",
  returned: "Returned",
  expired: "Expired",
  suspended: "Suspended",
  live: "Live",
  scheduled: "Scheduled",
  new: "New",
  assigned: "Assigned",
  resolved: "Resolved",
  escalated: "Escalated",
  verified: "Verified",
  unverified: "Unverified",
  healthy: "Healthy",
  warning: "Warning",
  critical: "Critical",
  invited: "Invited",
  locked: "Locked",
  available: "Available",
  reserved: "Reserved",
  booked: "Booked",
  checked_in: "Checked in",
  posted: "Posted",
  void: "Void",
  issued: "Issued",
  sent: "Sent",
  received: "Received",
  accepted: "Accepted",
  declined: "Declined",
  on_track: "On track",
  at_risk: "At risk",
  off_track: "Off track",
  installed: "Installed",
  provisioned: "Provisioned",
  provisioning: "Provisioning",
  upgraded: "Upgraded",
  conflict: "Conflict",
  reported: "Reported",
  flagged: "Flagged",
  blocked: "Blocked",
  queued: "Queued",
  paused: "Paused",
  partial: "Partial",
  partially_paid: "Partially paid",
};

/** Translator shape used by the aggregation helpers (react-i18next t). */
export type DashboardTranslate = (
  key: string,
  options?: { defaultValue?: string }
) => string;

export function statusLabelKey(status: string): string {
  return `mer.status.${status.toLowerCase().replace(/[\s-]+/g, "_")}`;
}

export function statusLabel(status: string, t: DashboardTranslate): string {
  const known =
    STATUS_LABELS_EN[status.toLowerCase().replace(/[\s-]+/g, "_")];
  if (known) return t(statusLabelKey(status), { defaultValue: known });
  const words = status.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : status;
}

/** Statuses that mean "needs a human" across modules (action queue). */
export const ATTENTION_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "pending_approval",
  "in_review",
  "overdue",
  "failed",
  "error",
  "escalated",
  "critical",
  "at_risk",
  "off_track",
  "unpaid",
  "conflict",
  "flagged",
  "reported",
  "expired",
  "unverified",
]);

export function rowStatus(row: DashboardRow): string | null {
  for (const field of STATUS_FIELDS) {
    const value = row[field];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "boolean") return value ? "active" : "inactive";
  }
  if (typeof row.active === "boolean")
    return row.active ? "active" : "inactive";
  if (typeof row.enabled === "boolean")
    return row.enabled ? "enabled" : "disabled";
  return null;
}

export function rowTime(row: DashboardRow): number | null {
  for (const field of DATE_FIELDS) {
    const value = row[field];
    if (typeof value === "number" && value > 0) {
      // Seconds vs milliseconds epoch.
      return value < 10_000_000_000 ? value * 1000 : value;
    }
    if (typeof value === "string" && value) {
      const parsed = Date.parse(value);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return null;
}

export function rowTitle(row: DashboardRow): string | null {
  for (const field of TITLE_FIELDS) {
    const value = row[field];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return null;
}

/** Status breakdown of the fetched rows, largest first (max 8 slices). */
export function statusSlices(
  rows: DashboardRow[],
  t: DashboardTranslate
): StatusSlice[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const status = rowStatus(row);
    if (status) counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([status, count]) => ({
      status,
      label: statusLabel(status, t),
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

/**
 * Daily buckets for the last `days` days from row timestamps. Returns
 * null when fewer than two rows carry a usable date inside the window —
 * a one-point "trend" would be decoration, not statistics.
 */
export function dailyTrend(
  rows: DashboardRow[],
  days: number,
  locale: string
): TrendPoint[] | null {
  const buckets: TrendPoint[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(today.getTime() - i * 86_400_000);
    buckets.push({
      label: day.toLocaleDateString(locale, {
        day: "2-digit",
        month: "2-digit",
      }),
      count: 0,
    });
  }
  const start = today.getTime() - (days - 1) * 86_400_000;
  let dated = 0;
  for (const row of rows) {
    const at = rowTime(row);
    if (at === null || at < start) continue;
    const idx = Math.floor((at - start) / 86_400_000);
    if (idx >= 0 && idx < buckets.length) {
      const bucket = buckets[idx];
      if (bucket) bucket.count += 1;
      dated += 1;
    }
  }
  return dated >= 2 ? buckets : null;
}

/** Sum of the first money-like numeric field present, else null. */
export function moneySum(rows: DashboardRow[]): number | null {
  for (const field of MONEY_FIELDS) {
    let sum = 0;
    let seen = 0;
    for (const row of rows) {
      const value = row[field];
      if (typeof value === "number" && Number.isFinite(value)) {
        sum += value;
        seen += 1;
      }
    }
    if (seen > 0) return sum;
  }
  return null;
}

/** Newest-first recent items across sources (dated rows first). */
export function recentItems(
  results: SourceResult[],
  t: DashboardTranslate,
  limit = 8
): RecentItem[] {
  const items: RecentItem[] = [];
  for (const result of results) {
    for (const row of result.rows) {
      const title = rowTitle(row);
      if (!title) continue;
      const status = rowStatus(row);
      items.push({
        title,
        status,
        statusLabel: status ? statusLabel(status, t) : null,
        at: rowTime(row),
        sourceLabel: result.source.label,
        href: result.source.href,
      });
    }
  }
  return items.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, limit);
}

/** Action queue: attention-status counts per source (fetched page). */
export function actionQueue(
  results: SourceResult[],
  t: DashboardTranslate,
  extraAttention: readonly string[] = []
): ActionItem[] {
  const attention = new Set([
    ...ATTENTION_STATUSES,
    ...extraAttention.map(s => s.toLowerCase()),
  ]);
  const items: ActionItem[] = [];
  for (const result of results) {
    const byStatus = new Map<string, number>();
    for (const row of result.rows) {
      const status = rowStatus(row)?.toLowerCase();
      if (status && attention.has(status)) {
        byStatus.set(status, (byStatus.get(status) ?? 0) + 1);
      }
    }
    for (const [status, count] of byStatus) {
      items.push({
        label: `${result.source.label} — ${statusLabel(status, t)}`,
        count,
        href: result.source.href,
        tone:
          status === "failed" ||
          status === "error" ||
          status === "critical" ||
          status === "overdue"
            ? "danger"
            : "warning",
      });
    }
  }
  return items.sort((a, b) => b.count - a.count).slice(0, 6);
}

/**
 * Rows from a dashboard source response. List endpoints answer a bare
 * array or { items }; a few curated sources wrap their rows under a
 * domain key ({ alerts }, { history }, { operations }) — those used to
 * be reported as "no list data" on the module landing (2026-12-21).
 * Aggregate objects without a row array return null.
 */
export function dashboardRows(data: unknown): {
  rows: DashboardRow[];
  total: number | null;
} | null {
  const asRows = (value: unknown[]): DashboardRow[] =>
    value.filter(
      (row): row is DashboardRow =>
        !!row && typeof row === "object" && !Array.isArray(row)
    );
  if (Array.isArray(data)) return { rows: asRows(data), total: null };
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of [
      "items",
      "rows",
      "alerts",
      "history",
      "operations",
      "results",
      "data",
    ]) {
      if (Array.isArray(record[key])) {
        return {
          rows: asRows(record[key] as unknown[]),
          total: typeof record.total === "number" ? record.total : null,
        };
      }
    }
  }
  return null;
}
