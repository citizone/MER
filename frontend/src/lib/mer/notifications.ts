import { merDelete, merGet, merPatch, merPost, type PageResult } from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// notifications API surface.
//
// Base: /orgs/:orgId/notifications (the shared merApi client already
// carries the /api/v1 prefix, the session bearer token and the ARCH-03
// envelope unwrapping — see lib/mer/api.ts; orgId comes from the same
// getDefaultOrgId() helper the other lib/mer clients use).
//
// The signed-in account only ever sees its own notifications; compose
// is the one write that targets other recipients (explicit users,
// roles, or a broadcast to the whole organisation).
// ─────────────────────────────────────────────────────────────────────────────

/** Tab filter accepted by the list endpoint ("all" = both tabs). */
export type NotificationTabFilter = "all" | "messages" | "alerts";
/** Tab a single notification belongs to. */
export type NotificationTab = "messages" | "alerts";
export type NotificationCategory =
  | "system"
  | "order"
  | "inventory"
  | "finance"
  | "approval"
  | "mention"
  | "message"
  | "alert";
export type NotificationSeverity = "info" | "success" | "warning" | "critical";
export type NotificationStatusFilter =
  | "active"
  | "unread"
  | "read"
  | "archived";
export type NotificationBulkAction =
  | "read"
  | "unread"
  | "archive"
  | "unarchive"
  | "delete";

export const NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = [
  "system",
  "order",
  "inventory",
  "finance",
  "approval",
  "mention",
  "message",
  "alert",
];

export const NOTIFICATION_SEVERITIES: readonly NotificationSeverity[] = [
  "info",
  "success",
  "warning",
  "critical",
];

/** ISO string or epoch milliseconds, depending on the backend store. */
export type NotificationTimestamp = string | number;

export interface NotificationItem {
  id: string;
  orgId: string;
  recipientUserId: string;
  tab: NotificationTab;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  titleKey?: string;
  body: string;
  bodyKey?: string;
  actorName?: string | null;
  actorAvatarUrl?: string | null;
  actionUrl?: string | null;
  metadata?: Record<string, unknown> | null;
  readAt?: NotificationTimestamp | null;
  archivedAt?: NotificationTimestamp | null;
  createdAt: NotificationTimestamp;
  updatedAt: NotificationTimestamp;
}

export interface NotificationSummary {
  unread: number;
  total: number;
  messages: number;
  alerts: number;
  byCategory: Partial<Record<NotificationCategory, number>>;
  bySeverity: Partial<Record<NotificationSeverity, number>>;
}

export interface NotificationChanges {
  items: NotificationItem[];
  unread: number;
  serverTime: string;
  changed: boolean;
}

export interface NotificationChannelPreference {
  inApp: boolean;
  email: boolean;
  push: boolean;
}

export interface NotificationPreferences {
  categories: Partial<
    Record<NotificationCategory, NotificationChannelPreference>
  >;
  updatedAt?: NotificationTimestamp | null;
}

export interface ListNotificationsParams {
  tab?: NotificationTabFilter;
  category?: NotificationCategory;
  status?: NotificationStatusFilter;
  /** Free-text search; the server matches accent-insensitively. */
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface ComposeNotificationInput {
  recipientUserIds?: string[];
  recipientRoles?: string[];
  broadcast?: boolean;
  tab: NotificationTab;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  body: string;
  actionUrl?: string;
  dedupeKey?: string;
}

export interface ComposeNotificationResult {
  /** Created notifications, when the backend returns them. */
  items?: NotificationItem[];
  /** Number of recipients reached, when the backend reports it. */
  created?: number;
  total?: number;
}

export interface NotificationBulkResult {
  updated: number;
}

const base = (orgId: string) => `/orgs/${orgId}/notifications`;

export const notificationsOrgId = (): string => getDefaultOrgId();

function toPage<T>(
  data: unknown,
  page: number,
  pageSize: number
): PageResult<T> {
  if (Array.isArray(data)) {
    return {
      items: data as T[],
      total: data.length,
      page,
      pageSize,
      totalPages: 1,
    };
  }
  const record = (data ?? {}) as Partial<PageResult<T>>;
  const items = record.items ?? [];
  const total = record.total ?? items.length;
  const resolvedPageSize = record.pageSize ?? pageSize;
  return {
    items,
    total,
    page: record.page ?? page,
    pageSize: resolvedPageSize,
    totalPages:
      record.totalPages ??
      (total > 0 ? Math.ceil(total / resolvedPageSize) : 0),
  };
}

/** Newest first; the server applies tab/category/status/q filters. */
export async function listNotifications(
  orgId: string,
  params: ListNotificationsParams = {}
): Promise<PageResult<NotificationItem>> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const query: Record<string, string | number> = { page, pageSize };
  if (params.tab) query.tab = params.tab;
  if (params.category) query.category = params.category;
  if (params.status) query.status = params.status;
  const q = params.q?.trim();
  if (q) query.q = q;
  const data = await merGet<unknown>(`${base(orgId)}`, { params: query });
  return toPage<NotificationItem>(data, page, pageSize);
}

