import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	hasControlChars,
	matchesSearch,
	toCsv,
} from "@mer/backend-platform";
import {
	NOTIFICATION_BULK_ACTIONS,
	NOTIFICATION_CATEGORIES,
	NOTIFICATION_CHANNELS,
	NOTIFICATION_LIMITS,
	NOTIFICATION_LIST_TABS,
	NOTIFICATION_SEVERITIES,
	NOTIFICATION_STATUSES,
	NOTIFICATION_TABS,
	defaultNotificationPreferences,
	toNotificationView,
	type NotificationBulkAction,
	type NotificationCategory,
	type NotificationChannel,
	type NotificationPreferences,
	type NotificationRecord,
	type NotificationSeverity,
	type NotificationStatus,
	type NotificationTab,
	type NotificationView,
} from "../domain/notifications";
import type { AuditStore } from "@mer/backend-platform";
import type { NotificationsStore } from "./notifications-store";

/**
 * Structural port over user-accounts: compose resolves recipients
 * (explicit ids, platform roles, job roles, broadcast) against the
 * tenant's real account list, so a notification can never be addressed
 * to an account of another tenant or to a made-up id.
 */
export interface NotificationAccountsPort {
	listAccounts(orgId: string): {
		id: string;
		displayName: string;
		kind: string;
		status: string;
		roles: readonly string[];
		jobRoles?: readonly string[];
	}[];
}

export interface NotificationsServiceDeps {
	accounts?: NotificationAccountsPort;
	/** Shared append-only audit trail (AuditActivityModule). */
	audit?: AuditStore;
	/** Clock override for tests; defaults to Date.now. */
	now?: () => number;
}

export interface ListNotificationsQuery {
	tab?: unknown;
	category?: unknown;
	status?: unknown;
	q?: unknown;
	page?: unknown;
	pageSize?: unknown;
}

export interface ComposeNotificationInput {
	recipientUserIds?: unknown;
	recipientRoles?: unknown;
	broadcast?: unknown;
	tab?: unknown;
	category?: unknown;
	severity?: unknown;
	title?: unknown;
	body?: unknown;
	actionUrl?: unknown;
	actorName?: unknown;
	actorAvatarUrl?: unknown;
	dedupeKey?: unknown;
	metadata?: unknown;
	/** Stamped by the actor-identity interceptor; never trusted as input. */
	actorId?: unknown;
}

const PLATFORM_ROLES = ["owner", "admin", "staff", "customer"] as const;
const JOB_ROLES = [
	"cashier",
	"salesperson",
	"warehouse",
	"technician",
	"store-manager",
	"accountant",
] as const;
const DEDUPE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Strip HTML markup from free text before storage: tags, comments and
 * script/style bodies never reach the store, so a title/body can be
 * rendered as plain text by any client without an XSS surface.
 * Remaining angle brackets are dropped as well.
 */
export function stripHtml(value: string): string {
	return value
		.replace(/<!--[\s\S]*?-->/g, " ")
		.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
		.replace(/<[^>]*>/g, " ")
		.replace(/[<>]/g, "")
		.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
		.replace(/[ \t]+/g, " ")
		.trim();
}

/**
 * Internal-path guard for actionUrl (open-redirect defence): only a
 * same-app absolute path is accepted — must start with a single "/",
 * never "//" (protocol-relative), no backslashes, no whitespace or
 * control characters, and no percent-encoded slash smuggling.
 */
export function isInternalActionUrl(value: string): boolean {
	if (!value.startsWith("/") || value.startsWith("//")) return false;
	if (/[\s\\]/.test(value) || hasControlChars(value)) return false;
	let decoded = value;
	try {
		decoded = decodeURIComponent(value);
	} catch {
		return false;
	}
	if (decoded.startsWith("//") || decoded.includes("\\")) return false;
	// A scheme can only hide before the first slash; the leading "/"
	// already excludes it, but reject "javascript:" anywhere up front.
	if (/^\/\s*[a-z][a-z0-9+.-]*:/i.test(value)) return false;
	return true;
}

function isSafeAvatarUrl(value: string): boolean {
	if (isInternalActionUrl(value)) return true;
	try {
		const url = new URL(value);
		return url.protocol === "https:";
	} catch {
		return false;
	}
}

function sanitizeMetadataValue(
	value: unknown,
	depth: number,
	validator: FieldValidator,
	path: string,
): unknown {
	if (depth > NOTIFICATION_LIMITS.metadataMaxDepth) {
		validator.add(path, "TOO_DEEP", "metadata is nested too deeply");
		return null;
	}
	if (value === null || typeof value === "boolean") return value;
	if (typeof value === "number") {
		if (!Number.isFinite(value)) {
			validator.add(
				path,
				"INVALID_NUMBER",
				"metadata numbers must be finite",
			);
			return null;
		}
		return value;
	}
	if (typeof value === "string") {
		if (value.length > 1_000) {
			validator.add(
				path,
				"TOO_LONG",
				"metadata strings are at most 1000 characters",
			);
			return stripHtml(value.slice(0, 1_000));
		}
		return stripHtml(value);
	}
	if (Array.isArray(value)) {
		if (value.length > 100) {
			validator.add(
				path,
				"TOO_MANY",
				"metadata arrays are at most 100 items",
			);
		}
		return value
			.slice(0, 100)
			.map((item, index) =>
				sanitizeMetadataValue(
					item,
					depth + 1,
					validator,
					`${path}[${index}]`,
				),
			);
	}
	if (isRecord(value)) {
		const out: Record<string, unknown> = {};
		const keys = Object.keys(value);
		if (keys.length > NOTIFICATION_LIMITS.metadataMaxKeys) {
			validator.add(path, "TOO_MANY_KEYS", "metadata has too many keys");
		}
		for (const key of keys.slice(0, NOTIFICATION_LIMITS.metadataMaxKeys)) {
			if (DANGEROUS_KEYS.has(key)) {
				validator.add(
					`${path}.${key}`,
					"DANGEROUS_KEY",
					`metadata key "${key}" is not allowed`,
				);
				continue;
			}
			out[key] = sanitizeMetadataValue(
				value[key],
				depth + 1,
				validator,
				`${path}.${key}`,
			);
		}
		return out;
	}
	validator.add(path, "INVALID_TYPE", "metadata values must be JSON values");
	return null;
}

interface ParsedPage {
	page: number;
	pageSize: number;
}

