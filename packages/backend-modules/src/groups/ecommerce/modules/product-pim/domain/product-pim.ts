/**
 * Product information management domain model (PIM).
 *
 * The catalog owns the sellable fact of a product (SKU, name, status);
 * PIM owns everything a customer reads about it: the short and long
 * descriptions, the structured attributes of its category's attribute
 * set, and the media references the storefront renders. Keeping the two
 * apart is what lets merchandisers enrich content without touching the
 * transactional master record.
 *
 * Content is governed, not just stored: a profile carries a
 * completeness score (what fraction of the sellable story is filled
 * in), moves draft -> in-review -> approved / rejected, and only an
 * approved profile may be published by product-seo — approval emits
 * `pim.product-approved`, the hand-off event of the pipeline.
 *
 * Note on scope: variant pricing and attribute-driven variants in the
 * catalog master are GAP-01 and belong to the later gap-fix batch; PIM
 * references the catalog product id exactly as the catalog exposes it
 * today.
 */

export type AttributeValueType = "text" | "number" | "boolean" | "select";

export interface AttributeDefinition {
	key: string;
	label: string;
	type: AttributeValueType;
	required: boolean;
	/** Allowed values when type is "select". */
	options?: string[];
}

export interface AttributeSet {
	id: string;
	tenantId: string;
	name: string;
	/** Catalog category this set describes, when scoped. */
	category?: string;
	attributes: AttributeDefinition[];
	createdAt: number;
	updatedAt: number;
}

export type MediaKind = "image" | "video" | "document";

export interface MediaReference {
	kind: MediaKind;
	/** External URL of the asset; PIM stores references, not binaries. */
	url: string;
	alt?: string;
}

export type ProfileStatus = "draft" | "in-review" | "approved" | "rejected";

export interface ProductProfile {
	id: string;
	tenantId: string;
	/** Catalog product this profile enriches. */
	productId: string;
	attributeSetId?: string;
	shortDescription?: string;
	longDescription?: string;
	/** Attribute values keyed by the attribute set's definition keys. */
	attributes: Record<string, unknown>;
	media: MediaReference[];
	status: ProfileStatus;
	/** 0..100, recomputed on every write. */
	completeness: number;
	/**
	 * PIM-03: content version of the master profile — 1 at creation,
	 * incremented on every content or status change; each increment
	 * leaves a ProfileVersion entry in the history.
	 */
	version: number;
	rejectionReason?: string;
	approvedBy?: string;
	approvedAt?: number;
	createdAt: number;
	updatedAt: number;
}

/**
 * PIM-03: the per-channel layer of a product profile. A channel
 * profile overrides only the fields it sets — title, descriptions,
 * attributes and media layer over the master profile, which stays
 * the fallback for everything the channel does not override. This is
 * what lets one product read differently on a marketplace than on
 * the own storefront without forking the master record.
 */
export interface ChannelProfile {
	id: string;
	tenantId: string;
	/** Master profile this layer belongs to. */
	profileId: string;
	/** Catalog product (denormalized from the master for lookups). */
	productId: string;
	channel: string;
	/** Channel-facing title; the master profile carries none. */
	title?: string;
	shortDescription?: string;
	longDescription?: string;
	/** Attribute overrides, merged over the master profile's values. */
	attributes: Record<string, unknown>;
	/** Media override; when set (even empty) it replaces the master's. */
	media?: MediaReference[];
	/** Content version of this channel layer (see ProductProfile). */
	version: number;
	createdAt: number;
	updatedAt: number;
}

/**
 * PIM-03: one entry of a profile's version history. Every content
 * change — master or channel layer — and every workflow transition
 * appends an entry with the author and a human-readable diff
 * summary, so "what changed, who changed it" is answerable per
 * field instead of guessed from timestamps.
 */
export interface ProfileVersion {
	id: string;
	tenantId: string;
	profileId: string;
	/** "master" for the master profile, otherwise the channel code. */
	scope: string;
	/** The version number this entry created. */
	version: number;
	authorId?: string;
	/** Changed fields, e.g. "shortDescription", "status: draft → in-review". */
	diffSummary: string[];
	createdAt: number;
}

/**
 * PIM-03: the SKU a product is known by on one channel. The pair
 * (channel, channelSku) is unique per tenant — two products can
 * never claim the same channel SKU — and (productId, channel) is
 * unique too: a product has exactly one identity per channel.
 */
export interface ChannelSkuMapping {
	id: string;
	tenantId: string;
	productId: string;
	channel: string;
	channelSku: string;
	/** The id the channel assigned back, when it differs. */
	externalSku?: string;
	createdAt: number;
	updatedAt: number;
}

// ── PIM-04: price lists with branch, schedule and priority ─────────

/** The scope a price list applies to; an unset dimension is a wildcard. */
export interface PriceScope {
	channel?: string;
	branchId?: string;
	segmentId?: string;
}

