import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	FieldValidator,
	REDACTED,
	assertNonEmptyString,
	assertPhoneVN,
	isSensitiveKey,
	paginate,
	parsePageQuery,
	matchesSearch,
	normalizeSearchText,
	redactValue,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	ATTRIBUTE_KEY_PATTERN,
	CATEGORY_ATTRIBUTE_TYPES,
	CLASSIFIEDS_BLUEPRINT,
	LISTING_STATUSES,
	MAX_PENDING_PER_POSTER,
	PUBLIC_CLASSIFIED_CATEGORIES,
	REPORT_STATUSES,
	SLUG_PATTERN,
	type CategoryAttribute,
	type CategoryAttributeType,
	type Listing,
	type ListingCategory,
	type ListingReport,
	type ListingStatus,
	type PosterBlock,
	type ReportStatus,
} from "../domain/classifieds";
import type { WebsitePacksService } from "../../website-packs/application/website-packs.service";
import type { ClassifiedsStore } from "./classifieds-store";


/**
 * Public seed gate (2026-12-21 live audit): seed-extended listings
 * approved in the owner tenant rendered on Rao Vat with invented
 * prices/phones and entered the sitemap — the classifieds twin of
 * the MER Tech catalog leak. Fail-closed on seed/demo markers in
 * slug, category, title or attributes; admin reads are untouched.
 */
const SEED_SEGMENT = /(^|-)(seed|demo)(-|$)/;
const SEED_TITLE =
	/^\[(demo|seed)\]|\((demo|seed)\)\s*$|\bseed\s+(approved|hidden|pending|rejected|draft|demo)\b|^(tin đăng|món|sản phẩm|bài viết)\s+seed\b/i;
const INTERNAL_ATTRIBUTE_KEYS = new Set([
	"cost", "costprice", "unitcost", "purchaseprice", "buyprice",
	"margin", "marginpct", "profit", "stockstate", "stockstatus",
	"inventorystate", "warehouse", "warehousecode", "bin", "bincode",
	"supplier", "seed", "demo", "seeded", "fixture",
]);

export function isSeedListing(listing: Listing): boolean {
	if (SEED_SEGMENT.test(listingSlug(listing))) return true;
	if (SEED_SEGMENT.test(listing.categoryCode.trim().toLowerCase())) return true;
	if (SEED_TITLE.test(listing.title.trim())) return true;
	for (const [key, value] of Object.entries(listing.attributes ?? {})) {
		const folded = key.toLowerCase().replace(/[^a-z0-9]/g, "");
		if (
			(folded === "seed" || folded === "demo" || folded === "seeded") &&
			(value === true || value === "true" || value === 1)
		) {
			return true;
		}
	}
	return false;
}

function publicAttributes(
	attributes: Record<string, unknown>,
): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(attributes ?? {})) {
		if (INTERNAL_ATTRIBUTE_KEYS.has(key.toLowerCase().replace(/[^a-z0-9]/g, ""))) {
			continue;
		}
		out[key] = value;
	}
	return out;
}