/**
 * Notifications service.
 *
 * Every read/mutation of "my" notifications takes the recipient id
 * from the authenticated session (resolved by the controller via
 * requireSessionActor); there is deliberately no parameter through
 * which a client could name another recipient. Cross-recipient and
 * cross-tenant ids are indistinguishable from missing ids (404).
 * Compose is the only path that names recipients and is gated by the
 * notifications.compose permission (owner/admin) at the guard.
 */
export class NotificationsService {
	constructor(
		private readonly store: NotificationsStore,
		private readonly deps: NotificationsServiceDeps = {},
	) {}

	private nowMs(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private nowIso(): string {
		return new Date(this.nowMs()).toISOString();
	}

	/** Safe snapshot: lifecycle + routing fields, never body/metadata. */
	private snapshot(
		record: NotificationRecord,
	): Record<string, unknown> {
		return {
			recipientUserId: record.recipientUserId,
			tab: record.tab,
			category: record.category,
			severity: record.severity,
			title: record.title,
			actionUrl: record.actionUrl ?? null,
			readAt: record.readAt,
			archivedAt: record.archivedAt,
		};
	}

	private audit(
		orgId: string,
		actorId: string,
		action: string,
		objectId: string,
		before?: Record<string, unknown>,
		after?: Record<string, unknown>,
		metadata?: Record<string, unknown>,
	): void {
		try {
			this.deps.audit?.append({
				tenantId: orgId,
				actorId: actorId || "system",
				action,
				objectType: "notification",
				objectId,
				before,
				after,
				metadata,
			});
		} catch {
			/* audit must never break a notification flow */
		}
	}

	/** updatedAt must strictly advance so /changes pollers see the edit. */
	private bumpedIso(previousIso: string): string {
		const previous = Date.parse(previousIso);
		const next = Math.max(
			this.nowMs(),
			(Number.isNaN(previous) ? 0 : previous) + 1,
		);
		return new Date(next).toISOString();
	}

	private org(orgId: string): string {
		return assertNonEmptyString(orgId, "orgId").toLowerCase();
	}

	private recipient(recipientUserId: string): string {
		return assertNonEmptyString(recipientUserId, "recipientUserId");
	}

	private own(orgId: string, recipientUserId: string): NotificationRecord[] {
		return this.store
			.listByOrg(orgId)
			.filter((record) => record.recipientUserId === recipientUserId);
	}

	private ownOr404(
		orgId: string,
		recipientUserId: string,
		id: string,
	): NotificationRecord {
		const record =
			typeof id === "string" && id.length > 0 && id.length <= 128
				? this.store.get(orgId, id)
				: undefined;
		if (!record || record.recipientUserId !== recipientUserId) {
			throw new ApiError(
				"NOTIFICATION_NOT_FOUND",
				"Notification not found",
				404,
			);
		}
		return record;
	}

	private parsePage(
		query: { page?: unknown; pageSize?: unknown },
		validator: FieldValidator,
	): ParsedPage {
		const parse = (
			value: unknown,
			field: "page" | "pageSize",
			fallback: number,
			max: number,
		): number => {
			if (value === undefined || value === null || value === "")
				return fallback;
			const text =
				typeof value === "number"
					? String(value)
					: typeof value === "string"
						? value
						: "";
			if (!/^\d{1,9}$/.test(text)) {
				validator.add(
					field,
					"INVALID_PAGINATION",
					`${field} must be a positive integer`,
				);
				return fallback;
			}
			const parsed = Number.parseInt(text, 10);
			if (parsed < 1 || parsed > max) {
				validator.add(
					field,
					"INVALID_PAGINATION",
					`${field} must be between 1 and ${max}`,
				);
				return fallback;
			}
			return parsed;
		};
		return {
			page: parse(query.page, "page", 1, 1_000_000),
			pageSize: parse(
				query.pageSize,
				"pageSize",
				NOTIFICATION_LIMITS.defaultPageSize,
				NOTIFICATION_LIMITS.maxPageSize,
			),
		};
	}

	// ── Reads ─────────────────────────────────────────────────────────

	list(
		orgId: string,
		recipientUserId: string,
		query: ListNotificationsQuery = {},
	): {
		items: NotificationView[];
		total: number;
		page: number;
		pageSize: number;
	} {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const validator = new FieldValidator();

		let tab: string = "all";
		if (query.tab !== undefined && query.tab !== null && query.tab !== "") {
			if (
				typeof query.tab === "string" &&
				(NOTIFICATION_LIST_TABS as readonly string[]).includes(
					query.tab,
				)
			) {
				tab = query.tab;
			} else {
				validator.add(
					"tab",
					"INVALID_ENUM",
					`tab must be one of ${NOTIFICATION_LIST_TABS.join(", ")}`,
				);
			}
		}

		let category: string | undefined;
		if (
			query.category !== undefined &&
			query.category !== null &&
			query.category !== ""
		) {
			if (
				typeof query.category === "string" &&
				(NOTIFICATION_CATEGORIES as readonly string[]).includes(
					query.category,
				)
			) {
				category = query.category;
			} else {
				validator.add(
					"category",
					"INVALID_ENUM",
					`category must be one of ${NOTIFICATION_CATEGORIES.join(", ")}`,
				);
			}
		}

		let status: NotificationStatus = "active";
		if (
			query.status !== undefined &&
			query.status !== null &&
			query.status !== ""
		) {
			if (
				typeof query.status === "string" &&
				(NOTIFICATION_STATUSES as readonly string[]).includes(
					query.status,
				)
			) {
				status = query.status as NotificationStatus;
			} else {
				validator.add(
					"status",
					"INVALID_ENUM",
					`status must be one of ${NOTIFICATION_STATUSES.join(", ")}`,
				);
			}
		}

		let q = "";
		if (query.q !== undefined && query.q !== null && query.q !== "") {
			if (typeof query.q !== "string") {
				validator.add("q", "INVALID_TYPE", "q must be a string");
			} else if (query.q.length > NOTIFICATION_LIMITS.searchMaxLength) {
				validator.add(
					"q",
					"TOO_LONG",
					`q is at most ${NOTIFICATION_LIMITS.searchMaxLength} characters`,
				);
			} else {
				q = query.q;
			}
		}

		const { page, pageSize } = this.parsePage(query, validator);
		validator.throwIfInvalid();

		const filtered = this.own(org, recipient)
			.filter((record) => tab === "all" || record.tab === tab)
			.filter((record) => !category || record.category === category)
			.filter((record) => {
				switch (status) {
					case "archived":
						return record.archivedAt !== null;
					case "unread":
						return (
							record.archivedAt === null && record.readAt === null
						);
					case "read":
						return (
							record.archivedAt === null && record.readAt !== null
						);
					default:
						return record.archivedAt === null;
				}
			})
			.filter(
				(record) =>
					!q ||
					matchesSearch(
						q,
						record.title,
						record.body,
						record.actorName ?? "",
					),
			)
			.sort(
				(a, b) =>
					Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
					b.seq - a.seq,
			);

		const total = filtered.length;
		const start = (page - 1) * pageSize;
		return {
			items: filtered
				.slice(start, start + pageSize)
				.map(toNotificationView),
			total,
			page,
			pageSize,
		};
	}

	/**
	 * Badge/feed counters for the recipient. `total` counts every own
	 * notification including archived; unread/messages/alerts and the
	 * byCategory/bySeverity breakdowns count only active (not archived)
	 * rows, which is what the bell and tab badges display.
	 */
	/**
	 * CONT-BE-2112: spreadsheet-safe CSV of the caller's OWN filtered
	 * notifications (recipient always from the session, same scoping
	 * as list), capped at 5,000 rows. Metadata/dedupe keys stay out.
	 */
	exportCsv(
		orgId: string,
		recipientUserId: string,
		query: ListNotificationsQuery = {},
	): string {
		const rows: unknown[][] = [];
		let pageNo = 1;
		for (;;) {
			const result = this.list(orgId, recipientUserId, {
				...query,
				page: pageNo,
				pageSize: 200,
			});
			for (const item of result.items) {
				rows.push([
					item.id,
					item.createdAt,
					item.tab,
					item.category,
					item.severity,
					item.title,
					item.body,
					item.actorName ?? "",
					item.actionUrl ?? "",
					item.readAt ?? "",
					item.archivedAt ?? "",
				]);
				if (rows.length >= 5_000) break;
			}
			if (
				rows.length >= 5_000 ||
				result.items.length === 0 ||
				pageNo * result.pageSize >= result.total
			)
				break;
			pageNo += 1;
		}
		this.audit(
			orgId,
			recipientUserId,
			"notifications.notification.export",
			recipientUserId,
			undefined,
			{ rowCount: rows.length },
			{ recipientUserId },
		);
		return toCsv(
			[
				"id", "createdAt", "tab", "category", "severity", "title",
				"body", "actorName", "actionUrl", "readAt", "archivedAt",
			],
			rows,
		);
	}

	summary(orgId: string, recipientUserId: string) {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const own = this.own(org, recipient);
		const active = own.filter((record) => record.archivedAt === null);
		const byCategory = Object.fromEntries(
			NOTIFICATION_CATEGORIES.map((category) => [category, 0]),
		) as Record<NotificationCategory, number>;
		const bySeverity = Object.fromEntries(
			NOTIFICATION_SEVERITIES.map((severity) => [severity, 0]),
		) as Record<NotificationSeverity, number>;
		for (const record of active) {
			byCategory[record.category] += 1;
			bySeverity[record.severity] += 1;
		}
		return {
			unread: active.filter((record) => record.readAt === null).length,
			total: own.length,
			active: active.length,
			archived: own.length - active.length,
			messages: active.filter((record) => record.tab === "messages")
				.length,
			alerts: active.filter((record) => record.tab === "alerts").length,
			byCategory,
			bySeverity,
		};
	}

	/**
	 * Polling delta: own notifications created or updated strictly
	 * after `since` (ISO-8601), plus ids deleted after `since`, the
	 * current unread badge and the server clock for the next poll.
	 */
	changes(orgId: string, recipientUserId: string, since: unknown) {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const validator = new FieldValidator();
		let sinceMs = Number.NaN;
		if (typeof since !== "string" || since.trim() === "") {
			validator.add(
				"since",
				"REQUIRED",
				"since is required (ISO-8601 timestamp)",
			);
		} else {
			sinceMs = Date.parse(since);
			if (Number.isNaN(sinceMs)) {
				validator.add(
					"since",
					"INVALID_TIMESTAMP",
					"since must be an ISO-8601 timestamp",
				);
			}
		}
		validator.throwIfInvalid();

		const items = this.own(org, recipient)
			.filter((record) => Date.parse(record.updatedAt) > sinceMs)
			.sort(
				(a, b) =>
					Date.parse(b.updatedAt) - Date.parse(a.updatedAt) ||
					b.seq - a.seq,
			)
			.slice(0, NOTIFICATION_LIMITS.maxChangesItems)
			.map(toNotificationView);
		const deletedIds = this.store
			.listTombstones(org)
			.filter(
				(tombstone) =>
					tombstone.recipientUserId === recipient &&
					Date.parse(tombstone.deletedAt) > sinceMs,
			)
			.map((tombstone) => tombstone.id);
		return {
			items,
			deletedIds,
			unread: this.summary(org, recipient).unread,
			serverTime: this.nowIso(),
			changed: items.length > 0 || deletedIds.length > 0,
		};
	}

	get(orgId: string, recipientUserId: string, id: string): NotificationView {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		return toNotificationView(this.ownOr404(org, recipient, id));
	}

	// ── Own mutations ─────────────────────────────────────────────────

	update(
		orgId: string,
		recipientUserId: string,
		id: string,
		input: { read?: unknown; archived?: unknown },
	): NotificationView {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const validator = new FieldValidator();
		const body = isRecord(input) ? input : {};
		if (body.read !== undefined && typeof body.read !== "boolean") {
			validator.add("read", "INVALID_TYPE", "read must be a boolean");
		}
		if (body.archived !== undefined && typeof body.archived !== "boolean") {
			validator.add(
				"archived",
				"INVALID_TYPE",
				"archived must be a boolean",
			);
		}
		if (body.read === undefined && body.archived === undefined) {
			validator.add(
				"read",
				"REQUIRED",
				"at least one of read or archived must be provided",
			);
		}
		validator.throwIfInvalid();

		const record = this.ownOr404(org, recipient, id);
		const before = this.snapshot(record);
		const now = this.bumpedIso(record.updatedAt);
		if (body.read === true && record.readAt === null) record.readAt = now;
		if (body.read === false) record.readAt = null;
		if (body.archived === true && record.archivedAt === null) {
			record.archivedAt = now;
		}
		if (body.archived === false) record.archivedAt = null;
		record.updatedAt = now;
		this.store.update(record);
		this.audit(
			org,
			recipient,
			body.read !== undefined
				? "notifications.notification.read-state-changed"
				: "notifications.notification.archive-state-changed",
			record.id,
			before,
			this.snapshot(record),
			{ recipientUserId: recipient },
		);
		return toNotificationView(record);
	}

	remove(
		orgId: string,
		recipientUserId: string,
		id: string,
	): { deleted: true; id: string } {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const record = this.ownOr404(org, recipient, id);
		const before = this.snapshot(record);
		this.store.remove(org, record.id);
		this.store.addTombstone(org, {
			id: record.id,
			recipientUserId: recipient,
			deletedAt: this.nowIso(),
		});
		this.audit(
			org,
			recipient,
			"notifications.notification.deleted",
			record.id,
			before,
			{ deleted: true },
			{ recipientUserId: recipient },
		);
		return { deleted: true, id: record.id };
	}

	/**
	 * Bulk own-mutation. Duplicate ids are de-duplicated; ids that do
	 * not exist or belong to someone else are skipped (never an error,
	 * never a leak) and reported in `skipped`; rows already in the
	 * target state count as `unchanged`. `updated` counts only rows
	 * whose state actually changed (deletions included).
	 */
	bulk(
		orgId: string,
		recipientUserId: string,
		input: { ids?: unknown; action?: unknown },
	): { updated: number; unchanged: number; skipped: number } {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const validator = new FieldValidator();
		const body = isRecord(input) ? input : {};

		let action: NotificationBulkAction | undefined;
		if (
			typeof body.action === "string" &&
			(NOTIFICATION_BULK_ACTIONS as readonly string[]).includes(
				body.action,
			)
		) {
			action = body.action as NotificationBulkAction;
		} else {
			validator.add(
				"action",
				"INVALID_ENUM",
				`action must be one of ${NOTIFICATION_BULK_ACTIONS.join(", ")}`,
			);
		}

		const ids: string[] = [];
		if (!Array.isArray(body.ids) || body.ids.length === 0) {
			validator.add(
				"ids",
				"REQUIRED",
				"ids must be a non-empty array of ids",
			);
		} else if (body.ids.length > NOTIFICATION_LIMITS.maxBulkIds) {
			validator.add(
				"ids",
				"TOO_MANY",
				`ids is at most ${NOTIFICATION_LIMITS.maxBulkIds} items`,
			);
		} else {
			body.ids.forEach((value, index) => {
				if (
					typeof value !== "string" ||
					value.trim() === "" ||
					value.length > 128
				) {
					validator.add(
						`ids[${index}]`,
						"INVALID_ID",
						"each id must be a non-empty string",
					);
				} else if (!ids.includes(value)) {
					ids.push(value);
				}
			});
		}
		validator.throwIfInvalid();

		let updated = 0;
		let unchanged = 0;
		let skipped = 0;
		for (const id of ids) {
			const record = this.store.get(org, id);
			if (!record || record.recipientUserId !== recipient) {
				skipped += 1;
				continue;
			}
			const before = this.snapshot(record);
			if (action === "delete") {
				this.store.remove(org, record.id);
				this.store.addTombstone(org, {
					id: record.id,
					recipientUserId: recipient,
					deletedAt: this.nowIso(),
				});
				updated += 1;
				this.audit(
					org,
					recipient,
					"notifications.notification.deleted",
					record.id,
					before,
					{ deleted: true },
					{ recipientUserId: recipient, bulk: true },
				);
				continue;
			}
			const now = this.bumpedIso(record.updatedAt);
			let changed = false;
			if (action === "read" && record.readAt === null) {
				record.readAt = now;
				changed = true;
			} else if (action === "unread" && record.readAt !== null) {
				record.readAt = null;
				changed = true;
			} else if (action === "archive" && record.archivedAt === null) {
				record.archivedAt = now;
				changed = true;
			} else if (action === "unarchive" && record.archivedAt !== null) {
				record.archivedAt = null;
				changed = true;
			}
			if (changed) {
				record.updatedAt = now;
				this.store.update(record);
				updated += 1;
				this.audit(
					org,
					recipient,
					"notifications.notification.bulk-updated",
					record.id,
					before,
					this.snapshot(record),
					{ recipientUserId: recipient, bulkAction: action },
				);
			} else {
				unchanged += 1;
			}
		}
		return { updated, unchanged, skipped };
	}

	markAllRead(
		orgId: string,
		recipientUserId: string,
		input: { tab?: unknown } = {},
	): { updated: number; unread: number } {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const validator = new FieldValidator();
		const body = isRecord(input) ? input : {};
		let tab: string = "all";
		if (body.tab !== undefined && body.tab !== null && body.tab !== "") {
			if (
				typeof body.tab === "string" &&
				(NOTIFICATION_LIST_TABS as readonly string[]).includes(body.tab)
			) {
				tab = body.tab;
			} else {
				validator.add(
					"tab",
					"INVALID_ENUM",
					`tab must be one of ${NOTIFICATION_LIST_TABS.join(", ")}`,
				);
			}
		}
		validator.throwIfInvalid();

		let updated = 0;
		for (const record of this.own(org, recipient)) {
			if (record.archivedAt !== null || record.readAt !== null) continue;
			if (tab !== "all" && record.tab !== tab) continue;
			const before = this.snapshot(record);
			const now = this.bumpedIso(record.updatedAt);
			record.readAt = now;
			record.updatedAt = now;
			this.store.update(record);
			updated += 1;
			this.audit(
				org,
				recipient,
				"notifications.notification.read-state-changed",
				record.id,
				before,
				this.snapshot(record),
				{ recipientUserId: recipient, markAllRead: true, tab },
			);
		}
		return { updated, unread: this.summary(org, recipient).unread };
	}

	// ── Preferences ───────────────────────────────────────────────────

	getPreferences(
		orgId: string,
		recipientUserId: string,
	): NotificationPreferences {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const stored = this.store.getPreferences(org, recipient);
		if (!stored) return defaultNotificationPreferences();
		// Merge over defaults so new categories always appear complete.
		const merged = defaultNotificationPreferences();
		for (const category of NOTIFICATION_CATEGORIES) {
			if (stored.categories[category]) {
				merged.categories[category] = {
					...stored.categories[category],
				};
			}
		}
		merged.updatedAt = stored.updatedAt;
		return merged;
	}

	/**
	 * Partial preference update. Accepted shape:
	 * `{ categories: { order: { email: true }, alert: { push: false } } }`
	 * (top-level category keys without the `categories` wrapper are also
	 * accepted). Unknown categories/channels and non-boolean values are
	 * reported together; untouched categories/channels keep their value.
	 */
	updatePreferences(
		orgId: string,
		recipientUserId: string,
		input: unknown,
	): NotificationPreferences {
		const org = this.org(orgId);
		const recipient = this.recipient(recipientUserId);
		const validator = new FieldValidator();
		const body = isRecord(input) ? input : {};
		const source: Record<string, unknown> = isRecord(body.categories)
			? body.categories
			: body;
		if (body.categories !== undefined && !isRecord(body.categories)) {
			validator.add(
				"categories",
				"INVALID_TYPE",
				"categories must be an object",
			);
		}

		const current = this.getPreferences(org, recipient);
		const beforePreferences = JSON.parse(
			JSON.stringify(current.categories),
		) as Record<string, unknown>;
		let touched = 0;
		for (const [category, channels] of Object.entries(source)) {
			if (category === "actorId") continue; // interceptor stamp
			if (
				!(NOTIFICATION_CATEGORIES as readonly string[]).includes(
					category,
				)
			) {
				validator.add(
					`categories.${category}`,
					"INVALID_ENUM",
					`category must be one of ${NOTIFICATION_CATEGORIES.join(", ")}`,
				);
				continue;
			}
			if (!isRecord(channels)) {
				validator.add(
					`categories.${category}`,
					"INVALID_TYPE",
					"category preferences must be an object of channel booleans",
				);
				continue;
			}
			for (const [channel, value] of Object.entries(channels)) {
				if (
					!(NOTIFICATION_CHANNELS as readonly string[]).includes(
						channel,
					)
				) {
					validator.add(
						`categories.${category}.${channel}`,
						"INVALID_ENUM",
						`channel must be one of ${NOTIFICATION_CHANNELS.join(", ")}`,
					);
					continue;
				}
				if (typeof value !== "boolean") {
					validator.add(
						`categories.${category}.${channel}`,
						"INVALID_TYPE",
						"channel preference must be a boolean",
					);
					continue;
				}
				current.categories[category as NotificationCategory][
					channel as NotificationChannel
				] = value;
				touched += 1;
			}
		}
		if (touched === 0 && !validator.hasErrors) {
			validator.add(
				"categories",
				"REQUIRED",
				"at least one category channel preference must be provided",
			);
		}
		validator.throwIfInvalid();

		const updatedAt = this.nowIso();
		this.store.upsertPreferences({
			orgId: org,
			recipientUserId: recipient,
			categories: current.categories,
			updatedAt,
		});
		this.audit(
			org,
			recipient,
			"notifications.preferences.updated",
			recipient,
			{ categories: beforePreferences },
			{
				categories: JSON.parse(
					JSON.stringify(current.categories),
				) as Record<string, unknown>,
			},
			{ recipientUserId: recipient },
		);
		return { categories: current.categories, updatedAt };
	}

	// ── Compose (admin/owner permission at the guard) ─────────────────

	compose(
		orgId: string,
		input: ComposeNotificationInput,
		actorId: string,
	): {
		items: NotificationView[];
		created: number;
		deduped: number;
		total: number;
	} {
		const org = this.org(orgId);
		const actor = this.recipient(actorId);
		const validator = new FieldValidator();
		const body: ComposeNotificationInput = isRecord(input) ? input : {};

		const tab = this.enumField<NotificationTab>(
			body.tab,
			"tab",
			NOTIFICATION_TABS,
			validator,
		);
		const category = this.enumField<NotificationCategory>(
			body.category,
			"category",
			NOTIFICATION_CATEGORIES,
			validator,
		);
		const severity = this.enumField<NotificationSeverity>(
			body.severity ?? "info",
			"severity",
			NOTIFICATION_SEVERITIES,
			validator,
		);
		const title = this.textField(
			body.title,
			"title",
			NOTIFICATION_LIMITS.titleMaxLength,
			true,
			validator,
		);
		const text = this.textField(
			body.body,
			"body",
			NOTIFICATION_LIMITS.bodyMaxLength,
			true,
			validator,
		);
		const actorName = this.textField(
			body.actorName,
			"actorName",
			NOTIFICATION_LIMITS.actorNameMaxLength,
			false,
			validator,
		);

		let actionUrl: string | null = null;
		if (
			body.actionUrl !== undefined &&
			body.actionUrl !== null &&
			body.actionUrl !== ""
		) {
			if (typeof body.actionUrl !== "string") {
				validator.add(
					"actionUrl",
					"INVALID_TYPE",
					"actionUrl must be a string",
				);
			} else if (
				body.actionUrl.length > NOTIFICATION_LIMITS.actionUrlMaxLength
			) {
				validator.add("actionUrl", "TOO_LONG", "actionUrl is too long");
			} else if (!isInternalActionUrl(body.actionUrl.trim())) {
				validator.add(
					"actionUrl",
					"INVALID_ACTION_URL",
					"actionUrl must be an internal path starting with a single /",
				);
			} else {
				actionUrl = body.actionUrl.trim();
			}
		}

		let actorAvatarUrl: string | null = null;
		if (
			body.actorAvatarUrl !== undefined &&
			body.actorAvatarUrl !== null &&
			body.actorAvatarUrl !== ""
		) {
			if (typeof body.actorAvatarUrl !== "string") {
				validator.add(
					"actorAvatarUrl",
					"INVALID_TYPE",
					"actorAvatarUrl must be a string",
				);
			} else if (
				body.actorAvatarUrl.length >
					NOTIFICATION_LIMITS.actorAvatarUrlMaxLength ||
				!isSafeAvatarUrl(body.actorAvatarUrl.trim())
			) {
				validator.add(
					"actorAvatarUrl",
					"INVALID_URL",
					"actorAvatarUrl must be an https URL or an internal path",
				);
			} else {
				actorAvatarUrl = body.actorAvatarUrl.trim();
			}
		}

		let dedupeKey: string | null = null;
		if (
			body.dedupeKey !== undefined &&
			body.dedupeKey !== null &&
			body.dedupeKey !== ""
		) {
			if (
				typeof body.dedupeKey !== "string" ||
				body.dedupeKey.length >
					NOTIFICATION_LIMITS.dedupeKeyMaxLength ||
				!DEDUPE_KEY_PATTERN.test(body.dedupeKey)
			) {
				validator.add(
					"dedupeKey",
					"INVALID_DEDUPE_KEY",
					"dedupeKey must be letters, digits, dot, dash, underscore or colon",
				);
			} else {
				dedupeKey = body.dedupeKey;
			}
		}

		let metadata: Record<string, unknown> = {};
		if (body.metadata !== undefined && body.metadata !== null) {
			if (!isRecord(body.metadata)) {
				validator.add(
					"metadata",
					"INVALID_TYPE",
					"metadata must be an object",
				);
			} else {
				const serialized = JSON.stringify(body.metadata);
				if (serialized.length > NOTIFICATION_LIMITS.metadataMaxBytes) {
					validator.add(
						"metadata",
						"TOO_LARGE",
						`metadata is at most ${NOTIFICATION_LIMITS.metadataMaxBytes} bytes`,
					);
				}
				metadata = sanitizeMetadataValue(
					body.metadata,
					0,
					validator,
					"metadata",
				) as Record<string, unknown>;
			}
		}

		// Recipient targeting: explicit ids, roles and/or broadcast.
		const recipientIds: string[] = [];
		if (
			body.recipientUserIds !== undefined &&
			body.recipientUserIds !== null
		) {
			if (!Array.isArray(body.recipientUserIds)) {
				validator.add(
					"recipientUserIds",
					"INVALID_TYPE",
					"recipientUserIds must be an array",
				);
			} else if (
				body.recipientUserIds.length >
				NOTIFICATION_LIMITS.maxRecipientIdsPerCompose
			) {
				validator.add(
					"recipientUserIds",
					"TOO_MANY",
					`recipientUserIds is at most ${NOTIFICATION_LIMITS.maxRecipientIdsPerCompose} items`,
				);
			} else {
				body.recipientUserIds.forEach((value, index) => {
					if (
						typeof value !== "string" ||
						value.trim() === "" ||
						value.length > 128
					) {
						validator.add(
							`recipientUserIds[${index}]`,
							"INVALID_ID",
							"each recipient id must be a non-empty string",
						);
					} else if (!recipientIds.includes(value)) {
						recipientIds.push(value);
					}
				});
			}
		}

		const recipientRoles: string[] = [];
		if (body.recipientRoles !== undefined && body.recipientRoles !== null) {
			if (!Array.isArray(body.recipientRoles)) {
				validator.add(
					"recipientRoles",
					"INVALID_TYPE",
					"recipientRoles must be an array",
				);
			} else {
				body.recipientRoles.forEach((value, index) => {
					if (
						typeof value !== "string" ||
						!(
							(PLATFORM_ROLES as readonly string[]).includes(
								value,
							) ||
							(JOB_ROLES as readonly string[]).includes(value)
						)
					) {
						validator.add(
							`recipientRoles[${index}]`,
							"INVALID_ENUM",
							`role must be one of ${[...PLATFORM_ROLES, ...JOB_ROLES].join(", ")}`,
						);
					} else if (!recipientRoles.includes(value)) {
						recipientRoles.push(value);
					}
				});
			}
		}

		let broadcast = false;
		if (body.broadcast !== undefined && body.broadcast !== null) {
			if (typeof body.broadcast !== "boolean") {
				validator.add(
					"broadcast",
					"INVALID_TYPE",
					"broadcast must be a boolean",
				);
			} else {
				broadcast = body.broadcast;
			}
		}

		if (
			recipientIds.length === 0 &&
			recipientRoles.length === 0 &&
			!broadcast
		) {
			validator.add(
				"recipientUserIds",
				"REQUIRED",
				"at least one of recipientUserIds, recipientRoles or broadcast is required",
			);
		}
		validator.throwIfInvalid();

		// Resolve against the tenant's real accounts (active only).
		const accounts = (this.deps.accounts?.listAccounts(org) ?? []).filter(
			(account) => account.status === "active",
		);
		const byId = new Map(accounts.map((account) => [account.id, account]));
		const resolveValidator = new FieldValidator();
		const recipients = new Map<string, (typeof accounts)[number]>();
		for (const id of recipientIds) {
			const account = byId.get(id);
			if (!account) {
				resolveValidator.add(
					"recipientUserIds",
					"RECIPIENT_NOT_FOUND",
					`recipient ${id} is not an active account in this org`,
				);
			} else {
				recipients.set(id, account);
			}
		}
		for (const account of accounts) {
			const matchesRole = recipientRoles.some(
				(role) =>
					account.roles.includes(role) ||
					(account.jobRoles ?? []).includes(role),
			);
			if (broadcast || matchesRole) recipients.set(account.id, account);
		}
		if (recipients.size === 0 && !resolveValidator.hasErrors) {
			resolveValidator.add(
				"recipientRoles",
				"NO_RECIPIENTS",
				"no active account in this org matches the recipients",
			);
		}
		if (recipients.size > NOTIFICATION_LIMITS.maxRecipientsPerCompose) {
			resolveValidator.add(
				"broadcast",
				"TOO_MANY_RECIPIENTS",
				`compose is limited to ${NOTIFICATION_LIMITS.maxRecipientsPerCompose} recipients`,
			);
		}
		resolveValidator.throwIfInvalid();

		const senderName = actorName ?? byId.get(actor)?.displayName ?? "MER";
		const items: NotificationView[] = [];
		let created = 0;
		let deduped = 0;
		for (const recipientId of recipients.keys()) {
			if (dedupeKey) {
				const existing = this.store.findByDedupeKey(
					org,
					recipientId,
					dedupeKey,
				);
				if (existing) {
					items.push(toNotificationView(existing));
					deduped += 1;
					continue;
				}
			}
			const now = this.nowIso();
			const record: NotificationRecord = {
				id: randomUUID(),
				orgId: org,
				recipientUserId: recipientId,
				tab: tab as NotificationTab,
				category: category as NotificationCategory,
				severity: severity as NotificationSeverity,
				title: title as string,
				body: text as string,
				actorName: senderName,
				actorAvatarUrl,
				actionUrl,
				metadata,
				dedupeKey,
				readAt: null,
				archivedAt: null,
				createdAt: now,
				updatedAt: now,
				seq: this.store.nextSeq(),
			};
			this.store.insert(record);
			items.push(toNotificationView(record));
			created += 1;
			this.audit(
				org,
				actor,
				"notifications.notification.created",
				record.id,
				undefined,
				this.snapshot(record),
				{
					recipientUserId: recipientId,
					dedupeKey: dedupeKey ?? null,
				},
			);
		}
		return { items, created, deduped, total: items.length };
	}

	private enumField<T extends string>(
		value: unknown,
		field: string,
		allowed: readonly T[],
		validator: FieldValidator,
	): T | undefined {
		if (
			typeof value === "string" &&
			(allowed as readonly string[]).includes(value)
		) {
			return value as T;
		}
		validator.add(
			field,
			"INVALID_ENUM",
			`${field} must be one of ${allowed.join(", ")}`,
		);
		return undefined;
	}

	private textField(
		value: unknown,
		field: string,
		maxLength: number,
		required: boolean,
		validator: FieldValidator,
	): string | null {
		if (value === undefined || value === null || value === "") {
			if (required)
				validator.add(field, "REQUIRED", `${field} is required`);
			return null;
		}
		if (typeof value !== "string") {
			validator.add(field, "INVALID_TYPE", `${field} must be a string`);
			return null;
		}
		if (value.length > maxLength * 4) {
			validator.add(
				field,
				"TOO_LONG",
				`${field} is at most ${maxLength} characters`,
			);
			return null;
		}
		const clean = stripHtml(value);
		if (required && clean === "") {
			validator.add(field, "REQUIRED", `${field} is required`);
			return null;
		}
		if (clean.length > maxLength) {
			validator.add(
				field,
				"TOO_LONG",
				`${field} is at most ${maxLength} characters, currently ${clean.length}`,
			);
			return null;
		}
		return clean === "" ? null : clean;
	}

	// ── System alerts to tenant admins (Platform P0) ─────────────────

	/**
	 * Internal alert to every active owner/admin of the tenant — the
	 * trigger surface for new leads, orders and classified listings.
	 * In-app only (no SMTP/Zalo credential needed); the admin list +
	 * unread badge already render these. Idempotent by dedupeKey, so a
	 * retried submission/order never double-notifies. A tenant with no
	 * active owner/admin is not an error: returns created 0 so the
	 * business flow (lead/order/listing) never fails on notification.
	 */
	notifyAdmins(
		orgId: string,
		input: {
			category: NotificationCategory;
			severity?: NotificationSeverity;
			title: string;
			body: string;
			actionUrl?: string;
			dedupeKey: string;
			metadata?: Record<string, unknown>;
		},
	): { created: number; deduped: number; total: number } {
		try {
			const result = this.compose(
				orgId,
				{
					recipientRoles: ["owner", "admin"],
					tab: "alerts",
					category: input.category,
					severity: input.severity ?? "info",
					title: input.title,
					body: input.body,
					actionUrl: input.actionUrl,
					actorName: "MER",
					dedupeKey: input.dedupeKey,
					metadata: input.metadata,
				},
				"system",
			);
			return {
				created: result.created,
				deduped: result.deduped,
				total: result.total,
			};
		} catch (error) {
			if (
				error instanceof ApiError &&
				error.code === "VALIDATION_FAILED" &&
				JSON.stringify(error.details ?? {}).includes("NO_RECIPIENTS")
			)
				return { created: 0, deduped: 0, total: 0 };
			throw error;
		}
	}

	// ── Seed (demo data through the domain service) ───────────────────

	/**
	 * Seed a rich, realistic notification feed for the given recipients
	 * (the seeder passes the org's active owner/admin accounts, so the
	 * person who signs in to the seeded org sees the data). Every item
	 * carries a fixed dedupeKey: re-running creates nothing twice and
	 * never resets a read/archived state the user changed meanwhile.
	 * Timestamps are relative to seed time.
	 */
	seedForRecipients(
		orgId: string,
		recipientUserIds: string[],
	): {
		records: {
			record: NotificationView;
			created: boolean;
			state: string;
		}[];
	} {
		const org = this.org(orgId);
		const now = this.nowMs();
		const minute = 60_000;
		const hour = 60 * minute;
		const day = 24 * hour;
		type SeedItem = {
			key: string;
			tab: NotificationTab;
			category: NotificationCategory;
			severity: NotificationSeverity;
			title: string;
			body: string;
			actorName: string;
			actionUrl: string;
			ageMs: number;
			readAgeMs?: number;
			archivedAgeMs?: number;
		};
		const items: SeedItem[] = [
			{
				key: "order-new-1",
				tab: "alerts",
				category: "order",
				severity: "info",
				title: "Đơn hàng mới cần xác nhận",
				body: "Đơn hàng trực tuyến vừa được tạo và đang chờ xác nhận thanh toán.",
				actorName: "Hệ thống bán hàng",
				actionUrl: "/dashboard",
				ageMs: 12 * minute,
			},
			{
				key: "mention-1",
				tab: "messages",
				category: "mention",
				severity: "info",
				title: "Bạn được nhắc trong ghi chú đơn hàng",
				body: "Đồng nghiệp đã nhắc bạn kiểm tra lại địa chỉ giao hàng của khách.",
				actorName: "Nguyễn Thu Hà",
				actionUrl: "/dashboard",
				ageMs: 38 * minute,
			},
			{
				key: "inventory-low-1",
				tab: "alerts",
				category: "inventory",
				severity: "warning",
				title: "Tồn kho sắp hết tại kho chính",
				body: "Một số mặt hàng bán chạy đã xuống dưới mức tồn tối thiểu, cần lên kế hoạch nhập hàng.",
				actorName: "Quản lý kho",
				actionUrl: "/dashboard",
				ageMs: 2 * hour,
			},
			{
				key: "message-1",
				tab: "messages",
				category: "message",
				severity: "info",
				title: "Tin nhắn từ chăm sóc khách hàng",
				body: "Khách hàng hỏi về thời gian giao hàng dự kiến cho đơn đã đặt sáng nay.",
				actorName: "Trần Minh Quân",
				actionUrl: "/dashboard",
				ageMs: 3 * hour,
			},
			{
				key: "approval-1",
				tab: "alerts",
				category: "approval",
				severity: "warning",
				title: "Yêu cầu phê duyệt giảm giá đang chờ",
				body: "Một yêu cầu giảm giá vượt hạn mức cần quản lý phê duyệt trước khi áp dụng.",
				actorName: "Phòng kinh doanh",
				actionUrl: "/dashboard",
				ageMs: 5 * hour,
			},
			{
				key: "finance-1",
				tab: "alerts",
				category: "finance",
				severity: "success",
				title: "Thanh toán đã được ghi nhận",
				body: "Khoản thanh toán chuyển khoản của khách hàng đã khớp với công nợ.",
				actorName: "Kế toán",
				actionUrl: "/dashboard",
				ageMs: 8 * hour,
				readAgeMs: 7 * hour,
			},
			{
				key: "system-1",
				tab: "alerts",
				category: "system",
				severity: "info",
				title: "Hệ thống đã cập nhật phiên bản mới",
				body: "Bản cập nhật mới cải thiện tốc độ báo cáo và tìm kiếm không dấu.",
				actorName: "MER",
				actionUrl: "/dashboard",
				ageMs: 1 * day,
				readAgeMs: 20 * hour,
			},
			{
				key: "order-shipped-1",
				tab: "alerts",
				category: "order",
				severity: "success",
				title: "Đơn hàng đã bàn giao vận chuyển",
				body: "Lô đơn hàng chiều nay đã được bàn giao cho đơn vị vận chuyển.",
				actorName: "Hệ thống bán hàng",
				actionUrl: "/dashboard",
				ageMs: 1 * day + 4 * hour,
				readAgeMs: 1 * day,
			},
			{
				key: "alert-security-1",
				tab: "alerts",
				category: "alert",
				severity: "critical",
				title: "Đăng nhập từ thiết bị mới",
				body: "Tài khoản quản trị vừa đăng nhập từ một thiết bị chưa từng được ghi nhận.",
				actorName: "Bảo mật MER",
				actionUrl: "/dashboard",
				ageMs: 2 * day,
			},
			{
				key: "message-2",
				tab: "messages",
				category: "message",
				severity: "info",
				title: "Bàn giao ca bán hàng",
				body: "Ca sáng đã bàn giao quỹ và ghi chú các đơn cần theo dõi trong ca chiều.",
				actorName: "Lê Phương Anh",
				actionUrl: "/dashboard",
				ageMs: 2 * day + 3 * hour,
				readAgeMs: 2 * day,
			},
			{
				key: "inventory-count-1",
				tab: "alerts",
				category: "inventory",
				severity: "info",
				title: "Lịch kiểm kê kho cuối tuần",
				body: "Kiểm kê định kỳ sẽ diễn ra vào cuối tuần, vui lòng chốt số liệu trước giờ kiểm.",
				actorName: "Quản lý kho",
				actionUrl: "/dashboard",
				ageMs: 3 * day,
				readAgeMs: 3 * day - hour,
			},
			{
				key: "finance-debt-1",
				tab: "alerts",
				category: "finance",
				severity: "warning",
				title: "Công nợ sắp đến hạn",
				body: "Một số khoản phải thu sẽ đến hạn trong ba ngày tới, cần nhắc khách thanh toán.",
				actorName: "Kế toán",
				actionUrl: "/dashboard",
				ageMs: 4 * day,
			},
			{
				key: "approval-2",
				tab: "messages",
				category: "approval",
				severity: "success",
				title: "Đề xuất nhập hàng đã được duyệt",
				body: "Đề xuất nhập hàng bổ sung cho mùa cao điểm đã được phê duyệt.",
				actorName: "Ban điều hành",
				actionUrl: "/dashboard",
				ageMs: 5 * day,
				readAgeMs: 5 * day - 2 * hour,
				archivedAgeMs: 4 * day,
			},
			{
				key: "system-maintenance-1",
				tab: "alerts",
				category: "system",
				severity: "warning",
				title: "Bảo trì hệ thống đã hoàn tất",
				body: "Đợt bảo trì định kỳ đã xong, mọi chức năng hoạt động bình thường.",
				actorName: "MER",
				actionUrl: "/dashboard",
				ageMs: 6 * day,
				readAgeMs: 6 * day - hour,
				archivedAgeMs: 5 * day,
			},
			{
				key: "mention-2",
				tab: "messages",
				category: "mention",
				severity: "info",
				title: "Nhắc việc trong báo cáo tuần",
				body: "Bạn được giao tổng hợp số liệu bán hàng theo chi nhánh cho báo cáo tuần.",
				actorName: "Phạm Đức Long",
				actionUrl: "/dashboard",
				ageMs: 7 * day,
				readAgeMs: 7 * day - 3 * hour,
				archivedAgeMs: 6 * day,
			},
		];

		const records: {
			record: NotificationView;
			created: boolean;
			state: string;
		}[] = [];
		for (const recipientUserId of recipientUserIds) {
			// Seed preferences only when the recipient never customized
			// them, so re-running never overwrites a user's choices.
			if (!this.store.getPreferences(org, recipientUserId)) {
				const prefs = defaultNotificationPreferences();
				prefs.categories.alert.email = true;
				prefs.categories.alert.push = true;
				prefs.categories.order.push = true;
				prefs.categories.approval.email = true;
				this.store.upsertPreferences({
					orgId: org,
					recipientUserId,
					categories: prefs.categories,
					updatedAt: new Date(now).toISOString(),
				});
			}
			for (const item of items) {
				const dedupeKey = `seed-notifications-v1-${item.key}`;
				const existing = this.store.findByDedupeKey(
					org,
					recipientUserId,
					dedupeKey,
				);
				if (existing) {
					records.push({
						record: toNotificationView(existing),
						created: false,
						state: existing.archivedAt
							? "archived"
							: existing.readAt
								? "read"
								: "unread",
					});
					continue;
				}
				const createdAt = new Date(now - item.ageMs).toISOString();
				const readAt =
					item.readAgeMs !== undefined
						? new Date(now - item.readAgeMs).toISOString()
						: null;
				const archivedAt =
					item.archivedAgeMs !== undefined
						? new Date(now - item.archivedAgeMs).toISOString()
						: null;
				const updatedAt = archivedAt ?? readAt ?? createdAt;
				const record: NotificationRecord = {
					id: randomUUID(),
					orgId: org,
					recipientUserId,
					tab: item.tab,
					category: item.category,
					severity: item.severity,
					title: item.title,
					titleKey: `mer.system.notificationSeed.${item.key}.title`,
					body: item.body,
					bodyKey: `mer.system.notificationSeed.${item.key}.body`,
					actorName: item.actorName,
					actorAvatarUrl: null,
					actionUrl: item.actionUrl,
					metadata: { seed: true },
					dedupeKey,
					readAt,
					archivedAt,
					createdAt,
					updatedAt,
					seq: this.store.nextSeq(),
				};
				this.store.insert(record);
				records.push({
					record: toNotificationView(record),
					created: true,
					state: archivedAt ? "archived" : readAt ? "read" : "unread",
				});
			}
		}
		return { records };
	}
}
