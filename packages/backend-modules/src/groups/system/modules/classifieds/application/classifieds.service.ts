import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertPhoneVN,
	paginate,
	parsePageQuery,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	ATTRIBUTE_KEY_PATTERN,
	CATEGORY_ATTRIBUTE_TYPES,
	CLASSIFIEDS_BLUEPRINT,
	DUPLICATE_WINDOW_MS,
	LISTING_STATUSES,
	LISTING_TTL_MS,
	MAX_PENDING_PER_POSTER,
	REFRESH_INTERVAL_MS,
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
	posterPhone?: unknown;
}

export interface ListListingsQuery {
	categoryCode?: string;
	status?: string;
	province?: string;
	posterId?: string;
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
	page?: unknown;
	pageSize?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidImageUrl(value: string): boolean {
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
		this.audit(tenant, options, "classifieds.category-created", code, {
			code,
			name,
			parentCode,
			attributeCount: attributes.length,
		});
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

		const description =
			typeof input?.description === "string"
				? input.description.trim()
				: "";
		if (!description) {
			validator.add("description", "REQUIRED", "description is required");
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

		const images: string[] = [];
		if (input?.images !== undefined) {
			if (!Array.isArray(input.images)) {
				validator.add(
					"images",
					"INVALID_TYPE",
					"images must be an array URL image",
				);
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
				now - listing.createdAt < DUPLICATE_WINDOW_MS &&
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
		if (pendingCount >= MAX_PENDING_PER_POSTER) {
			throw new ApiError(
				"POSTER_PENDING_LIMIT",
				`The poster already has ${MAX_PENDING_PER_POSTER} listings pending review; wait for review to finish before posting more`,
				429,
				{ posterId, pendingCount, limit: MAX_PENDING_PER_POSTER },
			);
		}

		const listing: Listing = {
			id: randomUUID(),
			tenantId: tenant,
			categoryCode,
			title,
			description,
			...(priceVnd !== undefined ? { priceVnd } : {}),
			province,
			images,
			attributes,
			posterId,
			posterPhone,
			status: "pending",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertListing(listing);
		this.audit(tenant, options, "classifieds.listing-created", listing.id, {
			categoryCode,
			posterId,
			province,
			priceVnd,
		});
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
					(!query.posterId || listing.posterId === query.posterId),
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
			expiresAt: now + LISTING_TTL_MS,
			refreshedAt: now,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(
			tenant,
			options,
			"classifieds.listing-approved",
			listing.id,
			{
				categoryCode: listing.categoryCode,
				posterId: listing.posterId,
				expiresAt: updated.expiresAt,
			},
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
			{
				categoryCode: listing.categoryCode,
				posterId: listing.posterId,
				reason,
			},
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
			expiresAt: Math.max(now, listing.expiresAt ?? now) + LISTING_TTL_MS,
			updatedAt: now,
		};
		this.store.updateListing(updated);
		this.audit(tenant, options, "classifieds.listing-renewed", listing.id, {
			posterId: listing.posterId,
			expiresAt: updated.expiresAt,
		});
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
		if (now - lastRefresh < REFRESH_INTERVAL_MS) {
			throw new ApiError(
				"LISTING_REFRESH_TOO_SOON",
				"Listing can only be refreshed once every 24 hours",
				429,
				{
					listingId: listing.id,
					refreshedAt: lastRefresh,
					nextRefreshAt: lastRefresh + REFRESH_INTERVAL_MS,
					retryAfterMs: lastRefresh + REFRESH_INTERVAL_MS - now,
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
			{
				posterId: listing.posterId,
				refreshedAt: now,
			},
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
		this.audit(tenant, options, "classifieds.listing-hidden", listing.id, {
			posterId: listing.posterId,
		});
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
		this.audit(tenant, options, "classifieds.listing-shown", listing.id, {
			posterId: listing.posterId,
		});
		return updated;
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
		this.audit(tenant, options, "classifieds.report-created", report.id, {
			listingId,
			reporterId,
			reason,
		});
		return report;
	}

	listReports(
		tenantId: string,
		query: ListReportsQuery = {},
	): PaginatedResult<ListingReport> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (
			query.status !== undefined &&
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
		const filtered = this.store
			.listReports(tenant)
			.filter(
				(report) =>
					(!query.status || report.status === query.status) &&
					(!query.listingId || report.listingId === query.listingId),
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
		this.audit(tenant, options, "classifieds.report-resolved", report.id, {
			listingId: report.listingId,
			status: target,
		});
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
		this.store.upsertPosterBlock(block);
		this.audit(tenant, options, "classifieds.poster-blocked", poster, {
			posterId: poster,
			reason: reason || undefined,
		});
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
		this.store.upsertPosterBlock(block);
		this.audit(tenant, options, "classifieds.poster-unblocked", poster, {
			posterId: poster,
		});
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
				{ posterId: listing.posterId, expiresAt: listing.expiresAt },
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

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "classifieds",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
