import type {
	MerDeliveryZone,
	MerFoodOrder,
	MerPlatformHistoryEntry,
	MerPlatformItem,
	MerPlatformMediaAsset,
	MerPlatformSettings,
	MerPlatformSettingsDocument,
	MerPlatformSubmission,
} from "../domain/mer-platform";

/** Published settings snapshot for one site key (public read path). */
export interface MerPlatformPublishedSite {
	tenantId: string;
	published: MerPlatformSettingsDocument;
	publishedVersion: number;
	publishedAt?: number;
}

/**
 * Storage contract for mer-platform. Everything is keyed by tenant
 * first: another tenant's settings or item is simply not found (404),
 * never leaked. The single cross-tenant read is resolving a published
 * site key for the public frontend, which only exposes the published
 * snapshot of the tenant that claimed that key. The in-memory store is
 * registered through registerPersistentStore, so state is write-through
 * persisted to the mer_store_snapshots table in Postgres (migration
 * 008/012) and survives API restarts — the same durable store every
 * other module uses.
 */
export interface MerPlatformStore {
	getSettings(tenantId: string): MerPlatformSettings | undefined;
	saveSettings(settings: MerPlatformSettings): void;
	/** Tenant that claimed a site key in draft or published settings. */
	findTenantBySiteKey(siteKey: string): string | undefined;
	/**
	 * Optional fast path for the public content read: resolve a site
	 * key to its published snapshot in one pass, cloning only the
	 * published document (never the draft). Semantics must match
	 * findTenantBySiteKey + getSettings: the first tenant claiming
	 * the key in draft OR published wins, and the site resolves
	 * only when that tenant's published document carries the key.
	 */
	findPublishedSite?(siteKey: string): MerPlatformPublishedSite | undefined;
	/**
	 * Optional fast path: published items only (optionally one
	 * locale), filtered BEFORE cloning so drafts/archived/other-
	 * locale bodies are never copied on the public read path.
	 */
	listPublishedItems?(tenantId: string, locale?: string): MerPlatformItem[];
	insertItem(item: MerPlatformItem): void;
	updateItem(item: MerPlatformItem): void;
	deleteItem(tenantId: string, itemId: string): void;
	getItem(tenantId: string, itemId: string): MerPlatformItem | undefined;
	listItems(tenantId: string): MerPlatformItem[];
	appendHistory(entry: MerPlatformHistoryEntry): void;
	listHistory(tenantId: string): MerPlatformHistoryEntry[];
	insertSubmission(submission: MerPlatformSubmission): void;
	updateSubmission(submission: MerPlatformSubmission): void;
	deleteSubmission(tenantId: string, submissionId: string): void;
	getSubmission(
		tenantId: string,
		submissionId: string,
	): MerPlatformSubmission | undefined;
	listSubmissions(tenantId: string): MerPlatformSubmission[];
	insertMedia(asset: MerPlatformMediaAsset): void;
	deleteMedia(tenantId: string, mediaId: string): void;
	getMedia(tenantId: string, mediaId: string): MerPlatformMediaAsset | undefined;
	listMedia(tenantId: string): MerPlatformMediaAsset[];
	// MARK3: MER Ăn Vặt delivery zones + food orders.
	insertDeliveryZone(zone: MerDeliveryZone): void;
	updateDeliveryZone(zone: MerDeliveryZone): void;
	deleteDeliveryZone(tenantId: string, zoneId: string): void;
	getDeliveryZone(tenantId: string, zoneId: string): MerDeliveryZone | undefined;
	listDeliveryZones(tenantId: string): MerDeliveryZone[];
	insertFoodOrder(order: MerFoodOrder): void;
	updateFoodOrder(order: MerFoodOrder): void;
	getFoodOrder(tenantId: string, orderId: string): MerFoodOrder | undefined;
	listFoodOrders(tenantId: string): MerFoodOrder[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** In-memory MerPlatformStore keyed by tenant. Returns copies. */
export class InMemoryMerPlatformStore implements MerPlatformStore {
	private readonly settings = new Map<string, MerPlatformSettings>();
	private readonly items = new Map<string, Map<string, MerPlatformItem>>();
	private readonly history = new Map<string, MerPlatformHistoryEntry[]>();
	private readonly submissions = new Map<
		string,
		Map<string, MerPlatformSubmission>
	>();
	private readonly media = new Map<string, Map<string, MerPlatformMediaAsset>>();
	private readonly deliveryZones = new Map<
		string,
		Map<string, MerDeliveryZone>
	>();
	private readonly foodOrders = new Map<string, Map<string, MerFoodOrder>>();

	getSettings(tenantId: string): MerPlatformSettings | undefined {
		const found = this.settings.get(tenantKey(tenantId));
		return found ? clone(found) : undefined;
	}

	saveSettings(settings: MerPlatformSettings): void {
		this.settings.set(tenantKey(settings.tenantId), clone(settings));
	}

	findTenantBySiteKey(siteKey: string): string | undefined {
		const key = siteKey.trim().toLowerCase();
		for (const [tenantId, settings] of this.settings) {
			if (
				settings.draft.siteKey === key ||
				settings.published?.siteKey === key
			) {
				return tenantId;
			}
		}
		return undefined;
	}

	findPublishedSite(
		siteKey: string,
	): MerPlatformPublishedSite | undefined {
		const key = siteKey.trim().toLowerCase();
		for (const [tenantId, settings] of this.settings) {
			if (
				settings.draft.siteKey !== key &&
				settings.published?.siteKey !== key
			) {
				continue;
			}
			// First claimant wins (same rule as findTenantBySiteKey);
			// the public site exists only if ITS published document
			// carries the key — a draft-only claim is a 404.
			if (!settings.published || settings.published.siteKey !== key) {
				return undefined;
			}
			return {
				tenantId,
				published: clone(settings.published),
				publishedVersion: settings.publishedVersion,
				publishedAt: settings.publishedAt,
			};
		}
		return undefined;
	}

	listPublishedItems(tenantId: string, locale?: string): MerPlatformItem[] {
		const rows: MerPlatformItem[] = [];
		for (const item of this.items.get(tenantKey(tenantId))?.values() ?? []) {
			if (item.status !== "published") continue;
			if (locale && item.locale !== locale) continue;
			rows.push(clone(item));
		}
		return rows;
	}

	insertItem(item: MerPlatformItem): void {
		const key = tenantKey(item.tenantId);
		const byId = this.items.get(key) ?? new Map();
		byId.set(item.id, clone(item));
		this.items.set(key, byId);
	}

	updateItem(item: MerPlatformItem): void {
		this.insertItem(item);
	}

	deleteItem(tenantId: string, itemId: string): void {
		this.items.get(tenantKey(tenantId))?.delete(itemId);
	}

	getItem(tenantId: string, itemId: string): MerPlatformItem | undefined {
		const found = this.items.get(tenantKey(tenantId))?.get(itemId);
		return found ? clone(found) : undefined;
	}

	listItems(tenantId: string): MerPlatformItem[] {
		return [...(this.items.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	appendHistory(entry: MerPlatformHistoryEntry): void {
		const key = tenantKey(entry.tenantId);
		const rows = this.history.get(key) ?? [];
		rows.push(clone(entry));
		// Bounded audit trail per tenant; newest entries win.
		this.history.set(key, rows.slice(-500));
	}

	listHistory(tenantId: string): MerPlatformHistoryEntry[] {
		return (this.history.get(tenantKey(tenantId)) ?? []).map(clone);
	}

	insertSubmission(submission: MerPlatformSubmission): void {
		const key = tenantKey(submission.tenantId);
		const byId = this.submissions.get(key) ?? new Map();
		byId.set(submission.id, clone(submission));
		this.submissions.set(key, byId);
	}

	updateSubmission(submission: MerPlatformSubmission): void {
		this.insertSubmission(submission);
	}

	deleteSubmission(tenantId: string, submissionId: string): void {
		this.submissions.get(tenantKey(tenantId))?.delete(submissionId);
	}

	getSubmission(
		tenantId: string,
		submissionId: string,
	): MerPlatformSubmission | undefined {
		const found = this.submissions.get(tenantKey(tenantId))?.get(submissionId);
		return found ? clone(found) : undefined;
	}

	listSubmissions(tenantId: string): MerPlatformSubmission[] {
		return [...(this.submissions.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}

	insertMedia(asset: MerPlatformMediaAsset): void {
		const key = tenantKey(asset.tenantId);
		const byId = this.media.get(key) ?? new Map();
		byId.set(asset.id, clone(asset));
		this.media.set(key, byId);
	}

	deleteMedia(tenantId: string, mediaId: string): void {
		this.media.get(tenantKey(tenantId))?.delete(mediaId);
	}

	getMedia(
		tenantId: string,
		mediaId: string,
	): MerPlatformMediaAsset | undefined {
		const found = this.media.get(tenantKey(tenantId))?.get(mediaId);
		return found ? clone(found) : undefined;
	}

	listMedia(tenantId: string): MerPlatformMediaAsset[] {
		return [...(this.media.get(tenantKey(tenantId))?.values() ?? [])].map(clone);
	}

	insertDeliveryZone(zone: MerDeliveryZone): void {
		const key = tenantKey(zone.tenantId);
		const byId = this.deliveryZones.get(key) ?? new Map();
		byId.set(zone.id, clone(zone));
		this.deliveryZones.set(key, byId);
	}

	updateDeliveryZone(zone: MerDeliveryZone): void {
		this.insertDeliveryZone(zone);
	}

	deleteDeliveryZone(tenantId: string, zoneId: string): void {
		this.deliveryZones.get(tenantKey(tenantId))?.delete(zoneId);
	}

	getDeliveryZone(
		tenantId: string,
		zoneId: string,
	): MerDeliveryZone | undefined {
		const found = this.deliveryZones.get(tenantKey(tenantId))?.get(zoneId);
		return found ? clone(found) : undefined;
	}

	listDeliveryZones(tenantId: string): MerDeliveryZone[] {
		return [
			...(this.deliveryZones.get(tenantKey(tenantId))?.values() ?? []),
		].map(clone);
	}

	insertFoodOrder(order: MerFoodOrder): void {
		const key = tenantKey(order.tenantId);
		const byId = this.foodOrders.get(key) ?? new Map();
		byId.set(order.id, clone(order));
		this.foodOrders.set(key, byId);
	}

	updateFoodOrder(order: MerFoodOrder): void {
		this.insertFoodOrder(order);
	}

	getFoodOrder(tenantId: string, orderId: string): MerFoodOrder | undefined {
		const found = this.foodOrders.get(tenantKey(tenantId))?.get(orderId);
		return found ? clone(found) : undefined;
	}

	listFoodOrders(tenantId: string): MerFoodOrder[] {
		return [...(this.foodOrders.get(tenantKey(tenantId))?.values() ?? [])].map(
			clone,
		);
	}
}