export interface PriceListEntry {
	sku: string;
	unitPrice: number;
	compareAtPrice?: number;
}

export type PriceListStatus = "scheduled" | "active" | "expired";

/**
 * PIM-04: a governed price list. Entries price SKUs for one scope
 * (channel × branch × customer segment, each dimension optional)
 * inside an optional effective window, at an explicit priority.
 * Two lists of the same scope and priority whose windows overlap
 * over a shared SKU are a conflict and are refused at write time —
 * the resolution rule (highest priority, then most specific scope,
 * then latest start) must never have to break a genuine tie.
 */
export interface PriceList {
	id: string;
	tenantId: string;
	name: string;
	scope: PriceScope;
	priority: number;
	effectiveFrom?: number;
	effectiveTo?: number;
	entries: PriceListEntry[];
	createdAt: number;
	updatedAt: number;
}

/** The outcome of resolving one SKU at one moment in one scope. */
export interface PriceResolution {
	sku: string;
	unitPrice: number;
	compareAtPrice?: number;
	/** The list that won, and why (its priority and scope). */
	priceListId: string;
	priceListName: string;
	priority: number;
	scope: PriceScope;
	resolvedAt: number;
}

// ── PIM-05: channel rule sets and bulk publishing ──────────────────

/** Fields a channel rule set may require before publishing. */
export const PUBLISHABLE_FIELDS = [
	"title",
	"shortDescription",
	"longDescription",
	"media",
	"channelSku",
	"price",
] as const;

export type PublishableField = (typeof PUBLISHABLE_FIELDS)[number];

/**
 * PIM-05.1: the per-channel publication gate — which fields must be
 * present on the effective (master + channel layer) profile, how
 * many media references are required, and which attribute keys must
 * be filled. Versioned with the channel profile data it gates.
 */
export interface ChannelRuleSet {
	id: string;
	tenantId: string;
	channel: string;
	requiredFields: PublishableField[];
	/** Minimum media references when "media" is required. */
	minMedia: number;
	requiredAttributes: string[];
	createdAt: number;
	updatedAt: number;
}

/** One field-level problem (or warning) of one publish item. */
export interface PublishFieldIssue {
	field: string;
	code: string;
	message: string;
	/** Locale key (mer.system.pimPublish.*) for `message`; the raw
	 *  field/channel/status travel as messageFieldKey /
	 *  messageChannelKey / messageStatusKey for client translation. */
	messageKey?: string;
	messageParams?: Record<string, string | number>;
	messageFieldKey?: string;
	messageChannelKey?: string;
	messageStatusKey?: string;
}

export type PublishItemStatus = "pending" | "published" | "failed";

/**
 * One SKU × channel line of a publish batch, with its validation
 * outcome and its publication record: the run that published it
 * (the "mã lần xuất" of PIM-05-T2), the id the channel assigned,
 * and how many publish attempts it took. A published item is never
 * re-sent by a later run — re-sends touch failed items only.
 */
export interface PublishItem {
	productId: string;
	sku: string;
	channel: string;
	status: PublishItemStatus;
	errors: PublishFieldIssue[];
	warnings: PublishFieldIssue[];
	/** Id the channel assigned to this product (adapter-assigned). */
	externalId?: string;
	/** The run that last attempted this item. */
	runId?: string;
	attempts: number;
	publishedAt?: number;
	/** Channel profile version that was (or would be) published. */
	profileVersion?: number;
}

/** One publish or re-send pass over a batch. */
export interface PublishRun {
	id: string;
	kind: "publish" | "resend";
	/** Item keys (`productId::channel`) the run attempted. */
	itemKeys: string[];
	publishedCount: number;
	failedCount: number;
	/** Items already published and therefore left untouched. */
	skippedCount: number;
	actorId?: string;
	createdAt: number;
}

export type PublishBatchStatus =
	"previewed" | "partially-published" | "published";

/**
 * PIM-05: a bulk channel publication. Created with its items
 * already validated (the preview is stored on the items), then
 * published run by run: valid items go out, invalid or failed
 * items stay behind with field-level errors, and a re-send retries
 * exactly those after their data is fixed.
 */
