/**
 * Notifications domain model.
 *
 * A notification belongs to exactly one tenant (org) and one recipient
 * account inside that tenant. The recipient is always resolved from the
 * authenticated session by the presentation layer — a client-supplied
 * recipient id is never trusted for reads or mutations of "my"
 * notifications. Only the compose path (admin/owner permission) names
 * recipients, and every named recipient is re-validated against the
 * tenant's account list before anything is created.
 *
 * Timestamps on the wire are ISO-8601 strings; `readAt`/`archivedAt`
 * are null while the notification is unread / not archived.
 */

export const NOTIFICATION_TABS = ["messages", "alerts"] as const;
export type NotificationTab = (typeof NOTIFICATION_TABS)[number];

/** List filter tabs: the two real tabs plus the combined feed. */
export const NOTIFICATION_LIST_TABS = ["all", ...NOTIFICATION_TABS] as const;
export type NotificationListTab = (typeof NOTIFICATION_LIST_TABS)[number];

export const NOTIFICATION_CATEGORIES = [
	"system",
	"order",
	"inventory",
	"finance",
	"approval",
	"mention",
	"message",
	"alert",
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_SEVERITIES = [
	"info",
	"success",
	"warning",
	"critical",
] as const;
export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number];

/**
 * List status filter:
 * - active:   not archived (read or unread) — the default feed
 * - unread:   not archived and not read
 * - read:     not archived and read
 * - archived: archived (read state irrelevant)
 */
export const NOTIFICATION_STATUSES = [
	"active",
	"unread",
	"read",
	"archived",
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const NOTIFICATION_BULK_ACTIONS = [
	"read",
	"unread",
	"archive",
	"unarchive",
	"delete",
] as const;
export type NotificationBulkAction = (typeof NOTIFICATION_BULK_ACTIONS)[number];

export const NOTIFICATION_CHANNELS = ["inApp", "email", "push"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export type NotificationChannelPreferences = Record<
	NotificationChannel,
	boolean
>;

export interface NotificationPreferences {
	categories: Record<NotificationCategory, NotificationChannelPreferences>;
	/** ISO-8601 of the last update; null when never customized. */
	updatedAt: string | null;
}

export function defaultNotificationPreferences(): NotificationPreferences {
	const categories = {} as Record<
		NotificationCategory,
		NotificationChannelPreferences
	>;
	for (const category of NOTIFICATION_CATEGORIES) {
		categories[category] = { inApp: true, email: false, push: false };
	}
	return { categories, updatedAt: null };
}

export interface NotificationRecord {
	id: string;
	orgId: string;
	recipientUserId: string;
	tab: NotificationTab;
	category: NotificationCategory;
	severity: NotificationSeverity;
	title: string;
	/** Locale key (mer.system.notificationSeed.*) for system-seeded
	 *  titles; absent for user-composed notifications. */
	titleKey?: string;
	body: string;
	bodyKey?: string;
	actorName: string | null;
	actorAvatarUrl: string | null;
	/** Internal admin path only (starts with "/", never "//"). */
	actionUrl: string | null;
	metadata: Record<string, unknown>;
	/** Idempotency key scoped to (org, recipient); null when not supplied. */
	dedupeKey: string | null;
	readAt: string | null;
	archivedAt: string | null;
	createdAt: string;
	updatedAt: string;
	/** Monotonic insertion order; internal sort tie-breaker, not exposed. */
	seq: number;
}

/** Public wire view: the record minus the internal sequence. */
export type NotificationView = Omit<NotificationRecord, "seq">;

export function toNotificationView(
	record: NotificationRecord,
): NotificationView {
	const { seq: _seq, ...view } = record;
	return { ...view, metadata: { ...record.metadata } };
}

/** Deletion tombstone so /changes pollers learn about removals. */
export interface NotificationTombstone {
	id: string;
	recipientUserId: string;
	deletedAt: string;
}

/** Stored preferences row (org + recipient scoped). */
export interface NotificationPreferencesRecord {
	orgId: string;
	recipientUserId: string;
	categories: Record<NotificationCategory, NotificationChannelPreferences>;
	updatedAt: string;
}

export const NOTIFICATION_LIMITS = {
	titleMaxLength: 200,
	bodyMaxLength: 2_000,
	actorNameMaxLength: 120,
	actionUrlMaxLength: 500,
	actorAvatarUrlMaxLength: 500,
	dedupeKeyMaxLength: 200,
	searchMaxLength: 200,
	metadataMaxBytes: 4_000,
	metadataMaxKeys: 50,
	metadataMaxDepth: 4,
	maxRecipientsPerCompose: 1_000,
	maxRecipientIdsPerCompose: 500,
	maxBulkIds: 500,
	maxPageSize: 200,
	defaultPageSize: 50,
	maxChangesItems: 200,
} as const;