export interface ClassifiedsServiceDeps {
	audit?: AuditStore;
	/**
	 * WebsitePacksService for CLS-07: when injectable, the classifieds
	 * blueprint is registered into its registry (a duplicate is
	 * skipped, so re-wiring never breaks startup).
	 */
	packs?: WebsitePacksService;
	/** Clock override for lifecycle tests; defaults to Date.now. */
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface CreateCategoryInput {
	code?: unknown;
	name?: unknown;
	parentCode?: unknown;
	attributes?: unknown;
}

export interface CreateListingInput {
	categoryCode?: unknown;
	title?: unknown;
	description?: unknown;
	priceVnd?: unknown;
	province?: unknown;
	images?: unknown;
	attributes?: unknown;
	posterId?: unknown;
	posterName?: unknown;
	posterPhone?: unknown;
	sourceSubmissionId?: unknown;
}

export interface ListListingsQuery {
	categoryCode?: string;
	status?: string;
	province?: string;
	posterId?: string;
	/** Accent-insensitive search over title/description/poster/province. */
	search?: string;
	page?: unknown;
	pageSize?: unknown;
}

export interface CreateReportInput {
	listingId?: unknown;
	reporterId?: unknown;
	reason?: unknown;
}

export interface ListReportsQuery {
	status?: string;
	listingId?: string;
	/** Accent-insensitive search over reason/listing title/reporter. */
	search?: string;
	page?: unknown;
	pageSize?: unknown;
}

export interface PublicListingsQuery {
	categoryCode?: string;
	province?: string;
	search?: string;
	priceMin?: unknown;
	priceMax?: unknown;
	sort?: string;
	page?: unknown;
	pageSize?: unknown;
}

/** Public listing view: approved only, moderation internals stripped. */
export interface PublicListing {
	id: string;
	slug: string;
	categoryCode: string;
	title: string;
	description: string;
	priceVnd: number | null;
	province: string;
	images: string[];
	attributes: Record<string, unknown>;
	posterName: string;
	posterPhone: string;
	status: "approved";
	approvedAt?: number;
	expiresAt?: number;
	createdAt: number;
	updatedAt: number;
}

/**
 * MARK3 seller summary for the admin posters screen: one row per
 * poster derived from their real listings + block state. No seller
 * exists without a listing or a block record — never invented.
 */
export interface PosterSummary {
	posterId: string;
	posterName: string;
	posterPhone: string;
	totalListings: number;
	pendingListings: number;
	approvedListings: number;
	rejectedListings: number;
	hiddenListings: number;
	expiredListings: number;
	openReports: number;
	blocked: boolean;
	blockReason: string;
	lastPostedAt: number;
}

export interface UpdateListingInput {
	categoryCode?: unknown;
	title?: unknown;
	description?: unknown;
	priceVnd?: unknown;
	province?: unknown;
	images?: unknown;
	attributes?: unknown;
	posterName?: unknown;
	posterPhone?: unknown;
}

export interface PublicListingCategory {
	code: string;
	name: string;
	parentCode?: string;
	attributes: CategoryAttribute[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidImageUrl(value: string): boolean {
	if (value.startsWith("/") && !value.startsWith("//")) return value.length <= 2048;
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/**
 * Title normalization for duplicate detection (CLS-05): lowercase,
 * Vietnamese diacritics stripped, punctuation collapsed — so
 * "Bán iPhone 15!!" and "ban iphone 15" are the same listing.
 */
export function normalizeListingTitle(title: string): string {
	return normalizeSearchText(title);
}

/** Slugified title base for a listing permalink (no id suffix). */
export function slugifyListingTitle(title: string): string {
	const slug = normalizeSearchText(title)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 120)
		.replace(/-+$/g, "");
	return slug || "tin-dang";
}

/**
 * Stable public slug for a listing: the stored slug when present,
 * otherwise derived deterministically from title + id so legacy
 * listings resolve at the same URL on every read.
 */
export function listingSlug(listing: Pick<Listing, "id" | "slug" | "title">): string {
	if (listing.slug && SLUG_PATTERN.test(listing.slug)) return listing.slug;
	return `${slugifyListingTitle(listing.title)}-${listing.id.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()}`;
}

/**
 * Classifieds service (CLS-01/02/03/05/07).
 *
 * Categories carry an attribute schema; listings are validated
 * against it at the boundary with EVERY field error reported
 * together (VALIDATION_FAILED + details.fields). Moderation moves a
 * listing pending -> approved/rejected; approved listings expire
 * after 30 days (auto-recognized on read), can be renewed (+30
 * days), refreshed at most once per 24h, hidden and shown again.
 * Anti-spam: duplicate content within 7 days is refused, a poster
 * may hold at most 10 pending listings, blocked posters cannot
 * post, and violation reports are tracked to resolution.
 */
export class ClassifiedsService {
	constructor(
		private readonly store: ClassifiedsStore,
		private readonly deps: ClassifiedsServiceDeps = {},
	) {
		// CLS-07: publish the classifieds blueprint into the packs
		// registry when wired; already-registered is not an error.
		if (deps.packs) {
			try {
				deps.packs.registerBlueprint(
					structuredClone(CLASSIFIEDS_BLUEPRINT),
				);
			} catch (error) {
				if (
					!(error instanceof ApiError) ||
					error.code !== "BLUEPRINT_EXISTS"
				) {
					throw error;
				}
			}
		}
	}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	// ── Categories (CLS-01) ────────────────────────────────────────

	createCategory(
		tenantId: string,
		input: CreateCategoryInput,
		options: CallOptions = {},
	): ListingCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();

		const code = typeof input?.code === "string" ? input.code.trim() : "";
		if (!SLUG_PATTERN.test(code)) {
			validator.add(
				"code",
				"INVALID_SLUG",
				"code must be a slug of lowercase letters, digits and dashes (e.g. xe-may)",
			);
		}
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");

		let parentCode: string | undefined;
		if (
			input?.parentCode !== undefined &&
			input.parentCode !== null &&
			input.parentCode !== ""
		) {
			parentCode =
				typeof input.parentCode === "string"
					? input.parentCode.trim()
					: "";
			if (!SLUG_PATTERN.test(parentCode)) {
				validator.add(
					"parentCode",
					"INVALID_SLUG",
					"parentCode must be a slug of the parent category",
				);
			} else if (parentCode === code) {
				validator.add(
					"parentCode",
					"INVALID_PARENT",
					"Category cannot be its own parent",
				);
			} else if (!this.store.getCategory(tenant, parentCode)) {
				validator.add(
					"parentCode",
					"CATEGORY_NOT_FOUND",
					`Parent category ${parentCode} does not exist in this site`,
				);
			}
		}

		const attributes = this.validateAttributeDefinitions(
			input?.attributes,
			validator,
		);
		validator.throwIfInvalid();

		if (this.store.getCategory(tenant, code)) {
			throw new ApiError(
				"CATEGORY_EXISTS",
				`Category ${code} already exists in this site`,
				409,
				{ code },
			);
		}
		const now = this.now();
		const category: ListingCategory = {
			id: randomUUID(),
			tenantId: tenant,
			code,
			name,
			...(parentCode ? { parentCode } : {}),
			attributes,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCategory(category);
		this.audit(
			tenant,
			options,
			"classifieds.category-created",
			code,
			this.categorySnapshot(category),
		);
		return category;
	}

	listCategories(tenantId: string): ListingCategory[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listCategories(tenant)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	getCategory(tenantId: string, code: string): ListingCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const category = this.store.getCategory(
			tenant,
			assertNonEmptyString(code, "code"),
		);
		if (!category) {
			throw new ApiError(
				"CATEGORY_NOT_FOUND",
				`Category ${code} does not exist in this site`,
				404,
				{ code },
			);
		}
		return category;
	}

	private validateAttributeDefinitions(
		raw: unknown,
		validator: FieldValidator,
	): CategoryAttribute[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			validator.add(
				"attributes",
				"INVALID_TYPE",
				"attributes must be an array of attribute definitions",
			);
			return [];
		}
		const definitions: CategoryAttribute[] = [];
		const seenKeys = new Set<string>();
		raw.forEach((entry, index) => {
			const at = `attributes[${index}]`;
			if (!isRecord(entry)) {
				validator.add(
					at,
					"INVALID_TYPE",
					`${at} must be an attribute definition object`,
				);
				return;
			}
			const key = typeof entry.key === "string" ? entry.key.trim() : "";
			if (!ATTRIBUTE_KEY_PATTERN.test(key)) {
				validator.add(
					`${at}.key`,
					"INVALID_SLUG",
					`${at}.key must be a slug starting with a lowercase letter (e.g. nam-san-xuat)`,
				);
			} else if (seenKeys.has(key)) {
				validator.add(
					`${at}.key`,
					"DUPLICATE_KEY",
					`Attribute ${key} is declared more than once`,
				);
			}
			seenKeys.add(key);

			const label =
				typeof entry.label === "string" ? entry.label.trim() : "";
			if (!label) {
				validator.add(
					`${at}.label`,
					"REQUIRED",
					`${at}.label is required`,
				);
			}

			const type = entry.type as CategoryAttributeType;
			if (!CATEGORY_ATTRIBUTE_TYPES.includes(type)) {
				validator.add(
					`${at}.type`,
					"INVALID_ENUM",
					`${at}.type must be one of: ${CATEGORY_ATTRIBUTE_TYPES.join(", ")}`,
				);
			}

			if (
				entry.required !== undefined &&
				typeof entry.required !== "boolean"
			) {
				validator.add(
					`${at}.required`,
					"INVALID_TYPE",
					`${at}.required must be true or false`,
				);
			}

			let options: string[] | undefined;
			if (type === "select") {
				const rawOptions = entry.options;
				if (
					!Array.isArray(rawOptions) ||
					rawOptions.length === 0 ||
					rawOptions.some(
						(option) =>
							typeof option !== "string" || !option.trim(),
					)
				) {
					validator.add(
						`${at}.options`,
						"REQUIRED",
						`${at}.options is required for a select attribute and must be a non-empty array of strings`,
					);
				} else {
					options = rawOptions.map((option) =>
						(option as string).trim(),
					);
					if (new Set(options).size !== options.length) {
						validator.add(
							`${at}.options`,
							"DUPLICATE_OPTION",
							`${at}.options has duplicate values`,
						);
					}
				}
			} else if (entry.options !== undefined) {
				validator.add(
					`${at}.options`,
					"INVALID_OPTIONS",
					`${at}.options is only used for select attributes`,
				);
			}

			definitions.push({
				key,
				label,
				type,
				required: entry.required === true,
				...(options ? { options } : {}),
			});
		});
		return definitions;
	}

	// ── Listings (CLS-02) ──────────────────────────────────────────

	createListing(
		tenantId: string,
		input: CreateListingInput,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		// P0-3MANG idempotency: a public form retry carrying the same
		// submission id returns the listing it already created.
		const sourceSubmissionId =
			typeof input?.sourceSubmissionId === "string"
				? input.sourceSubmissionId.trim().slice(0, 80)
				: "";
		if (sourceSubmissionId) {
			const existing = this.store
				.listListings(tenant)
				.find((listing) => listing.sourceSubmissionId === sourceSubmissionId);
			if (existing) return this.materializeExpiry(tenant, existing);
		}
		const validator = new FieldValidator();

		const categoryCode =
			typeof input?.categoryCode === "string"
				? input.categoryCode.trim()
				: "";
		let category: ListingCategory | undefined;
		if (!categoryCode) {
			validator.add(
				"categoryCode",
				"REQUIRED",
				"categoryCode is required",
			);
		} else {
			category = this.store.getCategory(tenant, categoryCode);
			if (!category) {
				validator.add(
					"categoryCode",
					"CATEGORY_NOT_FOUND",
					`Category ${categoryCode} does not exist in this site`,
				);
			}
		}

		const title =
			typeof input?.title === "string" ? input.title.trim() : "";
		if (!title) validator.add("title", "REQUIRED", "title is required");
		if (title.length > 200) {
			validator.add("title", "TOO_LONG", "title must be at most 200 characters");
		}

		const description =
			typeof input?.description === "string"
				? input.description.trim()
				: "";
		if (!description) {
			validator.add("description", "REQUIRED", "description is required");
		}
		if (description.length > 5_000) {
			validator.add(
				"description",
				"TOO_LONG",
				"description must be at most 5000 characters",
			);
		}

		let priceVnd: number | undefined;
		if (input?.priceVnd !== undefined && input.priceVnd !== null) {
			if (
				typeof input.priceVnd !== "number" ||
				!Number.isFinite(input.priceVnd) ||
				!Number.isInteger(input.priceVnd) ||
				input.priceVnd < 0
			) {
				validator.add(
					"priceVnd",
					"INVALID_PRICE",
					"priceVnd must be a non-negative integer (VND)",
				);
			} else {
				priceVnd = input.priceVnd;
			}
		}

		const province =
			typeof input?.province === "string" ? input.province.trim() : "";
		if (!province)
			validator.add("province", "REQUIRED", "province is required");
		if (province.length > 120) {
			validator.add(
				"province",
				"TOO_LONG",
				"province must be at most 120 characters",
			);
		}

		const images: string[] = [];
		if (input?.images !== undefined) {
			if (!Array.isArray(input.images)) {
				validator.add(
					"images",
					"INVALID_TYPE",
					"images must be an array URL image",
				);
			} else if (input.images.length > 10) {
				validator.add("images", "TOO_MANY", "images accepts at most 10 URLs");
			} else {
				input.images.forEach((image, index) => {
					if (
						typeof image !== "string" ||
						!isValidImageUrl(image.trim())
					) {
						validator.add(
							`images[${index}]`,
							"INVALID_URL",
							`images[${index}] must be an http/https image URL`,
						);
					} else {
						images.push(image.trim());
					}
				});
			}
		}

		const posterId =
			typeof input?.posterId === "string" ? input.posterId.trim() : "";
		if (!posterId)
			validator.add("posterId", "REQUIRED", "posterId is required");

		let posterPhone = "";
		validator.check(() => {
			posterPhone = assertPhoneVN(input?.posterPhone, "posterPhone");
		});

		// Attribute values are validated against the category schema in
		// the same pass, so one response carries every field error.
		let attributes: Record<string, unknown> = {};
		if (category) {
			attributes = this.validateAttributeValues(
				category,
				input?.attributes,
				validator,
			);
		} else if (
			input?.attributes !== undefined &&
			!isRecord(input.attributes)
		) {
			validator.add(
				"attributes",
				"INVALID_TYPE",
				"attributes must be an object",
			);
		}
		validator.throwIfInvalid();

		// CLS-05 anti-spam gates, after payload validation.
		const block = this.store.getPosterBlock(tenant, posterId);
		if (block?.blocked) {
			throw new ApiError(
				"POSTER_BLOCKED",
				"The poster account is locked, cannot post listings",
				403,
				{ posterId, reason: block.reason },
			);
		}

		const now = this.now();
		const mine = this.store
			.listListings(tenant)
			.map((listing) => this.materializeExpiry(tenant, listing))
			.filter((listing) => listing.posterId === posterId);

		const normalizedTitle = normalizeListingTitle(title);
		const duplicate = mine.find(
			(listing) =>
				listing.status !== "expired" &&
				now - listing.createdAt < getNumberSetting(tenant, "classifieds.duplicateWindowDays", 7) * 24 * 60 * 60 * 1000 &&
				normalizeListingTitle(listing.title) === normalizedTitle &&
				(listing.priceVnd ?? null) === (priceVnd ?? null),
		);
		if (duplicate) {
			throw new ApiError(
				"DUPLICATE_LISTING",
				"This listing duplicates a listing posted in the last 7 days",
				409,
				{ posterId, duplicateListingId: duplicate.id },
			);
		}

		const pendingCount = mine.filter(
			(listing) => listing.status === "pending",
		).length;
		const maxPending = getNumberSetting(
			tenant,
			"classifieds.maxPendingPerPoster",
			MAX_PENDING_PER_POSTER,
		);
		if (pendingCount >= maxPending) {
			throw new ApiError(
				"POSTER_PENDING_LIMIT",
				`The poster already has ${maxPending} listings pending review; wait for review to finish before posting more`,
				429,
				{ posterId, pendingCount, limit: maxPending },
			);
		}

		const listingId = randomUUID();
		const posterName =
			typeof input?.posterName === "string"
				? input.posterName.trim().slice(0, 120)
				: "";
		const listing: Listing = {
			id: listingId,
			tenantId: tenant,
			slug: `${slugifyListingTitle(title)}-${listingId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()}`,
			categoryCode,
			title,
			description,
			...(priceVnd !== undefined ? { priceVnd } : {}),
			province,
			images,
			attributes,
			posterId,
			...(posterName ? { posterName } : {}),
			posterPhone,
			...(sourceSubmissionId ? { sourceSubmissionId } : {}),
			status: "pending",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertListing(listing);
		this.audit(
			tenant,
			options,
			"classifieds.listing-created",
			listing.id,
			this.listingSnapshot(listing),
		);
		return listing;
	}

	getListing(tenantId: string, listingId: string): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.store.getListing(
			tenant,
			assertNonEmptyString(listingId, "listingId"),
		);
		if (!listing) {
			throw new ApiError(
				"LISTING_NOT_FOUND",
				`Listing ${listingId} does not exist in this site`,
				404,
				{ listingId },
			);
		}
		return this.materializeExpiry(tenant, listing);
	}

	listListings(
		tenantId: string,
		query: ListListingsQuery = {},
	): PaginatedResult<Listing> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (
			query.status !== undefined &&
			!LISTING_STATUSES.includes(query.status as ListingStatus)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`status must be one of: ${LISTING_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: `status must be one of: ${LISTING_STATUSES.join(", ")}`,
						},
					],
				},
			);
		}
		const filtered = this.store
			.listListings(tenant)
			.map((listing) => this.materializeExpiry(tenant, listing))
			.filter(
				(listing) =>
					(!query.categoryCode ||
						listing.categoryCode === query.categoryCode) &&
					(!query.status || listing.status === query.status) &&
					(!query.province ||
						normalizeSearchText(listing.province) ===
							normalizeSearchText(query.province)) &&
					(!query.posterId || listing.posterId === query.posterId) &&
				matchesSearch(
					query.search,
					listing.title,
					listing.description,
					listing.province,
					listing.categoryCode,
					listing.posterName ?? "",
					listing.posterPhone,
					listing.posterId,
				),
			)
			// Freshest first: refreshed listings bump to the top (CLS-03).
			.sort(
				(a, b) =>
					(b.refreshedAt ?? b.createdAt) -
						(a.refreshedAt ?? a.createdAt) ||
					b.createdAt - a.createdAt ||
					b.id.localeCompare(a.id),
			);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			filtered.slice(start, start + page.pageSize),
			filtered.length,
			page,
		);
	}


	/** DASHFIX-2212: dashboard KPI counts by status (expiry-aware). */
	listingCounts(tenantId: string): Record<ListingStatus, number> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const counts = Object.fromEntries(
			LISTING_STATUSES.map((status) => [status, 0]),
		) as Record<ListingStatus, number>;
		for (const listing of this.store.listListings(tenant)) {
			counts[this.materializeExpiry(tenant, listing).status] += 1;
		}
		return counts;
	}

	// ── P0-3MANG: public Rao Vặt surface ───────────────────────────

	/**
	 * Public categories: the tenant's curated categories merged with
	 * the MER Rao Vặt defaults (virtual until first posting persists
	 * them), so the public form always has a real vocabulary.
	 */
	publicCategories(tenantId: string): PublicListingCategory[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.listCategories(tenant);
		const byCode = new Map(existing.map((category) => [category.code, category]));
		for (const fallback of PUBLIC_CLASSIFIED_CATEGORIES) {
			if (!byCode.has(fallback.code)) {
				byCode.set(fallback.code, {
					id: "",
					tenantId: tenant,
					code: fallback.code,
					name: fallback.name,
					attributes: [],
					createdAt: 0,
					updatedAt: 0,
				});
			}
		}
		return [...byCode.values()]
			.filter((category) => !SEED_SEGMENT.test(category.code.trim().toLowerCase()))
			.sort((a, b) => a.code.localeCompare(b.code))
			.map((category) => ({
				code: category.code,
				name: category.name,
				...(category.parentCode ? { parentCode: category.parentCode } : {}),
				attributes: category.attributes,
			}));
	}

	/** Persist any missing default categories (idempotent). */
	ensurePublicCategories(tenantId: string): void {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		for (const fallback of PUBLIC_CLASSIFIED_CATEGORIES) {
			if (!this.store.getCategory(tenant, fallback.code)) {
				this.createCategory(tenant, {
					code: fallback.code,
					name: fallback.name,
					attributes: [],
				});
			}
		}
	}

	private publicListingView(listing: Listing): PublicListing {
		return {
			id: listing.id,
			slug: listingSlug(listing),
			categoryCode: listing.categoryCode,
			title: listing.title,
			description: listing.description,
			priceVnd: listing.priceVnd ?? null,
			province: listing.province,
			images: [...listing.images],
			attributes: publicAttributes(listing.attributes),
			posterName: listing.posterName ?? "",
			posterPhone: listing.posterPhone,
			status: "approved",
			approvedAt: listing.approvedAt,
			expiresAt: listing.expiresAt,
			createdAt: listing.createdAt,
			updatedAt: listing.updatedAt,
		};
	}

	private approvedListings(tenant: string): Listing[] {
		const now = this.now();
		return this.store
			.listListings(tenant)
			.map((listing) => this.materializeExpiry(tenant, listing))
			.filter(
				(listing) =>
					listing.status === "approved" &&
					!isSeedListing(listing) &&
					(listing.expiresAt === undefined || listing.expiresAt > now),
			);
	}

	/**
	 * Public list: approved, unexpired listings of this tenant only.
	 * Search is accent-insensitive; sort is newest (default, refreshed
	 * first), price-asc or price-desc (negotiable prices last).
	 */
	publicListings(
		tenantId: string,
		query: PublicListingsQuery = {},
	): PaginatedResult<PublicListing> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const sort = query.sort ?? "newest";
		if (!["newest", "price-asc", "price-desc"].includes(sort)) {
			validator.add(
				"sort",
				"INVALID_ENUM",
				"sort must be one of: newest, price-asc, price-desc",
			);
		}
		const priceBound = (value: unknown, field: string): number | undefined => {
			if (value === undefined || value === null || value === "") return undefined;
			const amount = typeof value === "number" ? value : Number(value);
			if (!Number.isInteger(amount) || amount < 0 || amount > 1_000_000_000_000) {
				validator.add(
					field,
					"INVALID_PRICE",
					`${field} must be a non-negative integer (VND)`,
				);
				return undefined;
			}
			return amount;
		};
		const priceMin = priceBound(query.priceMin, "priceMin");
		const priceMax = priceBound(query.priceMax, "priceMax");
		if (priceMin !== undefined && priceMax !== undefined && priceMin > priceMax) {
			validator.add("priceMax", "INVALID_RANGE", "priceMax must be at least priceMin");
		}
		if (query.search !== undefined && query.search.length > 200) {
			validator.add("search", "TOO_LONG", "search must be at most 200 characters");
		}
		if (
			query.categoryCode &&
			!SLUG_PATTERN.test(query.categoryCode.trim().toLowerCase())
		) {
			validator.add("categoryCode", "INVALID_SLUG", "categoryCode must be a slug");
		}
		validator.throwIfInvalid();
		const categoryCode = query.categoryCode?.trim().toLowerCase();
		const rows = this.approvedListings(tenant)
			.filter((listing) => !categoryCode || listing.categoryCode === categoryCode)
			.filter(
				(listing) =>
					!query.province ||
					normalizeSearchText(listing.province) ===
						normalizeSearchText(query.province) ||
					matchesSearch(query.province, listing.province),
			)
			.filter(
				(listing) =>
					priceMin === undefined ||
					(listing.priceVnd !== undefined && listing.priceVnd >= priceMin),
			)
			.filter(
				(listing) =>
					priceMax === undefined ||
					(listing.priceVnd !== undefined && listing.priceVnd <= priceMax),
			)
			.filter((listing) =>
				matchesSearch(
					query.search,
					listing.title,
					listing.description,
					listing.province,
					listing.categoryCode,
				),
			)
			.sort((a, b) => {
				if (sort === "price-asc" || sort === "price-desc") {
					const direction = sort === "price-asc" ? 1 : -1;
					if (a.priceVnd === undefined && b.priceVnd === undefined) return 0;
					if (a.priceVnd === undefined) return 1;
					if (b.priceVnd === undefined) return -1;
					return (a.priceVnd - b.priceVnd) * direction;
				}
				return (
					(b.refreshedAt ?? b.createdAt) - (a.refreshedAt ?? a.createdAt) ||
					b.createdAt - a.createdAt ||
					b.id.localeCompare(a.id)
				);
			});
		const page = parsePageQuery(query);
		return paginate(
			rows
				.slice((page.page - 1) * page.pageSize, page.page * page.pageSize)
				.map((listing) => this.publicListingView(listing)),
			rows.length,
			page,
		);
	}

	/** Public detail by slug (or id); non-approved is indistinguishable from absent. */
	publicListing(tenantId: string, slugOrId: string): PublicListing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const wanted = typeof slugOrId === "string" ? slugOrId.trim().toLowerCase() : "";
		const found = this.approvedListings(tenant).find(
			(listing) => listing.id === wanted || listingSlug(listing) === wanted,
		);
		if (!found) {
			throw new ApiError(
				"LISTING_NOT_FOUND",
				"Listing does not exist or is not approved",
				404,
				{ slug: wanted },
			);
		}
		return this.publicListingView(found);
	}

	/**
	 * Public posting: creates a PENDING listing for admin moderation.
	 * The poster identity is the verified-shape phone number (no
	 * account system on the public board yet); anti-spam gates
	 * (duplicate, pending cap, poster block) apply unchanged.
	 */
	createPublicListing(
		tenantId: string,
		input: {
			categoryCode?: unknown;
			title?: unknown;
			description?: unknown;
			priceVnd?: unknown;
			province?: unknown;
			images?: unknown;
			attributes?: unknown;
			posterName?: unknown;
			posterPhone?: unknown;
			sourceSubmissionId?: unknown;
		},
	): { id: string; slug: string; status: ListingStatus } {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		this.ensurePublicCategories(tenant);
		const phone =
			typeof input?.posterPhone === "string" ? input.posterPhone.trim() : "";
		const listing = this.createListing(
			tenant,
			{
				categoryCode:
					typeof input?.categoryCode === "string"
						? input.categoryCode.trim().toLowerCase()
						: input?.categoryCode,
				title: input?.title,
				description: input?.description,
				priceVnd: input?.priceVnd,
				province: input?.province,
				images: input?.images,
				attributes: input?.attributes,
				posterId: phone ? `phone:${phone.replace(/[\s.()-]/g, "")}` : "",
				posterName: input?.posterName,
				posterPhone: input?.posterPhone,
				sourceSubmissionId: input?.sourceSubmissionId,
			},
			{ actorId: "public" },
		);
		return { id: listing.id, slug: listingSlug(listing), status: listing.status };
	}

	/**
	 * Public violation report against an approved listing. Reporter
	 * identity is their phone when given, else a caller-supplied
	 * opaque reporter key (the public controller passes a hashed IP
	 * bucket) — duplicate open reports from the same reporter are
	 * refused by createReport.
	 */
	createPublicReport(
		tenantId: string,
		slugOrId: string,
		input: { reason?: unknown; reporterPhone?: unknown; reporterKey?: string },
	): { id: string; status: ReportStatus } {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.publicListing(tenant, slugOrId);
		const phone =
			typeof input?.reporterPhone === "string"
				? input.reporterPhone.trim().replace(/[\s.()-]/g, "")
				: "";
		const reporterId = phone
			? `phone:${phone}`
			: (input.reporterKey ?? "").trim();
		const reason = typeof input?.reason === "string" ? input.reason.trim() : "";
		if (reason.length > 1_000) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"reason must be at most 1000 characters",
				400,
				{
					fields: [
						{
							field: "reason",
							code: "TOO_LONG",
							message: "reason must be at most 1000 characters",
						},
					],
				},
			);
		}
		const report = this.createReport(
			tenant,
			{
				listingId: listing.id,
				reporterId,
				reason,
			},
			{ actorId: "public" },
		);
		return { id: report.id, status: report.status };
	}

	// ── Moderation (CLS-02) ────────────────────────────────────────

	approveListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.getListing(tenant, listingId);
		if (listing.status !== "pending") {
			throw this.invalidTransition(listing, "approved");
		}
		const now = this.now();
		const updated: Listing = {
			...listing,
			status: "approved",
			approvedAt: now,
			approvedBy: options.actorId ?? "system",
			rejectReason: undefined,
			rejectedAt: undefined,
			rejectedBy: undefined,
			expiresAt: now + getNumberSetting(tenant, "classifieds.listingTtlDays", 30) * 24 * 60 * 60 * 1000,
			refreshedAt: now,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-approved",
			listing.id,
			this.listingSnapshot(updated),
			this.listingSnapshot(listing),
		);
		return updated;
	}

	rejectListing(
		tenantId: string,
		listingId: string,
		input: { reason?: unknown } = {},
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.getListing(tenant, listingId);
		const reason =
			typeof input?.reason === "string" ? input.reason.trim() : "";
		if (!reason) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"reason is required when rejecting a listing",
				400,
				{
					fields: [
						{
							field: "reason",
							code: "REQUIRED",
							message: "reason is required when rejecting a listing",
						},
					],
				},
			);
		}
		if (listing.status !== "pending") {
			throw this.invalidTransition(listing, "rejected");
		}
		const now = this.now();
		const updated: Listing = {
			...listing,
			status: "rejected",
			rejectReason: reason,
			rejectedAt: now,
			rejectedBy: options.actorId ?? "system",
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-rejected",
			listing.id,
			{ ...this.listingSnapshot(updated), reason },
			this.listingSnapshot(listing),
		);
		return updated;
	}

	// ── Lifecycle (CLS-03) ─────────────────────────────────────────

	/** Renewal: +30 days from max(now, current expiry). */
	renewListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.getListing(tenant, listingId);
		if (
			listing.status !== "approved" &&
			listing.status !== "hidden" &&
			listing.status !== "expired"
		) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Listing is in status ${listing.status} cannot be renewed; only approved/hidden/expired listings can be renewed`,
				409,
				{ listingId: listing.id, from: listing.status, to: "renew" },
			);
		}
		const now = this.now();
		const updated: Listing = {
			...listing,
			// Renewing an expired listing relists it; hidden stays hidden.
			status: listing.status === "expired" ? "approved" : listing.status,
			expiresAt:
				Math.max(now, listing.expiresAt ?? now) +
				getNumberSetting(tenant, "classifieds.listingTtlDays", 30) * 24 * 60 * 60 * 1000,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-renewed",
			listing.id,
			this.listingSnapshot(updated),
			this.listingSnapshot(listing),
		);
		return updated;
	}

