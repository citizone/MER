/**
 * Headless content CMS domain (CMS-01 + CMS-04).
 *
 * The shared content foundation of the MER Platform Framework: news
 * sites, company sites, commerce blogs and beauty sites all store
 * content here instead of each website growing its own CMS. A tenant
 * (site) defines its own content types — article, page, product
 * story, project — each with a field schema; entries are validated
 * against that schema at the service boundary and move through an
 * editorial workflow before anything is published.
 *
 * Editorial workflow (CMS-04):
 *   draft -> in_review -> published -> archived
 *   in_review -> draft        (sent back for edits)
 *   draft -> archived         (discarded without publishing)
 *   published -> draft        (unpublish; the only way to edit a
 *                              published entry — update is refused
 *                              while published/archived)
 */

export type ContentFieldType =
	| "text"
	| "richtext"
	| "number"
	| "boolean"
	| "date"
	| "select"
	| "media";

export const CONTENT_FIELD_TYPES: readonly ContentFieldType[] = [
	"text",
	"richtext",
	"number",
	"boolean",
	"date",
	"select",
	"media",
];

export interface ContentFieldDefinition {
	/** Slug key used in entry.fields, unique within the type. */
	key: string;
	label: string;
	type: ContentFieldType;
	required: boolean;
	/** Allowed values; mandatory and non-empty for select fields. */
	options?: string[];
}

export interface ContentType {
	id: string;
	tenantId: string;
	/** Slug code, unique within the tenant. */
	code: string;
	name: string;
	fields: ContentFieldDefinition[];
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type EntryStatus = "draft" | "in_review" | "published" | "archived";

export const ENTRY_STATUSES: readonly EntryStatus[] = [
	"draft",
	"in_review",
	"published",
	"archived",
];

/** Allowed editorial transitions; anything else is INVALID_TRANSITION. */
export const ENTRY_TRANSITIONS: Readonly<
	Record<EntryStatus, readonly EntryStatus[]>
> = {
	draft: ["in_review", "archived"],
	in_review: ["draft", "published"],
	published: ["draft", "archived"],
	archived: [],
};

export interface ContentEntry {
	id: string;
	tenantId: string;
	typeCode: string;
	/** Unique within tenant + type + locale. */
	slug: string;
	title: string;
	locale: string;
	/** Values keyed by the type's field definitions. */
	fields: Record<string, unknown>;
	status: EntryStatus;
	/**
	 * BLOG-01 editorial presentation (all optional — pre-BLOG-01
	 * entries omit them): blog category/tag assignments, featured
	 * flag + cover image, excerpt and the SEO override the Botble-style
	 * post editor edits next to the schema fields.
	 */
	categoryIds?: string[];
	tagIds?: string[];
	/**
	 * Platform P0 blog related products: catalog product ids picked in
	 * admin from the real catalog (existence validated at the API
	 * boundary against ManageProducts, tenant-scoped).
	 */
	relatedProductIds?: string[];
	isFeatured?: boolean;
	featuredImage?: string;
	excerpt?: string;
	seo?: EntrySeo;
	publishedAt?: number;
	publishedBy?: string;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FIELD_KEY_PATTERN = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/;
export const LOCALE_PATTERN = /^[a-z]{2}(?:-[A-Z]{2})?$/;
export const DEFAULT_LOCALE = "vi";

// ── BLOG-01: post categories, tags and editorial presentation ──────

/** Per-entry SEO override; empty fields fall back to title/excerpt. */
export interface EntrySeo {
	title?: string
	description?: string
	/** Social/OG image URL. */
	image?: string
	/** false = noindex; absent/true = indexable. */
	index?: boolean
}

/**
 * A blog category (Botble "Post categories"): hierarchical via
 * parentId, with its own permalink, cover image and SEO override.
 * Entries reference categories by id (many-to-many).
 */
export interface BlogCategory {
	id: string
	tenantId: string
	parentId?: string
	slug: string
	name: string
	description?: string
	image?: string
	seo?: EntrySeo
	createdAt: number
	updatedAt: number
}

/** A blog tag (Botble "Post tags"); entries reference tags by id. */
export interface BlogTag {
	id: string
	tenantId: string
	slug: string
	name: string
	description?: string
	image?: string
	seo?: EntrySeo
	createdAt: number
	updatedAt: number
}
