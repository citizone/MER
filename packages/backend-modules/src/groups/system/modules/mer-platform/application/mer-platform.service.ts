import { createHash, randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	isValidEmail,
	matchesSearch,
	normalizeSearchText,
	paginate,
	parseIdempotencyKey,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	MER_PLATFORM_CLASSIFIED_CATEGORIES,
	MER_PLATFORM_COLOR_PATTERN,
	MER_PLATFORM_CONDITIONS,
	MER_FOOD_ORDER_STATUSES,
	MER_FOOD_ORDER_TRANSITIONS,
	MER_PLATFORM_FOOD_CATEGORIES,
	MER_PLATFORM_ITEM_DATA_FIELDS,
	MER_PLATFORM_ITEM_KINDS,
	MER_PLATFORM_ITEM_STATUSES,
	MER_PLATFORM_ITEM_TRANSITIONS,
	MER_PLATFORM_LOCALES,
	MER_PLATFORM_MEDIA_MIMES,
	MER_PLATFORM_SITE_KEY_PATTERN,
	MER_PLATFORM_SUBMISSION_CHANNELS,
	MER_PLATFORM_SUBMISSION_KINDS,
	MER_PLATFORM_SUBMISSION_STATUSES,
	MER_PLATFORM_SUBMISSION_TRANSITIONS,
	MER_PLATFORM_SLUG_PATTERN,
	MER_PLATFORM_STOCK_STATUSES,
	MER_PLATFORM_TECH_CATEGORIES,
	defaultMerPlatformSettings,
	normalizeLegacyPlatformUrl,
	type MerDeliveryFeeStatus,
	type MerDeliveryZone,
	type MerFoodOrder,
	type MerFoodOrderLine,
	type MerFoodOrderStatus,
	type MerPlatformItem,
	type MerPlatformItemKind,
	type MerPlatformItemStatus,
	type MerPlatformLocale,
	type MerPlatformMediaAsset,
	type MerPlatformMediaMime,
	type MerPlatformPillar,
	type MerPlatformSettings,
	type MerPlatformSubmission,
	type MerPlatformSubmissionChannel,
	type MerPlatformSubmissionKind,
	type MerPlatformSubmissionStatus,
	type MerPlatformSettingsDocument,
} from "../domain/mer-platform";
import { PRICE_TOOL_DEFAULT_DATA } from "../domain/price-tool-default";
import { SITE_COPY_LANDING_DEFAULT_DATA } from "../domain/site-copy-default";
import {
	SITE_COPY_ARTICLES_DEFAULT_DATA,
	SITE_COPY_CONTENT_DEFAULT_DATA,
} from "../domain/site-copy-content-default";
import { SITE_COPY_PILLARS_DEFAULT_DATA } from "../domain/site-copy-pillars-default";
import { SITE_COPY_VALUE_DEFAULT_DATA } from "../domain/site-copy-value-default";
import {
	SITE_COPY_GUIDES_DEFAULT_DATA,
	SITE_COPY_INDUSTRY_DEFAULT_DATA,
	SITE_COPY_MODULE_ARTICLES_DEFAULT_DATA,
	SITE_COPY_POLICIES_DEFAULT_DATA,
	SITE_COPY_PRICING_DEFAULT_DATA,
	SITE_COPY_PROJECTS_DEFAULT_DATA,
} from "../domain/site-copy-pages-default";
import type { MerPlatformStore } from "./mer-platform-store";
import { PublicContentCache } from "./public-content-cache";
import {
	sanitizeHistoryParams,
	toHistoryView,
	type MerPlatformHistoryParams,
	type MerPlatformHistoryView,
} from "./mer-platform-history";

export type {
	MerPlatformHistoryParams,
	MerPlatformHistoryView,
} from "./mer-platform-history";
import {
	MerTechCommerceFacade,
	type MerTechCommerceDeps,
} from "./mer-tech-commerce";

/**
 * P0-3MANG composition ports. The mer-platform module wires the real
 * catalog / classifieds / customer-crm / commerce-orders services
 * in; structural types keep this service testable without importing
 * those modules (and avoid import cycles). Every port is optional:
 * an unwired port makes its public surface answer 503, never fake
 * data, and submission intake still records the enquiry.
 */
export interface MerPlatformCrmPort {
	captureLead(
		tenantId: string,
		input: {
			submissionId: string;
			kind: string;
			pillar: MerPlatformPillar;
			sourcePath?: string;
			channel?: string;
			name: string;
			phone: string;
			email?: string;
			subject?: string;
			message?: string;
		},
	): { id: string; customerId: string };
}

export interface MerPlatformCatalogPort {
	publicCatalogList(
		tenantId: string,
		query: Record<string, unknown>,
	): Promise<unknown>;
	publicCatalogDetail(tenantId: string, slug: string): Promise<unknown>;
	/** CATALOG-FIX-2012: taxonomy bootstrap + tech CMS migration. */
	ensureCatalogBootstrap(tenantId: string): unknown;
	migrateTechProducts(
		tenantId: string,
		items: {
			slug: string;
			locale?: string;
			title: string;
			summary?: string;
			body?: string;
			status: "draft" | "published" | "archived";
			category?: string;
			brand?: string;
			priceVnd?: number;
			compareAtPriceVnd?: number;
			stockStatus?: string;
			condition?: string;
			warranty?: string;
			coverImageUrl?: string;
			tags?: string[];
			featured?: boolean;
		}[],
	): Promise<unknown>;
	publicCatalogSlugs(
		tenantId: string,
	): Promise<{ slug: string; updatedAt?: number }[]>;
	publicTaxonomy(tenantId: string): Promise<unknown>;
	/** DASHFIX-2212 dashboard KPI counts (catalog = source of truth). */
	productCounts?(tenantId: string): Promise<{
		published: number;
		draft: number;
		pending: number;
		closed: number;
		total: number;
	}>;
	/** TECH-P0-2112: catalog review store (one rating source). */
	createReview(
		tenantId: string,
		productId: string,
		input: Record<string, unknown>,
		options?: {
			verifiedPurchase?: boolean;
			orderId?: string;
			orderCode?: string;
			forcePending?: boolean;
			idempotencyKey?: string;
		},
	): Promise<unknown>;
	publicProductReviews(
		tenantId: string,
		productId: string,
		page?: { page?: unknown; pageSize?: unknown },
	): Promise<unknown>;
}

export interface MerPlatformClassifiedsPort {
	publicCategories(tenantId: string): unknown;
	publicListings(
		tenantId: string,
		query: Record<string, unknown>,
	): unknown;
	publicListing(tenantId: string, slug: string): unknown;
	createPublicListing(
		tenantId: string,
		input: Record<string, unknown>,
	): { id: string; slug: string; status: string };
	/** DASHFIX-2212 dashboard KPI counts by listing status. */
	listingCounts?(tenantId: string): Record<string, number>;
	createPublicReport(
		tenantId: string,
		slug: string,
		input: { reason?: unknown; reporterPhone?: unknown; reporterKey?: string },
	): { id: string; status: string };
}

export interface MerPlatformOrdersPort {
	trackOrder(tenantId: string, code: string, phone: string): unknown;
}

/**
 * Public solution composer port (CONT-3MANG-2112): the same
 * entitlements/composer engine the admin uses, exposed read-only to
 * visitors so /cau-hinh-giai-phap composes from real catalog data
 * instead of a second hardcoded copy. Compose is pure (no tenant
 * state read or written); the published site key only gates access.
 */
export interface MerPlatformComposerPort {
	composerOptions(): unknown;
	compose(input: Record<string, unknown>): unknown;
}

/**
 * Platform P0 admin alerts: every new submission (lead / order /
 * listing) notifies the tenant's owner/admin accounts in-app, so the
 * admin badge/list moves without any SMTP/Zalo credential.
 */
export interface MerPlatformNotifyPort {
	notifyAdmins(
		orgId: string,
		input: {
			category: "message" | "order" | "approval";
			severity?: "info" | "success" | "warning" | "critical";
			title: string;
			body: string;
			actionUrl?: string;
			dedupeKey: string;
			metadata?: Record<string, unknown>;
		},
	): { created: number; deduped: number; total: number };
}

export interface MerPlatformServiceDeps {
	crm?: MerPlatformCrmPort;
	catalog?: MerPlatformCatalogPort;
	/**
	 * Public-catalog tenant policy (2026-12-21 seed leak): the MER
	 * Tech catalog may only ever serve the owner organisation.
	 * `blockedTenantIds` (the reserved demo org) and, when configured,
	 * any tenant outside `allowedTenantIds` (the owner org) get an
	 * empty catalog / 404 detail / no sitemap tech slugs, even if
	 * that tenant somehow holds the published site key. The bootstrap
	 * also transfers the key to the owner; this is defence in depth.
	 */
	publicCatalogTenantPolicy?: {
		blockedTenantIds?: readonly string[];
		allowedTenantIds?: readonly string[];
	};
	classifieds?: MerPlatformClassifiedsPort;
	orders?: MerPlatformOrdersPort;
	composer?: MerPlatformComposerPort;
	notify?: MerPlatformNotifyPort;
	/** TECH-P0-2112 public Tech commerce ports (cart/checkout/lists…). */
	techCommerce?: Omit<MerTechCommerceDeps, "catalog" | "crm" | "orders">;
	audit?: AuditStore;
	/** Clock override for tests; defaults to Date.now. */
	now?: () => number;
	/**
	 * Public submission rate limit (in-memory fixed window per API
	 * instance; resets on restart — the honeypot + validation are the
	 * durable guards, this only blunts form spam bursts).
	 */
	submissionRateLimit?: {
		windowMs?: number;
		maxPerIpPhone?: number;
		maxPerIp?: number;
	};
	/**
	 * Public content cache windows (see public-content-cache.ts):
	 * fresh TTL + stale-while-revalidate. Admin writes invalidate
	 * immediately, so these only bound staleness for writes that
	 * bypass this service. Defaults: 30s fresh + 120s stale.
	 */
	publicContentCache?: {
		ttlMs?: number;
		staleMs?: number;
	};
}

export interface MerPlatformSubmissionInput {
	kind?: unknown;
	name?: unknown;
	phone?: unknown;
	email?: unknown;
	subject?: unknown;
	message?: unknown;
	preferredDate?: unknown;
	preferredTime?: unknown;
	channel?: unknown;
	sourcePath?: unknown;
	locale?: unknown;
	payload?: unknown;
	/** Honeypot: real visitors leave this empty; bots fill it. */
	website?: unknown;
	[key: string]: unknown;
}

export interface ListMerPlatformSubmissionsQuery {
	kind?: string;
	status?: string;
	pillar?: string;
	/** Free-text search over name/phone/email/subject/message. */
	search?: string;
	page?: unknown;
	pageSize?: unknown;
}

export interface MerPlatformMediaUploadInput {
	filename?: unknown;
	/** data:image/png;base64,... (png/jpeg/webp/svg, max 2 MiB decoded). */
	dataUrl?: unknown;
	altVi?: unknown;
	altEn?: unknown;
	[key: string]: unknown;
}

/** Media metadata for admin lists; bytes stay out of list payloads. */
export type MerPlatformMediaSummary = Omit<MerPlatformMediaAsset, "dataUrl"> & {
	/** Path (relative to the API version root) serving the raw bytes. */
	publicPath: string;
};

export interface MerPlatformCallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface MerPlatformItemInput {
	kind?: unknown;
	slug?: unknown;
	locale?: unknown;
	title?: unknown;
	summary?: unknown;
	body?: unknown;
	data?: unknown;
	sortOrder?: unknown;
	status?: unknown;
}

export interface ListMerPlatformItemsQuery {
	kind?: string;
	status?: string;
	locale?: string;
	/** Free-text search over title/slug/summary (accent-insensitive). */
	search?: string;
	page?: unknown;
	pageSize?: unknown;
}

export interface MerPlatformDashboard {
	siteKey: string;
	domain: string;
	publishedVersion: number;
	publishedAt?: number;
	settingsPublished: boolean;
	hasUnpublishedChanges: boolean;
	itemCounts: Record<string, number>;
	statusCounts: Record<string, number>;
	submissionCounts: {
		total: number;
		byStatus: Record<string, number>;
		byKind: Record<string, number>;
		byPillar: Record<string, number>;
	};
	mediaCount: number;
	mediaBytes: number;
	foodOrderCounts: { total: number; byStatus: Record<string, number> };
	deliveryZoneCount: number;
	activeDeliveryZoneCount: number;
	recentHistory: MerPlatformHistoryView[];
}

/** DASHFIX-2212: one-call dashboard aggregate for the admin home. */
export interface MerPlatformDashboardKpis {
	inbox: {
		new: number;
		total: number;
		byStatus: Record<string, number>;
		byKind: Record<string, number>;
		byPillar: Record<string, number>;
	};
	articles: { published: number; draft: number; archived: number; total: number };
	techProducts: {
		available: boolean;
		published: number | null;
		draft: number | null;
		pending: number | null;
		closed: number | null;
		total: number | null;
		/** Legacy CMS tech-product rows not yet migrated/cleaned. */
		legacyCmsCount: number;
	};
	foodItems: { published: number; draft: number; archived: number; total: number };
	foodOrders: {
		pending: number;
		kitchen: number;
		total: number;
		byStatus: Record<string, number>;
	};
	classifieds: {
		available: boolean;
		pending: number | null;
		approved: number | null;
		total: number | null;
		byStatus: Record<string, number> | null;
	};
	websiteContent: {
		published: number;
		draft: number;
		archived: number;
		total: number;
		byKind: Record<string, number>;
	};
	publish: {
		published: boolean;
		version: number;
		publishedAt?: number;
		hasUnpublishedChanges: boolean;
		siteKey: string;
		domain: string;
	};
}

export interface MerPlatformDashboardAggregate extends MerPlatformDashboard {
	kpis: MerPlatformDashboardKpis;
}


/** MARK3: priced cart quote (fee null = not configured, never invented). */
export interface MerFoodQuote {
	lines: MerFoodOrderLine[];
	subtotalVnd: number;
	feeStatus: MerDeliveryFeeStatus;
	deliveryFeeVnd: number | null;
	totalVnd: number | null;
	deliveryZoneCode: string | null;
	deliveryZoneName: string | null;
	/** False when the site has published no active delivery zone yet. */
	zoneConfigured: boolean;
}

/** MARK3: sanitised customer view of a food order (no tenant/ids). */
export interface MerFoodOrderPublicView {
	code: string;
	status: MerFoodOrderStatus;
	lines: MerFoodOrderLine[];
	subtotalVnd: number;
	feeStatus: MerDeliveryFeeStatus;
	deliveryFeeVnd: number | null;
	totalVnd: number | null;
	deliveryZoneName: string | null;
	preferredDate: string;
	preferredTime: string;
	createdAt: number;
	/** True when an idempotent replay returned the original order. */
	replayed?: boolean;
}

export interface MerPlatformPublicContent {
	siteKey: string;
	domain: string;
	siteName: string;
	version: number;
	publishedAt?: number;
	settings: MerPlatformSettingsDocument;
	items: Record<MerPlatformItemKind, MerPlatformItem[]>;
}

const MAX_TEXT = 20_000;
const MAX_TITLE = 300;
/** Inbox bound per tenant; oldest closed/cancelled rows prune first. */
export const MER_PLATFORM_MAX_SUBMISSIONS = 5_000;
/** Media bounds per tenant (bytes live in the snapshot store). */
export const MER_PLATFORM_MAX_MEDIA_ASSETS = 200;
export const MER_PLATFORM_MAX_MEDIA_BYTES = 2 * 1024 * 1024;
export const MER_PLATFORM_MAX_MEDIA_TOTAL_BYTES = 32 * 1024 * 1024;
const SUBMISSION_FIELDS = [
	"kind", "name", "phone", "email", "subject", "message",
	"preferredDate", "preferredTime", "channel", "sourcePath",
	"locale", "payload", "website", "actorId", "idempotencyKey",
];
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Deep-freeze a computed public payload before it enters the cache:
 * the same object is handed to every concurrent caller, so a stray
 * mutation must never poison later responses. Serialization and
 * read-only derivation (items/seo) are unaffected.
 */
function deepFreeze<T>(value: T, seen = new Set<object>()): T {
	if (!value || typeof value !== "object" || seen.has(value)) return value;
	seen.add(value);
	for (const entry of Object.values(value)) deepFreeze(entry, seen);
	return Object.freeze(value);
}

/** Stable JSON (sorted keys) so replay fingerprints ignore key order. */
function stableStringify(value: unknown): string {
	if (Array.isArray(value))
		return `[${value.map(stableStringify).join(",")}]`;
	if (value && typeof value === "object")
		return `{${Object.entries(value as Record<string, unknown>)
			.filter(([, entry]) => entry !== undefined)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`)
			.join(",")}}`;
	return JSON.stringify(value) ?? "null";
}

function idempotencyHash(tenant: string, scope: string, key: string): string {
	return createHash("sha256").update(`${tenant}|${scope}|${key}`).digest("hex");
}

function payloadFingerprint(value: unknown): string {
	return createHash("sha256").update(stableStringify(value)).digest("hex");
}
/** Commerce kinds whose data.category is a closed vocabulary. */
const COMMERCE_CATEGORIES: Partial<
	Record<MerPlatformItemKind, readonly string[]>
> = {
	"tech-product": MER_PLATFORM_TECH_CATEGORIES,
	"food-item": MER_PLATFORM_FOOD_CATEGORIES,
	"classified-listing": MER_PLATFORM_CLASSIFIED_CATEGORIES,
};
const SCRIPT_PATTERN = /<\s*script|javascript\s*:|on\w+\s*=/i;

/**
 * Decode XML/HTML entities the way a browser would before it ever
 * sees an attribute value: numeric (decimal/hex, semicolon optional
 * for defence in depth) plus the named entities that can hide inside
 * a URL scheme. Repeated so double-encoded payloads
 * (&amp;#106;avascript:) collapse to their final form. Only used to
 * INSPECT uploaded SVG markup — the stored bytes are untouched.
 */
function decodeEntitiesForInspection(text: string): string {
	const named: Record<string, string> = {
		amp: "&",
		lt: "<",
		gt: ">",
		quot: '"',
		apos: "'",
		tab: "\t",
		newline: "\n",
		colon: ":",
		sol: "/",
		bsol: "\\",
		lpar: "(",
		rpar: ")",
		semi: ";",
		equals: "=",
	};
	let decoded = text;
	for (let pass = 0; pass < 3; pass++) {
		const next = decoded
			.replace(/&#x([0-9a-fA-F]+);?/g, (_m, hex: string) =>
				String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)),
			)
			.replace(/&#(\d+);?/g, (_m, dec: string) =>
				String.fromCodePoint(Math.min(parseInt(dec, 10), 0x10ffff)),
			)
			.replace(/&([A-Za-z]+);/g, (match, name: string) =>
				named[name.toLowerCase()] ?? match,
			);
		if (next === decoded) break;
		decoded = next;
	}
	return decoded;
}

/**
 * Script-free SVG check for uploads. The markup is inspected after
 * entity decoding with tab/newline/CR removed (browsers strip those
 * inside URLs, so `java&#x09;script:` IS a javascript: URL), which
 * closes entity-encoded and whitespace/control-split schemes that a
 * raw-text scan misses. Rejects: script/foreignObject/iframe/object/
 * embed elements, on* event-handler attributes, javascript:/vbscript:
 * anywhere, and href/xlink:href pointing at http(s):, data:, file:,
 * blob: or protocol-relative URLs (external references). Fragment and
 * relative hrefs stay allowed.
 */