export interface PublishBatch {
	id: string;
	tenantId: string;
	/** Human-facing batch number, e.g. PUB-0001. */
	number: string;
	status: PublishBatchStatus;
	items: PublishItem[];
	runs: PublishRun[];
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** The payload handed to a channel adapter for one item. */
export interface ChannelPublishInput {
	tenantId: string;
	channel: string;
	sku: string;
	channelSku?: string;
	title?: string;
	shortDescription?: string;
	longDescription?: string;
	attributes: Record<string, unknown>;
	media: MediaReference[];
	unitPrice?: number;
}

/**
 * The channel adapter seam: publishing talks to marketplaces and
 * storefronts through this port. The deterministic mock is the
 * default; a real channel integration replaces it at the
 * composition root without touching the publish flow.
 */
export interface ChannelPublisher {
	publish(input: ChannelPublishInput): { externalId: string };
}

/**
 * Completeness scoring, in quarters so the number is explainable at a
 * glance: a short description, a long description, at least one media
 * reference, and every required attribute of the set filled in are
 * worth 25 points each. A profile without an attribute set earns the
 * attribute quarter by carrying at least one attribute value.
 */
export function computeCompleteness(input: {
	shortDescription?: string;
	longDescription?: string;
	media: MediaReference[];
	attributes: Record<string, unknown>;
	requiredKeys: string[];
}): number {
	let score = 0;
	if (input.shortDescription && input.shortDescription.trim().length > 0)
		score += 25;
	if (input.longDescription && input.longDescription.trim().length > 0)
		score += 25;
	if (input.media.length > 0) score += 25;
	if (input.requiredKeys.length === 0) {
		if (Object.keys(input.attributes).length > 0) score += 25;
	} else if (
		input.requiredKeys.every(
			(key) =>
				input.attributes[key] !== undefined &&
				input.attributes[key] !== null &&
				input.attributes[key] !== "",
		)
	) {
		score += 25;
	}
	return score;
}

// ── PIM-UP26: generated channel content, data quality, variants ────

/** PIM-UP26: one channel's content composed from the master profile. */
export interface GeneratedChannelContent {
	channel: string;
	title: string;
	shortDescription: string;
	longDescription: string;
	/** Master-profile fields the composition actually drew on. */
	sourceFields: string[];
	/** Fields written onto the channel layer by this call. */
	appliedFields: string[];
	/** Fields kept from the existing channel layer (no overwrite). */
	skippedFields: string[];
	warnings: string[];
	channelProfile: ChannelProfile;
}

export interface DataQualityCheck {
	key: string;
	label: string;
	/** Points this check can earn; all weights sum to 100. */
	weight: number;
	earned: number;
	status: "pass" | "warn" | "fail";
	message: string;
	suggestion?: string;
}

export interface ChannelQualityScore {
	channel: string;
	/** 0..100 against the channel rule set + effective content. */
	score: number;
	ready: boolean;
	issues: PublishFieldIssue[];
}

/**
 * PIM-UP26: pre-publish data-quality score of one profile. Unlike the
 * coarse 0/25/50/75/100 completeness, every check earns proportional
 * points and names the fix; `readyToPublish` additionally requires an
 * approved profile and no failing check.
 */
export interface DataQualityReport {
	profileId: string;
	productId: string;
	profileStatus: ProfileStatus;
	score: number;
	grade: "A" | "B" | "C" | "D";
	threshold: number;
	readyToPublish: boolean;
	checks: DataQualityCheck[];
	channelScores: ChannelQualityScore[];
	evaluatedAt: number;
}

export type ProductVariantKind = "variant" | "combo";
export type ProductVariantStatus = "active" | "inactive";

/** One component line of a combo (quantity in the component's unit). */
export interface VariantComponent {
	sku: string;
	quantity: number;
	unit?: string;
}

/** e.g. { unit: "thùng", factorToBase: 24 } when baseUnit is "chai". */
export interface UnitConversion {
	unit: string;
	/** How many base units one of this unit contains (> 0). */
	factorToBase: number;
	barcode?: string;
}

export type VariantChannelSyncStatus = "synced" | "failed" | "pending";

/** Last sync outcome of one variant on one channel. */
export interface VariantChannelSync {
	channel: string;
	channelSku: string;
	status: VariantChannelSyncStatus;
	externalId?: string;
	error?: string;
	/** Variant version that was synced. */
	variantVersion: number;
	syncedAt: number;
}

/**
 * PIM-UP26: a sellable variant or combo of a catalog product, with its
 * unit conversions and per-channel sync state. One record is the
 * source every channel syncs from, so a variant/combo/unit change is
 * made once and pushed everywhere instead of edited per channel.
 */
export interface ProductVariant {
	id: string;
	tenantId: string;
	productId: string;
	profileId?: string;
	/** Master SKU of the variant/combo, unique per tenant. */
	sku: string;
	name: string;
	kind: ProductVariantKind;
	/** Variant-defining attributes, e.g. { color: "Đỏ", size: "M" }. */
	attributes: Record<string, unknown>;
	/** Combo recipe; empty for plain variants. */
	components: VariantComponent[];
	baseUnit: string;
	unitConversions: UnitConversion[];
	status: ProductVariantStatus;
	channelSyncs: VariantChannelSync[];
	version: number;
	createdAt: number;
	updatedAt: number;
}

export interface VariantQuantityConversion {
	variantId: string;
	sku: string;
	quantity: number;
	fromUnit: string;
	toUnit: string;
	/** Quantity expressed in the variant's base unit. */
	baseQuantity: number;
	convertedQuantity: number;
}