export async function getNotificationSummary(
  orgId: string
): Promise<NotificationSummary> {
  const data = await merGet<Partial<NotificationSummary>>(
    `${base(orgId)}/summary`
  );
  return {
    unread: data?.unread ?? 0,
    total: data?.total ?? 0,
    messages: data?.messages ?? 0,
    alerts: data?.alerts ?? 0,
    byCategory: data?.byCategory ?? {},
    bySeverity: data?.bySeverity ?? {},
  };
}

/** Lightweight poll: has anything changed since the given instant? */
export async function getNotificationChanges(
  orgId: string,
  since: string
): Promise<NotificationChanges> {
  const data = await merGet<Partial<NotificationChanges>>(
    `${base(orgId)}/changes`,
    { params: { since } }
  );
  return {
    items: data?.items ?? [],
    unread: data?.unread ?? 0,
    serverTime: data?.serverTime ?? new Date().toISOString(),
    changed: data?.changed ?? false,
  };
}

export async function getNotificationPreferences(
  orgId: string
): Promise<NotificationPreferences> {
  const data = await merGet<Partial<NotificationPreferences>>(
    `${base(orgId)}/preferences`
  );
  return { categories: data?.categories ?? {}, updatedAt: data?.updatedAt };
}

export async function updateNotificationPreferences(
  orgId: string,
  categories: NotificationPreferences["categories"]
): Promise<NotificationPreferences> {
  const data = await merPatch<Partial<NotificationPreferences>>(
    `${base(orgId)}/preferences`,
    { categories }
  );
  return {
    categories: data?.categories ?? categories,
    updatedAt: data?.updatedAt,
  };
}

export async function getNotification(
  orgId: string,
  id: string
): Promise<NotificationItem> {
  return merGet<NotificationItem>(`${base(orgId)}/${encodeURIComponent(id)}`);
}

export async function updateNotification(
  orgId: string,
  id: string,
  patch: { read?: boolean; archived?: boolean }
): Promise<NotificationItem> {
  return merPatch<NotificationItem>(
    `${base(orgId)}/${encodeURIComponent(id)}`,
    patch
  );
}

export async function deleteNotification(
  orgId: string,
  id: string
): Promise<void> {
  await merDelete(`${base(orgId)}/${encodeURIComponent(id)}`);
}

export async function bulkUpdateNotifications(
  orgId: string,
  ids: string[],
  action: NotificationBulkAction
): Promise<NotificationBulkResult> {
  const data = await merPost<Partial<NotificationBulkResult>>(
    `${base(orgId)}/bulk`,
    { ids, action }
  );
  return { updated: data?.updated ?? 0 };
}

export async function markAllNotificationsRead(
  orgId: string,
  tab?: NotificationTabFilter
): Promise<NotificationBulkResult> {
  const data = await merPost<Partial<NotificationBulkResult>>(
    `${base(orgId)}/mark-all-read`,
    tab && tab !== "all" ? { tab } : {}
  );
  return { updated: data?.updated ?? 0 };
}

/** Compose/send a notification to users, roles, or everyone. */
export async function composeNotification(
  orgId: string,
  input: ComposeNotificationInput
): Promise<ComposeNotificationResult> {
  const data = await merPost<ComposeNotificationResult | NotificationItem[]>(
    `${base(orgId)}`,
    input
  );
  if (Array.isArray(data)) return { items: data, created: data.length };
  return data ?? {};
}

/** Epoch milliseconds for an ISO/epoch timestamp, or null if unusable. */
export function notificationTimeMs(
  value: NotificationTimestamp | null | undefined
): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return null;
    // Seconds vs milliseconds epoch.
    return value < 10_000_000_000 ? value * 1000 : value;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Only same-app paths may be navigated to from a notification:
 * "/modules/..." yes; "//evil.example", "https://…", "/\evil" no.
 */
export function safeNotificationActionUrl(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  const url = value.trim();
  if (!url.startsWith("/") || url.startsWith("//")) return null;
  if (url.includes("\\") || /[\u0000-\u001f\u007f]/.test(url)) return null;
  return url;
}