function isScriptFreeSvg(text: string): boolean {
	const decoded = decodeEntitiesForInspection(text);
	// Browsers remove ASCII tab/newline/CR from URLs before scheme
	// parsing; mirror that so split schemes cannot hide.
	const compact = decoded.replace(/[\t\n\r]/g, "");
	if (
		/<\s*(script|foreignobject|iframe|object|embed)/i.test(compact) ||
		/[\s/]on[a-z]+\s*=/i.test(compact) ||
		/javascript\s*:/i.test(compact) ||
		/vbscript\s*:/i.test(compact) ||
		/data\s*:\s*text\/html/i.test(compact)
	) {
		return false;
	}
	// Every href-like attribute value, quoted or bare.
	const hrefPattern =
		/(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
	for (const match of compact.matchAll(hrefPattern)) {
		const raw = (match[1] ?? match[2] ?? match[3] ?? "")
			// Leading C0 controls/space are stripped by URL parsers.
			.replace(/^[\u0000-\u0020\u007f]+/, "");
		if (/^(?:https?|data|file|blob|javascript|vbscript)\s*:/i.test(raw)) {
			return false;
		}
		if (raw.startsWith("//")) return false;
	}
	return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeUrl(value: string): boolean {
	if (value.startsWith("/") && !value.startsWith("//")) {
		return !SCRIPT_PATTERN.test(value);
	}
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/**
 * MER Platform site administration service. Settings are edited as a
 * draft and only reach the public frontend on publish; items follow
 * draft -> published -> archived. Every write is validated as a whole
 * (all field errors together), script-bearing text and dangerous keys
 * are refused, site keys are unique across tenants, and every change
 * lands in the module history plus the shared audit store.
 */
export class MerPlatformService {
	/** In-memory submission rate-limit windows: key -> hit timestamps. */
	private readonly submissionHits = new Map<string, number[]>();
	private techCommerceFacade?: MerTechCommerceFacade;
	/** DASHFIX-2212: coalesce concurrent tech-product migrations per tenant. */
	private readonly migrationInFlight = new Map<string, Promise<unknown>>();
	/**
	 * Public content cache (TTL + stale-while-revalidate + in-flight
	 * dedupe): an ISR revalidation burst of ~13 concurrent /content
	 * requests used to queue 13 synchronous computes on the event
	 * loop (2.1–3.2s each in the nginx log); now the burst shares
	 * one compute and repeats are memory hits. Every admin write
	 * that can change the public payload invalidates it below.
	 */
	private readonly publicContentCache: PublicContentCache<MerPlatformPublicContent>;

	constructor(
		private readonly store: MerPlatformStore,
		private readonly deps: MerPlatformServiceDeps = {},
	) {
		this.publicContentCache = new PublicContentCache({
			ttlMs: deps.publicContentCache?.ttlMs,
			staleMs: deps.publicContentCache?.staleMs,
			now: deps.now,
		});
	}

	/** Admin edited content/settings: next public read recomputes. */
	private invalidatePublicContent(): void {
		this.publicContentCache.invalidate();
	}

	/**
	 * TECH-P0-2112: public MER Tech commerce (server cart, checkout,
	 * reviews, wishlist/compare) scoped by the published site key.
	 */
	techCommerce(): MerTechCommerceFacade {
		if (!this.techCommerceFacade) {
			this.techCommerceFacade = new MerTechCommerceFacade(
				{
					catalog: this.deps.catalog,
					crm: this.deps.crm,
					orders: this.deps.orders,
					...(this.deps.techCommerce ?? {}),
				},
				{
					resolveTenant: (siteKey) =>
						this.resolvePublishedTenant(siteKey),
					tenantAllowed: (tenant) =>
						this.publicCatalogTenantAllowed(tenant),
					rateLimit: (tenant, ip, bucket, max, windowMs) =>
						this.assertPublicRateLimit(
							tenant,
							ip,
							bucket,
							max,
							windowMs,
						),
				},
			);
		}
		return this.techCommerceFacade;
	}

	// ── Dashboard / settings ───────────────────────────────────────

	dashboard(tenantId: string): MerPlatformDashboard {
		const tenant = this.tenant(tenantId);
		const settings = this.ensureSettings(tenant);
		const items = this.store.listItems(tenant);
		const itemCounts: Record<string, number> = {};
		const statusCounts: Record<string, number> = {};
		for (const kind of MER_PLATFORM_ITEM_KINDS) itemCounts[kind] = 0;
		for (const status of MER_PLATFORM_ITEM_STATUSES) statusCounts[status] = 0;
		for (const item of items) {
			itemCounts[item.kind] = (itemCounts[item.kind] ?? 0) + 1;
			statusCounts[item.status] = (statusCounts[item.status] ?? 0) + 1;
		}
		const submissions = this.store.listSubmissions(tenant);
		const byStatus: Record<string, number> = {};
		const byKind: Record<string, number> = {};
		for (const status of MER_PLATFORM_SUBMISSION_STATUSES) byStatus[status] = 0;
		for (const kind of MER_PLATFORM_SUBMISSION_KINDS) byKind[kind] = 0;
		const byPillar: Record<string, number> = {
			platform: 0,
			tech: 0,
			market: 0,
		};
		for (const row of submissions) {
			byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
			byKind[row.kind] = (byKind[row.kind] ?? 0) + 1;
			const pillar =
				row.pillar ??
				this.derivePillar(row.kind, row.sourcePath, row.payload ?? {});
			byPillar[pillar] = (byPillar[pillar] ?? 0) + 1;
		}
		const media = this.store.listMedia(tenant);
		const foodOrders = this.store.listFoodOrders(tenant);
		const foodByStatus: Record<string, number> = {};
		for (const status of MER_FOOD_ORDER_STATUSES) foodByStatus[status] = 0;
		for (const order of foodOrders) {
			foodByStatus[order.status] = (foodByStatus[order.status] ?? 0) + 1;
		}
		const deliveryZones = this.store.listDeliveryZones(tenant);
		return {
			siteKey: settings.draft.siteKey,
			domain: settings.draft.domain,
			publishedVersion: settings.publishedVersion,
			publishedAt: settings.publishedAt,
			settingsPublished: settings.published !== undefined,
			hasUnpublishedChanges:
				JSON.stringify(settings.draft) !==
				JSON.stringify(settings.published ?? null),
			itemCounts,
			statusCounts,
			submissionCounts: { total: submissions.length, byStatus, byKind, byPillar },
			mediaCount: media.length,
			mediaBytes: media.reduce((sum, asset) => sum + asset.size, 0),
			foodOrderCounts: { total: foodOrders.length, byStatus: foodByStatus },
			deliveryZoneCount: deliveryZones.length,
			activeDeliveryZoneCount: deliveryZones.filter((zone) => zone.active).length,
			recentHistory: this.listHistory(tenant).slice(0, 10),
		};
	}

	/**
	 * DASHFIX-2212: dashboard + KPI aggregate in one call, scoped to
	 * this org/site only. Catalog (MER Tech) and classifieds
	 * (Rao Vặt) counts come through their ports — the catalog stays
	 * the one source of truth for products, never the CMS items.
	 * An unwired port reports available:false with null counts
	 * (honest unknown), an empty org reports real zeros. Counts
	 * only: no costPrice/internal fields ever leave here.
	 */
	async dashboardAggregate(
		tenantId: string,
	): Promise<MerPlatformDashboardAggregate> {
		const tenant = this.tenant(tenantId);
		const base = this.dashboard(tenant);
		const items = this.store.listItems(tenant);
		const byKindStatus = (kind: string) => {
			const rows = items.filter((item) => item.kind === kind);
			return {
				published: rows.filter((r) => r.status === "published").length,
				draft: rows.filter((r) => r.status === "draft").length,
				archived: rows.filter((r) => r.status === "archived").length,
				total: rows.length,
			};
		};
		const techCounts = this.deps.catalog?.productCounts
			? await this.deps.catalog.productCounts(tenant)
			: undefined;
		const listingCounts = this.deps.classifieds?.listingCounts
			? this.deps.classifieds.listingCounts(tenant)
			: undefined;
		const listingTotal = listingCounts
			? Object.values(listingCounts).reduce((a, b) => a + b, 0)
			: null;
		return {
			...base,
			kpis: {
				inbox: {
					new: base.submissionCounts.byStatus.new ?? 0,
					total: base.submissionCounts.total,
					byStatus: base.submissionCounts.byStatus,
					byKind: base.submissionCounts.byKind,
					byPillar: base.submissionCounts.byPillar,
				},
				articles: byKindStatus("article"),
				techProducts: {
					available: techCounts !== undefined,
					published: techCounts?.published ?? null,
					draft: techCounts?.draft ?? null,
					pending: techCounts?.pending ?? null,
					closed: techCounts?.closed ?? null,
					total: techCounts?.total ?? null,
					legacyCmsCount: this.legacyTechProductCount(tenant),
				},
				foodItems: byKindStatus("food-item"),
				foodOrders: {
					pending: base.foodOrderCounts.byStatus.pending ?? 0,
					kitchen:
						(base.foodOrderCounts.byStatus.confirmed ?? 0) +
						(base.foodOrderCounts.byStatus.preparing ?? 0),
					total: base.foodOrderCounts.total,
					byStatus: base.foodOrderCounts.byStatus,
				},
				classifieds: {
					available: listingCounts !== undefined,
					pending: listingCounts?.pending ?? null,
					approved: listingCounts?.approved ?? null,
					total: listingTotal,
					byStatus: listingCounts ?? null,
				},
				websiteContent: {
					published: base.statusCounts.published ?? 0,
					draft: base.statusCounts.draft ?? 0,
					archived: base.statusCounts.archived ?? 0,
					total: items.length,
					byKind: base.itemCounts,
				},
				publish: {
					published: base.settingsPublished,
					version: base.publishedVersion,
					publishedAt: base.publishedAt,
					hasUnpublishedChanges: base.hasUnpublishedChanges,
					siteKey: base.siteKey,
					domain: base.domain,
				},
			},
		};
	}

	getSettings(tenantId: string): MerPlatformSettings {
		return this.ensureSettings(this.tenant(tenantId));
	}

	/** Replace the draft settings document (partial sections merge). */
	updateSettings(
		tenantId: string,
		input: unknown,
		options: MerPlatformCallOptions = {},
	): MerPlatformSettings {
		const tenant = this.tenant(tenantId);
		const current = this.ensureSettings(tenant);
		const validator = new FieldValidator();
		if (!isRecord(input)) {
			validator.add("settings", "INVALID_TYPE", "settings must be an object");
			validator.throwIfInvalid();
		}
		const merged = this.mergeSettings(current.draft, input as Record<string, unknown>, validator);
		validator.throwIfInvalid();
		this.assertSiteKeyAvailable(tenant, merged.siteKey);
		// No-op save (identical draft): no history spam, no churn.
		if (JSON.stringify(merged) === JSON.stringify(current.draft)) {
			return current;
		}
		const now = Date.now();
		const next: MerPlatformSettings = {
			...current,
			draft: merged,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.saveSettings(next);
		this.invalidatePublicContent();
		this.record(tenant, options, "settings.updated", "settings", tenant, {
			siteKey: merged.siteKey,
		}, {
			before: this.settingsSnapshot(current),
			after: this.settingsSnapshot(next),
			objectName: next.draft.siteName,
		});
		return next;
	}

	publishSettings(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): MerPlatformSettings {
		const tenant = this.tenant(tenantId);
		const current = this.ensureSettings(tenant);
		this.assertSiteKeyAvailable(tenant, current.draft.siteKey);
		// Repeat publish with no draft changes: idempotent no-op —
		// no version bump, no history row. Publish itself is a pure
		// snapshot swap (no cache purge/warm side effects), so the
		// request returns immediately.
		if (
			current.published &&
			JSON.stringify(current.draft) === JSON.stringify(current.published)
		) {
			return current;
		}
		const now = Date.now();
		const next: MerPlatformSettings = {
			...current,
			published: JSON.parse(JSON.stringify(current.draft)) as MerPlatformSettingsDocument,
			publishedVersion: current.publishedVersion + 1,
			publishedAt: now,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.saveSettings(next);
		this.invalidatePublicContent();
		this.record(tenant, options, "settings.published", "settings", tenant, {
			version: next.publishedVersion,
			siteKey: next.draft.siteKey,
		}, {
			before: this.settingsSnapshot(current),
			after: this.settingsSnapshot(next),
			objectName: next.draft.siteName,
		});
		return next;
	}

	unpublishSettings(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): MerPlatformSettings {
		const tenant = this.tenant(tenantId);
		const current = this.ensureSettings(tenant);
		// Repeat unpublish: already unpublished, nothing to record.
		if (!current.published) return current;
		const next: MerPlatformSettings = {
			...current,
			published: undefined,
			publishedAt: undefined,
			updatedBy: options.actorId,
			updatedAt: Date.now(),
		};
		this.store.saveSettings(next);
		this.invalidatePublicContent();
		this.record(tenant, options, "settings.unpublished", "settings", tenant, {
			siteKey: next.draft.siteKey,
		}, {
			before: this.settingsSnapshot(current),
			after: this.settingsSnapshot(next),
			objectName: next.draft.siteName,
		});
		return next;
	}

	// ── Items ──────────────────────────────────────────────────────

	createItem(
		tenantId: string,
		input: MerPlatformItemInput,
		options: MerPlatformCallOptions = {},
	): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		this.ensureSettings(tenant);
		const validator = new FieldValidator();
		const parsed = this.parseItem(input, validator, true);
		validator.throwIfInvalid();
		this.assertNotTechProductWrite(parsed.kind);
		this.assertSlugAvailable(tenant, parsed.kind, parsed.locale, parsed.slug);
		const now = Date.now();
		const item: MerPlatformItem = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			status: "draft",
			version: 1,
			createdBy: options.actorId,
			updatedBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertItem(item);
		this.invalidatePublicContent();
		this.record(tenant, options, "item.created", "item", item.id, {
			kind: item.kind,
			slug: item.slug,
			locale: item.locale,
		}, { after: this.itemSnapshot(item), objectName: item.title });
		return item;
	}

	listItems(
		tenantId: string,
		query: ListMerPlatformItemsQuery = {},
	): PaginatedResult<MerPlatformItem> {
		const tenant = this.tenant(tenantId);
		const validator = new FieldValidator();
		if (query.kind && !MER_PLATFORM_ITEM_KINDS.includes(query.kind as MerPlatformItemKind)) {
			validator.add("kind", "INVALID_ENUM", `kind must be one of: ${MER_PLATFORM_ITEM_KINDS.join(", ")}`);
		}
		if (query.status && !MER_PLATFORM_ITEM_STATUSES.includes(query.status as MerPlatformItemStatus)) {
			validator.add("status", "INVALID_ENUM", `status must be one of: ${MER_PLATFORM_ITEM_STATUSES.join(", ")}`);
		}
		if (query.locale && !MER_PLATFORM_LOCALES.includes(query.locale as MerPlatformLocale)) {
			validator.add("locale", "INVALID_ENUM", "locale must be vi or en");
		}
		validator.throwIfInvalid();
		const rows = this.store
			.listItems(tenant)
			.filter((item) => !query.kind || item.kind === query.kind)
			.filter((item) => !query.status || item.status === query.status)
			.filter((item) => !query.locale || item.locale === query.locale)
			.filter((item) => matchesSearch(query.search, item.title, item.slug, item.summary, item.kind))
			.sort((a, b) => b.updatedAt - a.updatedAt || a.sortOrder - b.sortOrder);
		const pageQuery = parsePageQuery({ page: query.page, pageSize: query.pageSize });
		return paginate(rows.slice((pageQuery.page - 1) * pageQuery.pageSize, pageQuery.page * pageQuery.pageSize), rows.length, pageQuery);
	}

	getItem(tenantId: string, itemId: string): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		const item = this.store.getItem(tenant, assertNonEmptyString(itemId, "itemId"));
		if (!item) {
			throw new ApiError("MER_PLATFORM_ITEM_NOT_FOUND", "Content item does not exist in this site", 404, { itemId });
		}
		return item;
	}

	updateItem(
		tenantId: string,
		itemId: string,
		input: MerPlatformItemInput,
		options: MerPlatformCallOptions = {},
	): MerPlatformItem & { previousSlug?: string } {
		const tenant = this.tenant(tenantId);
		const existing = this.getItem(tenant, itemId);
		const validator = new FieldValidator();
		const parsed = this.parseItem(
			{
				kind: existing.kind,
				slug: input?.slug ?? existing.slug,
				locale: input?.locale ?? existing.locale,
				title: input?.title ?? existing.title,
				summary: input?.summary ?? existing.summary,
				body: input?.body ?? existing.body,
				data: input?.data ?? existing.data,
				sortOrder: input?.sortOrder ?? existing.sortOrder,
			},
			validator,
			true,
		);
		validator.throwIfInvalid();
		this.assertNotTechProductWrite(existing.kind);
		this.assertSlugAvailable(tenant, parsed.kind, parsed.locale, parsed.slug, existing.id);
		const next: MerPlatformItem = {
			...existing,
			...parsed,
			version: existing.version + 1,
			updatedBy: options.actorId,
			updatedAt: Date.now(),
		};
		this.store.updateItem(next);
		this.invalidatePublicContent();
		this.record(tenant, options, "item.updated", "item", next.id, {
			kind: next.kind,
			slug: next.slug,
			locale: next.locale,
		}, {
			before: this.itemSnapshot(existing),
			after: this.itemSnapshot(next),
			objectName: next.title,
		});
		// IndexNow hook: a renamed published slug leaves a dead public
		// URL behind — surface it so the API layer can submit the old
		// URL for removal alongside the new one.
		return existing.status === "published" && existing.slug !== next.slug
			? { ...next, previousSlug: existing.slug }
			: next;
	}

	deleteItem(
		tenantId: string,
		itemId: string,
		options: MerPlatformCallOptions = {},
	): {
		deleted: true;
		id: string;
		kind: MerPlatformItemKind;
		slug: string;
		status: MerPlatformItemStatus;
	} {
		const tenant = this.tenant(tenantId);
		const existing = this.getItem(tenant, itemId);
		this.store.deleteItem(tenant, existing.id);
		this.invalidatePublicContent();
		this.record(tenant, options, "item.deleted", "item", existing.id, {
			kind: existing.kind,
			slug: existing.slug,
			locale: existing.locale,
		}, { before: this.itemSnapshot(existing), objectName: existing.title });
		// kind/slug/status ride along so the IndexNow hook can submit
		// the removed public URL (the record itself is already gone).
		return {
			deleted: true,
			id: existing.id,
			kind: existing.kind,
			slug: existing.slug,
			status: existing.status,
		};
	}

	transitionItem(
		tenantId: string,
		itemId: string,
		to: unknown,
		options: MerPlatformCallOptions = {},
	): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		const existing = this.getItem(tenant, itemId);
		const validator = new FieldValidator();
		if (!MER_PLATFORM_ITEM_STATUSES.includes(to as MerPlatformItemStatus)) {
			validator.add("to", "INVALID_ENUM", `to must be one of: ${MER_PLATFORM_ITEM_STATUSES.join(", ")}`);
		}
		validator.throwIfInvalid();
		this.assertNotTechProductWrite(existing.kind);
		const target = to as MerPlatformItemStatus;
		if (!MER_PLATFORM_ITEM_TRANSITIONS[existing.status].includes(target)) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot move a ${existing.status} item to ${target}`,
				409,
				{ from: existing.status, to: target },
			);
		}
		const now = Date.now();
		const next: MerPlatformItem = {
			...existing,
			status: target,
			publishedAt: target === "published" ? now : existing.publishedAt,
			version: existing.version + 1,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.updateItem(next);
		this.invalidatePublicContent();
		this.record(tenant, options, "item.transitioned", "item", next.id, {
			kind: next.kind,
			slug: next.slug,
			to: target,
		}, {
			before: this.itemSnapshot(existing),
			after: this.itemSnapshot(next),
			objectName: next.title,
		});
		return next;
	}

	/**
	 * CATALOG-FIX-2012: MER Tech products live in the catalog (one
	 * source of truth with variants/inventory/SEO). The CMS
	 * tech-product kind is legacy read-only: writes are refused with a
	 * pointer to the catalog admin instead of creating a second store.
	 * Deleting a legacy row after migration stays allowed (cleanup).
	 */
	private assertNotTechProductWrite(kind: MerPlatformItemKind): void {
		if (kind !== "tech-product") return;
		throw new ApiError(
			"CATALOG_SOURCE_OF_TRUTH",
			"MER Tech products are managed in the catalog (Kho & sản phẩm → Sản phẩm), not in MER Platform CMS. Run the tech-product migration to move legacy items.",
			409,
			{ catalogPath: "/modules/catalog/products", kind },
		);
	}

	/** Legacy tech-product rows still sitting in the CMS store. */
	legacyTechProductCount(tenantId: string): number {
		const tenant = this.tenant(tenantId);
		return this.store
			.listItems(tenant)
			.filter((item) => item.kind === "tech-product").length;
	}

	/**
	 * Idempotent legacy tech-product CMS -> catalog migration for this
	 * tenant (also ensures the taxonomy bootstrap). Safe on every API
	 * start and from the admin button; conflicts are reported, the
	 * catalog always wins, legacy rows are kept for audit/cleanup.
	 */
	async migrateTechProductsToCatalog(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): Promise<unknown> {
		const tenant = this.tenant(tenantId);
		// Concurrent runs (bootstrap + admin button, double click)
		// coalesce onto one execution; the catalog migration itself
		// is idempotent by slug, and a no-change run records nothing.
		const inFlight = this.migrationInFlight.get(tenant);
		if (inFlight) return inFlight;
		const run = this.runTechProductMigration(tenant, options).finally(
			() => this.migrationInFlight.delete(tenant),
		);
		this.migrationInFlight.set(tenant, run);
		return run;
	}

	private async runTechProductMigration(
		tenant: string,
		options: MerPlatformCallOptions,
	): Promise<unknown> {
		const catalog = this.requirePort(this.deps.catalog, "catalog");
		const bootstrap = catalog.ensureCatalogBootstrap(tenant);
		const legacy = this.store
			.listItems(tenant)
			.filter((item) => item.kind === "tech-product");
		const report = (await catalog.migrateTechProducts(
			tenant,
			legacy.map((item) => ({
				slug: item.slug,
				locale: item.locale,
				title: item.title,
				summary: item.summary,
				body: item.body,
				status: item.status,
				category: item.data.category,
				brand: item.data.brand,
				priceVnd: item.data.priceVnd,
				compareAtPriceVnd: item.data.compareAtPriceVnd,
				stockStatus: item.data.stockStatus,
				condition: item.data.condition,
				warranty: item.data.warranty,
				coverImageUrl: item.data.coverImageUrl,
				tags: item.data.tags,
				featured: item.data.featured,
			})) as never[],
		)) as Record<string, unknown>;
		const count = (value: unknown) =>
			Array.isArray(value) ? value.length : 0;
		const created = count(report.created);
		const updated = count(report.updated);
		const conflicts = count(report.conflicts);
		// DASHFIX-2212: the bootstrap runs this on every API start.
		// A no-op run (nothing created/updated/conflicting) must not
		// spam the admin history — and the recorded params are clean
		// counts, never the raw JSON report with its tenantId UUID.
		if (created > 0 || updated > 0 || conflicts > 0) {
			this.record(tenant, options, "tech-products.migrated", "item", tenant, {
				created,
				updated,
				unchanged: count(report.unchanged),
				conflicts,
				legacyCount: legacy.length,
			}, {
				before: { legacyCount: legacy.length },
				after: {
					legacyCount: legacy.length,
					created,
					updated,
					unchanged: count(report.unchanged),
					conflicts,
				},
			});
		}
		const { tenantId: _tenantId, ...cleanReport } = report;
		const { tenantId: _bootstrapTenantId, ...cleanBootstrap } =
			(bootstrap ?? {}) as Record<string, unknown>;
		return {
			bootstrap: cleanBootstrap,
			legacyCount: legacy.length,
			...cleanReport,
		};
	}

	listHistory(tenantId: string): MerPlatformHistoryView[] {
		const tenant = this.tenant(tenantId);
		return this.store
			.listHistory(tenant)
			.sort((a, b) => b.createdAt - a.createdAt)
			.map(toHistoryView);
	}

	/**
	 * Idempotent seed of the shipped MER site content (settings + home
	 * FAQ/pricing/menu/SEO items, vi + en) so an admin starts from what
	 * the public site already shows. Existing slugs are left untouched.
	 */
	seedDefaults(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): { created: number; skipped: number; repaired: number; publishedVersion: number } {
		const tenant = this.tenant(tenantId);
		const settings = this.ensureSettings(tenant);
		if (!settings.published) this.publishSettings(tenant, options);
		let created = 0;
		let skipped = 0;
		let repaired = 0;
		for (const seed of seedItems()) {
			const existing = this.store
				.listItems(tenant)
				.find((item) => item.kind === seed.kind && item.locale === seed.locale && item.slug === seed.slug);
			if (existing) {
				// Cover repair: shipped articles once seeded square/portrait
				// poster artwork with baked-in headline text, which cropped
				// badly in wide cards. Swap ONLY those known legacy posters
				// for the wide illustration; a cover an admin chose in the
				// admin is never overwritten, and every other data key
				// (category, author, tags, custom fields) is preserved.
				const legacyCovers = LEGACY_ARTICLE_COVERS[String(seed.slug)];
				const seedData = seed.data as Record<string, unknown> | undefined;
				const seedCover = seedData?.coverImageUrl;
				const currentCover = existing.data?.coverImageUrl;
				const coverRepair =
					seed.kind === "article" &&
					legacyCovers &&
					typeof seedCover === "string" &&
					typeof currentCover === "string" &&
					legacyCovers.includes(currentCover) &&
					currentCover !== seedCover;
				// Category repair: shipped articles carried only a
				// free-text category ("Kinh nghiệm vận hành"), which
				// never matches a /bai-viet/danh-muc/<slug> page, so no
				// category hub linked them. Backfill the seed's
				// categorySlug when the record has none; an admin-set
				// categorySlug is never overwritten.
				const seedCategorySlug = seedData?.categorySlug;
				const categoryRepair =
					seed.kind === "article" &&
					typeof seedCategorySlug === "string" &&
					seedCategorySlug.length > 0 &&
					!(typeof existing.data?.categorySlug === "string" && existing.data.categorySlug);
				if (coverRepair || categoryRepair) {
					this.updateItem(
						tenant,
						existing.id,
						{
							data: {
								...existing.data,
								...(coverRepair ? { coverImageUrl: seedCover } : {}),
								...(categoryRepair
									? { categorySlug: seedCategorySlug }
									: {}),
							},
						},
						{ ...options, emitSideEffects: false },
					);
					repaired += 1;
				}
				skipped += 1;
				continue;
			}
			// Inner seed writes stay silent: one seed.defaults row
			// summarises the run instead of a row per seeded item.
			const silent = { ...options, emitSideEffects: false };
			const item = this.createItem(tenant, seed, silent);
			if (seed.seedStatus !== "draft") {
				this.transitionItem(tenant, item.id, "published", silent);
			}
			created += 1;
		}
		if (created > 0 || repaired > 0) {
			this.record(tenant, options, "seed.defaults", "settings", tenant, {
				created,
				repaired,
				skipped,
			}, {
				before: { itemCount: this.store.listItems(tenant).length - created },
				after: {
					itemCount: this.store.listItems(tenant).length,
					created,
					repaired,
					skipped,
				},
			});
		}
		return {
			created,
			skipped,
			repaired,
			publishedVersion: this.getSettings(tenant).publishedVersion,
		};
	}

	/** Tenant that claimed a site key (draft or published), if any. */
	siteKeyOwner(siteKey: string): string | undefined {
		const key = typeof siteKey === "string" ? siteKey.trim().toLowerCase() : "";
		if (!key) return undefined;
		return this.store.findTenantBySiteKey(key);
	}

	/**
	 * Move a claimed site key — settings, items, media, history and,
	 * critically, the customer submissions inbox — from its current
	 * tenant to another tenant. Bootstrap repair path: if the public
	 * key was claimed by the wrong organisation (demo org, an orphan
	 * snapshot tenant, a second real org), website submissions land
	 * in an inbox the super admin never opens. Transferring keeps
	 * every record; the source tenant keeps an org-scoped key so its
	 * own site keeps working under a different key. Idempotent:
	 * transferring to the current owner is a no-op.
	 */
	transferSiteKey(
		siteKey: string,
		toTenantId: string,
		options: MerPlatformCallOptions = {},
	): { from?: string; to: string; submissions: number; items: number } {
		const key = siteKey.trim().toLowerCase();
		const to = this.tenant(toTenantId);
		const from = this.store.findTenantBySiteKey(key);
		if (!from || from === to) {
			return { from, to, submissions: 0, items: 0 };
		}
		const fromSettings = this.store.getSettings(from);
		const toSettings = this.ensureSettings(to);
		// Move records first (dedupe by id), then flip the key, so a
		// crash mid-transfer never leaves the key pointing at an
		// empty inbox while submissions sit in the old tenant.
		let submissions = 0;
		const toSubmissionIds = new Set(
			this.store.listSubmissions(to).map((row) => row.id),
		);
		for (const row of this.store.listSubmissions(from)) {
			if (!toSubmissionIds.has(row.id)) {
				this.store.insertSubmission({ ...row, tenantId: to });
				submissions += 1;
			}
			this.store.deleteSubmission(from, row.id);
		}
		let items = 0;
		const toItemIds = new Set(this.store.listItems(to).map((row) => row.id));
		for (const row of this.store.listItems(from)) {
			if (!toItemIds.has(row.id)) {
				this.store.insertItem({ ...row, tenantId: to });
				items += 1;
			}
			this.store.deleteItem(from, row.id);
		}
		const toMediaIds = new Set(this.store.listMedia(to).map((row) => row.id));
		for (const row of this.store.listMedia(from)) {
			if (!toMediaIds.has(row.id)) {
				this.store.insertMedia({ ...row, tenantId: to });
			}
			this.store.deleteMedia(from, row.id);
		}
		for (const entry of this.store.listHistory(from)) {
			this.store.appendHistory({ ...entry, tenantId: to });
		}
		const now = Date.now();
		if (fromSettings) {
			// Adopt the source site document when the target has never
			// published its own; otherwise just re-key the target's.
			const adopt = toSettings.publishedVersion === 0 && !toSettings.published;
			this.store.saveSettings({
				...(adopt ? fromSettings : toSettings),
				tenantId: to,
				draft: {
					...(adopt ? fromSettings.draft : toSettings.draft),
					siteKey: key,
				},
				published: adopt
					? fromSettings.published
						? { ...fromSettings.published, siteKey: key }
						: undefined
					: toSettings.published
						? { ...toSettings.published, siteKey: key }
						: undefined,
				publishedVersion: Math.max(
					fromSettings.publishedVersion,
					toSettings.publishedVersion,
				),
				publishedAt: adopt
					? fromSettings.publishedAt
					: toSettings.publishedAt,
				updatedBy: options.actorId,
				updatedAt: now,
			});
			const scopedKey = `site-${from.replace(/[^a-z0-9-]/g, "").slice(0, 40) || "moved"}`;
			this.store.saveSettings({
				...fromSettings,
				draft: { ...fromSettings.draft, siteKey: scopedKey },
				published: fromSettings.published
					? { ...fromSettings.published, siteKey: scopedKey }
					: undefined,
				updatedBy: options.actorId,
				updatedAt: now,
			});
		}
		this.invalidatePublicContent();
		this.record(
			to,
			options,
			"settings.site-key-transferred",
			"settings",
			to,
			{ siteKey: key, submissions, items },
			{
				before: this.settingsSnapshot(toSettings),
				after: {
					...this.settingsSnapshot(this.ensureSettings(to)),
					submissionsMoved: submissions,
					itemsMoved: items,
				},
				objectName: key,
			},
		);
		return { from, to, submissions, items };
	}

	// ── Customer submissions inbox ─────────────────────────────────

	/**
	 * Public form intake (booking / contact / estimate / order / listing). Only a
	 * published site key accepts submissions, so a tenant that has not
	 * published yet never silently collects enquiries. Honeypot-filled
	 * posts get a fake success and are dropped. Rate limit: fixed
	 * in-memory window per IP+phone (and a looser per-IP cap) — see
	 * MerPlatformServiceDeps.submissionRateLimit. Returns id/status
	 * only; the stored record is admin-only.
	 */
	submitPublic(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): {
		id: string;
		status: MerPlatformSubmissionStatus;
		pillar: MerPlatformPillar;
		crmLeadId?: string;
		crmCustomerId?: string;
		classifiedListingId?: string;
		classifiedListingSlug?: string;
		classifiedStatus?: string;
		replayed?: boolean;
	} {
		const tenant = this.resolvePublishedTenant(siteKey);
		if (isRecord(input)) {
			const honeypot = input.website;
			if (typeof honeypot === "string" && honeypot.trim() !== "") {
				return { id: randomUUID(), status: "new", pillar: "platform" };
			}
		}
		const validator = new FieldValidator();
		const parsed = this.parseSubmission(input, validator);
		// CONT-BE-2112 idempotency: an optional client key makes a
		// double-submit / network retry return the original submission
		// (same CRM lead, same pending listing, no second notification)
		// instead of duplicating all three. Same key + different
		// payload is a 409, never a silent overwrite. Only the hash is
		// stored, scoped to tenant + kind.
		const idempotencyKey = parseIdempotencyKey(
			isRecord(input) ? input.idempotencyKey : undefined,
		);
		if (idempotencyKey === null)
			validator.add(
				"idempotencyKey",
				"INVALID",
				"idempotencyKey must be 8-128 characters of [A-Za-z0-9._:-]",
			);
		validator.throwIfInvalid();
		const keyHash = idempotencyKey
			? idempotencyHash(tenant, `submission:${parsed.kind}`, idempotencyKey)
			: undefined;
		const fingerprint = keyHash ? payloadFingerprint(parsed) : undefined;
		if (keyHash) {
			const replay = this.store
				.listSubmissions(tenant)
				.find((row) => row.idempotencyKeyHash === keyHash);
			if (replay) {
				if (replay.idempotencyFingerprint !== fingerprint)
					throw new ApiError(
						"IDEMPOTENCY_KEY_REUSED",
						"idempotencyKey was already used with a different payload",
						409,
						{},
					);
				return {
					id: replay.id,
					status: replay.status,
					pillar: replay.pillar ?? this.derivePillar(replay.kind, replay.sourcePath, replay.payload ?? {}),
					...(replay.crmLeadId ? { crmLeadId: replay.crmLeadId } : {}),
					...(replay.crmCustomerId
						? { crmCustomerId: replay.crmCustomerId }
						: {}),
					...(replay.classifiedListingId
						? {
								classifiedListingId: replay.classifiedListingId,
								classifiedListingSlug: replay.classifiedListingSlug,
								classifiedStatus: "pending",
							}
						: {}),
					replayed: true,
				};
			}
		}
		this.assertSubmissionRateLimit(tenant, meta.ip ?? "unknown", parsed.phone);
		const existing = this.store.listSubmissions(tenant);
		if (existing.length >= MER_PLATFORM_MAX_SUBMISSIONS) {
			const prunable = existing
				.filter((row) => row.status === "closed" || row.status === "cancelled")
				.sort((a, b) => a.createdAt - b.createdAt);
			for (const row of prunable.slice(
				0,
				existing.length - MER_PLATFORM_MAX_SUBMISSIONS + 1,
			)) {
				this.store.deleteSubmission(tenant, row.id);
			}
			if (
				this.store.listSubmissions(tenant).length >=
				MER_PLATFORM_MAX_SUBMISSIONS
			) {
				throw new ApiError(
					"MER_PLATFORM_INBOX_FULL",
					"This site's inbox is full; please contact the site owner directly",
					429,
					{},
				);
			}
		}
		const now = this.now();
		const pillar = this.derivePillar(parsed.kind, parsed.sourcePath, parsed.payload);
		const submission: MerPlatformSubmission = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			...(keyHash
				? { idempotencyKeyHash: keyHash, idempotencyFingerprint: fingerprint }
				: {}),
			pillar,
			status: "new",
			note: "",
			history: [{ at: now, action: "created", to: "new" }],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertSubmission(submission);
		// P0-3MANG downstream records: a CRM lead for every kind, plus
		// a pending classifieds listing for listing submissions that
		// carry listing fields. The submission is already stored, so a
		// downstream failure is recorded on its history for the admin
		// instead of failing the visitor (a retry would duplicate the
		// enquiry); capture itself is idempotent by submission id.
		const downstream = this.captureDownstream(tenant, submission);
		if (Object.keys(downstream.patch).length > 0 || downstream.notes.length > 0) {
			const updated: MerPlatformSubmission = {
				...submission,
				...downstream.patch,
				history: [
					...submission.history,
					...downstream.notes.map((note) => ({
						at: this.now(),
						action: "note" as const,
						note,
					})),
				].slice(-100),
				updatedAt: this.now(),
			};
			this.store.updateSubmission(updated);
			Object.assign(submission, updated);
		}
		this.record(
			tenant,
			{},
			"submission.created",
			"submission",
			submission.id,
			{ kind: submission.kind, pillar, name: submission.name },
			{
				after: this.submissionSnapshot(submission),
				objectName: submission.name,
			},
		);
		return {
			id: submission.id,
			status: submission.status,
			pillar,
			...(submission.crmLeadId ? { crmLeadId: submission.crmLeadId } : {}),
			...(submission.crmCustomerId
				? { crmCustomerId: submission.crmCustomerId }
				: {}),
			...(submission.classifiedListingId
				? {
						classifiedListingId: submission.classifiedListingId,
						classifiedListingSlug: submission.classifiedListingSlug,
						classifiedStatus: "pending",
					}
				: {}),
		};
	}

	listSubmissions(
		tenantId: string,
		query: ListMerPlatformSubmissionsQuery = {},
	): PaginatedResult<MerPlatformSubmission> {
		const tenant = this.tenant(tenantId);
		const rows = this.filteredSubmissions(tenant, query);
		const pageQuery = parsePageQuery({
			page: query.page,
			pageSize: query.pageSize,
		});
		return paginate(
			rows.slice(
				(pageQuery.page - 1) * pageQuery.pageSize,
				pageQuery.page * pageQuery.pageSize,
			),
			rows.length,
			pageQuery,
		);
	}

	getSubmission(
		tenantId: string,
		submissionId: string,
	): MerPlatformSubmission {
		const tenant = this.tenant(tenantId);
		const found = this.store.getSubmission(
			tenant,
			assertNonEmptyString(submissionId, "submissionId"),
		);
		if (!found) {
			throw new ApiError(
				"MER_PLATFORM_SUBMISSION_NOT_FOUND",
				"Submission does not exist in this site",
				404,
				{ submissionId },
			);
		}
		return found;
	}

	/** Work the inbox: move status and/or set the internal note. */
	updateSubmission(
		tenantId: string,
		submissionId: string,
		input: { status?: unknown; note?: unknown },
		options: MerPlatformCallOptions = {},
	): MerPlatformSubmission {
		const tenant = this.tenant(tenantId);
		const existing = this.getSubmission(tenant, submissionId);
		const validator = new FieldValidator();
		let status = existing.status;
		if (input?.status !== undefined) {
			if (
				!MER_PLATFORM_SUBMISSION_STATUSES.includes(
					input.status as MerPlatformSubmissionStatus,
				)
			) {
				validator.add(
					"status",
					"INVALID_ENUM",
					`status must be one of: ${MER_PLATFORM_SUBMISSION_STATUSES.join(", ")}`,
				);
			} else {
				status = input.status as MerPlatformSubmissionStatus;
			}
		}
		const note =
			input?.note === undefined
				? existing.note
				: this.text(validator, "note", input.note, 2_000);
		if (input?.status === undefined && input?.note === undefined) {
			validator.add(
				"status",
				"REQUIRED",
				"status or note is required",
			);
		}
		validator.throwIfInvalid();
		if (
			status !== existing.status &&
			!MER_PLATFORM_SUBMISSION_TRANSITIONS[existing.status].includes(status)
		) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot move a ${existing.status} submission to ${status}`,
				409,
				{ from: existing.status, to: status },
			);
		}
		const now = this.now();
		const history = [...existing.history];
		if (status !== existing.status) {
			history.push({
				at: now,
				action: "status",
				from: existing.status,
				to: status,
				actorId: options.actorId,
			});
		}
		if (note !== existing.note) {
			history.push({
				at: now,
				action: "note",
				note,
				actorId: options.actorId,
			});
		}
		const next: MerPlatformSubmission = {
			...existing,
			status,
			note,
			history: history.slice(-100),
			updatedAt: now,
		};
		this.store.updateSubmission(next);
		this.record(
			tenant,
			options,
			"submission.updated",
			"submission",
			next.id,
			{ kind: next.kind, name: next.name, status: next.status },
			{
				before: this.submissionSnapshot(existing),
				after: this.submissionSnapshot(next),
				objectName: next.name,
			},
		);
		return next;
	}

	/** CSV of the filtered inbox (newest first), spreadsheet-safe. */
	exportSubmissionsCsv(
		tenantId: string,
		query: ListMerPlatformSubmissionsQuery = {},
	): string {
		const tenant = this.tenant(tenantId);
		const rows = this.filteredSubmissions(tenant, query).slice(
			0,
			MER_PLATFORM_MAX_SUBMISSIONS,
		);
		const cell = (value: unknown): string => {
			let text = value === undefined || value === null ? "" : String(value);
			// Neutralise spreadsheet formula injection from public input.
			if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
			return `"${text.replace(/"/g, '""')}"`;
		};
		const header = [
			"id", "createdAt", "kind", "pillar", "status", "name", "phone", "email",
			"subject", "message", "preferredDate", "preferredTime", "channel",
			"sourcePath", "locale", "crmLeadId", "classifiedListingSlug", "note", "payload",
		];
		const lines = [header.map(cell).join(",")];
		for (const row of rows) {
			lines.push(
				[
					row.id,
					new Date(row.createdAt).toISOString(),
					row.kind,
					row.pillar ?? "",
					row.status,
					row.name,
					row.phone,
					row.email,
					row.subject,
					row.message,
					row.preferredDate,
					row.preferredTime,
					row.channel,
					row.sourcePath,
					row.locale,
					row.crmLeadId ?? "",
					row.classifiedListingSlug ?? "",
					row.note,
					JSON.stringify(row.payload),
				]
					.map(cell)
					.join(","),
			);
		}
		// BOM so Excel reads Vietnamese diacritics correctly.
		return `\uFEFF${lines.join("\r\n")}\r\n`;
	}

	private filteredSubmissions(
		tenant: string,
		query: ListMerPlatformSubmissionsQuery,
	): MerPlatformSubmission[] {
		const validator = new FieldValidator();
		if (
			query.kind &&
			!MER_PLATFORM_SUBMISSION_KINDS.includes(
				query.kind as MerPlatformSubmissionKind,
			)
		) {
			validator.add(
				"kind",
				"INVALID_ENUM",
				`kind must be one of: ${MER_PLATFORM_SUBMISSION_KINDS.join(", ")}`,
			);
		}
		if (
			query.status &&
			!MER_PLATFORM_SUBMISSION_STATUSES.includes(
				query.status as MerPlatformSubmissionStatus,
			)
		) {
			validator.add(
				"status",
				"INVALID_ENUM",
				`status must be one of: ${MER_PLATFORM_SUBMISSION_STATUSES.join(", ")}`,
			);
		}
		if (
			query.pillar &&
			!["platform", "tech", "market"].includes(query.pillar)
		) {
			validator.add(
				"pillar",
				"INVALID_ENUM",
				"pillar must be one of: platform, tech, market",
			);
		}
		validator.throwIfInvalid();
		return this.store
			.listSubmissions(tenant)
			.filter((row) => !query.kind || row.kind === query.kind)
			.filter((row) => !query.status || row.status === query.status)
			.filter(
				(row) =>
					!query.pillar ||
					(row.pillar ??
						this.derivePillar(row.kind, row.sourcePath, row.payload ?? {})) ===
						query.pillar,
			)
			.filter((row) =>
				matchesSearch(
					query.search,
					row.name,
					row.phone,
					row.email,
					row.subject,
					row.message,
					row.kind,
					row.pillar ?? "",
					row.crmLeadId ?? "",
					row.classifiedListingSlug ?? "",
				),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	private parseSubmission(
		input: unknown,
		validator: FieldValidator,
	): Omit<
		MerPlatformSubmission,
		"id" | "tenantId" | "status" | "note" | "history" | "createdAt" | "updatedAt"
	> {
		if (!isRecord(input)) {
			validator.add("submission", "INVALID_TYPE", "submission must be an object");
			input = {};
		}
		const raw = input as Record<string, unknown>;
		for (const key of Object.keys(raw)) {
			if (DANGEROUS_KEYS.has(key) || !SUBMISSION_FIELDS.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a submission field`);
			}
		}
		const kind = raw.kind as MerPlatformSubmissionKind;
		if (!MER_PLATFORM_SUBMISSION_KINDS.includes(kind)) {
			validator.add(
				"kind",
				"INVALID_ENUM",
				`kind must be one of: ${MER_PLATFORM_SUBMISSION_KINDS.join(", ")}`,
			);
		}
		const name = this.text(validator, "name", raw.name, 120, true);
		if (name && name.length < 2) {
			validator.add("name", "TOO_SHORT", "name must be at least 2 characters");
		}
		const phoneRaw = this.text(validator, "phone", raw.phone, 32, true).replace(
			/[\s.()-]/g,
			"",
		);
		let phone = phoneRaw;
		if (phoneRaw.startsWith("+84")) phone = `0${phoneRaw.slice(3)}`;
		else if (phoneRaw.startsWith("84") && phoneRaw.length === 11)
			phone = `0${phoneRaw.slice(2)}`;
		if (phoneRaw && !/^0[35789]\d{8}$/.test(phone)) {
			validator.add(
				"phone",
				"INVALID_PHONE",
				"phone must be a Vietnamese mobile number",
			);
		}
		const email = this.text(validator, "email", raw.email, 254).toLowerCase();
		if (email && !isValidEmail(email)) {
			validator.add("email", "INVALID_EMAIL", "email is not a valid email");
		}
		const subject = this.text(validator, "subject", raw.subject, 200);
		const message = this.text(validator, "message", raw.message, 5_000);
		if (kind === "contact" && !message) {
			validator.add("message", "REQUIRED", "message is required for contact submissions");
		}
		const preferredDate = this.text(
			validator,
			"preferredDate",
			raw.preferredDate,
			10,
		);
		if (preferredDate) {
			const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(preferredDate);
			const parsed = match
				? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
				: Number.NaN;
			const roundTrip = Number.isNaN(parsed)
				? ""
				: new Date(parsed).toISOString().slice(0, 10);
			if (!match || roundTrip !== preferredDate) {
				validator.add(
					"preferredDate",
					"INVALID_DATE",
					"preferredDate must be a real date as YYYY-MM-DD",
				);
			} else {
				const today = new Date(this.now()).toISOString().slice(0, 10);
				const horizon = new Date(this.now() + 366 * 86_400_000)
					.toISOString()
					.slice(0, 10);
				if (preferredDate < today || preferredDate > horizon) {
					validator.add(
						"preferredDate",
						"INVALID_DATE",
						"preferredDate must be today or within the next year",
					);
				}
			}
		}
		const preferredTime = this.text(
			validator,
			"preferredTime",
			raw.preferredTime,
			5,
		);
		if (preferredTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(preferredTime)) {
			validator.add(
				"preferredTime",
				"INVALID_TIME",
				"preferredTime must be HH:MM (24h)",
			);
		}
		const channel = (raw.channel ?? "web") as MerPlatformSubmissionChannel;
		if (!MER_PLATFORM_SUBMISSION_CHANNELS.includes(channel)) {
			validator.add(
				"channel",
				"INVALID_ENUM",
				`channel must be one of: ${MER_PLATFORM_SUBMISSION_CHANNELS.join(", ")}`,
			);
		}
		const sourcePath = this.text(validator, "sourcePath", raw.sourcePath, 500);
		if (
			sourcePath &&
			(!sourcePath.startsWith("/") ||
				sourcePath.startsWith("//") ||
				sourcePath.includes("..") ||
				SCRIPT_PATTERN.test(sourcePath))
		) {
			validator.add(
				"sourcePath",
				"INVALID_PATH",
				"sourcePath must be a site path like /dat-lich-tu-van",
			);
		}
		const locale = (raw.locale ?? "vi") as MerPlatformLocale;
		if (!MER_PLATFORM_LOCALES.includes(locale)) {
			validator.add("locale", "INVALID_ENUM", "locale must be vi or en");
		}
		const payload = this.parseSubmissionPayload(raw.payload, validator);
		return {
			kind: MER_PLATFORM_SUBMISSION_KINDS.includes(kind) ? kind : "contact",
			name,
			phone,
			email,
			subject,
			message,
			preferredDate,
			preferredTime,
			channel: MER_PLATFORM_SUBMISSION_CHANNELS.includes(channel)
				? channel
				: "web",
			sourcePath,
			locale: MER_PLATFORM_LOCALES.includes(locale) ? locale : "vi",
			payload,
		};
	}

	/** Form-specific extras: small, shallow, script-free JSON object. */
	private parseSubmissionPayload(
		raw: unknown,
		validator: FieldValidator,
	): Record<string, unknown> {
		if (raw === undefined || raw === null) return {};
		if (!isRecord(raw)) {
			validator.add("payload", "INVALID_TYPE", "payload must be an object");
			return {};
		}
		if (JSON.stringify(raw).length > 8_000) {
			validator.add("payload", "TOO_LARGE", "payload must be at most 8000 characters of JSON");
			return {};
		}
		const check = (value: unknown, field: string, depth: number): boolean => {
			if (typeof value === "string") {
				if (value.length > 1_000 || SCRIPT_PATTERN.test(value)) {
					validator.add(field, "UNSAFE_TEXT", `${field} must be short script-free text`);
					return false;
				}
				return true;
			}
			if (typeof value === "number") return Number.isFinite(value);
			if (typeof value === "boolean" || value === null) return true;
			if (Array.isArray(value)) {
				if (depth > 2 || value.length > 50) {
					validator.add(field, "TOO_DEEP", `${field} is nested or listed too deeply`);
					return false;
				}
				return value.every((entry, i) => check(entry, `${field}[${i}]`, depth + 1));
			}
			if (isRecord(value)) {
				if (depth > 2 || Object.keys(value).length > 30) {
					validator.add(field, "TOO_DEEP", `${field} is nested too deeply or has too many keys`);
					return false;
				}
				return Object.entries(value).every(([key, entry]) => {
					if (DANGEROUS_KEYS.has(key) || key.length > 80) {
						validator.add(`${field}.${key}`, "UNKNOWN_FIELD", `${field}.${key} is not allowed`);
						return false;
					}
					return check(entry, `${field}.${key}`, depth + 1);
				});
			}
			validator.add(field, "INVALID_TYPE", `${field} has an unsupported value type`);
			return false;
		};
		return check(raw, "payload", 0) ? (raw as Record<string, unknown>) : {};
	}

	private assertSubmissionRateLimit(
		tenant: string,
		ip: string,
		phone: string,
	): void {
		const limits = this.deps.submissionRateLimit ?? {};
		const windowMs = limits.windowMs ?? 10 * 60_000;
		// Defaults sized for real visitors behind shared NAT/office
		// IPs (and a customer retrying a form a few times): 10 per
		// IP+phone and 60 per IP per 10-minute window still blunt
		// spam bursts, especially with the honeypot + validation.
		const maxPerIpPhone = limits.maxPerIpPhone ?? 10;
		const maxPerIp = limits.maxPerIp ?? 60;
		const now = this.now();
		const cutoff = now - windowMs;
		// Opportunistic prune so the map cannot grow without bound.
		if (this.submissionHits.size > 10_000) {
			for (const [key, hits] of this.submissionHits) {
				const fresh = hits.filter((at) => at > cutoff);
				if (fresh.length === 0) this.submissionHits.delete(key);
				else this.submissionHits.set(key, fresh);
			}
		}
		// Verify BOTH buckets before recording the hit in either:
		// a request blocked by the per-IP cap must not also burn
		// the visitor's per-IP+phone allowance.
		const verify = (key: string, max: number): number[] => {
			const hits = (this.submissionHits.get(key) ?? []).filter(
				(at) => at > cutoff,
			);
			if (hits.length >= max) {
				const retryAfterSeconds = Math.max(
					1,
					Math.ceil((hits[0]! + windowMs - now) / 1000),
				);
				throw new ApiError(
					"RATE_LIMITED",
					"Too many submissions; please wait before sending again",
					429,
					{ retryAfterSeconds },
				);
			}
			return hits;
		};
		const phoneKey = `${tenant}|ip:${ip}|phone:${phone}`;
		const ipKey = `${tenant}|ip:${ip}`;
		const phoneHits = verify(phoneKey, maxPerIpPhone);
		const ipHits = verify(ipKey, maxPerIp);
		phoneHits.push(now);
		this.submissionHits.set(phoneKey, phoneHits);
		ipHits.push(now);
		this.submissionHits.set(ipKey, ipHits);
	}

	// ── Media assets ───────────────────────────────────────────────

	/**
	 * Upload one image as a JSON data URL (png/jpeg/webp/svg, decoded
	 * max 2 MiB; note the API-wide JSON body limit must allow ~2.8 MB
	 * for the largest uploads). Mime is verified against magic bytes
	 * (SVG against script-free markup), never trusted from the client.
	 */
	uploadMedia(
		tenantId: string,
		input: MerPlatformMediaUploadInput,
		options: MerPlatformCallOptions = {},
	): MerPlatformMediaSummary {
		const tenant = this.tenant(tenantId);
		this.ensureSettings(tenant);
		const validator = new FieldValidator();
		if (!isRecord(input)) {
			validator.add("media", "INVALID_TYPE", "media must be an object");
			validator.throwIfInvalid();
		}
		for (const key of Object.keys(input)) {
			if (
				DANGEROUS_KEYS.has(key) ||
				!["filename", "dataUrl", "altVi", "altEn", "actorId"].includes(key)
			) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a media field`);
			}
		}
		const altVi = this.text(validator, "altVi", input.altVi, 300);
		const altEn = this.text(validator, "altEn", input.altEn, 300);
		const decoded = this.decodeMediaDataUrl(input.dataUrl, validator);
		const filename = this.mediaFilename(input.filename, decoded?.mime, validator);
		validator.throwIfInvalid();
		const existing = this.store.listMedia(tenant);
		if (existing.length >= MER_PLATFORM_MAX_MEDIA_ASSETS) {
			throw new ApiError(
				"MER_PLATFORM_MEDIA_FULL",
				`This site already holds ${MER_PLATFORM_MAX_MEDIA_ASSETS} media assets; delete some first`,
				409,
				{},
			);
		}
		const totalBytes = existing.reduce((sum, asset) => sum + asset.size, 0);
		if (totalBytes + decoded!.size > MER_PLATFORM_MAX_MEDIA_TOTAL_BYTES) {
			throw new ApiError(
				"MER_PLATFORM_MEDIA_FULL",
				"This site's media storage is full; delete some assets first",
				409,
				{},
			);
		}
		const now = this.now();
		const asset: MerPlatformMediaAsset = {
			id: randomUUID(),
			tenantId: tenant,
			filename,
			mime: decoded!.mime,
			size: decoded!.size,
			dataUrl: decoded!.dataUrl,
			altVi,
			altEn,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertMedia(asset);
		this.record(
			tenant,
			options,
			"media.uploaded",
			"media",
			asset.id,
			{ filename: asset.filename, mime: asset.mime, sizeBytes: asset.size },
			{ after: this.mediaSnapshot(asset), objectName: asset.filename },
		);
		return this.mediaSummary(tenant, asset);
	}

	listMedia(tenantId: string): MerPlatformMediaSummary[] {
		const tenant = this.tenant(tenantId);
		return this.store
			.listMedia(tenant)
			.sort((a, b) => b.createdAt - a.createdAt)
			.map((asset) => this.mediaSummary(tenant, asset));
	}

	getMedia(
		tenantId: string,
		mediaId: string,
	): MerPlatformMediaAsset & { publicPath: string } {
		const tenant = this.tenant(tenantId);
		const asset = this.store.getMedia(
			tenant,
			assertNonEmptyString(mediaId, "mediaId"),
		);
		if (!asset) {
			throw new ApiError(
				"MER_PLATFORM_MEDIA_NOT_FOUND",
				"Media asset does not exist in this site",
				404,
				{ mediaId },
			);
		}
		return { ...asset, publicPath: this.mediaPublicPath(tenant, asset.id) };
	}

	deleteMedia(
		tenantId: string,
		mediaId: string,
		options: MerPlatformCallOptions = {},
	): { deleted: true; id: string } {
		const tenant = this.tenant(tenantId);
		const asset = this.getMedia(tenant, mediaId);
		this.store.deleteMedia(tenant, asset.id);
		this.record(
			tenant,
			options,
			"media.deleted",
			"media",
			asset.id,
			{ filename: asset.filename },
			{ before: this.mediaSnapshot(asset), objectName: asset.filename },
		);
		return { deleted: true, id: asset.id };
	}

	/** Raw bytes for the public media route (published site only). */
	publicMedia(
		siteKey: string,
		mediaId: string,
	): { mime: MerPlatformMediaMime; filename: string; size: number; bytes: Buffer } {
		const tenant = this.resolvePublishedTenant(siteKey);
		const asset = this.store.getMedia(
			tenant,
			typeof mediaId === "string" ? mediaId.trim() : "",
		);
		if (!asset) {
			throw new ApiError(
				"MER_PLATFORM_MEDIA_NOT_FOUND",
				"Media asset does not exist on this site",
				404,
				{ mediaId },
			);
		}
		const base64 = asset.dataUrl.slice(asset.dataUrl.indexOf(",") + 1);
		return {
			mime: asset.mime,
			filename: asset.filename,
			size: asset.size,
			bytes: Buffer.from(base64, "base64"),
		};
	}

	private mediaPublicPath(tenant: string, mediaId: string): string {
		const siteKey =
			this.store.getSettings(tenant)?.published?.siteKey ??
			this.store.getSettings(tenant)?.draft.siteKey ??
			"";
		return `/public/mer-platform/${siteKey}/media/${mediaId}`;
	}

	private mediaSummary(
		tenant: string,
		asset: MerPlatformMediaAsset,
	): MerPlatformMediaSummary {
		const { dataUrl: _dataUrl, ...rest } = asset;
		return { ...rest, publicPath: this.mediaPublicPath(tenant, asset.id) };
	}

	private decodeMediaDataUrl(
		raw: unknown,
		validator: FieldValidator,
	): { mime: MerPlatformMediaMime; size: number; dataUrl: string } | undefined {
		if (typeof raw !== "string" || raw.trim() === "") {
			validator.add("dataUrl", "REQUIRED", "dataUrl is required");
			return undefined;
		}
		const match =
			/^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
				raw.trim(),
			);
		if (!match) {
			validator.add(
				"dataUrl",
				"INVALID_MEDIA",
				`dataUrl must be a base64 data URL of type: ${MER_PLATFORM_MEDIA_MIMES.join(", ")}`,
			);
			return undefined;
		}
		const mime = match[1] as MerPlatformMediaMime;
		const bytes = Buffer.from(match[2]!, "base64");
		// Buffer.from silently skips junk; a re-encode mismatch = junk.
		if (bytes.length === 0 || bytes.toString("base64") !== match[2]) {
			validator.add("dataUrl", "INVALID_MEDIA", "dataUrl base64 payload is corrupt");
			return undefined;
		}
		if (bytes.length > MER_PLATFORM_MAX_MEDIA_BYTES) {
			validator.add(
				"dataUrl",
				"TOO_LARGE",
				`image must be at most ${MER_PLATFORM_MAX_MEDIA_BYTES} bytes decoded`,
			);
			return undefined;
		}
		if (!this.mediaMagicMatches(mime, bytes)) {
			validator.add(
				"dataUrl",
				"INVALID_MEDIA",
				`file bytes do not match declared type ${mime} (or the SVG carries script)`,
			);
			return undefined;
		}
		return { mime, size: bytes.length, dataUrl: `data:${mime};base64,${match[2]}` };
	}

	private mediaMagicMatches(mime: MerPlatformMediaMime, bytes: Buffer): boolean {
		switch (mime) {
			case "image/png":
				return (
					bytes.length > 8 &&
					bytes[0] === 0x89 && bytes[1] === 0x50 &&
					bytes[2] === 0x4e && bytes[3] === 0x47
				);
			case "image/jpeg":
				return (
					bytes.length > 3 &&
					bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
				);
			case "image/webp":
				return (
					bytes.length > 12 &&
					bytes.toString("ascii", 0, 4) === "RIFF" &&
					bytes.toString("ascii", 8, 12) === "WEBP"
				);
			case "image/svg+xml": {
				const text = bytes.toString("utf8").replace(/^\uFEFF/, "").trimStart();
				const head = text.slice(0, 2_000).toLowerCase();
				if (!head.includes("<svg")) return false;
				return isScriptFreeSvg(text);
			}
		}
	}

	private mediaFilename(
		raw: unknown,
		mime: MerPlatformMediaMime | undefined,
		validator: FieldValidator,
	): string {
		const ext: Record<MerPlatformMediaMime, string> = {
			"image/png": "png",
			"image/jpeg": "jpg",
			"image/webp": "webp",
			"image/svg+xml": "svg",
		};
		const given = this.text(validator, "filename", raw, 160, true);
		const base = given
			.split(/[\\/]/)
			.pop()!
			.replace(/\.[a-z0-9]+$/i, "")
			.replace(/[^a-zA-Z0-9._-]+/g, "-")
			.replace(/^-+|-+$/g, "")
			.slice(0, 100);
		if (given && !base) {
			validator.add("filename", "INVALID_FILENAME", "filename must contain letters or digits");
		}
		return `${base || "image"}.${mime ? ext[mime] : "bin"}`;
	}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	// ── Public read API (published only, no session) ───────────────

	/**
	 * Public seed gate for commerce CMS kinds (2026-12-21 live audit):
	 * seed food/classified/tech items must never render or enter the
	 * sitemap with invented prices, even when published in the owner
	 * tenant. Articles/content kinds are editorial and untouched.
	 */
	private isSeedCommerceItem(item: MerPlatformItem): boolean {
		if (
			item.kind !== "food-item" &&
			item.kind !== "classified-listing" &&
			item.kind !== "tech-product"
		) {
			return false;
		}
		if (/(^|-)(seed|demo)(-|$)/.test(item.slug.trim().toLowerCase())) return true;
		const title = item.title.trim();
		if (
			/^\[(demo|seed)\]/i.test(title) ||
			/\bseed\s+(approved|hidden|pending|rejected|draft|demo)\b/i.test(title) ||
			/^(tin đăng|món|sản phẩm)\s+seed\b/i.test(title)
		) {
			return true;
		}
		const category = String(item.data.category ?? "").trim().toLowerCase();
		if (/(^|-)(seed|demo)(-|$)/.test(category)) return true;
		return item.data.seed === true || item.data.demo === true;
	}

	/**
	 * Cache key for one public content variant, or null when the
	 * request must bypass the cache and fail in compute exactly as
	 * before (malformed site key / unknown locale — errors are
	 * never cached and their precedence stays unchanged). Only
	 * siteKey × {all, vi, en} variants can ever be stored.
	 */
	private publicContentCacheKey(
		siteKey: string,
		locale?: string,
	): string | null {
		const key = typeof siteKey === "string" ? siteKey.trim().toLowerCase() : "";
		if (!MER_PLATFORM_SITE_KEY_PATTERN.test(key)) return null;
		if (locale !== undefined && locale !== "" && locale !== "vi" && locale !== "en") {
			return null;
		}
		return `${key}|${locale ?? ""}`;
	}

	/**
	 * Published content for a site key. Served from the in-memory
	 * cache (fresh hit = no compute; stale hit = stale value + one
	 * background refresh; admin writes invalidate immediately).
	 * The returned payload is deep-frozen and shared between
	 * callers — treat it as read-only.
	 */
	publicContent(siteKey: string, locale?: string): MerPlatformPublicContent {
		const cacheKey = this.publicContentCacheKey(siteKey, locale);
		if (!cacheKey) return this.computePublicContent(siteKey, locale);
		return this.publicContentCache.getSync(cacheKey, () =>
			this.computePublicContent(siteKey, locale),
		);
	}

	/**
	 * HTTP-surface variant: concurrent cache misses (the web ISR
	 * revalidation burst) coalesce onto ONE compute instead of
	 * queueing one synchronous compute per request.
	 */
	async publicContentAsync(
		siteKey: string,
		locale?: string,
	): Promise<MerPlatformPublicContent> {
		const cacheKey = this.publicContentCacheKey(siteKey, locale);
		if (!cacheKey) return this.computePublicContent(siteKey, locale);
		return this.publicContentCache.getAsync(cacheKey, () =>
			this.computePublicContent(siteKey, locale),
		);
	}

	private computePublicContent(
		siteKey: string,
		locale?: string,
	): MerPlatformPublicContent {
		const key = typeof siteKey === "string" ? siteKey.trim().toLowerCase() : "";
		if (!MER_PLATFORM_SITE_KEY_PATTERN.test(key)) {
			throw new ApiError("MER_PLATFORM_SITE_NOT_FOUND", "Published site not found", 404, { siteKey: key });
		}
		// One pass, cloning only the published document — the old
		// path cloned the full settings (draft + published) twice
		// (resolve + read) and every item incl. drafts/archived.
		const site = this.store.findPublishedSite?.(key);
		let tenant: string;
		let published: MerPlatformSettingsDocument;
		let publishedVersion: number;
		let publishedAt: number | undefined;
		if (site) {
			tenant = site.tenantId;
			published = site.published;
			publishedVersion = site.publishedVersion;
			publishedAt = site.publishedAt;
		} else if (this.store.findPublishedSite) {
			throw new ApiError("MER_PLATFORM_SITE_NOT_FOUND", "Published site not found", 404, { siteKey: key });
		} else {
			tenant = this.resolvePublishedTenant(siteKey);
			const settings = this.store.getSettings(tenant)!;
			published = settings.published!;
			publishedVersion = settings.publishedVersion;
			publishedAt = settings.publishedAt;
		}
		const wantedLocale = this.publicLocale(locale);
		const rows = this.store.listPublishedItems
			? this.store.listPublishedItems(tenant, wantedLocale)
			: this.store
					.listItems(tenant)
					.filter(
						(item) =>
							item.status === "published" &&
							(!wantedLocale || item.locale === wantedLocale),
					);
		const items = {} as Record<MerPlatformItemKind, MerPlatformItem[]>;
		for (const kind of MER_PLATFORM_ITEM_KINDS) items[kind] = [];
		for (const item of rows) {
			if (this.isSeedCommerceItem(item)) continue;
			items[item.kind].push(this.publicItem(item));
		}
		for (const kind of MER_PLATFORM_ITEM_KINDS) {
			items[kind].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
		}
		return deepFreeze({
			siteKey: published.siteKey,
			domain: published.domain,
			siteName: published.siteName,
			version: publishedVersion,
			publishedAt,
			settings: published,
			items,
		});
	}

	publicItems(siteKey: string, kind: string, locale?: string): MerPlatformItem[] {
		if (!MER_PLATFORM_ITEM_KINDS.includes(kind as MerPlatformItemKind)) {
			throw new ApiError("MER_PLATFORM_KIND_NOT_FOUND", `Unknown content kind: ${kind}`, 404, { kind });
		}
		return this.publicContent(siteKey, locale).items[kind as MerPlatformItemKind];
	}

	async publicItemsAsync(
		siteKey: string,
		kind: string,
		locale?: string,
	): Promise<MerPlatformItem[]> {
		if (!MER_PLATFORM_ITEM_KINDS.includes(kind as MerPlatformItemKind)) {
			throw new ApiError("MER_PLATFORM_KIND_NOT_FOUND", `Unknown content kind: ${kind}`, 404, { kind });
		}
		const content = await this.publicContentAsync(siteKey, locale);
		return content.items[kind as MerPlatformItemKind];
	}

	/** Public composer options: industry packs, scales, modules, packages. */
	publicComposerOptions(siteKey: string): unknown {
		this.resolvePublishedTenant(siteKey);
		if (!this.deps.composer) {
			throw new ApiError(
				"COMPOSER_UNAVAILABLE",
				"The solution composer is not available right now",
				503,
				{},
			);
		}
		return this.deps.composer.composerOptions();
	}

	/**
	 * Public compose: industry pack + scale + branches/users + extra
	 * modules -> resolved module set, recommended package tier, quotas
	 * and rollout waves. Validation (unknown pack/module, CORE
	 * exclusion, bounds) is the composer engine's own, reported all at
	 * once; no price is ever invented here — the lead form that follows
	 * captures a CRM lead for the real quote.
	 */
	publicCompose(siteKey: string, input: unknown): unknown {
		this.resolvePublishedTenant(siteKey);
		if (!this.deps.composer) {
			throw new ApiError(
				"COMPOSER_UNAVAILABLE",
				"The solution composer is not available right now",
				503,
				{},
			);
		}
		const body =
			input && typeof input === "object" && !Array.isArray(input)
				? (input as Record<string, unknown>)
				: {};
		return this.deps.composer.compose(body);
	}

	publicSeo(siteKey: string, path?: string, locale?: string): Record<string, unknown> {
		return this.seoFromContent(this.publicContent(siteKey, locale), path, locale);
	}

	async publicSeoAsync(
		siteKey: string,
		path?: string,
		locale?: string,
	): Promise<Record<string, unknown>> {
		const content = await this.publicContentAsync(siteKey, locale);
		return this.seoFromContent(content, path, locale);
	}

	private seoFromContent(
		content: MerPlatformPublicContent,
		path?: string,
		locale?: string,
	): Record<string, unknown> {
		const wanted = (path ?? "/").trim() || "/";
		const seoItem = content.items.seo.find(
			(item) => String(item.data.path ?? "") === wanted,
		);
		const vi = (locale ?? "vi") !== "en";
		return {
			siteKey: content.siteKey,
			path: wanted,
			title: seoItem?.title ?? (vi ? content.settings.seo.titleVi : content.settings.seo.titleEn),
			description:
				seoItem?.summary ??
				(vi ? content.settings.seo.descriptionVi : content.settings.seo.descriptionEn),
			ogImageUrl: normalizeLegacyPlatformUrl(
				(typeof seoItem?.data.ogImageUrl === "string" && seoItem.data.ogImageUrl) ||
					content.settings.seo.ogImageUrl,
			),
			canonicalUrl: normalizeLegacyPlatformUrl(
				typeof seoItem?.data.canonicalUrl === "string" ? seoItem.data.canonicalUrl : "",
			),
			noIndex: seoItem?.data.noIndex === true,
		};
	}


	// ── P0-3MANG: pillar derivation + downstream capture ───────────

	/**
	 * Business line for a submission, derived server-side: listing is
	 * always Market; an explicit payload.pillar from the pillar forms
	 * (mer-tech / mer-an-vat / mer-rao-vat) wins next; then the source
	 * path; booking/contact/estimate default to Platform.
	 */
	derivePillar(
		kind: MerPlatformSubmissionKind,
		sourcePath: string,
		payload: Record<string, unknown>,
	): MerPlatformPillar {
		if (kind === "listing") return "market";
		const declared =
			typeof payload?.pillar === "string"
				? payload.pillar.trim().toLowerCase()
				: "";
		if (declared === "mer-tech" || declared === "tech") return "tech";
		if (
			declared === "mer-an-vat" ||
			declared === "mer-rao-vat" ||
			declared === "mer-market" ||
			declared === "market" ||
			declared === "food"
		) {
			return "market";
		}
		if (declared === "platform" || declared === "mer-platform") {
			return "platform";
		}
		const path = (sourcePath ?? "").toLowerCase();
		if (path.startsWith("/mer-tech")) return "tech";
		if (path.startsWith("/mer-market")) return "market";
		if (kind === "order") return "tech";
		return "platform";
	}

	private captureDownstream(
		tenant: string,
		submission: MerPlatformSubmission,
	): {
		patch: Partial<MerPlatformSubmission>;
		notes: string[];
	} {
		const patch: Partial<MerPlatformSubmission> = {};
		const notes: string[] = [];
		if (this.deps.crm) {
			try {
				const lead = this.deps.crm.captureLead(tenant, {
					submissionId: submission.id,
					kind: submission.kind,
					pillar: submission.pillar ?? "platform",
					sourcePath: submission.sourcePath,
					channel: submission.channel,
					name: submission.name,
					phone: submission.phone,
					email: submission.email || undefined,
					subject: submission.subject,
					message: submission.message,
				});
				patch.crmLeadId = lead.id;
				patch.crmCustomerId = lead.customerId;
			} catch (error) {
				notes.push(
					`CRM lead capture failed: ${error instanceof ApiError ? error.code : "INTERNAL_ERROR"}`,
				);
			}
		}
		if (submission.kind === "listing" && this.deps.classifieds) {
			const payload = submission.payload ?? {};
			const title =
				typeof payload.listingTitle === "string"
					? payload.listingTitle.trim()
					: typeof payload.title === "string"
						? payload.title.trim()
						: "";
			const category =
				typeof payload.category === "string" ? payload.category.trim() : "";
			if (title && category) {
				try {
					const listing = this.deps.classifieds.createPublicListing(tenant, {
						categoryCode: category,
						title,
						description:
							typeof payload.description === "string" && payload.description.trim()
								? payload.description
								: submission.message,
						priceVnd:
							typeof payload.priceVnd === "number" ? payload.priceVnd : undefined,
						province:
							typeof payload.area === "string" && payload.area.trim()
								? payload.area
								: typeof payload.province === "string"
									? payload.province
									: "",
						images: Array.isArray(payload.images) ? payload.images : undefined,
						posterName: submission.name,
						posterPhone: submission.phone,
						sourceSubmissionId: submission.id,
					});
					patch.classifiedListingId = listing.id;
					patch.classifiedListingSlug = listing.slug;
				} catch (error) {
					notes.push(
						`Classified listing creation failed: ${error instanceof ApiError ? error.code : "INTERNAL_ERROR"}`,
					);
				}
			}
		}
		// Platform P0: alert tenant owner/admins in-app. Dedupe by
		// submission id so intake retries never double-notify; a
		// notification failure is a note, never a failed submission.
		if (this.deps.notify) {
			try {
				const kind = submission.kind;
				const isOrder = kind === "order";
				const isListing = kind === "listing";
				this.deps.notify.notifyAdmins(tenant, {
					category: isOrder
						? "order"
						: isListing
							? "approval"
							: "message",
					severity: isListing ? "warning" : "info",
					title: isOrder
						? "Đơn hàng mới / New order"
						: isListing
							? "Tin rao vặt mới chờ duyệt / New listing awaiting review"
							: "Khách hàng mới liên hệ / New customer lead",
					body: [
						submission.name,
						submission.subject,
						`(${kind}${submission.pillar ? ` · ${submission.pillar}` : ""})`,
					]
						.filter(Boolean)
						.join(" — ")
						.slice(0, 500),
					actionUrl: isListing
						? "/modules/classifieds/listings"
						: "/modules/mer-platform/inbox",
					dedupeKey: `submission:${submission.id}`,
					metadata: {
						submissionId: submission.id,
						kind,
						pillar: submission.pillar ?? "platform",
						crmLeadId: patch.crmLeadId ?? null,
						classifiedListingId: patch.classifiedListingId ?? null,
					},
				});
			} catch (error) {
				notes.push(
					`Admin notification failed: ${error instanceof ApiError ? error.code : "INTERNAL_ERROR"}`,
				);
			}
		}
		return { patch, notes };
	}

	// ── P0-3MANG: public storefront surfaces (site-key scoped) ─────

	/**
	 * Fixed-window public rate limit per tenant + IP + bucket. Reads
	 * get a generous bucket; order tracking and reports are tighter
	 * because they probe private-ish data / write moderation rows.
	 */
	assertPublicRateLimit(
		tenant: string,
		ip: string,
		bucket: string,
		max: number,
		windowMs = 60_000,
	): void {
		const now = this.now();
		const cutoff = now - windowMs;
		const key = `${tenant}|public:${bucket}|ip:${ip || "unknown"}`;
		const hits = (this.submissionHits.get(key) ?? []).filter(
			(at) => at > cutoff,
		);
		if (hits.length >= max) {
			throw new ApiError(
				"RATE_LIMITED",
				"Too many requests; please wait before trying again",
				429,
				{
					retryAfterSeconds: Math.max(
						1,
						Math.ceil((hits[0]! + windowMs - now) / 1000),
					),
				},
			);
		}
		hits.push(now);
		this.submissionHits.set(key, hits);
	}

	private requirePort<T>(port: T | undefined, surface: string): T {
		if (!port) {
			throw new ApiError(
				"MER_PLATFORM_SURFACE_UNAVAILABLE",
				`The ${surface} surface is not available on this site yet`,
				503,
				{ surface },
			);
		}
		return port;
	}

	/** True when the tenant may serve the public MER Tech catalog. */
	private publicCatalogTenantAllowed(tenant: string): boolean {
		const policy = this.deps.publicCatalogTenantPolicy;
		if (!policy) return true;
		const normalized = tenant.trim().toLowerCase();
		if (
			(policy.blockedTenantIds ?? []).some(
				(id) => id.trim().toLowerCase() === normalized,
			)
		) {
			return false;
		}
		const allowed = (policy.allowedTenantIds ?? []).filter(
			(id) => id.trim() !== "",
		);
		return (
			allowed.length === 0 ||
			allowed.some((id) => id.trim().toLowerCase() === normalized)
		);
	}

	/** MER Tech public catalog list (owner org, gate-passing only). */
	async publicCatalog(
		siteKey: string,
		query: Record<string, unknown>,
		meta: { ip?: string } = {},
	): Promise<unknown> {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "catalog", 240);
		if (!this.publicCatalogTenantAllowed(tenant)) {
			return { items: [], total: 0, page: 1, pageSize: 0, totalPages: 0 };
		}
		return this.requirePort(this.deps.catalog, "catalog").publicCatalogList(
			tenant,
			query ?? {},
		);
	}

	async publicCatalogDetail(
		siteKey: string,
		slug: string,
		meta: { ip?: string } = {},
	): Promise<unknown> {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "catalog", 240);
		if (!this.publicCatalogTenantAllowed(tenant)) {
			throw new ApiError("PRODUCT_NOT_FOUND", "Product not found", 404, {
				slug,
			});
		}
		return this.requirePort(this.deps.catalog, "catalog").publicCatalogDetail(
			tenant,
			slug,
		);
	}

	/** Public catalog taxonomy tree for MER Tech filters/breadcrumbs. */
	async publicCatalogTaxonomy(
		siteKey: string,
		meta: { ip?: string } = {},
	): Promise<unknown> {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "catalog", 240);
		if (!this.publicCatalogTenantAllowed(tenant)) {
			return {
				categories: [],
				brands: [],
				tags: [],
				collections: [],
				labels: [],
			};
		}
		return this.requirePort(this.deps.catalog, "catalog").publicTaxonomy(tenant);
	}

	publicClassifiedCategories(
		siteKey: string,
		meta: { ip?: string } = {},
	): unknown {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "classifieds", 240);
		return this.requirePort(
			this.deps.classifieds,
			"classifieds",
		).publicCategories(tenant);
	}

	publicClassifiedListings(
		siteKey: string,
		query: Record<string, unknown>,
		meta: { ip?: string } = {},
	): unknown {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "classifieds", 240);
		return this.requirePort(
			this.deps.classifieds,
			"classifieds",
		).publicListings(tenant, query ?? {});
	}

	publicClassifiedListing(
		siteKey: string,
		slug: string,
		meta: { ip?: string } = {},
	): unknown {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "classifieds", 240);
		return this.requirePort(this.deps.classifieds, "classifieds").publicListing(
			tenant,
			slug,
		);
	}

	/**
	 * Public Rao Vặt posting. Goes through the same submission intake
	 * as every other form (honeypot, rate limit, inbox record, CRM
	 * lead) and additionally creates the pending classifieds listing
	 * the admin moderates. Returns the listing identity so the form
	 * can confirm "queued for review" honestly.
	 */
	publicCreateClassifiedListing(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): {
		id: string;
		slug: string;
		status: string;
		submissionId: string;
		replayed?: boolean;
	} {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(
			tenant,
			meta.ip ?? "unknown",
			"classified-create",
			20,
			10 * 60_000,
		);
		if (!isRecord(input)) {
			throw new ApiError("VALIDATION_FAILED", "listing must be an object", 400, {
				fields: [
					{ field: "listing", code: "INVALID_TYPE", message: "listing must be an object" },
				],
			});
		}
		const text = (value: unknown) =>
			typeof value === "string" ? value.trim() : "";
		const title = text(input.title);
		const category = text(input.categoryCode ?? input.category).toLowerCase();
		const description = text(input.description);
		const province = text(input.province ?? input.area);
		const priceVnd =
			typeof input.priceVnd === "number" ? input.priceVnd : undefined;
		const result = this.submitPublic(
			siteKey,
			{
				kind: "listing",
				name: text(input.name ?? input.posterName),
				phone: text(input.phone ?? input.posterPhone),
				subject: `Đăng tin rao vặt: ${title.slice(0, 90)}`,
				message: description,
				channel: "web",
				sourcePath: "/mer-market/rao-vat",
				locale: input.locale === "en" ? "en" : "vi",
				website: input.website,
				idempotencyKey: input.idempotencyKey,
				payload: {
					pillar: "mer-rao-vat",
					listingTitle: title,
					category,
					priceVnd: priceVnd ?? null,
					area: province,
					description,
					images: Array.isArray(input.images) ? input.images.slice(0, 10) : [],
				},
			},
			meta,
		);
		if (!result.classifiedListingId || !result.classifiedListingSlug) {
			// The enquiry is safely in the inbox + CRM, but the listing
			// row could not be created (e.g. invalid category): surface
			// that instead of pretending the tin is queued.
			throw new ApiError(
				"CLASSIFIED_LISTING_NOT_CREATED",
				"Your enquiry was received, but the listing could not be queued; MER will contact you to complete it",
				422,
				{ submissionId: result.id },
			);
		}
		return {
			id: result.classifiedListingId,
			slug: result.classifiedListingSlug,
			status: result.classifiedStatus ?? "pending",
			submissionId: result.id,
			...(result.replayed ? { replayed: true } : {}),
		};
	}

	publicReportClassifiedListing(
		siteKey: string,
		slug: string,
		input: unknown,
		meta: { ip?: string } = {},
	): { id: string; status: string } {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(
			tenant,
			meta.ip ?? "unknown",
			"classified-report",
			20,
			10 * 60_000,
		);
		const body = isRecord(input) ? input : {};
		if (typeof body.website === "string" && body.website.trim() !== "") {
			return { id: randomUUID(), status: "open" };
		}
		return this.requirePort(
			this.deps.classifieds,
			"classifieds",
		).createPublicReport(tenant, slug, {
			reason: body.reason,
			reporterPhone: body.reporterPhone ?? body.phone,
			reporterKey: `ip:${meta.ip ?? "unknown"}`,
		});
	}

	/**
	 * Public order tracking by code + checkout phone (both must match,
	 * enforced by commerce-orders). The response is a sanitised view:
	 * no admin notes, no internal ids beyond the order code, no
	 * timeline actor ids.
	 */
	publicOrderTrack(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): Record<string, unknown> {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(
			tenant,
			meta.ip ?? "unknown",
			"order-track",
			30,
			10 * 60_000,
		);
		const body = isRecord(input) ? input : {};
		const code = typeof body.code === "string" ? body.code.trim() : "";
		const phone = typeof body.phone === "string" ? body.phone.trim() : "";
		if (!code || code.length > 64 || !phone || phone.length > 32) {
			throw new ApiError(
				"ORDER_NOT_FOUND",
				"Order not found for this code and phone",
				404,
				{},
			);
		}
		const order = this.requirePort(this.deps.orders, "orders").trackOrder(
			tenant,
			code,
			phone,
		) as Record<string, unknown>;
		const items = Array.isArray(order.items) ? order.items : [];
		const timeline = Array.isArray(order.timeline) ? order.timeline : [];
		return {
			code: order.code,
			status: order.status,
			paymentStatus: order.paymentStatus,
			paymentMethod: order.paymentMethod,
			trackingCode: order.trackingCode ?? null,
			carrier: order.carrier ?? null,
			items: items.map((item) => {
				const row = isRecord(item) ? item : {};
				return {
					sku: row.sku,
					name: row.name,
					quantity: row.quantity,
					unitPriceVnd: row.unitPriceVnd,
					lineTotalVnd: row.lineTotalVnd,
				};
			}),
			totals: order.totals,
			paidAmountVnd: order.paidAmountVnd,
			timeline: timeline.map((entry) => {
				const row = isRecord(entry) ? entry : {};
				return {
					type: row.type,
					message: row.message,
					fromStatus: row.fromStatus,
					toStatus: row.toStatus,
					createdAt: row.createdAt,
				};
			}),
			createdAt: order.createdAt,
			updatedAt: order.updatedAt,
		};
	}

	/**
	 * Dynamic sitemap slugs for the public site: catalog Tech
	 * products, approved classified listings, and published CMS
	 * food/classified/article/tech items. Empty surfaces return []
	 * so the sitemap never errors on a fresh site.
	 */
	async publicSitemapSlugs(
		siteKey: string,
		meta: { ip?: string } = {},
	): Promise<{
		tech: { slug: string; updatedAt?: number }[];
		food: { slug: string; updatedAt?: number }[];
		classified: { slug: string; updatedAt?: number }[];
		articles: { slug: string; updatedAt?: number }[];
	}> {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "sitemap", 120);
		const cmsSlugs = (kind: MerPlatformItemKind) => {
			const seen = new Map<string, number | undefined>();
			for (const item of this.store.listItems(tenant)) {
				if (item.kind !== kind || item.status !== "published") continue;
				if (this.isSeedCommerceItem(item)) continue;
				const current = seen.get(item.slug);
				if (current === undefined || (item.updatedAt ?? 0) > current) {
					seen.set(item.slug, item.updatedAt);
				}
			}
			return [...seen.entries()].map(([slug, updatedAt]) => ({
				slug,
				updatedAt,
			}));
		};
		// CATALOG-FIX-2012: MER Tech sitemap slugs come from the catalog
		// ONLY (legacy CMS tech-products are migrated into it; listing
		// both created duplicate/dead permalinks). One lightweight
		// slug query — no variants/stock, no page-by-page catalog scan.
		const tech = new Map<string, number | undefined>();
		if (
			this.deps.catalog?.publicCatalogSlugs &&
			this.publicCatalogTenantAllowed(tenant)
		) {
			try {
				for (const row of await this.deps.catalog.publicCatalogSlugs(tenant)) {
					tech.set(row.slug, row.updatedAt);
				}
			} catch {
				// Catalog unavailable: sitemap ships without tech slugs
				// rather than advertising dead CMS permalinks.
			}
		}
		const classified = new Map<string, number | undefined>(
			cmsSlugs("classified-listing").map((row) => [row.slug, row.updatedAt]),
		);
		if (this.deps.classifieds) {
			try {
				const page = this.deps.classifieds.publicListings(tenant, {
					page: 1,
					pageSize: 200,
				}) as {
					items?: { slug?: string; updatedAt?: number }[];
					totalPages?: number;
				};
				for (const item of page.items ?? []) {
					if (item.slug) classified.set(item.slug, item.updatedAt);
				}
				const totalPages = Math.min(page.totalPages ?? 1, 25);
				for (let pageNo = 2; pageNo <= totalPages; pageNo += 1) {
					const next = this.deps.classifieds.publicListings(tenant, {
						page: pageNo,
						pageSize: 200,
					}) as { items?: { slug?: string; updatedAt?: number }[] };
					for (const item of next.items ?? []) {
						if (item.slug) classified.set(item.slug, item.updatedAt);
					}
				}
			} catch {
				// Classifieds unavailable: CMS slugs still ship.
			}
		}
		const toRows = (map: Map<string, number | undefined>) =>
			[...map.entries()]
				.map(([slug, updatedAt]) => ({ slug, updatedAt }))
				.sort((a, b) => a.slug.localeCompare(b.slug));
		return {
			tech: toRows(tech),
			food: cmsSlugs("food-item"),
			classified: toRows(classified),
			articles: cmsSlugs("article"),
		};
	}

	// ── MARK3: MER Ăn Vặt delivery zones + food orders ─────────────

	/** Admin list: every zone of the tenant, display order. */
	listDeliveryZones(
		tenantId: string,
		query: { search?: string; active?: string } = {},
	): MerDeliveryZone[] {
		const tenant = this.tenant(tenantId);
		return this.store
			.listDeliveryZones(tenant)
			.filter(
				(zone) =>
					(query.active === undefined ||
						query.active === "" ||
						zone.active === (query.active === "true")) &&
					matchesSearch(
						query.search,
						zone.code,
						zone.name,
						zone.areas.join(" "),
					),
			)
			.sort(
				(a, b) =>
					a.sortOrder - b.sortOrder ||
					a.name.localeCompare(b.name) ||
					a.createdAt - b.createdAt,
			);
	}

	createDeliveryZone(
		tenantId: string,
		input: unknown,
		options: MerPlatformCallOptions = {},
	): MerDeliveryZone {
		const tenant = this.tenant(tenantId);
		const validator = new FieldValidator();
		const parsed = this.parseDeliveryZone(input, validator);
		validator.throwIfInvalid();
		this.assertZoneCodeAvailable(tenant, parsed.code);
		const now = this.now();
		const zone: MerDeliveryZone = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdBy: options.actorId,
			updatedBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDeliveryZone(zone);
		this.record(
			tenant,
			options,
			"delivery-zone.created",
			"delivery-zone",
			zone.id,
			{ zoneCode: zone.code, name: zone.name, feeVnd: zone.feeVnd },
			{ after: this.deliveryZoneSnapshot(zone), objectName: zone.name },
		);
		return zone;
	}

	updateDeliveryZone(
		tenantId: string,
		zoneId: string,
		input: unknown,
		options: MerPlatformCallOptions = {},
	): MerDeliveryZone {
		const tenant = this.tenant(tenantId);
		const existing = this.getDeliveryZone(tenant, zoneId);
		const validator = new FieldValidator();
		const parsed = this.parseDeliveryZone(input, validator, existing);
		validator.throwIfInvalid();
		this.assertZoneCodeAvailable(tenant, parsed.code, existing.id);
		const updated: MerDeliveryZone = {
			...existing,
			...parsed,
			updatedBy: options.actorId,
			updatedAt: this.now(),
		};
		this.store.updateDeliveryZone(updated);
		this.record(
			tenant,
			options,
			"delivery-zone.updated",
			"delivery-zone",
			updated.id,
			{
				zoneCode: updated.code,
				name: updated.name,
				feeVnd: updated.feeVnd,
				active: updated.active,
			},
			{
				before: this.deliveryZoneSnapshot(existing),
				after: this.deliveryZoneSnapshot(updated),
				objectName: updated.name,
			},
		);
		return updated;
	}

	deleteDeliveryZone(
		tenantId: string,
		zoneId: string,
		options: MerPlatformCallOptions = {},
	): { id: string; deleted: true } {
		const tenant = this.tenant(tenantId);
		const existing = this.getDeliveryZone(tenant, zoneId);
		this.store.deleteDeliveryZone(tenant, existing.id);
		this.record(
			tenant,
			options,
			"delivery-zone.deleted",
			"delivery-zone",
			existing.id,
			{ zoneCode: existing.code },
			{
				before: this.deliveryZoneSnapshot(existing),
				objectName: existing.name,
			},
		);
		return { id: existing.id, deleted: true };
	}

	private getDeliveryZone(tenant: string, zoneId: string): MerDeliveryZone {
		const zone = this.store.getDeliveryZone(
			tenant,
			assertNonEmptyString(zoneId, "zoneId"),
		);
		if (!zone) {
			throw new ApiError(
				"DELIVERY_ZONE_NOT_FOUND",
				"Delivery zone does not exist in this site",
				404,
				{ zoneId },
			);
		}
		return zone;
	}

	private assertZoneCodeAvailable(
		tenant: string,
		code: string,
		exceptId?: string,
	): void {
		const clash = this.store
			.listDeliveryZones(tenant)
			.some((zone) => zone.id !== exceptId && zone.code === code);
		if (clash) {
			throw new ApiError(
				"DELIVERY_ZONE_CODE_EXISTS",
				`A delivery zone with code ${code} already exists in this site`,
				409,
				{ code },
			);
		}
	}

	private parseDeliveryZone(
		input: unknown,
		validator: FieldValidator,
		existing?: MerDeliveryZone,
	): Omit<
		MerDeliveryZone,
		"id" | "tenantId" | "createdBy" | "updatedBy" | "createdAt" | "updatedAt"
	> {
		if (!isRecord(input)) {
			validator.add("zone", "INVALID_TYPE", "zone must be an object");
			input = {};
		}
		const raw = input as Record<string, unknown>;
		const allowed = [
			"code", "name", "areas", "feeVnd", "minOrderVnd",
			"freeAboveVnd", "active", "sortOrder", "actorId",
		];
		for (const key of Object.keys(raw)) {
			if (DANGEROUS_KEYS.has(key) || !allowed.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a delivery-zone field`);
			}
		}
		const code = (
			raw.code === undefined && existing
				? existing.code
				: this.text(validator, "code", raw.code, 80, true).toLowerCase()
		);
		if (code && !MER_PLATFORM_SLUG_PATTERN.test(code)) {
			validator.add("code", "INVALID_SLUG", "code must be lowercase letters, digits and dashes");
		}
		const name =
			raw.name === undefined && existing
				? existing.name
				: this.text(validator, "name", raw.name, 160, true);
		// Areas arrive as a string list (admin builder) or one
		// comma-separated text field; both normalize to keywords.
		let areas: string[] = existing ? [...existing.areas] : [];
		if (raw.areas !== undefined) {
			const entries = Array.isArray(raw.areas)
				? raw.areas
				: typeof raw.areas === "string"
					? raw.areas.split(/[,\n]/)
					: null;
			if (!entries) {
				validator.add("areas", "INVALID_TYPE", "areas must be a list of area names");
				areas = [];
			} else {
				areas = [];
				entries.forEach((entry, index) => {
					const value = this.text(validator, `areas[${index}]`, entry, 120);
					if (value && !areas.some((a) => normalizeSearchText(a) === normalizeSearchText(value))) {
						areas.push(value);
					}
				});
				if (areas.length > 50) {
					validator.add("areas", "TOO_MANY", "areas accepts at most 50 area names");
				}
			}
		}
		if (areas.length === 0) {
			validator.add("areas", "REQUIRED", "areas must name at least one served area (district/ward/city)");
		}
		const money = (
			field: string,
			value: unknown,
			fallback: number | undefined,
			required: boolean,
		): number | undefined => {
			if (value === undefined || value === null || value === "") {
				if (fallback !== undefined) return fallback;
				if (required) validator.add(field, "REQUIRED", `${field} is required`);
				return undefined;
			}
			const amount = typeof value === "string" ? Number(value) : value;
			if (
				typeof amount !== "number" ||
				!Number.isInteger(amount) ||
				amount < 0 ||
				amount > 1_000_000_000
			) {
				validator.add(field, "INVALID_MONEY", `${field} must be a non-negative integer (VND)`);
				return fallback;
			}
			return amount;
		};
		const feeVnd = money("feeVnd", raw.feeVnd, existing?.feeVnd, true) ?? 0;
		const minOrderVnd = money("minOrderVnd", raw.minOrderVnd, existing?.minOrderVnd ?? 0, false) ?? 0;
		const freeAboveVnd =
			raw.freeAboveVnd === null
				? undefined
				: money("freeAboveVnd", raw.freeAboveVnd, existing?.freeAboveVnd, false);
		if (freeAboveVnd !== undefined && freeAboveVnd > 0 && freeAboveVnd < minOrderVnd) {
			validator.add("freeAboveVnd", "INVALID_RANGE", "freeAboveVnd must be at least minOrderVnd");
		}
		let active = existing?.active ?? true;
		if (raw.active !== undefined) {
			if (typeof raw.active !== "boolean") {
				validator.add("active", "INVALID_TYPE", "active must be true or false");
			} else {
				active = raw.active;
			}
		}
		let sortOrder = existing?.sortOrder ?? 0;
		if (raw.sortOrder !== undefined) {
			const value = typeof raw.sortOrder === "string" ? Number(raw.sortOrder) : raw.sortOrder;
			if (typeof value !== "number" || !Number.isInteger(value) || value < -1000 || value > 1000) {
				validator.add("sortOrder", "INVALID_NUMBER", "sortOrder must be an integer");
			} else {
				sortOrder = value;
			}
		}
		return {
			code,
			name,
			areas,
			feeVnd,
			minOrderVnd,
			...(freeAboveVnd !== undefined && freeAboveVnd > 0 ? { freeAboveVnd } : {}),
			active,
			sortOrder,
		};
	}

	/** Public zone list: active zones only, no tenant/internal fields. */
	publicDeliveryZones(
		siteKey: string,
		meta: { ip?: string } = {},
	): {
		zones: {
			code: string;
			name: string;
			areas: string[];
			feeVnd: number;
			minOrderVnd: number;
			freeAboveVnd: number | null;
		}[];
		configured: boolean;
	} {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "food-zones", 240);
		const zones = this.listDeliveryZones(tenant, { active: "true" }).map(
			(zone) => ({
				code: zone.code,
				name: zone.name,
				areas: [...zone.areas],
				feeVnd: zone.feeVnd,
				minOrderVnd: zone.minOrderVnd,
				freeAboveVnd: zone.freeAboveVnd ?? null,
			}),
		);
		// configured=false is the honest empty state: the site has not
		// published any delivery fee yet, so the cart must say MER
		// confirms the fee instead of showing an invented number.
		return { zones, configured: zones.length > 0 };
	}

	/**
	 * Price a cart without placing the order. Line prices always come
	 * from the published food-item records — a client-sent price is an
	 * unknown-field error, never a discount.
	 */
	publicFoodQuote(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): MerFoodQuote {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(tenant, meta.ip ?? "unknown", "food-quote", 240);
		const validator = new FieldValidator();
		const cart = this.parseFoodCart(tenant, input, validator, false);
		validator.throwIfInvalid();
		return cart.quote;
	}

	/**
	 * Place a food order from the public cart: multi-dish lines priced
	 * server-side, delivery fee only from a configured zone (or an
	 * explicit unconfigured flag), kitchen status pending, plus the
	 * inbox submission + CRM lead every public form produces.
	 */
	publicCreateFoodOrder(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): MerFoodOrderPublicView {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(
			tenant,
			meta.ip ?? "unknown",
			"food-order",
			20,
			10 * 60_000,
		);
		if (isRecord(input) && typeof input.website === "string" && input.website.trim() !== "") {
			// Honeypot: fake success shape, nothing stored.
			return {
				code: "AV-000000",
				status: "pending",
				lines: [],
				subtotalVnd: 0,
				feeStatus: "unconfigured",
				deliveryFeeVnd: null,
				totalVnd: null,
				deliveryZoneName: null,
				preferredDate: "",
				preferredTime: "",
				createdAt: this.now(),
			};
		}
		const validator = new FieldValidator();
		const cart = this.parseFoodCart(tenant, input, validator, true);
		// CONT-BE-2112: optional idempotency key — a retried order
		// returns the original kitchen ticket instead of firing a
		// second one (and a second CRM lead / notification).
		const idempotencyKey = parseIdempotencyKey(
			isRecord(input) ? input.idempotencyKey : undefined,
		);
		if (idempotencyKey === null)
			validator.add(
				"idempotencyKey",
				"INVALID",
				"idempotencyKey must be 8-128 characters of [A-Za-z0-9._:-]",
			);
		validator.throwIfInvalid();
		const keyHash = idempotencyKey
			? idempotencyHash(tenant, "food-order", idempotencyKey)
			: undefined;
		const fingerprint = keyHash
			? payloadFingerprint({
					quote: cart.quote,
					name: cart.customerName,
					phone: cart.customerPhone,
					address: cart.deliveryAddress,
					area: cart.deliveryArea,
					note: cart.note,
					preferredDate: cart.preferredDate,
					preferredTime: cart.preferredTime,
				})
			: undefined;
		if (keyHash) {
			const replay = this.store
				.listFoodOrders(tenant)
				.find((row) => row.idempotencyKeyHash === keyHash);
			if (replay) {
				if (replay.idempotencyFingerprint !== fingerprint)
					throw new ApiError(
						"IDEMPOTENCY_KEY_REUSED",
						"idempotencyKey was already used with a different payload",
						409,
						{},
					);
				return { ...this.foodOrderPublicView(replay), replayed: true };
			}
		}
		this.assertSubmissionRateLimit(tenant, meta.ip ?? "unknown", cart.customerPhone);
		const now = this.now();
		const order: MerFoodOrder = {
			id: randomUUID(),
			tenantId: tenant,
			code: this.nextFoodOrderCode(tenant),
			status: "pending",
			lines: cart.quote.lines,
			subtotalVnd: cart.quote.subtotalVnd,
			...(cart.quote.deliveryZoneCode
				? {
						deliveryZoneCode: cart.quote.deliveryZoneCode,
						deliveryZoneName: cart.quote.deliveryZoneName ?? undefined,
					}
				: {}),
			feeStatus: cart.quote.feeStatus,
			deliveryFeeVnd: cart.quote.deliveryFeeVnd,
			totalVnd: cart.quote.totalVnd,
			customerName: cart.customerName,
			customerPhone: cart.customerPhone,
			deliveryAddress: cart.deliveryAddress,
			deliveryArea: cart.deliveryArea,
			note: cart.note,
			preferredDate: cart.preferredDate,
			preferredTime: cart.preferredTime,
			locale: cart.locale,
			...(keyHash
				? { idempotencyKeyHash: keyHash, idempotencyFingerprint: fingerprint }
				: {}),
			history: [{ at: now, to: "pending" }],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertFoodOrder(order);
		// Inbox + CRM, same downstream every public form gets. A CRM
		// failure never fails the customer's order.
		const lineSummary = order.lines
			.map((line) => `${line.quantity} x ${line.title}`)
			.join(", ")
			.slice(0, 900);
		const submission: MerPlatformSubmission = {
			id: randomUUID(),
			tenantId: tenant,
			kind: "order",
			name: order.customerName,
			phone: order.customerPhone,
			email: "",
			subject: `Đặt món Ăn Vặt ${order.code}`,
			message: [
				lineSummary,
				`Giao: ${order.deliveryAddress}${order.deliveryArea ? ` (${order.deliveryArea})` : ""}`,
				order.feeStatus === "unconfigured"
					? "Phí giao chưa cấu hình — báo khách khi xác nhận."
					: `Phí giao: ${order.deliveryFeeVnd} VND (${order.deliveryZoneName ?? ""})`,
				order.note ? `Ghi chú: ${order.note}` : "",
			]
				.filter(Boolean)
				.join("\n")
				.slice(0, 5_000),
			preferredDate: order.preferredDate,
			preferredTime: order.preferredTime,
			channel: "web",
			sourcePath: "/mer-market/an-vat",
			locale: order.locale,
			payload: {
				pillar: "mer-an-vat",
				foodOrderCode: order.code,
				foodOrderId: order.id,
				subtotalVnd: order.subtotalVnd,
				feeStatus: order.feeStatus,
				deliveryFeeVnd: order.deliveryFeeVnd,
				totalVnd: order.totalVnd,
			},
			pillar: "market",
			status: "new",
			note: "",
			history: [{ at: now, action: "created", to: "new" }],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertSubmission(submission);
		order.submissionId = submission.id;
		if (this.deps.crm) {
			try {
				const lead = this.deps.crm.captureLead(tenant, {
					submissionId: submission.id,
					kind: "order",
					pillar: "market",
					sourcePath: "/mer-market/an-vat",
					channel: "web",
					name: order.customerName,
					phone: order.customerPhone,
					subject: submission.subject,
					message: submission.message,
				});
				order.crmLeadId = lead.id;
				order.crmCustomerId = lead.customerId;
				submission.crmLeadId = lead.id;
				submission.crmCustomerId = lead.customerId;
				this.store.updateSubmission(submission);
			} catch {
				// Order + inbox are stored; CRM capture is best-effort.
			}
		}
		this.store.updateFoodOrder(order);
		this.record(
			tenant,
			{},
			"food-order.created",
			"food-order",
			order.id,
			{
				orderCode: order.code,
				subtotalVnd: order.subtotalVnd,
				feeStatus: order.feeStatus,
			},
			{ after: this.foodOrderSnapshot(order), objectName: order.code },
		);
		return this.foodOrderPublicView(order);
	}

	/** Customer tracking by code + phone; both must match. */
	publicTrackFoodOrder(
		siteKey: string,
		input: unknown,
		meta: { ip?: string } = {},
	): MerFoodOrderPublicView & {
		timeline: { status: MerFoodOrderStatus; at: number; note: string | null }[];
		cancelReason: string | null;
	} {
		const tenant = this.resolvePublishedTenant(siteKey);
		this.assertPublicRateLimit(
			tenant,
			meta.ip ?? "unknown",
			"food-order-track",
			30,
			10 * 60_000,
		);
		const body = isRecord(input) ? input : {};
		const code =
			typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
		const phone = this.normalizeVnPhone(
			typeof body.phone === "string" ? body.phone : "",
		);
		const order =
			code && phone
				? this.store
						.listFoodOrders(tenant)
						.find(
							(row) => row.code === code && row.customerPhone === phone,
						)
				: undefined;
		if (!order) {
			throw new ApiError(
				"FOOD_ORDER_NOT_FOUND",
				"Food order not found for this code and phone",
				404,
				{},
			);
		}
		return {
			...this.foodOrderPublicView(order),
			timeline: order.history.map((entry) => ({
				status: entry.to,
				at: entry.at,
				note: entry.note ?? null,
			})),
			cancelReason: order.cancelReason ?? null,
		};
	}

	/** Admin kitchen board: newest first, accent-insensitive search. */
	listFoodOrders(
		tenantId: string,
		query: {
			status?: string;
			search?: string;
			page?: unknown;
			pageSize?: unknown;
		} = {},
	): PaginatedResult<MerFoodOrder> {
		const tenant = this.tenant(tenantId);
		if (
			query.status !== undefined &&
			query.status !== "" &&
			!MER_FOOD_ORDER_STATUSES.includes(query.status as MerFoodOrderStatus)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`status must be one of: ${MER_FOOD_ORDER_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: `status must be one of: ${MER_FOOD_ORDER_STATUSES.join(", ")}`,
						},
					],
				},
			);
		}
		const filtered = this.store
			.listFoodOrders(tenant)
			.filter(
				(order) =>
					(!query.status || order.status === query.status) &&
					matchesSearch(
						query.search,
						order.code,
						order.customerName,
						order.customerPhone,
						order.deliveryAddress,
						order.deliveryArea,
						order.lines.map((line) => line.title).join(" "),
					),
			)
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
		const page = parsePageQuery(query);
		return paginate(
			filtered.slice((page.page - 1) * page.pageSize, page.page * page.pageSize),
			filtered.length,
			page,
		);
	}

	getFoodOrder(tenantId: string, orderId: string): MerFoodOrder {
		const tenant = this.tenant(tenantId);
		const order = this.store.getFoodOrder(
			tenant,
			assertNonEmptyString(orderId, "orderId"),
		);
		if (!order) {
			throw new ApiError(
				"FOOD_ORDER_NOT_FOUND",
				"Food order does not exist in this site",
				404,
				{ orderId },
			);
		}
		return order;
	}

	/**
	 * Kitchen transition. Cancelling requires a reason the customer
	 * can see in tracking. Confirming an order whose fee was
	 * unconfigured may carry the real deliveryFeeVnd MER agreed with
	 * the customer — that is the moment the total becomes real.
	 */
	transitionFoodOrder(
		tenantId: string,
		orderId: string,
		input: unknown,
		options: MerPlatformCallOptions = {},
	): MerFoodOrder {
		const tenant = this.tenant(tenantId);
		const order = this.getFoodOrder(tenant, orderId);
		const raw = isRecord(input) ? input : {};
		const validator = new FieldValidator();
		const allowed = ["to", "note", "reason", "deliveryFeeVnd", "actorId"];
		for (const key of Object.keys(raw)) {
			if (DANGEROUS_KEYS.has(key) || !allowed.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a food-order transition field`);
			}
		}
		const to = raw.to as MerFoodOrderStatus;
		if (!MER_FOOD_ORDER_STATUSES.includes(to)) {
			validator.add(
				"to",
				"INVALID_ENUM",
				`to must be one of: ${MER_FOOD_ORDER_STATUSES.join(", ")}`,
			);
		}
		const note = this.text(validator, "note", raw.note, 1_000);
		const reason = this.text(validator, "reason", raw.reason, 1_000);
		let deliveryFeeVnd: number | undefined;
		if (raw.deliveryFeeVnd !== undefined && raw.deliveryFeeVnd !== null && raw.deliveryFeeVnd !== "") {
			const amount =
				typeof raw.deliveryFeeVnd === "string"
					? Number(raw.deliveryFeeVnd)
					: raw.deliveryFeeVnd;
			if (
				typeof amount !== "number" ||
				!Number.isInteger(amount) ||
				amount < 0 ||
				amount > 1_000_000_000
			) {
				validator.add("deliveryFeeVnd", "INVALID_MONEY", "deliveryFeeVnd must be a non-negative integer (VND)");
			} else {
				deliveryFeeVnd = amount;
			}
		}
		if (to === "cancelled" && !reason && !note) {
			validator.add("reason", "REQUIRED", "reason is required when cancelling a food order");
		}
		validator.throwIfInvalid();
		if (!MER_FOOD_ORDER_TRANSITIONS[order.status].includes(to)) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot move a ${order.status} food order to ${to}`,
				409,
				{ from: order.status, to, allowed: MER_FOOD_ORDER_TRANSITIONS[order.status] },
			);
		}
		const now = this.now();
		const updated: MerFoodOrder = {
			...order,
			status: to,
			...(to === "cancelled" ? { cancelReason: reason || note } : {}),
			...(deliveryFeeVnd !== undefined
				? {
						deliveryFeeVnd,
						feeStatus: (deliveryFeeVnd === 0 ? "free" : "configured") as MerDeliveryFeeStatus,
						totalVnd: order.subtotalVnd + deliveryFeeVnd,
					}
				: {}),
			history: [
				...order.history,
				{
					at: now,
					from: order.status,
					to,
					...((reason || note) ? { note: reason || note } : {}),
					actorId: options.actorId,
				},
			].slice(-100),
			updatedAt: now,
		};
		this.store.updateFoodOrder(updated);
		this.record(
			tenant,
			options,
			"food-order.transition",
			"food-order",
			updated.id,
			{ orderCode: updated.code, from: order.status, to },
			{
				before: this.foodOrderSnapshot(order),
				after: this.foodOrderSnapshot(updated),
				objectName: updated.code,
			},
		);
		return updated;
	}

	private foodOrderPublicView(order: MerFoodOrder): MerFoodOrderPublicView {
		return {
			code: order.code,
			status: order.status,
			lines: order.lines.map((line) => ({ ...line })),
			subtotalVnd: order.subtotalVnd,
			feeStatus: order.feeStatus,
			deliveryFeeVnd: order.deliveryFeeVnd,
			totalVnd: order.totalVnd,
			deliveryZoneName: order.deliveryZoneName ?? null,
			preferredDate: order.preferredDate,
			preferredTime: order.preferredTime,
			createdAt: order.createdAt,
		};
	}

	private nextFoodOrderCode(tenant: string): string {
		const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
		const taken = new Set(
			this.store.listFoodOrders(tenant).map((order) => order.code),
		);
		for (let attempt = 0; attempt < 50; attempt += 1) {
			const hex = randomUUID().replace(/-/g, "");
			let suffix = "";
			for (let i = 0; i < 6; i += 1) {
				suffix += alphabet[parseInt(hex.slice(i * 2, i * 2 + 2), 16) % alphabet.length];
			}
			const code = `AV-${suffix}`;
			if (!taken.has(code)) return code;
		}
		return `AV-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
	}

	private normalizeVnPhone(value: string): string {
		const compact = value.replace(/[\s.()-]/g, "");
		if (compact.startsWith("+84")) return `0${compact.slice(3)}`;
		if (compact.startsWith("84") && compact.length === 11) {
			return `0${compact.slice(2)}`;
		}
		return compact;
	}

	/**
	 * Shared cart parsing for quote + order. Every field error is
	 * collected (lines, customer, zone, minimum) so the form can show
	 * them all at once. Prices resolve from published food-items.
	 */
	private parseFoodCart(
		tenant: string,
		input: unknown,
		validator: FieldValidator,
		requireCustomer: boolean,
	): {
		quote: MerFoodQuote;
		customerName: string;
		customerPhone: string;
		deliveryAddress: string;
		deliveryArea: string;
		note: string;
		preferredDate: string;
		preferredTime: string;
		locale: MerPlatformLocale;
	} {
		if (!isRecord(input)) {
			validator.add("order", "INVALID_TYPE", "order must be an object");
			input = {};
		}
		const raw = input as Record<string, unknown>;
		const allowed = [
			"lines", "zoneCode", "deliveryArea", "name", "phone",
			"address", "note", "preferredDate", "preferredTime",
			"locale", "website", "idempotencyKey",
		];
		for (const key of Object.keys(raw)) {
			if (DANGEROUS_KEYS.has(key) || !allowed.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a food-order field`);
			}
		}
		const locale = (raw.locale ?? "vi") as MerPlatformLocale;
		if (!MER_PLATFORM_LOCALES.includes(locale)) {
			validator.add("locale", "INVALID_ENUM", "locale must be vi or en");
		}
		// ── Lines ──────────────────────────────────────────────────
		const menu = this.store
			.listItems(tenant)
			.filter((item) => item.kind === "food-item" && item.status === "published");
		const bySlug = new Map<string, MerPlatformItem>();
		for (const item of menu) {
			const current = bySlug.get(item.slug);
			if (!current || item.locale === locale) bySlug.set(item.slug, item);
		}
		const merged = new Map<string, { quantity: number; note: string; index: number }>();
		if (!Array.isArray(raw.lines) || raw.lines.length === 0) {
			validator.add("lines", "REQUIRED", "lines must contain at least one dish");
		} else if (raw.lines.length > 50) {
			validator.add("lines", "TOO_MANY", "lines accepts at most 50 dishes");
		} else {
			raw.lines.forEach((entry, index) => {
				if (!isRecord(entry)) {
					validator.add(`lines[${index}]`, "INVALID_TYPE", `lines[${index}] must be an object`);
					return;
				}
				for (const key of Object.keys(entry)) {
					if (!["slug", "quantity", "note"].includes(key)) {
						validator.add(
							`lines[${index}].${key}`,
							"UNKNOWN_FIELD",
							`lines[${index}].${key} is not a cart-line field (prices come from the menu)`,
						);
					}
				}
				const slug = this.text(validator, `lines[${index}].slug`, entry.slug, 160, true).toLowerCase();
				const quantityRaw =
					typeof entry.quantity === "string" ? Number(entry.quantity) : entry.quantity;
				let quantity = 0;
				if (
					typeof quantityRaw !== "number" ||
					!Number.isInteger(quantityRaw) ||
					quantityRaw < 1 ||
					quantityRaw > 99
				) {
					validator.add(`lines[${index}].quantity`, "INVALID_QUANTITY", `lines[${index}].quantity must be an integer from 1 to 99`);
				} else {
					quantity = quantityRaw;
				}
				const note = this.text(validator, `lines[${index}].note`, entry.note, 300);
				if (!slug) return;
				const item = bySlug.get(slug);
				if (!item) {
					validator.add(`lines[${index}].slug`, "DISH_NOT_FOUND", `Dish ${slug} is not on the published menu`);
					return;
				}
				if (item.data.available === false) {
					validator.add(`lines[${index}].slug`, "DISH_UNAVAILABLE", `${item.title} is temporarily unavailable`);
					return;
				}
				const price = item.data.priceVnd;
				if (typeof price !== "number" || !Number.isInteger(price) || price <= 0) {
					validator.add(`lines[${index}].slug`, "DISH_NO_PRICE", `${item.title} has no published price yet; order it via Zalo so MER can quote it`);
					return;
				}
				if (quantity === 0) return;
				const current = merged.get(slug);
				if (current) {
					current.quantity += quantity;
					if (current.quantity > 99) {
						validator.add(`lines[${index}].quantity`, "INVALID_QUANTITY", `total quantity for ${slug} must be at most 99`);
						current.quantity = 99;
					}
					if (note && !current.note) current.note = note;
				} else {
					merged.set(slug, { quantity, note, index });
				}
			});
		}
		const lines: MerFoodOrderLine[] = [...merged.entries()].map(([slug, entry]) => {
			const item = bySlug.get(slug)!;
			const unitPriceVnd = item.data.priceVnd as number;
			return {
				slug,
				title: item.title,
				unit: typeof item.data.unit === "string" ? item.data.unit : "",
				unitPriceVnd,
				quantity: entry.quantity,
				lineTotalVnd: unitPriceVnd * entry.quantity,
				note: entry.note,
			};
		});
		const subtotalVnd = lines.reduce((sum, line) => sum + line.lineTotalVnd, 0);
		// ── Customer (order only; quote may skip) ──────────────────
		const customerName = this.text(validator, "name", raw.name, 120, requireCustomer);
		if (customerName && customerName.length < 2) {
			validator.add("name", "TOO_SHORT", "name must be at least 2 characters");
		}
		const phoneRaw = this.text(validator, "phone", raw.phone, 32, requireCustomer);
		const customerPhone = this.normalizeVnPhone(phoneRaw);
		if (phoneRaw && !/^0[35789]\d{8}$/.test(customerPhone)) {
			validator.add("phone", "INVALID_PHONE", "phone must be a Vietnamese mobile number");
		}
		const deliveryAddress = this.text(validator, "address", raw.address, 500, requireCustomer);
		const deliveryArea = this.text(validator, "deliveryArea", raw.deliveryArea, 200);
		const note = this.text(validator, "note", raw.note, 1_000);
		const preferredDate = this.text(validator, "preferredDate", raw.preferredDate, 10);
		if (preferredDate) {
			const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(preferredDate);
			const parsed = match
				? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
				: Number.NaN;
			const roundTrip = Number.isNaN(parsed)
				? ""
				: new Date(parsed).toISOString().slice(0, 10);
			const today = new Date(this.now()).toISOString().slice(0, 10);
			const horizon = new Date(this.now() + 366 * 86_400_000).toISOString().slice(0, 10);
			if (!match || roundTrip !== preferredDate || preferredDate < today || preferredDate > horizon) {
				validator.add("preferredDate", "INVALID_DATE", "preferredDate must be a real date from today within the next year (YYYY-MM-DD)");
			}
		}
		const preferredTime = this.text(validator, "preferredTime", raw.preferredTime, 5);
		if (preferredTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(preferredTime)) {
			validator.add("preferredTime", "INVALID_TIME", "preferredTime must be HH:MM (24h)");
		}
		// ── Delivery zone / fee ────────────────────────────────────
		const zones = this.listDeliveryZones(tenant, { active: "true" });
		const zoneCode = this.text(validator, "zoneCode", raw.zoneCode, 80).toLowerCase();
		let zone: MerDeliveryZone | undefined;
		if (zoneCode) {
			zone = zones.find((row) => row.code === zoneCode);
			if (!zone) {
				validator.add("zoneCode", "DELIVERY_ZONE_NOT_FOUND", `Delivery zone ${zoneCode} is not configured or not active`);
			}
		} else {
			const haystack = normalizeSearchText(`${deliveryArea} ${deliveryAddress}`);
			if (haystack) {
				zone = zones.find((row) =>
					row.areas.some((area) => {
						const needle = normalizeSearchText(area);
						return needle !== "" && haystack.includes(needle);
					}),
				);
			}
		}
		let feeStatus: MerDeliveryFeeStatus = "unconfigured";
		let deliveryFeeVnd: number | null = null;
		if (zone) {
			if (subtotalVnd > 0 && subtotalVnd < zone.minOrderVnd) {
				validator.add(
					"lines",
					"MIN_ORDER_NOT_MET",
					`Minimum order for ${zone.name} is ${zone.minOrderVnd} VND`,
				);
			}
			if (zone.freeAboveVnd !== undefined && subtotalVnd >= zone.freeAboveVnd) {
				feeStatus = "free";
				deliveryFeeVnd = 0;
			} else if (zone.feeVnd === 0) {
				feeStatus = "free";
				deliveryFeeVnd = 0;
			} else {
				feeStatus = "configured";
				deliveryFeeVnd = zone.feeVnd;
			}
		}
		return {
			quote: {
				lines,
				subtotalVnd,
				feeStatus,
				deliveryFeeVnd,
				totalVnd: deliveryFeeVnd === null ? null : subtotalVnd + deliveryFeeVnd,
				deliveryZoneCode: zone?.code ?? null,
				deliveryZoneName: zone?.name ?? null,
				zoneConfigured: zones.length > 0,
			},
			customerName,
			customerPhone,
			deliveryAddress,
			deliveryArea,
			note,
			preferredDate,
			preferredTime,
			locale: MER_PLATFORM_LOCALES.includes(locale) ? locale : "vi",
		};
	}

	// ── Internals ──────────────────────────────────────────────────

	private tenant(tenantId: string): string {
		return assertNonEmptyString(tenantId, "orgId").toLowerCase();
	}

	private ensureSettings(tenant: string): MerPlatformSettings {
		const existing = this.store.getSettings(tenant);
		if (existing) return existing;
		const now = Date.now();
		const created: MerPlatformSettings = {
			tenantId: tenant,
			draft: defaultMerPlatformSettings(),
			publishedVersion: 0,
			createdAt: now,
			updatedAt: now,
		};
		// A fresh tenant must not silently claim a site key another
		// tenant already owns; suffix it until an admin renames it.
		if (this.store.findTenantBySiteKey(created.draft.siteKey)) {
			created.draft = {
				...created.draft,
				siteKey: `site-${tenant.replace(/[^a-z0-9-]/g, "").slice(0, 40) || "new"}`,
			};
		}
		this.store.saveSettings(created);
		this.invalidatePublicContent();
		return created;
	}

	private assertSiteKeyAvailable(tenant: string, siteKey: string): void {
		const owner = this.store.findTenantBySiteKey(siteKey);
		if (owner && owner !== tenant) {
			throw new ApiError(
				"SITE_KEY_TAKEN",
				`Site key ${siteKey} is already claimed by another organisation`,
				409,
				{ siteKey },
			);
		}
	}

	private assertSlugAvailable(
		tenant: string,
		kind: MerPlatformItemKind,
		locale: MerPlatformLocale,
		slug: string,
		exceptId?: string,
	): void {
		const clash = this.store
			.listItems(tenant)
			.some(
				(item) =>
					item.id !== exceptId &&
					item.kind === kind &&
					item.locale === locale &&
					item.slug === slug,
			);
		if (clash) {
			throw new ApiError(
				"MER_PLATFORM_SLUG_EXISTS",
				`A ${kind} with slug ${slug} (${locale}) already exists in this site`,
				409,
				{ kind, locale, slug },
			);
		}
	}

	private resolvePublishedTenant(siteKey: string): string {
		const key = typeof siteKey === "string" ? siteKey.trim().toLowerCase() : "";
		if (!MER_PLATFORM_SITE_KEY_PATTERN.test(key)) {
			throw new ApiError("MER_PLATFORM_SITE_NOT_FOUND", "Published site not found", 404, { siteKey: key });
		}
		const tenant = this.store.findTenantBySiteKey(key);
		const settings = tenant ? this.store.getSettings(tenant) : undefined;
		if (!tenant || !settings?.published || settings.published.siteKey !== key) {
			throw new ApiError("MER_PLATFORM_SITE_NOT_FOUND", "Published site not found", 404, { siteKey: key });
		}
		return tenant;
	}

	private publicLocale(locale?: string): MerPlatformLocale | undefined {
		if (locale === undefined || locale === "") return undefined;
		if (!MER_PLATFORM_LOCALES.includes(locale as MerPlatformLocale)) {
			throw new ApiError("VALIDATION_FAILED", "locale must be vi or en", 400, {
				fields: [{ field: "locale", code: "INVALID_ENUM", message: "locale must be vi or en" }],
			});
		}
		return locale as MerPlatformLocale;
	}

	private publicItem(item: MerPlatformItem): MerPlatformItem {
		const { tenantId: _tenantId, createdBy: _createdBy, updatedBy: _updatedBy, ...rest } = item;
		return { ...rest, tenantId: "" };
	}

	private text(
		validator: FieldValidator,
		field: string,
		value: unknown,
		max: number,
		required = false,
	): string {
		if (value === undefined || value === null) {
			if (required) validator.add(field, "REQUIRED", `${field} is required`);
			return "";
		}
		if (typeof value !== "string") {
			validator.add(field, "INVALID_TYPE", `${field} must be text`);
			return "";
		}
		const trimmed = value.trim();
		if (required && !trimmed) validator.add(field, "REQUIRED", `${field} is required`);
		if (trimmed.length > max) {
			validator.add(field, "TOO_LONG", `${field} must be at most ${max} characters`);
		}
		if (SCRIPT_PATTERN.test(trimmed)) {
			validator.add(field, "UNSAFE_TEXT", `${field} must not contain script or event-handler markup`);
		}
		return trimmed;
	}

	private url(
		validator: FieldValidator,
		field: string,
		value: unknown,
	): string {
		const text = this.text(validator, field, value, 2_000);
		if (text && !isSafeUrl(text)) {
			validator.add(field, "INVALID_URL", `${field} must be an http/https URL or a site-relative path`);
		}
		return text;
	}

	private mergeSettings(
		current: MerPlatformSettingsDocument,
		input: Record<string, unknown>,
		validator: FieldValidator,
	): MerPlatformSettingsDocument {
		// actorId is stamped into bodies by the identity interceptor; it is
		// ignored here (the session header is the only trusted actor).
		const allowedTop = ["siteKey", "domain", "siteName", "theme", "contact", "home", "footer", "operations", "seo", "actorId"];
		for (const key of Object.keys(input)) {
			if (DANGEROUS_KEYS.has(key) || !allowedTop.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a MER Platform setting`);
			}
		}
		const section = <T extends Record<string, unknown>>(
			name: string,
			base: T,
			parse: (field: string, value: unknown) => unknown,
		): T => {
			const raw = input[name];
			if (raw === undefined) return { ...base };
			if (!isRecord(raw)) {
				validator.add(name, "INVALID_TYPE", `${name} must be an object`);
				return { ...base };
			}
			const out: Record<string, unknown> = { ...base };
			for (const [key, value] of Object.entries(raw)) {
				if (DANGEROUS_KEYS.has(key) || !(key in base)) {
					validator.add(`${name}.${key}`, "UNKNOWN_FIELD", `${name}.${key} is not a MER Platform setting`);
					continue;
				}
				out[key] = parse(`${name}.${key}`, value);
			}
			return out as T;
		};
		const bool = (field: string, value: unknown): boolean => {
			if (typeof value !== "boolean") {
				validator.add(field, "INVALID_TYPE", `${field} must be true or false`);
				return false;
			}
			return value;
		};
		const color = (field: string, value: unknown): string => {
			const text = this.text(validator, field, value, 7, true);
			if (text && !MER_PLATFORM_COLOR_PATTERN.test(text)) {
				validator.add(field, "INVALID_COLOR", `${field} must be a hex colour like #d6b36a`);
			}
			return text.toLowerCase();
		};

		const siteKeyRaw = input.siteKey === undefined ? current.siteKey : this.text(validator, "siteKey", input.siteKey, 63, true).toLowerCase();
		if (siteKeyRaw && !MER_PLATFORM_SITE_KEY_PATTERN.test(siteKeyRaw)) {
			validator.add("siteKey", "INVALID_SLUG", "siteKey must be lowercase letters, digits and dashes");
		}
		const domain = input.domain === undefined ? current.domain : this.text(validator, "domain", input.domain, 253, true).toLowerCase();
		if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
			validator.add("domain", "INVALID_DOMAIN", "domain must look like mercms.shop");
		}
		const theme = section("theme", current.theme as unknown as Record<string, unknown>, (field, value) =>
			field.endsWith("Color") ? color(field, value) : this.url(validator, field, value),
		) as unknown as MerPlatformSettingsDocument["theme"];
		const contact = section("contact", current.contact as unknown as Record<string, unknown>, (field, value) => {
			if (field.endsWith("Url")) return this.url(validator, field, value);
			if (field === "contact.email") {
				const email = this.text(validator, field, value, 254);
				if (email && !isValidEmail(email)) validator.add(field, "INVALID_EMAIL", "contact.email is not a valid email");
				return email.toLowerCase();
			}
			if (field === "contact.zaloPhone") {
				const phone = this.text(validator, field, value, 32).replace(/[\s.-]/g, "");
				if (phone && !/^(0[35789]\d{8}|\+84[35789]\d{8})$/.test(phone)) {
					validator.add(field, "INVALID_PHONE", "contact.zaloPhone must be a Vietnamese mobile number");
				}
				return phone;
			}
			return this.text(validator, field, value, 500);
		}) as unknown as MerPlatformSettingsDocument["contact"];
		const home = section("home", current.home as unknown as Record<string, unknown>, (field, value) =>
			field === "home.ctaHref" ? this.url(validator, field, value) : this.text(validator, field, value, 2_000),
		) as unknown as MerPlatformSettingsDocument["home"];
		const footer = section("footer", current.footer as unknown as Record<string, unknown>, (field, value) =>
			this.text(validator, field, value, 1_000),
		) as unknown as MerPlatformSettingsDocument["footer"];
		const operations = section("operations", current.operations as unknown as Record<string, unknown>, (field, value) => {
			if (field.endsWith("Enabled")) return bool(field, value);
			if (field === "operations.announcementHref") return this.url(validator, field, value);
			return this.text(validator, field, value, 1_000);
		}) as unknown as MerPlatformSettingsDocument["operations"];
		if (operations.announcementEnabled && !operations.announcementVi && !operations.announcementEn) {
			validator.add("operations.announcementVi", "REQUIRED", "announcement text is required while the banner is enabled");
		}
		if (operations.maintenanceEnabled && !operations.maintenanceVi && !operations.maintenanceEn) {
			validator.add("operations.maintenanceVi", "REQUIRED", "maintenance text is required while maintenance mode is enabled");
		}
		const seo = section("seo", current.seo as unknown as Record<string, unknown>, (field, value) =>
			field === "seo.ogImageUrl" ? this.url(validator, field, value) : this.text(validator, field, value, field.startsWith("seo.title") ? 200 : 500),
		) as unknown as MerPlatformSettingsDocument["seo"];

		return {
			siteKey: siteKeyRaw,
			domain,
			siteName: input.siteName === undefined ? current.siteName : this.text(validator, "siteName", input.siteName, 120, true),
			theme,
			contact,
			home,
			footer,
			operations,
			seo,
		};
	}

	private parseItem(
		input: MerPlatformItemInput,
		validator: FieldValidator,
		requireKind: boolean,
	): Omit<MerPlatformItem, "id" | "tenantId" | "status" | "version" | "createdAt" | "updatedAt" | "publishedAt" | "createdBy" | "updatedBy"> {
		const kind = input?.kind as MerPlatformItemKind;
		if (!MER_PLATFORM_ITEM_KINDS.includes(kind)) {
			validator.add("kind", "INVALID_ENUM", `kind must be one of: ${MER_PLATFORM_ITEM_KINDS.join(", ")}`);
		}
		const slug = this.text(validator, "slug", input?.slug, 160, true).toLowerCase();
		if (slug && !MER_PLATFORM_SLUG_PATTERN.test(slug)) {
			validator.add("slug", "INVALID_SLUG", "slug must be lowercase letters, digits and dashes (e.g. cau-hoi-thuong-gap)");
		}
		const locale = (input?.locale ?? "vi") as MerPlatformLocale;
		if (!MER_PLATFORM_LOCALES.includes(locale)) {
			validator.add("locale", "INVALID_ENUM", "locale must be vi or en");
		}
		const title = this.text(validator, "title", input?.title, MAX_TITLE, true);
		const summary = this.text(validator, "summary", input?.summary, 2_000);
		const body = this.text(validator, "body", input?.body, MAX_TEXT);
		if ((kind === "faq" || kind === "article" || kind === "page") && !body) {
			validator.add("body", "REQUIRED", `body is required for ${kind} items`);
		}
		let sortOrder = 0;
		if (input?.sortOrder !== undefined) {
			if (typeof input.sortOrder !== "number" || !Number.isInteger(input.sortOrder) || input.sortOrder < -10_000 || input.sortOrder > 10_000) {
				validator.add("sortOrder", "INVALID_NUMBER", "sortOrder must be an integer between -10000 and 10000");
			} else {
				sortOrder = input.sortOrder;
			}
		}
		const data = this.parseItemData(kind, input?.data, validator);
		void requireKind;
		return {
			kind: MER_PLATFORM_ITEM_KINDS.includes(kind) ? kind : "page",
			slug,
			locale: MER_PLATFORM_LOCALES.includes(locale) ? locale : "vi",
			title,
			summary,
			body,
			data,
			sortOrder,
		};
	}

	/**
	 * Validate + deep-copy a site-copy text tree. Only plain objects,
	 * arrays and strings survive; keys must be safe identifiers,
	 * depth/node/string sizes are bounded and script-like text is
	 * refused. Returns null on any violation (fail-closed).
	 */
	private siteCopyTree(raw: unknown): Record<string, unknown> | null {
		if (!isRecord(raw)) return null;
		if ((JSON.stringify(raw) ?? "").length > 600_000) return null;
		let nodes = 0;
		const walk = (value: unknown, depth: number): unknown => {
			nodes += 1;
			if (nodes > 6_000 || depth > 6) return undefined;
			if (typeof value === "string") {
				return value.length <= 4_000 && !SCRIPT_PATTERN.test(value)
					? value
					: undefined;
			}
			if (Array.isArray(value)) {
				if (value.length > 200) return undefined;
				const items: unknown[] = [];
				for (const entry of value) {
					const clean = walk(entry, depth + 1);
					if (clean === undefined) return undefined;
					items.push(clean);
				}
				return items;
			}
			if (isRecord(value)) {
				const out: Record<string, unknown> = {};
				for (const [key, entry] of Object.entries(value)) {
					if (
						DANGEROUS_KEYS.has(key) ||
						!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key)
					) {
						return undefined;
					}
					const clean = walk(entry, depth + 1);
					if (clean === undefined) return undefined;
					out[key] = clean;
				}
				return out;
			}
			return undefined;
		};
		const clean = walk(raw, 0);
		return isRecord(clean) && Object.keys(clean).length > 0 ? clean : null;
	}

	private parseItemData(
		kind: MerPlatformItemKind,
		raw: unknown,
		validator: FieldValidator,
	): Record<string, unknown> {
		// Absent data still runs the required-field checks below, so a
		// commerce/menu/seo item can never slip in without its category,
		// href or path just by omitting data entirely.
		if (raw === undefined || raw === null) raw = {};
		if (!isRecord(raw)) {
			validator.add("data", "INVALID_TYPE", "data must be an object");
			return {};
		}
		const allowed = MER_PLATFORM_ITEM_DATA_FIELDS[kind] ?? [];
		const out: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(raw)) {
			const field = `data.${key}`;
			if (DANGEROUS_KEYS.has(key) || !allowed.includes(key)) {
				validator.add(field, "UNKNOWN_FIELD", `${field} is not a ${kind} field`);
				continue;
			}
			if (kind === "site-copy") {
				// Editable copy tree: version number + data.copy, a
				// nested plain-text tree (string/array/object leaves
				// only). Bounded size/depth, safe keys, no scripts —
				// the public web merges it fail-closed per field.
				if (key === "version") {
					if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1_000_000) {
						validator.add(field, "INVALID_NUMBER", `${field} must be a positive number`);
					} else {
						out[key] = value;
					}
					continue;
				}
				const clean = this.siteCopyTree(value);
				if (!clean) {
					validator.add(field, "INVALID_TYPE", `${field} must be a bounded nested text tree (string/array/object leaves, safe keys, no scripts)`);
				} else {
					out[key] = clean;
				}
				continue;
			}
			if (kind === "price-tool") {
				// Flex pricing override: numbers for budget bounds,
				// bounded JSON arrays for types/features/costs/stages.
				// Shape detail is merged fail-closed on the public
				// site; here we bound size and refuse scripts/secrets.
				if (
					key === "version" ||
					key === "budgetMinMillion" ||
					key === "budgetMaxMillion" ||
					key === "budgetDefaultMillion"
				) {
					if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1_000_000) {
						validator.add(field, "INVALID_NUMBER", `${field} must be a positive number`);
					} else {
						out[key] = value;
					}
					continue;
				}
				const serialized = JSON.stringify(value) ?? "";
				if (
					!Array.isArray(value) ||
					value.length === 0 ||
					value.length > 100 ||
					serialized.length > 200_000 ||
					SCRIPT_PATTERN.test(serialized)
				) {
					validator.add(field, "INVALID_TYPE", `${field} must be a non-empty list of at most 100 entries without scripts`);
				} else {
					out[key] = JSON.parse(serialized) as unknown;
				}
				continue;
			}
			if (key === "features" || key === "tags") {
				if (!Array.isArray(value) || value.length > 50 || value.some((v) => typeof v !== "string" || !v.trim() || v.length > 300 || SCRIPT_PATTERN.test(v))) {
					validator.add(field, "INVALID_TYPE", `${field} must be a list of up to 50 short text lines`);
				} else {
					out[key] = value.map((v) => (v as string).trim());
				}
				continue;
			}
			if (
				key === "popular" ||
				key === "noIndex" ||
				key === "featured" ||
				key === "available"
			) {
				if (typeof value !== "boolean") validator.add(field, "INVALID_TYPE", `${field} must be true or false`);
				else out[key] = value;
				continue;
			}
			if (key === "priceVnd" || key === "compareAtPriceVnd") {
				// Real money only: whole đồng, never negative, capped so a
				// typo (extra zeros) cannot publish an absurd price.
				if (
					typeof value !== "number" ||
					!Number.isInteger(value) ||
					value < 0 ||
					value > 1_000_000_000_000
				) {
					validator.add(field, "INVALID_NUMBER", `${field} must be a whole VND amount between 0 and 1000000000000`);
				} else {
					out[key] = value;
				}
				continue;
			}
			if (key === "category" && COMMERCE_CATEGORIES[kind]) {
				const categories = COMMERCE_CATEGORIES[kind]!;
				const category = this.text(validator, field, value, 60, true);
				if (category && !categories.includes(category)) {
					validator.add(field, "INVALID_ENUM", `${field} must be one of: ${categories.join(", ")}`);
				}
				out[key] = category;
				continue;
			}
			if (key === "stockStatus" || key === "condition") {
				const allowedValues =
					key === "stockStatus"
						? MER_PLATFORM_STOCK_STATUSES
						: MER_PLATFORM_CONDITIONS;
				const enumValue = this.text(validator, field, value, 40, true);
				if (enumValue && !allowedValues.includes(enumValue)) {
					validator.add(field, "INVALID_ENUM", `${field} must be one of: ${allowedValues.join(", ")}`);
				}
				out[key] = enumValue;
				continue;
			}
			if (key === "contactPhone") {
				const phone = this.text(validator, field, value, 20);
				const digits = phone.replace(/\D/g, "");
				if (
					phone &&
					(!/^\+?[0-9 ]+$/.test(phone) ||
						digits.length < 9 ||
						digits.length > 15)
				) {
					validator.add(field, "INVALID_PHONE", `${field} must contain only digits, spaces and an optional leading + (9-15 digits)`);
				}
				out[key] = phone;
				continue;
			}
			if (key.startsWith("budget") || key.startsWith("weeks") || key === "year") {
				if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100_000) {
					validator.add(field, "INVALID_NUMBER", `${field} must be a non-negative number`);
				} else {
					out[key] = value;
				}
				continue;
			}
			if (key.endsWith("Url") || key === "href" || key === "ctaHref" || key === "canonicalUrl") {
				out[key] = this.url(validator, field, value);
				continue;
			}
			if (key === "path") {
				const path = this.text(validator, field, value, 500, true);
				if (path && (!path.startsWith("/") || path.includes("..") || SCRIPT_PATTERN.test(path))) {
					validator.add(field, "INVALID_PATH", "data.path must be a site path like /bang-gia");
				}
				out[key] = path;
				continue;
			}
			if (key === "location") {
				const location = this.text(validator, field, value, 40, true);
				if (location && !["header", "footer", "both"].includes(location)) {
					validator.add(field, "INVALID_ENUM", "data.location must be header, footer or both");
				}
				out[key] = location;
				continue;
			}
			out[key] = this.text(validator, field, value, 1_000);
		}
		if (kind === "site-copy" && !out.copy) {
			validator.add("data.copy", "REQUIRED", "data.copy is required for site-copy items");
		}
		if (kind === "menu-item" && !out.href) {
			validator.add("data.href", "REQUIRED", "data.href is required for menu-item items");
		}
		if (kind === "seo" && !out.path) {
			validator.add("data.path", "REQUIRED", "data.path is required for seo items");
		}
		const min = out.budgetMinMillionVnd as number | undefined;
		const max = out.budgetMaxMillionVnd as number | undefined;
		if (min !== undefined && max !== undefined && min > max) {
			validator.add("data.budgetMaxMillionVnd", "INVALID_RANGE", "budget max must be at least budget min");
		}
		if (COMMERCE_CATEGORIES[kind] && !out.category) {
			validator.add("data.category", "REQUIRED", `data.category is required for ${kind} items`);
		}
		const price = out.priceVnd as number | undefined;
		const compareAt = out.compareAtPriceVnd as number | undefined;
		if (price !== undefined && compareAt !== undefined && compareAt < price) {
			validator.add("data.compareAtPriceVnd", "INVALID_RANGE", "compare-at price must be at least the selling price");
		}
		return out;
	}

	/**
	 * Allowlisted audit snapshots (AUD before/after): identity, status
	 * and money fields only. Free-text bodies, customer phone/address,
	 * submission messages/notes and media bytes never enter the trail;
	 * long content is represented by length + fingerprint so a change
	 * is still visible in the diff.
	 */
	private fingerprint(value: unknown): string {
		return createHash("sha256")
			.update(JSON.stringify(value) ?? "null")
			.digest("hex")
			.slice(0, 16);
	}

	private settingsSnapshot(
		settings: MerPlatformSettings,
	): Record<string, unknown> {
		return {
			siteKey: settings.draft.siteKey,
			domain: settings.draft.domain,
			siteName: settings.draft.siteName,
			publishedSiteKey: settings.published?.siteKey ?? null,
			publishedVersion: settings.publishedVersion,
			publishedAt: settings.publishedAt ?? null,
			hasPublished: settings.published !== undefined,
			draftFingerprint: this.fingerprint(settings.draft),
			publishedFingerprint: settings.published
				? this.fingerprint(settings.published)
				: null,
		};
	}

	private itemSnapshot(item: MerPlatformItem): Record<string, unknown> {
		return {
			kind: item.kind,
			slug: item.slug,
			locale: item.locale,
			title: item.title,
			status: item.status,
			sortOrder: item.sortOrder,
			version: item.version,
			publishedAt: item.publishedAt ?? null,
			summaryLength: item.summary.length,
			bodyLength: item.body.length,
			bodyFingerprint: this.fingerprint(item.body),
			dataKeys: Object.keys(item.data).sort(),
			dataFingerprint: this.fingerprint(item.data),
		};
	}

	private submissionSnapshot(
		submission: MerPlatformSubmission,
	): Record<string, unknown> {
		return {
			kind: submission.kind,
			pillar: submission.pillar ?? null,
			status: submission.status,
			channel: submission.channel,
			locale: submission.locale,
			sourcePath: submission.sourcePath,
			hasEmail: submission.email.length > 0,
			noteLength: submission.note.length,
			crmLeadId: submission.crmLeadId ?? null,
			classifiedListingId: submission.classifiedListingId ?? null,
		};
	}

	private mediaSnapshot(
		asset: MerPlatformMediaAsset,
	): Record<string, unknown> {
		return {
			filename: asset.filename,
			mime: asset.mime,
			sizeBytes: asset.size,
			altVi: asset.altVi,
			altEn: asset.altEn,
		};
	}

	private deliveryZoneSnapshot(
		zone: MerDeliveryZone,
	): Record<string, unknown> {
		return {
			code: zone.code,
			name: zone.name,
			areas: [...zone.areas],
			feeVnd: zone.feeVnd,
			minOrderVnd: zone.minOrderVnd,
			freeAboveVnd: zone.freeAboveVnd ?? null,
			active: zone.active,
			sortOrder: zone.sortOrder,
		};
	}

	private foodOrderSnapshot(
		order: MerFoodOrder,
	): Record<string, unknown> {
		return {
			code: order.code,
			status: order.status,
			lineCount: order.lines.length,
			subtotalVnd: order.subtotalVnd,
			deliveryZoneCode: order.deliveryZoneCode ?? null,
			feeStatus: order.feeStatus,
			deliveryFeeVnd: order.deliveryFeeVnd,
			totalVnd: order.totalVnd,
		};
	}

	private record(
		tenant: string,
		options: MerPlatformCallOptions,
		action: string,
		objectType: "settings" | "item" | "submission" | "media" | "food-order" | "delivery-zone",
		objectId: string,
		params: MerPlatformHistoryParams,
		snapshot?: {
			before?: Record<string, unknown>;
			after?: Record<string, unknown>;
			objectName?: string;
		},
	): void {
		if (options.emitSideEffects === false) return;
		const clean = sanitizeHistoryParams(params);
		this.store.appendHistory({
			id: randomUUID(),
			tenantId: tenant,
			action,
			objectType,
			objectId,
			params: clean,
			actorId: options.actorId,
			createdAt: Date.now(),
		});
		this.deps.audit?.append({
			tenantId: tenant,
			actorId: options.actorId ?? "system",
			action: `mer-platform.${action}`,
			module: "mer-platform",
			objectType: `mer-platform/${objectType}`,
			objectId,
			objectName: snapshot?.objectName,
			result: "allowed",
			correlationId: options.correlationId,
			before: snapshot?.before,
			// A delete snapshot carries before only: after stays absent
			// instead of falling back to the params summary.
			after: snapshot ? snapshot.after : { code: action, params: clean },
			metadata: { params: clean },
		});
	}
}

