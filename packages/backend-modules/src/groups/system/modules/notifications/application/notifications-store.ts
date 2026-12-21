import type {
	NotificationPreferencesRecord,
	NotificationRecord,
	NotificationTombstone,
} from "../domain/notifications";

/**
 * Storage contract for notifications. Everything is keyed by tenant
 * first: a notification, preference row or tombstone of another tenant
 * is simply not found (404), never leaked across orgs. Recipient
 * scoping is enforced by the service on top of the tenant key. The
 * in-memory store is registered through registerPersistentStore so
 * notifications survive API restarts via the snapshot registry
 * (mer_store_snapshots).
 */
export interface NotificationsStore {
	nextSeq(): number;
	insert(record: NotificationRecord): void;
	update(record: NotificationRecord): void;
	remove(orgId: string, id: string): boolean;
	get(orgId: string, id: string): NotificationRecord | undefined;
	listByOrg(orgId: string): NotificationRecord[];
	findByDedupeKey(
		orgId: string,
		recipientUserId: string,
		dedupeKey: string,
	): NotificationRecord | undefined;
	getPreferences(
		orgId: string,
		recipientUserId: string,
	): NotificationPreferencesRecord | undefined;
	upsertPreferences(record: NotificationPreferencesRecord): void;
	addTombstone(orgId: string, tombstone: NotificationTombstone): void;
	listTombstones(orgId: string): NotificationTombstone[];
}

function orgKey(orgId: string): string {
	return orgId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

const MAX_TOMBSTONES_PER_ORG = 1_000;

/** In-memory NotificationsStore keyed by tenant. Returns copies. */
export class InMemoryNotificationsStore implements NotificationsStore {
	private readonly notifications = new Map<
		string,
		Map<string, NotificationRecord>
	>();
	private readonly preferences = new Map<
		string,
		Map<string, NotificationPreferencesRecord>
	>();
	private readonly tombstones = new Map<string, NotificationTombstone[]>();
	/** Persisted with the snapshot so ordering survives restarts. */
	private seqCounter = 0;

	nextSeq(): number {
		this.seqCounter += 1;
		return this.seqCounter;
	}

	insert(record: NotificationRecord): void {
		const key = orgKey(record.orgId);
		const byId = this.notifications.get(key) ?? new Map();
		byId.set(record.id, clone(record));
		this.notifications.set(key, byId);
	}

	update(record: NotificationRecord): void {
		this.insert(record);
	}

	remove(orgId: string, id: string): boolean {
		return this.notifications.get(orgKey(orgId))?.delete(id) ?? false;
	}

	get(orgId: string, id: string): NotificationRecord | undefined {
		const found = this.notifications.get(orgKey(orgId))?.get(id);
		return found ? clone(found) : undefined;
	}

	listByOrg(orgId: string): NotificationRecord[] {
		return [...(this.notifications.get(orgKey(orgId))?.values() ?? [])].map(
			clone,
		);
	}

	findByDedupeKey(
		orgId: string,
		recipientUserId: string,
		dedupeKey: string,
	): NotificationRecord | undefined {
		for (const record of this.notifications.get(orgKey(orgId))?.values() ??
			[]) {
			if (
				record.recipientUserId === recipientUserId &&
				record.dedupeKey === dedupeKey
			) {
				return clone(record);
			}
		}
		return undefined;
	}

	getPreferences(
		orgId: string,
		recipientUserId: string,
	): NotificationPreferencesRecord | undefined {
		const found = this.preferences.get(orgKey(orgId))?.get(recipientUserId);
		return found ? clone(found) : undefined;
	}

	upsertPreferences(record: NotificationPreferencesRecord): void {
		const key = orgKey(record.orgId);
		const byUser = this.preferences.get(key) ?? new Map();
		byUser.set(record.recipientUserId, clone(record));
		this.preferences.set(key, byUser);
	}

	addTombstone(orgId: string, tombstone: NotificationTombstone): void {
		const key = orgKey(orgId);
		const list = this.tombstones.get(key) ?? [];
		list.push(clone(tombstone));
		// Bound growth: pollers only need recent deletions.
		this.tombstones.set(key, list.slice(-MAX_TOMBSTONES_PER_ORG));
	}

	listTombstones(orgId: string): NotificationTombstone[] {
		return (this.tombstones.get(orgKey(orgId)) ?? []).map(clone);
	}
}