	/** Refresh: bump refreshedAt, at most once per 24 hours. */
	refreshListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.getListing(tenant, listingId);
		if (listing.status !== "approved") {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Listing is in status ${listing.status} cannot be refreshed; only approved listings can be refreshed`,
				409,
				{ listingId: listing.id, from: listing.status, to: "refresh" },
			);
		}
		const now = this.now();
		const lastRefresh =
			listing.refreshedAt ?? listing.approvedAt ?? listing.createdAt;
		const refreshIntervalMs =
			getNumberSetting(tenant, "classifieds.refreshIntervalHours", 24) *
			60 *
			60 *
			1000;
		if (now - lastRefresh < refreshIntervalMs) {
			throw new ApiError(
				"LISTING_REFRESH_TOO_SOON",
				"Listing can only be refreshed once every 24 hours",
				429,
				{
					listingId: listing.id,
					refreshedAt: lastRefresh,
					nextRefreshAt: lastRefresh + refreshIntervalMs,
					retryAfterMs: lastRefresh + refreshIntervalMs - now,
				},
			);
		}
		const updated: Listing = {
			...listing,
			refreshedAt: now,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-refreshed",
			listing.id,
			this.listingSnapshot(updated),
			this.listingSnapshot(listing),
		);
		return updated;
	}

	hideListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.getListing(tenant, listingId);
		if (listing.status !== "approved") {
			throw this.invalidTransition(listing, "hidden");
		}
		const now = this.now();
		const updated: Listing = {
			...listing,
			status: "hidden",
			hiddenAt: now,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-hidden",
			listing.id,
			this.listingSnapshot(updated),
			this.listingSnapshot(listing),
		);
		return updated;
	}

	showListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.getListing(tenant, listingId);
		if (listing.status !== "hidden") {
			throw this.invalidTransition(listing, "approved");
		}
		const now = this.now();
		const updated: Listing = {
			...listing,
			status: "approved",
			hiddenAt: undefined,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-shown",
			listing.id,
			this.listingSnapshot(updated),
			this.listingSnapshot(listing),
		);
		return updated;
	}


	/**
	 * MARK3 admin edit. Every field error is collected together.
	 * Editing a listing that is already public (approved/hidden/
	 * expired) sends it back to pending for re-moderation — an edit
	 * must never smuggle unreviewed content onto the public board.
	 * A rejected listing edited by admin also returns to pending.
	 */
	updateListing(
		tenantId: string,
		listingId: string,
		input: UpdateListingInput,
		options: CallOptions = {},
	): Listing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.getListing(tenant, listingId);
		const validator = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const allowed = [
			"categoryCode", "title", "description", "priceVnd", "province",
			"images", "attributes", "posterName", "posterPhone", "actorId",
		];
		for (const key of Object.keys(raw)) {
			if (!allowed.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not an editable listing field`);
			}
		}
		const categoryCode =
			raw.categoryCode === undefined
				? existing.categoryCode
				: typeof raw.categoryCode === "string"
					? raw.categoryCode.trim().toLowerCase()
					: "";
		let category: ListingCategory | undefined;
		if (!categoryCode) {
			validator.add("categoryCode", "REQUIRED", "categoryCode is required");
		} else {
			category = this.store.getCategory(tenant, categoryCode);
			if (!category) {
				validator.add("categoryCode", "CATEGORY_NOT_FOUND", `Category ${categoryCode} does not exist in this site`);
			}
		}
		const title =
			raw.title === undefined
				? existing.title
				: typeof raw.title === "string"
					? raw.title.trim()
					: "";
		if (!title) validator.add("title", "REQUIRED", "title is required");
		if (title.length > 200) validator.add("title", "TOO_LONG", "title must be at most 200 characters");
		const description =
			raw.description === undefined
				? existing.description
				: typeof raw.description === "string"
					? raw.description.trim()
					: "";
		if (!description) validator.add("description", "REQUIRED", "description is required");
		if (description.length > 5_000) validator.add("description", "TOO_LONG", "description must be at most 5000 characters");
		let priceVnd: number | undefined = existing.priceVnd;
		if (raw.priceVnd !== undefined) {
			if (raw.priceVnd === null || raw.priceVnd === "") {
				priceVnd = undefined;
			} else {
				const amount = typeof raw.priceVnd === "string" ? Number(raw.priceVnd) : raw.priceVnd;
				if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) {
					validator.add("priceVnd", "INVALID_PRICE", "priceVnd must be a non-negative integer (VND)");
				} else {
					priceVnd = amount;
				}
			}
		}
		const province =
			raw.province === undefined
				? existing.province
				: typeof raw.province === "string"
					? raw.province.trim()
					: "";
		if (!province) validator.add("province", "REQUIRED", "province is required");
		if (province.length > 120) validator.add("province", "TOO_LONG", "province must be at most 120 characters");
		let images: string[] = [...existing.images];
		if (raw.images !== undefined) {
			if (!Array.isArray(raw.images)) {
				validator.add("images", "INVALID_TYPE", "images must be an array URL image");
			} else if (raw.images.length > 10) {
				validator.add("images", "TOO_MANY", "images accepts at most 10 URLs");
			} else {
				images = [];
				raw.images.forEach((image, index) => {
					if (typeof image !== "string" || !isValidImageUrl(image.trim())) {
						validator.add(`images[${index}]`, "INVALID_URL", `images[${index}] must be an http/https image URL`);
					} else {
						images.push(image.trim());
					}
				});
			}
		}
		const posterName =
			raw.posterName === undefined
				? existing.posterName
				: typeof raw.posterName === "string"
					? raw.posterName.trim().slice(0, 120)
					: "";
		let posterPhone = existing.posterPhone;
		if (raw.posterPhone !== undefined) {
			validator.check(() => {
				posterPhone = assertPhoneVN(raw.posterPhone, "posterPhone");
			});
		}
		let attributes: Record<string, unknown> = { ...existing.attributes };
		if (category && (raw.attributes !== undefined || categoryCode !== existing.categoryCode)) {
			attributes = this.validateAttributeValues(
				category,
				raw.attributes === undefined ? existing.attributes : raw.attributes,
				validator,
			);
		}
		validator.throwIfInvalid();
		const now = this.now();
		const backToPending = existing.status !== "pending";
		const updated: Listing = {
			...existing,
			categoryCode,
			title,
			description,
			...(priceVnd !== undefined ? { priceVnd } : { priceVnd: undefined }),
			province,
			images,
			attributes,
			...(posterName ? { posterName } : { posterName: undefined }),
			posterPhone,
			status: "pending",
			approvedAt: undefined,
			approvedBy: undefined,
			rejectReason: undefined,
			rejectedAt: undefined,
			rejectedBy: undefined,
			expiresAt: undefined,
			hiddenAt: undefined,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-updated",
			existing.id,
			{
				...this.listingSnapshot(updated),
				fromStatus: existing.status,
				backToPending,
			},
			this.listingSnapshot(existing),
		);
		return updated;
	}

	/** MARK3 seller list for admin: derived from real listings/blocks. */
	listPosters(
		tenantId: string,
		query: { search?: string; blocked?: string; page?: unknown; pageSize?: unknown } = {},
	): PaginatedResult<PosterSummary> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listings = this.store
			.listListings(tenant)
			.map((listing) => this.materializeExpiry(tenant, listing));
		const blocks = new Map(
			this.store.listPosterBlocks(tenant).map((block) => [block.posterId, block]),
		);
		const openReportsByPoster = new Map<string, number>();
		const listingPoster = new Map(listings.map((listing) => [listing.id, listing.posterId]));
		for (const report of this.store.listReports(tenant)) {
			if (report.status !== "open") continue;
			const posterId = listingPoster.get(report.listingId);
			if (posterId) {
				openReportsByPoster.set(posterId, (openReportsByPoster.get(posterId) ?? 0) + 1);
			}
		}
		const byPoster = new Map<string, PosterSummary>();
		const ensure = (posterId: string): PosterSummary => {
			const current = byPoster.get(posterId);
			if (current) return current;
			const block = blocks.get(posterId);
			const created: PosterSummary = {
				posterId,
				posterName: "",
				posterPhone: "",
				totalListings: 0,
				pendingListings: 0,
				approvedListings: 0,
				rejectedListings: 0,
				hiddenListings: 0,
				expiredListings: 0,
				openReports: openReportsByPoster.get(posterId) ?? 0,
				blocked: block?.blocked ?? false,
				blockReason: block?.reason ?? "",
				lastPostedAt: 0,
			};
			byPoster.set(posterId, created);
			return created;
		};
		for (const listing of listings) {
			const row = ensure(listing.posterId);
			row.totalListings += 1;
			if (listing.status === "pending") row.pendingListings += 1;
			if (listing.status === "approved") row.approvedListings += 1;
			if (listing.status === "rejected") row.rejectedListings += 1;
			if (listing.status === "hidden") row.hiddenListings += 1;
			if (listing.status === "expired") row.expiredListings += 1;
			if (listing.createdAt >= row.lastPostedAt) {
				row.lastPostedAt = listing.createdAt;
				row.posterName = listing.posterName ?? row.posterName;
				row.posterPhone = listing.posterPhone;
			}
		}
		for (const posterId of blocks.keys()) ensure(posterId);
		const filtered = [...byPoster.values()]
			.filter(
				(row) =>
					(query.blocked === undefined ||
						query.blocked === "" ||
						row.blocked === (query.blocked === "true")) &&
					matchesSearch(query.search, row.posterId, row.posterName, row.posterPhone),
			)
			.sort((a, b) => b.lastPostedAt - a.lastPostedAt || a.posterId.localeCompare(b.posterId));
		const page = parsePageQuery(query);
		return paginate(
			filtered.slice((page.page - 1) * page.pageSize, page.page * page.pageSize),
			filtered.length,
			page,
		);
	}

	// ── Reports & poster blocks (CLS-05) ───────────────────────────

	createReport(
		tenantId: string,
		input: CreateReportInput,
		options: CallOptions = {},
	): ListingReport {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const listingId =
			typeof input?.listingId === "string" ? input.listingId.trim() : "";
		if (!listingId) {
			validator.add("listingId", "REQUIRED", "listingId is required");
		} else if (!this.store.getListing(tenant, listingId)) {
			validator.add(
				"listingId",
				"LISTING_NOT_FOUND",
				`Listing ${listingId} does not exist in this site`,
			);
		}
		const reporterId =
			typeof input?.reporterId === "string"
				? input.reporterId.trim()
				: "";
		if (!reporterId) {
			validator.add("reporterId", "REQUIRED", "reporterId is required");
		}
		const reason =
			typeof input?.reason === "string" ? input.reason.trim() : "";
		if (!reason) validator.add("reason", "REQUIRED", "reason is required");
		validator.throwIfInvalid();

		const openDuplicate = this.store
			.listReports(tenant)
			.find(
				(report) =>
					report.listingId === listingId &&
					report.reporterId === reporterId &&
					report.status === "open",
			);
		if (openDuplicate) {
			throw new ApiError(
				"REPORT_EXISTS",
				"You have already reported this listing and the report is pending",
				409,
				{ listingId, reporterId, reportId: openDuplicate.id },
			);
		}

		const now = this.now();
		const report: ListingReport = {
			id: randomUUID(),
			tenantId: tenant,
			listingId,
			reporterId,
			reason,
			status: "open",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertReport(report);
		this.audit(
			tenant,
			options,
			"classifieds.report-created",
			report.id,
			this.reportSnapshot(report),
		);
		return report;
	}

	listReports(
		tenantId: string,
		query: ListReportsQuery = {},
	): PaginatedResult<
		ListingReport & { listingTitle: string; listingSlug: string; posterId: string }
	> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (
			query.status !== undefined &&
			query.status !== "" &&
			!REPORT_STATUSES.includes(query.status as ReportStatus)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`status must be one of: ${REPORT_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: `status must be one of: ${REPORT_STATUSES.join(", ")}`,
						},
					],
				},
			);
		}
		const listingsById = new Map(
			this.store.listListings(tenant).map((listing) => [listing.id, listing]),
		);
		const filtered = this.store
			.listReports(tenant)
			.map((report) => {
				const listing = listingsById.get(report.listingId);
				return {
					...report,
					listingTitle: listing?.title ?? "",
					listingSlug: listing ? listingSlug(listing) : "",
					posterId: listing?.posterId ?? "",
				};
			})
			.filter(
				(report) =>
					(!query.status || report.status === query.status) &&
					(!query.listingId || report.listingId === query.listingId) &&
					matchesSearch(
						query.search,
						report.reason,
						report.listingTitle,
						report.reporterId,
						report.posterId,
					),
			)
			.sort(
				(a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id),
			);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			filtered.slice(start, start + page.pageSize),
			filtered.length,
			page,
		);
	}

	resolveReport(
		tenantId: string,
		reportId: string,
		input: { status?: unknown; note?: unknown } = {},
		options: CallOptions = {},
	): ListingReport {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const report = this.store.getReport(
			tenant,
			assertNonEmptyString(reportId, "reportId"),
		);
		if (!report) {
			throw new ApiError(
				"REPORT_NOT_FOUND",
				`Report ${reportId} does not exist in this site`,
				404,
				{ reportId },
			);
		}
		const target = input?.status;
		if (target !== "resolved" && target !== "dismissed") {
			throw new ApiError(
				"VALIDATION_FAILED",
				"status must be resolved or dismissed",
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: "status must be resolved or dismissed",
						},
					],
				},
			);
		}
		if (report.status !== "open") {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Report is already ${report.status}, cannot be processed again`,
				409,
				{ reportId: report.id, from: report.status, to: target },
			);
		}
		const now = this.now();
		const note = typeof input?.note === "string" ? input.note.trim() : "";
		const updated: ListingReport = {
			...report,
			status: target,
			resolvedAt: now,
			resolvedBy: options.actorId ?? "system",
			...(note ? { resolutionNote: note } : {}),
			updatedAt: now,
		};
		this.store.updateReport(updated);
		this.audit(
			tenant,
			options,
			"classifieds.report-resolved",
			report.id,
			this.reportSnapshot(updated),
			this.reportSnapshot(report),
		);
		return updated;
	}

	blockPoster(
		tenantId: string,
		posterId: string,
		input: { reason?: unknown } = {},
		options: CallOptions = {},
	): PosterBlock {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const poster = assertNonEmptyString(posterId, "posterId").trim();
		const reason =
			typeof input?.reason === "string" ? input.reason.trim() : "";
		const now = this.now();
		const block: PosterBlock = {
			tenantId: tenant,
			posterId: poster,
			blocked: true,
			...(reason ? { reason } : {}),
			blockedAt: now,
			blockedBy: options.actorId ?? "system",
			updatedAt: now,
		};
		const previousBlock = this.getPosterBlock(tenant, poster);
		this.store.upsertPosterBlock(block);
		this.audit(
			tenant,
			options,
			"classifieds.poster-blocked",
			poster,
			this.blockSnapshot(block),
			this.blockSnapshot(previousBlock),
		);
		return block;
	}

	unblockPoster(
		tenantId: string,
		posterId: string,
		options: CallOptions = {},
	): PosterBlock {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const poster = assertNonEmptyString(posterId, "posterId").trim();
		const block: PosterBlock = {
			tenantId: tenant,
			posterId: poster,
			blocked: false,
			updatedAt: this.now(),
		};
		const previousBlock = this.getPosterBlock(tenant, poster);
		this.store.upsertPosterBlock(block);
		this.audit(
			tenant,
			options,
			"classifieds.poster-unblocked",
			poster,
			this.blockSnapshot(block),
			this.blockSnapshot(previousBlock),
		);
		return block;
	}

	getPosterBlock(tenantId: string, posterId: string): PosterBlock {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const poster = assertNonEmptyString(posterId, "posterId").trim();
		return (
			this.store.getPosterBlock(tenant, poster) ?? {
				tenantId: tenant,
				posterId: poster,
				blocked: false,
				updatedAt: 0,
			}
		);
	}

	// ── Helpers ────────────────────────────────────────────────────

	/**
	 * Auto-expiry (CLS-03): an approved/hidden listing past expiresAt
	 * is expired — recognized and persisted on every read path.
	 */
	private materializeExpiry(tenantId: string, listing: Listing): Listing {
		if (
			(listing.status === "approved" || listing.status === "hidden") &&
			listing.expiresAt !== undefined &&
			listing.expiresAt <= this.now()
		) {
			const expired: Listing = {
				...listing,
				status: "expired",
				updatedAt: this.now(),
			};
			this.store.updateListing(expired);
			this.audit(
				tenantId,
				{},
				"classifieds.listing-expired",
				listing.id,
				this.listingSnapshot(expired),
				this.listingSnapshot(listing),
			);
			return expired;
		}
		return listing;
	}

	private invalidTransition(listing: Listing, to: ListingStatus): ApiError {
		return new ApiError(
			"INVALID_TRANSITION",
			`Cannot transition listing from ${listing.status} sang ${to}`,
			409,
			{ listingId: listing.id, from: listing.status, to },
		);
	}

	/** Validates attribute values against the category schema. */
	private validateAttributeValues(
		category: ListingCategory,
		raw: unknown,
		validator: FieldValidator,
	): Record<string, unknown> {
		if (raw !== undefined && !isRecord(raw)) {
			validator.add(
				"attributes",
				"INVALID_TYPE",
				"attributes must be an object",
			);
			return {};
		}
		const values: Record<string, unknown> = isRecord(raw) ? { ...raw } : {};
		const known = new Set(
			category.attributes.map((attribute) => attribute.key),
		);
		for (const key of Object.keys(values)) {
			if (!known.has(key)) {
				validator.add(
					`attributes.${key}`,
					"UNKNOWN_ATTRIBUTE",
					`Attribute ${key} is not in category ${category.code}`,
				);
			}
		}
		for (const attribute of category.attributes) {
			const value = values[attribute.key];
			const at = `attributes.${attribute.key}`;
			const missing =
				value === undefined ||
				value === null ||
				(typeof value === "string" && value.trim() === "");
			if (missing) {
				if (attribute.required) {
					validator.add(
						at,
						"REQUIRED",
						`${attribute.label} is required`,
					);
				}
				delete values[attribute.key];
				continue;
			}
			switch (attribute.type) {
				case "text":
					if (typeof value !== "string") {
						validator.add(
							at,
							"INVALID_TYPE",
							`${attribute.label} must be a text string`,
						);
					}
					break;
				case "number":
					if (typeof value !== "number" || !Number.isFinite(value)) {
						validator.add(
							at,
							"INVALID_TYPE",
							`${attribute.label} must be a number`,
						);
					}
					break;
				case "boolean":
					if (typeof value !== "boolean") {
						validator.add(
							at,
							"INVALID_TYPE",
							`${attribute.label} must be true or false`,
						);
					}
					break;
				case "select":
					if (
						typeof value !== "string" ||
						!(attribute.options ?? []).includes(value)
					) {
						validator.add(
							at,
							"INVALID_OPTION",
							`${attribute.label} must be one of: ${(attribute.options ?? []).join(", ")}`,
						);
					}
					break;
			}
		}
		return values;
	}

	// ── Audit (before/after allowlist snapshots) ────────────────────

	private categorySnapshot(
		category: ListingCategory,
	): Record<string, unknown> {
		return {
			code: category.code,
			name: category.name,
			parentCode: category.parentCode ?? null,
			attributeCount: category.attributes.length,
			attributeKeys: category.attributes.map((attribute) => attribute.key),
		};
	}

	/**
	 * Allowlist snapshot: the poster's phone is masked to its last
	 * three digits, internal attributes (cost/warehouse/supplier…)
	 * are dropped and credential-shaped attribute keys are masked
	 * before anything reaches the trail.
	 */
	private listingSnapshot(listing: Listing): Record<string, unknown> {
		const attributes: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(
			publicAttributes(listing.attributes),
		)) {
			attributes[key] =
				isSensitiveKey(key) || /credential|private|auth/i.test(key)
					? REDACTED
					: redactValue(value);
		}
		return {
			status: listing.status,
			categoryCode: listing.categoryCode,
			title: listing.title,
			priceVnd: listing.priceVnd ?? null,
			province: listing.province,
			posterId: listing.posterId,
			posterPhoneMasked: listing.posterPhone
				? `***${listing.posterPhone.slice(-3)}`
				: null,
			imageCount: listing.images.length,
			attributes,
			expiresAt: listing.expiresAt ?? null,
			refreshedAt: listing.refreshedAt ?? null,
			hiddenAt: listing.hiddenAt ?? null,
			approvedBy: listing.approvedBy ?? null,
			rejectedBy: listing.rejectedBy ?? null,
			rejectReason: listing.rejectReason ?? null,
		};
	}

	private reportSnapshot(report: ListingReport): Record<string, unknown> {
		return {
			listingId: report.listingId,
			reporterId: report.reporterId,
			reason: report.reason,
			status: report.status,
			resolvedBy: report.resolvedBy ?? null,
			resolutionNote: report.resolutionNote ?? null,
		};
	}

	private blockSnapshot(block: PosterBlock): Record<string, unknown> {
		return {
			posterId: block.posterId,
			blocked: block.blocked,
			reason: block.reason ?? null,
			blockedBy: block.blockedBy ?? null,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "classifieds",
			objectId,
			module: "classifieds",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
