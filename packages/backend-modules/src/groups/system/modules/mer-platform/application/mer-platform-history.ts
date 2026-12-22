import type { MerPlatformHistoryEntry } from "../domain/mer-platform";

/**
 * DASHFIX-2212: structured history events.
 *
 * History rows used to store a hard-coded English sentence in
 * `summary` — the legacy tech-product migration even embedded the
 * whole JSON report (tenantId UUID included), and the admin
 * dashboard rendered that verbatim. New rows store an event `code`
 * (the existing `action`) plus clean scalar `params`; the admin
 * renders vi/en text from code+params. Rows already persisted with
 * only a legacy `summary` are parsed into code+params on read, so
 * no reseed/migration of the snapshot store is needed and no
 * JSON/UUID/phone ever reaches the API.
 */
export type MerPlatformHistoryParams = Record<
	string,
	string | number | boolean
>;

export interface MerPlatformHistoryView {
	id: string;
	/** Stable event code, e.g. "settings.published". Render text from this + params. */
	code: string;
	/** Alias of `code`, kept for existing admin clients. */
	action: string;
	objectType: MerPlatformHistoryEntry["objectType"];
	/**
	 * Deep-link id of the object. Omitted when the object is the
	 * tenant/settings itself, so the tenant UUID never renders.
	 */
	objectId?: string;
	params: MerPlatformHistoryParams;
	actorId?: string;
	createdAt: number;
}

const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Drop anything that must never render in an admin history table. */
export function sanitizeHistoryParams(
	params: MerPlatformHistoryParams,
): MerPlatformHistoryParams {
	const out: MerPlatformHistoryParams = {};
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null) continue;
		if (typeof value === "string") {
			const trimmed = value.trim();
			if (!trimmed || UUID_PATTERN.test(trimmed)) continue;
			// No embedded JSON blobs, no phone numbers.
			if (trimmed.startsWith("{") || trimmed.startsWith("[")) continue;
			out[key] = trimmed.slice(0, 200);
		} else if (typeof value === "number") {
			if (Number.isFinite(value)) out[key] = value;
		} else if (typeof value === "boolean") {
			out[key] = value;
		}
	}
	return out;
}

function countOf(value: unknown): number {
	return Array.isArray(value) ? value.length : 0;
}

/**
 * Parse a legacy English `summary` into structured params. Unknown
 * shapes yield `{}` — the sentence itself is never echoed back.
 */
export function parseLegacyHistorySummary(
	action: string,
	summary: string,
): MerPlatformHistoryParams {
	const text = (summary ?? "").trim();
	if (!text) return {};
	let m: RegExpMatchArray | null;
	switch (action) {
		case "settings.published":
			m = text.match(/^Published settings version (\d+) for (\S+)$/);
			return m ? { version: Number(m[1]), siteKey: m[2]! } : {};
		case "settings.unpublished":
			m = text.match(/^Unpublished settings for (\S+)$/);
			return m ? { siteKey: m[1]! } : {};
		case "settings.updated":
			m = text.match(/^Updated draft settings for (\S+)$/);
			return m ? { siteKey: m[1]! } : {};
		case "settings.site-key-transferred":
			// Legacy text embeds the source tenant UUID — drop it.
			m = text.match(
				/^Site key (\S+) transferred from \S+ \((\d+) submissions, (\d+) items\)$/,
			);
			return m
				? {
						siteKey: m[1]!,
						submissions: Number(m[2]),
						items: Number(m[3]),
					}
				: {};
		case "seed.defaults":
			m = text.match(
				/^Seeded (\d+) default items, repaired (\d+) legacy covers \((\d+) already present\)$/,
			);
			return m
				? {
						created: Number(m[1]),
						repaired: Number(m[2]),
						skipped: Number(m[3]),
					}
				: {};
		case "tech-products.migrated": {
			const jsonStart = text.indexOf("{");
			if (jsonStart < 0) return {};
			try {
				const report = JSON.parse(text.slice(jsonStart)) as Record<
					string,
					unknown
				>;
				return {
					created: countOf(report.created),
					updated: countOf(report.updated),
					unchanged: countOf(report.unchanged),
					conflicts: countOf(report.conflicts),
				};
			} catch {
				return {};
			}
		}
		case "item.created":
		case "item.updated":
		case "item.deleted":
			m = text.match(
				/^(?:Created|Updated|Deleted) (\S+) (\S+) \((vi|en)\)$/,
			);
			return m ? { kind: m[1]!, slug: m[2]!, locale: m[3]! } : {};
		case "item.transitioned":
			m = text.match(/^Moved (\S+) (\S+) to (\S+)$/);
			return m ? { kind: m[1]!, slug: m[2]!, to: m[3]! } : {};
		case "submission.created":
			// Legacy text ends with "(<phone>)" — never surface it.
			m = text.match(/^New (\S+) submission \((\S+)\) from (.+?) \([^)]*\)$/);
			return m ? { kind: m[1]!, pillar: m[2]!, name: m[3]! } : {};
		case "submission.updated":
			m = text.match(/^Submission (\S+) from (.+) is now (\S+)$/);
			return m ? { kind: m[1]!, name: m[2]!, status: m[3]! } : {};
		case "media.uploaded":
			m = text.match(/^Uploaded media (.+) \(([^,]+), (\d+) bytes\)$/);
			return m
				? { filename: m[1]!, mime: m[2]!, sizeBytes: Number(m[3]) }
				: {};
		case "media.deleted":
			m = text.match(/^Deleted media (.+)$/);
			return m ? { filename: m[1]! } : {};
		case "delivery-zone.created":
			m = text.match(/^Delivery zone (\S+) \((.+)\) fee (\d+) VND$/);
			return m
				? { zoneCode: m[1]!, name: m[2]!, feeVnd: Number(m[3]) }
				: {};
		case "delivery-zone.updated":
			m = text.match(
				/^Delivery zone (\S+) \((.+)\) fee (\d+) VND, active=(true|false)$/,
			);
			return m
				? {
						zoneCode: m[1]!,
						name: m[2]!,
						feeVnd: Number(m[3]),
						active: m[4] === "true",
					}
				: {};
		case "delivery-zone.deleted":
			m = text.match(/^Delivery zone (\S+) deleted$/);
			return m ? { zoneCode: m[1]! } : {};
		case "food-order.created":
			m = text.match(
				/^Food order (\S+) from .+? \([^)]*\), subtotal (\d+) VND, fee (\S+)$/,
			);
			return m
				? { orderCode: m[1]!, subtotalVnd: Number(m[2]), feeStatus: m[3]! }
				: {};
		case "food-order.transition":
			m = text.match(/^Food order (\S+): (\S+) -> (\S+)$/);
			return m ? { orderCode: m[1]!, from: m[2]!, to: m[3]! } : {};
		default:
			return {};
	}
}

/** Stored row -> API view: code+params only, no summary/tenantId. */
export function toHistoryView(
	entry: MerPlatformHistoryEntry,
): MerPlatformHistoryView {
	const params = sanitizeHistoryParams(
		entry.params && Object.keys(entry.params).length > 0
			? entry.params
			: parseLegacyHistorySummary(entry.action, entry.summary ?? ""),
	);
	return {
		id: entry.id,
		code: entry.action,
		action: entry.action,
		objectType: entry.objectType,
		...(entry.objectId && entry.objectId !== entry.tenantId
			? { objectId: entry.objectId }
			: {}),
		params,
		...(entry.actorId ? { actorId: entry.actorId } : {}),
		createdAt: entry.createdAt,
	};
}