type SeedItem = MerPlatformItemInput & { seedStatus?: "draft" | "published" };

/**
 * Legacy shipped article covers (square/portrait posters with baked-in
 * headline text) by slug. seedDefaults repairs records still pointing
 * at these to the current wide, text-free cover; anything else is an
 * admin-chosen cover and stays untouched.
 */
const LEGACY_ARTICLE_COVERS: Record<string, readonly string[]> = {
	"chuoi-ban-le-mat-kiem-soat-kho-tien-cong-no": ["/images/mer-fanpage-kho-lech-that-thoat.svg"],
	"code-tay-theo-figma-khac-gi-wordpress": ["/images/mer-poster-backend.svg", "/images/mer-wide-poster-backend.svg"],
	"uoc-tinh-chi-phi-website-dung-cach": ["/images/mer-day13-noi-that-bao-gia.svg", "/images/mer-wide-day13-noi-that-bao-gia.svg"],
	"dat-lich-tu-van-truoc-khi-lam-website": ["/images/mer-fanpage-sot-inbox.svg"],
};

/**
 * Shipped-site seed items (vi + en): FAQ, pricing, menu, industry, SEO,
 * pages, articles and draft project scope templates. Idempotent by
 * kind + slug + locale; existing items are never overwritten.
 */
function seedItems(): SeedItem[] {
	const faq: [string, string, string, string, string][] = [
		["mer-platform-la-gi", "MER Platform là gì?", "MER Platform là nền tảng dựng mọi loại website cho khách trên cùng một lõi CORE: pack ngành, module chọn thêm và frontend riêng theo Figma, không xây lại admin cho từng dự án.", "What is MER Platform?", "MER Platform builds every kind of customer website on one CORE: industry packs, optional modules and a bespoke Figma frontend, without rebuilding the admin for each project."],
		["co-dung-wordpress", "MER có dùng WordPress không?", "Không. MER code tay 100% với Frontend và Backend riêng rõ ràng qua REST API, không WordPress.", "Does MER use WordPress?", "No. MER is 100% hand-coded with a clear Frontend/Backend split over a REST API, no WordPress."],
		["bao-tri-dai-han", "Sau khi ra mắt, MER có bảo trì dài hạn không?", "Có. Team hỗ trợ bảo trì dài hạn: theo dõi vận hành, sửa lỗi, sao lưu và bổ sung tính năng theo đợt.", "Is there long-term maintenance after launch?", "Yes. The team provides long-term maintenance: operations monitoring, fixes, backups and feature waves."],
		["quy-mo-nao", "MER phù hợp với quy mô nào?", "Từ website giới thiệu nhỏ đến ERP và nền tảng nhiều website: chọn gói theo quy mô, thêm module khi dự án lớn lên.", "What scale does MER fit?", "From a small brochure site to ERP and multi-site platforms: pick a package by scale and add modules as the project grows."],
	];
	const plans: [string, string, string, number, number, boolean, string[]][] = [
		["starter", "Starter", "Website giới thiệu / cửa hàng nhỏ, làm đúng ngay từ đầu", 3, 45, false, ["Frontend code tay theo Figma riêng, không WordPress", "Admin quản trị nội dung trên nền CORE của MER", "SEO chuẩn Google, kiểm tra tốc độ và mobile"]],
		["business", "Business", "Thương mại điện tử / chuỗi cửa hàng / vận hành thật", 30, 150, true, ["Mọi thứ của Starter, cộng nền bán hàng hoàn chỉnh", "Thanh toán cổng/ví/QR ngân hàng và đối soát", "CRM, khuyến mãi, kho, POS và bán đa kênh"]],
		["platform", "Platform", "Nền tảng nhiều website / ERP theo yêu cầu riêng", 180, 700, false, ["Module chọn theo nhu cầu trên lõi CORE", "API riêng, phân quyền sâu", "Đồng hành vận hành dài hạn"]],
	];
	const menu: [string, string, string, string][] = [
		["nen-tang", "Nền tảng", "Platform", "/#platform"],
		["giai-phap", "Giải pháp", "Solutions", "/giai-phap"],
		["du-an", "Dự án", "Projects", "/du-an"],
		["bang-gia", "Bảng giá", "Pricing", "/bang-gia"],
		["bai-viet", "Bài viết", "Articles", "/bai-viet"],
		["lien-he", "Liên hệ", "Contact", "/lien-he"],
		// The other two pillars, reachable from the same header/footer.
		["mer-tech", "MER Tech", "MER Tech", "/mer-tech"],
		["mer-market", "MER Market", "MER Market", "/mer-market"],
	];
	const items: SeedItem[] = [];
	faq.forEach(([slug, qVi, aVi, qEn, aEn], index) => {
		items.push({ kind: "faq", slug, locale: "vi", title: qVi, body: aVi, sortOrder: index + 1, data: { group: "home" } });
		items.push({ kind: "faq", slug, locale: "en", title: qEn, body: aEn, sortOrder: index + 1, data: { group: "home" } });
	});
	plans.forEach(([slug, name, tagline, min, max, popular, features], index) => {
		items.push({
			kind: "pricing-plan", slug, locale: "vi", title: name, summary: tagline, sortOrder: index + 1,
			data: { budgetMinMillionVnd: min, budgetMaxMillionVnd: max, popular, features, ctaHref: `/lien-he?goi=${name}` },
		});
		items.push({
			kind: "pricing-plan", slug, locale: "en", title: name, summary: tagline, sortOrder: index + 1,
			data: { budgetMinMillionVnd: min, budgetMaxMillionVnd: max, popular, features, ctaHref: `/lien-he?goi=${name}` },
		});
	});
	menu.forEach(([slug, vi, en, href], index) => {
		items.push({ kind: "menu-item", slug, locale: "vi", title: vi, sortOrder: index + 1, data: { href, location: "both" } });
		items.push({ kind: "menu-item", slug, locale: "en", title: en, sortOrder: index + 1, data: { href, location: "both" } });
	});
	// Per-industry hub pages (/giai-phap/[slug]): each industry keeps its
	// own layout variant, tool and side-article cluster, editable here.
	const industries: [string, string, string, string, string][] = [
		["ban-le-erp", "Bán lẻ & ERP", "Retail & ERP", "platform", "stock"],
		["thuong-mai-dien-tu", "Thương mại điện tử", "E-commerce", "catalog", "margin"],
		["tin-tuc-noi-dung", "Tin tức & Nội dung", "News & Content", "newsroom", "margin"],
		["bat-dong-san", "Bất động sản", "Real Estate", "listing", "loan-tax"],
		["dang-tin-rao-vat", "Đăng tin & Rao vặt", "Classifieds", "listing", "margin"],
		["my-pham-lam-dep", "Mỹ phẩm & Làm đẹp", "Cosmetics & Beauty", "lookbook", "booking"],
		["fnb-dich-vu", "F&B & Dịch vụ", "F&B & Services", "menu", "booking"],
		["nen-tang-tuy-bien", "Nền tảng tùy biến", "Custom Platform", "platform", "quote"],
		["thoi-trang", "Thời trang", "Fashion", "lookbook", "stock"],
		["tap-hoa-sieu-thi-mini", "Tạp hóa & Siêu thị mini", "Grocery & Mini Supermarket", "catalog", "stock"],
		["nha-thuoc", "Nhà thuốc", "Pharmacy", "care", "stock"],
		["dien-thoai-dien-may", "Điện thoại & Điện máy", "Phones & Electronics", "catalog", "margin"],
		["vat-lieu-xay-dung", "Vật liệu xây dựng", "Building Materials", "catalog", "quote"],
		["noi-that-gia-dung", "Nội thất & Gia dụng", "Furniture & Home", "lookbook", "quote"],
		["salon-spa", "Salon & Spa", "Salon & Spa", "booking", "booking"],
		["gara-o-to-xe-may", "Gara ô tô & xe máy", "Auto & Motorbike Garage", "booking", "booking"],
		["me-va-be", "Mẹ và bé", "Mother & Baby", "catalog", "stock"],
		["sach-van-phong-pham", "Sách & Văn phòng phẩm", "Books & Stationery", "catalog", "margin"],
	];
	industries.forEach(([slug, vi, en, variant, tool], index) => {
		items.push({ kind: "industry", slug, locale: "vi", title: vi, summary: `Trang giải pháp ngành ${vi}: bố cục, công cụ và bài bên lề riêng cho khách ngành này.`, sortOrder: index + 1, data: { variant, tool } });
		items.push({ kind: "industry", slug, locale: "en", title: en, summary: `${en} solution page: its own layout, tool and side-article cluster for this industry's customers.`, sortOrder: index + 1, data: { variant, tool } });
	});
	const defaults = defaultMerPlatformSettings();
	items.push(
		{ kind: "seo", slug: "home", locale: "vi", title: defaults.seo.titleVi, summary: defaults.seo.descriptionVi, data: { path: "/", ogImageUrl: defaults.seo.ogImageUrl, canonicalUrl: "https://mercms.com/" } },
		{ kind: "seo", slug: "home", locale: "en", title: defaults.seo.titleEn, summary: defaults.seo.descriptionEn, data: { path: "/", ogImageUrl: defaults.seo.ogImageUrl, canonicalUrl: "https://mercms.com/" } },
		{ kind: "page", slug: "home", locale: "vi", title: defaults.home.heroTitleVi, summary: defaults.home.heroLeadVi, body: defaults.home.heroLeadVi, data: { ctaLabel: defaults.home.ctaLabelVi, ctaHref: defaults.home.ctaHref } },
		{ kind: "page", slug: "home", locale: "en", title: defaults.home.heroTitleEn, summary: defaults.home.heroLeadEn, body: defaults.home.heroLeadEn, data: { ctaLabel: defaults.home.ctaLabelEn, ctaHref: defaults.home.ctaHref } },
	);
	// Flex pricing tool (/bang-gia + /uoc-tinh-chi-phi): the shipped
	// default config, published so the public tool reads from the
	// database and an admin can edit it. The config itself is
	// bilingual (Localized fields), so vi + en carry the same data.
	// Existing items (admin-edited or re-published) are never
	// overwritten — seedDefaults skips by kind + slug + locale.
	items.push(
		{ kind: "price-tool", slug: "flex-pricing", locale: "vi", title: "Cấu hình công cụ ước tính chi phí", summary: "Ngân sách, loại dự án, tính năng, chi phí vận hành và mốc thanh toán cho trang bảng giá.", sortOrder: 1, data: PRICE_TOOL_DEFAULT_DATA },
		{ kind: "price-tool", slug: "flex-pricing", locale: "en", title: "Flex pricing tool configuration", summary: "Budget bounds, project types, features, running costs and payment stages for the pricing page.", sortOrder: 1, data: PRICE_TOOL_DEFAULT_DATA },
	);
	// Landing site copy: the shipped landing dictionary (vi + en),
	// published so the public landing reads from the database and an
	// admin can edit every string. Module/route counts stay
	// {{moduleCount}}/{{routeCount}} tokens resolved at render time.
	// Existing items are never overwritten (skip by kind+slug+locale).
	items.push(
		{ kind: "site-copy", slug: "landing", locale: "vi", title: "Nội dung trang chủ (landing)", summary: "Toàn bộ chữ trang chủ tiếng Việt, sửa trong admin; số module/route tự suy khi hiển thị.", sortOrder: 1, data: SITE_COPY_LANDING_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "landing", locale: "en", title: "Landing page copy", summary: "All English landing strings, editable in admin; module/route counts resolve at render time.", sortOrder: 1, data: SITE_COPY_LANDING_DEFAULT_DATA.en },
	);
	// Remaining shipped site copy (Muse 010 wave 2): content.ts
	// categories/examples/article categories, the full article
	// library, value-content.ts and pillars-data.ts taxonomy text —
	// one site-copy slug per area, vi + en, text leaves only
	// (slug/icon/href/image/date stay in code). Same rules: counts
	// are tokens, existing items are never overwritten.
	items.push(
		{ kind: "site-copy", slug: "content", locale: "vi", title: "Nội dung giải pháp & ví dụ", summary: "Chữ danh mục giải pháp, ví dụ blueprint và danh mục bài viết tiếng Việt, sửa trong admin.", sortOrder: 2, data: SITE_COPY_CONTENT_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "content", locale: "en", title: "Solutions & examples copy", summary: "English solution categories, blueprint examples and article categories, editable in admin.", sortOrder: 2, data: SITE_COPY_CONTENT_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "articles", locale: "vi", title: "Thư viện bài viết", summary: "Toàn bộ chữ thư viện bài viết tiếng Việt (tiêu đề, tóm tắt, nội dung, FAQ), sửa trong admin; slug/ngày/ảnh giữ trong code.", sortOrder: 3, data: SITE_COPY_ARTICLES_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "articles", locale: "en", title: "Article library copy", summary: "All English article library text (titles, excerpts, blocks, FAQ), editable in admin; slugs/dates/images stay in code.", sortOrder: 3, data: SITE_COPY_ARTICLES_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "value", locale: "vi", title: "Nội dung trang giá trị", summary: "Toàn bộ chữ trang Vì sao đáng tiền tiếng Việt, sửa trong admin; số module/route tự suy khi hiển thị.", sortOrder: 4, data: SITE_COPY_VALUE_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "value", locale: "en", title: "Value page copy", summary: "All English value-page strings, editable in admin; module/route counts resolve at render time.", sortOrder: 4, data: SITE_COPY_VALUE_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "pillars", locale: "vi", title: "Nội dung MER Tech & MER Market", summary: "Chữ danh mục, nhãn trạng thái và điều hướng MER Tech/MER Market tiếng Việt, sửa trong admin.", sortOrder: 5, data: SITE_COPY_PILLARS_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "pillars", locale: "en", title: "MER Tech & MER Market copy", summary: "English MER Tech/MER Market category, label and navigation text, editable in admin.", sortOrder: 5, data: SITE_COPY_PILLARS_DEFAULT_DATA.en },
	);
	// Page copy wave 3 (Muse 010 việc 007): industry hubs,
	// guides, policies, pricing page, projects page and the
	// module-article group templates — same site-copy contract.
	// Pain articles already ride the "articles" slug (their text is
	// shared into ARTICLES) and pain categories the "content" slug;
	// module-article bodies are generated from product data in code,
	// only the editorial group templates live here. Existing
	// pricing-plan/faq/project kinds carry home-page content and are
	// not duplicated.
	items.push(
		{ kind: "site-copy", slug: "industry", locale: "vi", title: "Nội dung trang ngành", summary: "Chữ trang giải pháp theo ngành tiếng Việt, sửa trong admin; slug/variant/tool giữ trong code.", sortOrder: 6, data: SITE_COPY_INDUSTRY_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "industry", locale: "en", title: "Industry hub copy", summary: "English industry solution hub text, editable in admin; slugs/variants/tools stay in code.", sortOrder: 6, data: SITE_COPY_INDUSTRY_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "guides", locale: "vi", title: "Hướng dẫn sử dụng", summary: "Chữ danh mục và bài hướng dẫn tiếng Việt, sửa trong admin.", sortOrder: 7, data: SITE_COPY_GUIDES_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "guides", locale: "en", title: "User guides copy", summary: "English guide category and article text, editable in admin.", sortOrder: 7, data: SITE_COPY_GUIDES_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "policies", locale: "vi", title: "Chính sách & bảo hành", summary: "Chữ trang chính sách tiếng Việt, sửa trong admin; ngày cập nhật giữ trong code.", sortOrder: 8, data: SITE_COPY_POLICIES_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "policies", locale: "en", title: "Policies copy", summary: "English policy page text, editable in admin; update dates stay in code.", sortOrder: 8, data: SITE_COPY_POLICIES_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "pricing", locale: "vi", title: "Nội dung trang bảng giá", summary: "Chữ gói giá, so sánh, FAQ và phân khúc tiếng Việt, sửa trong admin; số tiền giữ trong code.", sortOrder: 9, data: SITE_COPY_PRICING_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "pricing", locale: "en", title: "Pricing page copy", summary: "English pricing package, comparison, FAQ and segment text, editable in admin; amounts stay in code.", sortOrder: 9, data: SITE_COPY_PRICING_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "projects", locale: "vi", title: "Nội dung trang dự án", summary: "Chữ dự án đã bàn giao tiếng Việt, sửa trong admin; link/năm/công nghệ giữ trong code.", sortOrder: 10, data: SITE_COPY_PROJECTS_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "projects", locale: "en", title: "Projects page copy", summary: "English delivered-project text, editable in admin; links/years/tech stay in code.", sortOrder: 10, data: SITE_COPY_PROJECTS_DEFAULT_DATA.en },
		{ kind: "site-copy", slug: "module-articles", locale: "vi", title: "Mẫu bài viết module", summary: "Đoạn mẫu theo nhóm module tiếng Việt, sửa trong admin; bài viết sinh từ dữ liệu module thật.", sortOrder: 11, data: SITE_COPY_MODULE_ARTICLES_DEFAULT_DATA.vi },
		{ kind: "site-copy", slug: "module-articles", locale: "en", title: "Module article templates", summary: "English per-group module article templates, editable in admin; articles generate from real module data.", sortOrder: 11, data: SITE_COPY_MODULE_ARTICLES_DEFAULT_DATA.en },
	);
	// Articles (vi + en): real, benefit-first explainers an admin can
	// edit; each carries a category, tags and a shipped cover image.
	const articles: [string, string, string, string, string, string, string, string][] = [
		[
			"chuoi-ban-le-mat-kiem-soat-kho-tien-cong-no",
			"Chuỗi 3–10 điểm bán: vì sao kho, tiền và công nợ cứ lệch nhau?",
			"Khi mỗi chi nhánh một file Excel, chủ chuỗi chỉ biết lỗ sau khi chốt sổ cuối tháng. Bài này chỉ rõ điểm gãy và cách gom về một hệ thống.",
			"Vấn đề không nằm ở nhân viên. Khi tồn kho, tiền mặt và công nợ khách nằm ở ba nơi khác nhau, không ai đối chiếu nổi theo ngày: hàng chuyển chi nhánh không ghi phiếu, bán chịu ghi sổ tay, tiền thu về không khớp doanh thu. Cách sửa bền là một hệ thống duy nhất cho mọi điểm bán: nhập/xuất/chuyển kho có phiếu, bán hàng trừ kho ngay, công nợ theo từng khách và từng hóa đơn, cuối ngày đối soát tiền theo ca. MER dựng đúng luồng đó trên lõi CORE, bắt đầu bằng một chi nhánh pilot đo được hoàn vốn rồi mới mở rộng toàn chuỗi.",
			"Retail chains of 3–10 outlets: why stock, cash and debt never agree",
			"When every branch keeps its own spreadsheet, the owner only sees the loss at month-end. Here is where it breaks and how to bring it into one system.",
			"The problem is not the staff. When stock, cash and customer debt live in three places, nobody can reconcile daily: inter-branch transfers go unrecorded, credit sales sit in notebooks, cash collected never matches revenue. The durable fix is one system for every outlet: documented stock in/out/transfer, sales that deduct stock immediately, debt tracked per customer and invoice, and end-of-day cash reconciliation per shift. MER builds exactly that flow on its CORE, starting with one measurable pilot branch before rolling out chain-wide.",
			"/images/mer-wide-pain-warehouse-loss.svg",
		],
		[
			"code-tay-theo-figma-khac-gi-wordpress",
			"Code tay theo Figma khác gì làm website bằng WordPress?",
			"Frontend và Backend riêng rõ ràng, admin xây theo nghiệp vụ thật — khác hẳn việc lắp theme và plugin rồi vá dần theo thời gian.",
			"WordPress nhanh ở tuần đầu, chậm dần ở năm thứ hai: plugin chồng plugin, cập nhật sợ vỡ, tốc độ tụt và bảo mật phụ thuộc bên thứ ba. MER đi đường ngược lại: Frontend code tay đúng bản Figma đã chốt, Backend riêng qua REST API, admin chỉ có chức năng nghiệp vụ của chính doanh nghiệp. Đổi giao diện không đụng dữ liệu, thêm module không xây lại hệ thống, và team dev chịu trách nhiệm bảo trì dài hạn thay vì để khách tự xoay với plugin.",
			"Hand-coded from Figma vs a WordPress website: what actually differs?",
			"A clear Frontend/Backend split and an admin built around your real operations — not a theme plus plugins patched over time.",
			"WordPress is fast in week one and slower by year two: plugins on plugins, updates you fear, fading speed and security that depends on third parties. MER takes the opposite path: a Frontend hand-coded to the approved Figma, a separate Backend over a REST API, and an admin containing only your business functions. Redesigns never touch data, new modules never rebuild the system, and the dev team owns long-term maintenance instead of leaving you alone with plugins.",
			"/images/mer-wide-img-figma-code.svg",
		],
		[
			"uoc-tinh-chi-phi-website-dung-cach",
			"Ước tính chi phí website đúng cách: đừng hỏi giá trước, hãy hỏi phạm vi",
			"Cùng một câu 'làm website bán hàng' có thể chênh nhau mười lần. Đây là các yếu tố thật sự quyết định ngân sách.",
			"Giá website không nằm ở số trang. Nó nằm ở nghiệp vụ phía sau: có bán hàng và thanh toán trực tuyến không, kho mấy điểm, khuyến mãi và công nợ phức tạp tới đâu, cần tích hợp vận chuyển hay kế toán không, dữ liệu cũ phải chuyển sang bao nhiêu. MER báo giá theo phạm vi đã chốt: gói theo quy mô, module chọn thêm, cắt giảm được phần chưa cần — khách biết mình trả tiền cho điều gì và vì sao, thay vì một con số cố định ép mọi nhu cầu vào một khuôn.",
			"Estimating a website budget properly: ask scope before price",
			"The same words 'build me a shop website' can differ tenfold. These are the factors that truly decide the budget.",
			"A website's price is not its page count. It is the operations behind it: online sales and payments or not, how many stock locations, how complex promotions and debt are, shipping or accounting integrations, and how much legacy data must migrate. MER quotes against an agreed scope: a package by scale, optional modules, and room to trim what you do not need yet — so you know what you pay for and why, instead of one fixed number forcing every need into one mould.",
			"/images/mer-wide-hq-estimator.svg",
		],
		[
			"dat-lich-tu-van-truoc-khi-lam-website",
			"Trước khi làm website, một buổi tư vấn 15 phút nên chốt những gì?",
			"Một luồng vàng demo đúng nghiệp vụ của bạn đáng giá hơn mười trang giới thiệu tính năng.",
			"Buổi tư vấn hiệu quả không đọc danh sách tính năng. Nó đi một luồng vàng duy nhất của chính doanh nghiệp bạn — ví dụ nhập hàng, bán tại quầy, trừ kho, ghi công nợ, đối soát cuối ngày — để bạn thấy hệ thống xử lý việc thật của mình ra sao. Từ đó chốt ba điều: phạm vi đợt một, chi nhánh hoặc bộ phận pilot, và tiêu chí đo hoàn vốn. MER hẹn tư vấn theo đúng cách đó, có cả quản lý chi nhánh và kế toán cùng xem để quyết định không phải đoán.",
			"Before building a website: what a 15-minute consultation should settle",
			"One golden-flow demo of your own operation is worth more than ten feature pages.",
			"A useful consultation does not recite feature lists. It walks one golden flow from your own business — goods in, sell at the counter, deduct stock, record debt, reconcile at day end — so you see the system handle your real work. From there it settles three things: phase-one scope, the pilot branch or department, and how payback will be measured. MER runs consultations exactly that way, with branch managers and accounting in the room so the decision is not a guess.",
			"/images/mer-wide-pain-saigon-consult.svg",
		],
	];
	articles.forEach(
		([slug, titleVi, summaryVi, bodyVi, titleEn, summaryEn, bodyEn, cover], index) => {
			items.push({
				kind: "article", slug, locale: "vi", title: titleVi, summary: summaryVi,
				body: bodyVi, sortOrder: index + 1,
				data: { category: "Kinh nghiệm vận hành", categorySlug: "van-hanh", coverImageUrl: cover, authorLabel: "MER Team", tags: ["MER Platform", "vận hành", "website"] },
			});
			items.push({
				kind: "article", slug, locale: "en", title: titleEn, summary: summaryEn,
				body: bodyEn, sortOrder: index + 1,
				data: { category: "Operations notes", categorySlug: "van-hanh", coverImageUrl: cover, authorLabel: "MER Team", tags: ["MER Platform", "operations", "website"] },
			});
		},
	);
	// Project scope templates, seeded as DRAFTS: honest placeholders an
	// admin replaces with real delivered projects before publishing —
	// never invented client claims on the public site.
	const projectTemplates: [string, string, string, string, string][] = [
		["mau-pham-vi-chuoi-ban-le", "Mẫu phạm vi: chuỗi bán lẻ nhiều điểm bán", "POS, kho theo chi nhánh, công nợ và đối soát tiền theo ca trên một hệ thống.", "Scope template: multi-outlet retail chain", "POS, per-branch stock, customer debt and per-shift cash reconciliation in one system."],
		["mau-pham-vi-thuong-mai-dien-tu", "Mẫu phạm vi: thương mại điện tử", "Catalog, thanh toán cổng/ví/QR, khuyến mãi và bán đa kênh chung một kho.", "Scope template: e-commerce", "Catalog, gateway/wallet/QR payments, promotions and multi-channel selling on shared stock."],
		["mau-pham-vi-website-doanh-nghiep", "Mẫu phạm vi: website doanh nghiệp", "Frontend code tay theo Figma, admin nội dung, SEO và form đặt lịch/ước tính chi phí.", "Scope template: company website", "Figma hand-coded frontend, content admin, SEO and booking/estimate forms."],
		["mau-pham-vi-nen-tang-nhieu-website", "Mẫu phạm vi: nền tảng nhiều website", "Một lõi CORE, nhiều website/pack ngành, module chọn thêm không xây lại admin.", "Scope template: multi-site platform", "One CORE, many sites/industry packs, optional modules without rebuilding the admin."],
	];
	projectTemplates.forEach(([slug, titleVi, summaryVi, titleEn, summaryEn], index) => {
		items.push({
			kind: "project", slug, locale: "vi", title: titleVi, summary: summaryVi,
			body: "Bản mẫu phạm vi để admin thay bằng dự án thật đã bàn giao (khách hàng, ngành, năm, liên kết) rồi mới xuất bản.",
			sortOrder: index + 1, seedStatus: "draft",
			data: { clientLabel: "Mẫu — chưa phải dự án thật", coverImageUrl: "/images/mer-admin-dashboard.svg" },
		});
		items.push({
			kind: "project", slug, locale: "en", title: titleEn, summary: summaryEn,
			body: "Scope template for an admin to replace with a real delivered project (client, industry, year, link) before publishing.",
			sortOrder: index + 1, seedStatus: "draft",
			data: { clientLabel: "Template — not a real project yet", coverImageUrl: "/images/mer-admin-dashboard.svg" },
		});
	});
	// Extra FAQ: timeline + how booking/estimate enquiries are handled.
	items.push(
		{ kind: "faq", slug: "thoi-gian-trien-khai", locale: "vi", title: "Triển khai một website/ERP trên MER mất bao lâu?", body: "Tùy phạm vi đã chốt: website giới thiệu tính bằng tuần, bán hàng/ERP theo đợt với một chi nhánh pilot trước. Buổi tư vấn sẽ chốt mốc thời gian và tiêu chí nghiệm thu từng đợt.", sortOrder: 5, data: { group: "home" } },
		{ kind: "faq", slug: "thoi-gian-trien-khai", locale: "en", title: "How long does a MER website/ERP rollout take?", body: "It depends on the agreed scope: brochure sites in weeks, commerce/ERP in waves starting with one pilot branch. The consultation fixes milestones and acceptance criteria per wave.", sortOrder: 5, data: { group: "home" } },
		{ kind: "faq", slug: "dat-lich-va-uoc-tinh", locale: "vi", title: "Đặt lịch tư vấn hoặc gửi yêu cầu ước tính chi phí thế nào?", body: "Điền form đặt lịch/liên hệ/ước tính trên website hoặc nhắn Zalo/Messenger. Yêu cầu vào hộp thư quản trị của MER, team phản hồi theo số điện thoại bạn để lại.", sortOrder: 6, data: { group: "home" } },
		{ kind: "faq", slug: "dat-lich-va-uoc-tinh", locale: "en", title: "How do I book a consultation or request an estimate?", body: "Use the booking/contact/estimate form on the website, or message via Zalo/Messenger. Requests land in MER's admin inbox and the team replies on the phone number you leave.", sortOrder: 6, data: { group: "home" } },
	);
	// Per-page SEO for the main public routes (vi + en).
	const seoPages: [string, string, string, string, string, string][] = [
		["giai-phap", "/giai-phap", "Giải pháp theo ngành — MER Platform", "Trang giải pháp riêng cho từng ngành: bố cục, công cụ và nội dung đúng thói quen khách ngành đó.", "Industry solutions — MER Platform", "A dedicated solution page per industry: layout, tools and content shaped to that industry's customers."],
		["du-an", "/du-an", "Dự án đã bàn giao — MER Platform", "Các dự án website/nền tảng team MER đã làm, code tay theo Figma, không WordPress.", "Delivered projects — MER Platform", "Websites and platforms the MER team has shipped, hand-coded from Figma, no WordPress."],
		["bang-gia", "/bang-gia", "Bảng giá linh hoạt theo nhu cầu — MER Platform", "Giá theo quy mô và module chọn thêm: thêm hoặc cắt phần chưa cần, không ép một gói cố định.", "Flexible pricing by need — MER Platform", "Pricing by scale and optional modules: add or trim what you do not need, no fixed package forced on you."],
		["bai-viet", "/bai-viet", "Bài viết vận hành & website — MER Platform", "Kinh nghiệm vận hành chuỗi, kho-tiền-công nợ và cách làm website đáng tiền.", "Operations & website articles — MER Platform", "Notes on running chains, stock-cash-debt control and building websites worth their price."],
		["lien-he", "/lien-he", "Liên hệ & đặt lịch tư vấn — MER Platform", "Đặt lịch tư vấn, gửi yêu cầu ước tính chi phí hoặc nhắn Zalo/Messenger cho team MER.", "Contact & book a consultation — MER Platform", "Book a consultation, request a cost estimate, or message the MER team on Zalo/Messenger."],
		["dat-lich-tu-van", "/dat-lich-tu-van", "Đặt lịch tư vấn 15 phút — MER Platform", "Một luồng vàng demo đúng nghiệp vụ của bạn, chốt phạm vi pilot và tiêu chí hoàn vốn.", "Book a 15-minute consultation — MER Platform", "One golden-flow demo of your operation, settling pilot scope and payback criteria."],
		// The MER Tech and MER Market pillars. Only their SEO shells are
		// seeded — products, dishes and listings are real admin records.
		["mer-tech", "/mer-tech", "MER Tech — Linh kiện, laptop, PC, điện thoại", "Linh kiện, laptop, PC, máy bàn, điện thoại và máy tính bảng: giá rõ ràng, tình trạng hàng minh bạch, bảo hành cụ thể từng sản phẩm.", "MER Tech — Components, laptops, PCs, phones", "Components, laptops, PCs, desktops, phones and tablets: clear prices, transparent stock status and per-product warranty."],
		["mer-market", "/mer-market", "MER Market — Ăn vặt và rao vặt", "Chợ online của MER: đồ ăn, ăn vặt, hải sản và tin đăng mua bán theo khu vực.", "MER Market — Snacks and classifieds", "MER's online market: food, snacks, seafood and local buy-and-sell listings."],
		["mer-market-an-vat", "/mer-market/an-vat", "MER Ăn Vặt — Đồ ăn, ăn vặt, hải sản", "Đồ ăn, ăn vặt, hải sản, đặc sản và đồ uống: giá và đơn vị bán rõ ràng, đặt hàng nhanh qua form hoặc Zalo.", "MER Ăn Vặt — Food, snacks, seafood", "Food, snacks, seafood, specialties and drinks: clear prices and units, quick ordering by form or Zalo."],
		["mer-market-rao-vat", "/mer-market/rao-vat", "MER Rao Vặt — Đăng tin mua bán", "Đăng tin và tìm mua điện tử, xe cộ, nhà đất, đồ gia dụng, thời trang, việc làm và dịch vụ theo khu vực.", "MER Rao Vặt — Classified listings", "Post and browse electronics, vehicles, property, home goods, fashion, jobs and services by area."],
	];
	seoPages.forEach(([slug, path, titleVi, descVi, titleEn, descEn]) => {
		items.push({ kind: "seo", slug, locale: "vi", title: titleVi, summary: descVi, data: { path, ogImageUrl: defaults.seo.ogImageUrl, canonicalUrl: `https://mercms.com${path}` } });
		items.push({ kind: "seo", slug, locale: "en", title: titleEn, summary: descEn, data: { path, ogImageUrl: defaults.seo.ogImageUrl, canonicalUrl: `https://mercms.com${path}` } });
	});
	return items;
}
