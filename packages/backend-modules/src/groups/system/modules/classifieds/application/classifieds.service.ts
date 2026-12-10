import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertPhoneVN,
	paginate,
	parsePageQuery,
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
	return title
		.toLowerCase()
		.replace(/đ/g, "d")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim()
		.replace(/\s+/g, " ");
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
				"code phải là slug chữ thường, số và dấu gạch ngang (ví dụ: xe-may)",
			);
		}
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name là bắt buộc");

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
					"parentCode phải là slug của danh mục cha",
				);
			} else if (parentCode === code) {
				validator.add(
					"parentCode",
					"INVALID_PARENT",
					"Danh mục không thể là cha của chính nó",
				);
			} else if (!this.store.getCategory(tenant, parentCode)) {
				validator.add(
					"parentCode",
					"CATEGORY_NOT_FOUND",
					`Danh mục cha ${parentCode} không tồn tại trong site này`,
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
				`Danh mục ${code} đã tồn tại trong site này`,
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
				`Danh mục ${code} không tồn tại trong site này`,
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
				"attributes phải là mảng định nghĩa thuộc tính",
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
					`${at} phải là đối tượng định nghĩa thuộc tính`,
				);
				return;
			}
			const key = typeof entry.key === "string" ? entry.key.trim() : "";
			if (!ATTRIBUTE_KEY_PATTERN.test(key)) {
				validator.add(
					`${at}.key`,
					"INVALID_SLUG",
					`${at}.key phải là slug bắt đầu bằng chữ thường (ví dụ: nam-san-xuat)`,
				);
			} else if (seenKeys.has(key)) {
				validator.add(
					`${at}.key`,
					"DUPLICATE_KEY",
					`Thuộc tính ${key} bị khai báo trùng`,
				);
			}
			seenKeys.add(key);

			const label =
				typeof entry.label === "string" ? entry.label.trim() : "";
			if (!label) {
				validator.add(
					`${at}.label`,
					"REQUIRED",
					`${at}.label là bắt buộc`,
				);
			}

			const type = entry.type as CategoryAttributeType;
			if (!CATEGORY_ATTRIBUTE_TYPES.includes(type)) {
				validator.add(
					`${at}.type`,
					"INVALID_ENUM",
					`${at}.type phải là một trong: ${CATEGORY_ATTRIBUTE_TYPES.join(", ")}`,
				);
			}

			if (
				entry.required !== undefined &&
				typeof entry.required !== "boolean"
			) {
				validator.add(
					`${at}.required`,
					"INVALID_TYPE",
					`${at}.required phải là true hoặc false`,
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
						`${at}.options là bắt buộc với thuộc tính select và phải là mảng chuỗi không rỗng`,
					);
				} else {
					options = rawOptions.map((option) =>
						(option as string).trim(),
					);
					if (new Set(options).size !== options.length) {
						validator.add(
							`${at}.options`,
							"DUPLICATE_OPTION",
							`${at}.options có giá trị trùng`,
						);
					}
				}
			} else if (entry.options !== undefined) {
				validator.add(
					`${at}.options`,
					"INVALID_OPTIONS",
					`${at}.options chỉ dùng cho thuộc tính select`,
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
				"categoryCode là bắt buộc",
			);
		} else {
			category = this.store.getCategory(tenant, categoryCode);
			if (!category) {
				validator.add(
					"categoryCode",
					"CATEGORY_NOT_FOUND",
					`Danh mục ${categoryCode} không tồn tại trong site này`,
				);
			}
		}

		const title =
			typeof input?.title === "string" ? input.title.trim() : "";
		if (!title) validator.add("title", "REQUIRED", "title là bắt buộc");

		const description =
			typeof input?.description === "string"
				? input.description.trim()
				: "";
		if (!description) {
			validator.add("description", "REQUIRED", "description là bắt buộc");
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
					"priceVnd phải là số nguyên không âm (VNĐ)",
				);
			} else {
				priceVnd = input.priceVnd;
			}
		}

		const province =
			typeof input?.province === "string" ? input.province.trim() : "";
		if (!province)
			validator.add("province", "REQUIRED", "province là bắt buộc");

		const images: string[] = [];
		if (input?.images !== undefined) {
			if (!Array.isArray(input.images)) {
				validator.add(
					"images",
					"INVALID_TYPE",
					"images phải là mảng URL ảnh",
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
							`images[${index}] phải là URL http/https của ảnh`,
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
			validator.add("posterId", "REQUIRED", "posterId là bắt buộc");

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
				"attributes phải là đối tượng",
			);
		}
		validator.throwIfInvalid();

		// CLS-05 anti-spam gates, after payload validation.
		const block = this.store.getPosterBlock(tenant, posterId);
		if (block?.blocked) {
			throw new ApiError(
				"POSTER_BLOCKED",
				"Tài khoản người đăng đang bị khóa, không đăng tin được",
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
				"Tin trùng nội dung với tin đã đăng trong 7 ngày qua",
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
				`Người đăng đã có ${MAX_PENDING_PER_POSTER} tin chờ duyệt, hãy đợi duyệt xong mới đăng tiếp`,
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
				`Tin ${listingId} không tồn tại trong site này`,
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
				`status phải là một trong: ${LISTING_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: `status phải là một trong: ${LISTING_STATUSES.join(", ")}`,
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
					(!query.province || listing.province === query.province) &&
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
				"reason là bắt buộc khi từ chối tin",
				400,
				{
					fields: [
						{
							field: "reason",
							code: "REQUIRED",
							message: "reason là bắt buộc khi từ chối tin",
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

	/** Gia hạn: +30 days from max(now, current expiry). */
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
				`Tin đang ${listing.status} không gia hạn được; chỉ tin đã duyệt/ẩn/hết hạn mới gia hạn`,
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

	/** Làm mới: bump refreshedAt, at most once per 24 hours. */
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
				`Tin đang ${listing.status} không làm mới được; chỉ tin đã duyệt mới làm mới`,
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
				"Tin chỉ được làm mới 1 lần trong 24 giờ",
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
			validator.add("listingId", "REQUIRED", "listingId là bắt buộc");
		} else if (!this.store.getListing(tenant, listingId)) {
			validator.add(
				"listingId",
				"LISTING_NOT_FOUND",
				`Tin ${listingId} không tồn tại trong site này`,
			);
		}
		const reporterId =
			typeof input?.reporterId === "string"
				? input.reporterId.trim()
				: "";
		if (!reporterId) {
			validator.add("reporterId", "REQUIRED", "reporterId là bắt buộc");
		}
		const reason =
			typeof input?.reason === "string" ? input.reason.trim() : "";
		if (!reason) validator.add("reason", "REQUIRED", "reason là bắt buộc");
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
				"Bạn đã báo cáo tin này và báo cáo đang chờ xử lý",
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
				`status phải là một trong: ${REPORT_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: `status phải là một trong: ${REPORT_STATUSES.join(", ")}`,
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
				`Báo cáo ${reportId} không tồn tại trong site này`,
				404,
				{ reportId },
			);
		}
		const target = input?.status;
		if (target !== "resolved" && target !== "dismissed") {
			throw new ApiError(
				"VALIDATION_FAILED",
				"status phải là resolved hoặc dismissed",
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: "status phải là resolved hoặc dismissed",
						},
					],
				},
			);
		}
		if (report.status !== "open") {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Báo cáo đã ${report.status}, không xử lý lại được`,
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
			`Không chuyển được tin từ ${listing.status} sang ${to}`,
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
				"attributes phải là đối tượng",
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
					`Thuộc tính ${key} không có trong danh mục ${category.code}`,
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
						`${attribute.label} là bắt buộc`,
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
							`${attribute.label} phải là chuỗi văn bản`,
						);
					}
					break;
				case "number":
					if (typeof value !== "number" || !Number.isFinite(value)) {
						validator.add(
							at,
							"INVALID_TYPE",
							`${attribute.label} phải là số`,
						);
					}
					break;
				case "boolean":
					if (typeof value !== "boolean") {
						validator.add(
							at,
							"INVALID_TYPE",
							`${attribute.label} phải là true hoặc false`,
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
							`${attribute.label} phải là một trong: ${(attribute.options ?? []).join(", ")}`,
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
