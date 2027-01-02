import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertOptionalEmail,
	assertPhoneVN,
	paginate,
	parsePageQuery,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	LEAD_STATUSES,
	LEAD_TRANSITIONS,
	LEGAL_STATUSES,
	LISTING_KINDS,
	LISTING_STATUSES,
	PROJECT_STATUSES,
	PROPERTY_DIRECTIONS,
	PROPERTY_TYPES,
	REAL_ESTATE_BLUEPRINT,
	REAL_ESTATE_CODE_PATTERN,
	type LeadStatus,
	type LegalStatus,
	type ListingKind,
	type ListingSearchItem,
	type ListingStatus,
	type ProjectStatus,
	type Property,
	type PropertyDirection,
	type PropertyListing,
	type PropertyType,
	type RealEstateLead,
	type RealEstateProject,
} from "../domain/real-estate";
import type { RealEstateStore } from "./real-estate-store";

/** Minimal seam to website-packs for RE-07 blueprint registration. */
export interface BlueprintRegistrar {
	registerBlueprint(input: unknown): unknown;
}

export interface RealEstateServiceDeps {
	audit?: AuditStore;
	/** WebsitePacksService; when injected the blueprint is registered. */
	websitePacks?: BlueprintRegistrar;
	/** Clock override for tests (expiry / featured windows). */
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export type BlueprintRegistrationStatus =
	"registered" | "already-registered" | "not-wired" | "failed";

export interface BlueprintRegistration {
	status: BlueprintRegistrationStatus;
	code: string;
	/** Present when status is "failed" (e.g. slug not in registry yet). */
	errorCode?: string;
	errorMessage?: string;
}

export interface CreateProjectInput {
	code?: unknown;
	name?: unknown;
	developer?: unknown;
	province?: unknown;
	district?: unknown;
	status?: unknown;
}

export interface CreatePropertyInput {
	code?: unknown;
	title?: unknown;
	projectCode?: unknown;
	type?: unknown;
	province?: unknown;
	district?: unknown;
	ward?: unknown;
	address?: unknown;
	lat?: unknown;
	lng?: unknown;
	areaM2?: unknown;
	bedrooms?: unknown;
	bathrooms?: unknown;
	legalStatus?: unknown;
	direction?: unknown;
	media?: unknown;
	priceVnd?: unknown;
}

export interface ListPropertiesQuery {
	province?: unknown;
	district?: unknown;
	type?: unknown;
	projectCode?: unknown;
	page?: unknown;
	pageSize?: unknown;
}

export interface CreateListingInput {
	propertyCode?: unknown;
	kind?: unknown;
	priceVnd?: unknown;
	status?: unknown;
	featuredUntil?: unknown;
	expiresAt?: unknown;
}

export interface ListListingsQuery {
	status?: unknown;
	kind?: unknown;
	propertyCode?: unknown;
	page?: unknown;
	pageSize?: unknown;
}

export interface SearchListingsQuery {
	province?: unknown;
	district?: unknown;
	type?: unknown;
	kind?: unknown;
	priceMin?: unknown;
	priceMax?: unknown;
	areaMin?: unknown;
	areaMax?: unknown;
	/** Minimum bedrooms (bedroomsMin is accepted as an alias). */
	bedrooms?: unknown;
	bedroomsMin?: unknown;
	page?: unknown;
	pageSize?: unknown;
}

export interface RejectListingInput {
	rejectReason?: unknown;
	reason?: unknown;
}

export interface RenewListingInput {
	expiresAt?: unknown;
	days?: unknown;
}

export interface SetFeaturedInput {
	featuredUntil?: unknown;
	days?: unknown;
}

export interface CreateLeadInput {
	listingId?: unknown;
	propertyCode?: unknown;
	name?: unknown;
	phone?: unknown;
	email?: unknown;
	message?: unknown;
	crmLeadId?: unknown;
}

export interface ListLeadsQuery {
	status?: unknown;
	listingId?: unknown;
	propertyCode?: unknown;
	page?: unknown;
	pageSize?: unknown;
}

export interface UpdateLeadInput {
	status?: unknown;
	crmLeadId?: unknown;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LISTING_DAYS = 30;
const DEFAULT_FEATURED_DAYS = 7;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidMediaUrl(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/** Newest first; insertion index breaks same-millisecond ties. */
function sortNewest<T extends { createdAt: number }>(items: T[]): T[] {
	return items
		.map((item, index) => ({ item, index }))
		.sort(
			(a, b) => b.item.createdAt - a.item.createdAt || b.index - a.index,
		)
		.map(({ item }) => item);
}

/**
 * Real estate service (RE-01/02/03/05/07).
 *
 * Every input is validated at the boundary and ALL field errors are
 * reported together (VALIDATION_FAILED with details.fields), matching
 * the repo validation standard. Listings past expiresAt read as
 * expired on get/list/search (persisted lazily, once). Search only
 * returns approved, unexpired listings, featured first, then newest.
 *
 * Leads are stored here with a care workflow; crmLeadId is the seam
 * to customer-crm (link only — CRM is never written from here).
 *
 * On construction the 'real-estate' blueprint is registered into
 * WebsitePacksService when injected; a duplicate registration is
 * skipped, and a registry that does not know the real-estate slug yet
 * is reported via blueprintRegistration instead of crashing boot.
 */
export class RealEstateService {
	readonly blueprintRegistration: BlueprintRegistration;

	constructor(
		private readonly store: RealEstateStore,
		private readonly deps: RealEstateServiceDeps = {},
	) {
		this.blueprintRegistration = this.registerBlueprint();
	}

	// ── RE-07: blueprint ───────────────────────────────────────────

	getBlueprint() {
		return {
			blueprint: structuredClone(REAL_ESTATE_BLUEPRINT),
			registration: { ...this.blueprintRegistration },
		};
	}

	private registerBlueprint(): BlueprintRegistration {
		if (!this.deps.websitePacks) {
			return { status: "not-wired", code: REAL_ESTATE_BLUEPRINT.code };
		}
		try {
			this.deps.websitePacks.registerBlueprint(
				structuredClone(REAL_ESTATE_BLUEPRINT),
			);
			return { status: "registered", code: REAL_ESTATE_BLUEPRINT.code };
		} catch (error) {
			if (
				error instanceof ApiError &&
				error.code === "BLUEPRINT_EXISTS"
			) {
				return {
					status: "already-registered",
					code: REAL_ESTATE_BLUEPRINT.code,
				};
			}
			return {
				status: "failed",
				code: REAL_ESTATE_BLUEPRINT.code,
				errorCode: error instanceof ApiError ? error.code : "UNKNOWN",
				errorMessage:
					error instanceof Error ? error.message : String(error),
			};
		}
	}

	// ── RE-01: projects ────────────────────────────────────────────

	createProject(
		tenantId: string,
		input: CreateProjectInput,
		options: CallOptions = {},
	): RealEstateProject {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const code = this.parseCode(raw.code, "code", v);
		const name = this.requiredString(raw.name, "name", v);
		const developer = this.optionalString(raw.developer, "developer", v);
		const province = this.requiredString(raw.province, "province", v);
		const district = this.requiredString(raw.district, "district", v);
		const status =
			this.optionalEnum(raw.status, "status", PROJECT_STATUSES, v) ??
			"dang-mo-ban";
		v.throwIfInvalid();

		const existingProject = this.store.getProject(tenant, code!);
		if (existingProject) {
			this.audit(
				tenant,
				options,
				"real-estate.project-created",
				existingProject.id,
				{
					code,
					name,
					province,
					district,
					status,
					reasonCode: "PROJECT_EXISTS",
				},
				this.snapshot(existingProject),
				"denied",
			);
			throw new ApiError(
				"PROJECT_EXISTS",
				`Project ${code} already exists in this tenant`,
				409,
				{ code },
			);
		}
		const now = this.now();
		const project: RealEstateProject = {
			id: randomUUID(),
			tenantId: tenant,
			code: code!,
			name: name!,
			developer,
			province: province!,
			district: district!,
			status: status as ProjectStatus,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertProject(project);
		this.audit(
			tenant,
			options,
			"real-estate.project-created",
			project.id,
			this.snapshot(project),
		);
		return project;
	}

	listProjects(tenantId: string): RealEstateProject[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listProjects(tenant)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	getProject(tenantId: string, code: string): RealEstateProject {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const project = this.store.getProject(
			tenant,
			assertNonEmptyString(code, "code"),
		);
		if (!project) {
			throw new ApiError(
				"PROJECT_NOT_FOUND",
				`Project ${code} does not exist`,
				404,
				{
					code,
				},
			);
		}
		return project;
	}

	// ── RE-01: properties ──────────────────────────────────────────

	createProperty(
		tenantId: string,
		input: CreatePropertyInput,
		options: CallOptions = {},
	): Property {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const code = this.parseCode(raw.code, "code", v);
		const title = this.requiredString(raw.title, "title", v);
		const projectCode =
			raw.projectCode === undefined || raw.projectCode === null
				? undefined
				: this.parseCode(raw.projectCode, "projectCode", v);
		const type = this.requiredEnum(raw.type, "type", PROPERTY_TYPES, v);
		const province = this.requiredString(raw.province, "province", v);
		const district = this.requiredString(raw.district, "district", v);
		const ward = this.optionalString(raw.ward, "ward", v);
		const address = this.optionalString(raw.address, "address", v);
		const lat = this.optionalNumber(raw.lat, "lat", v, {
			min: -90,
			max: 90,
		});
		const lng = this.optionalNumber(raw.lng, "lng", v, {
			min: -180,
			max: 180,
		});
		if ((raw.lat === undefined) !== (raw.lng === undefined)) {
			v.add(
				raw.lat === undefined ? "lat" : "lng",
				"REQUIRED",
				"lat and lng must be provided together",
			);
		}
		const areaM2 = this.requiredNumber(raw.areaM2, "areaM2", v, {
			exclusiveMin: 0,
		});
		const bedrooms = this.optionalNumber(raw.bedrooms, "bedrooms", v, {
			min: 0,
			integer: true,
		});
		const bathrooms = this.optionalNumber(raw.bathrooms, "bathrooms", v, {
			min: 0,
			integer: true,
		});
		const legalStatus = this.requiredEnum(
			raw.legalStatus,
			"legalStatus",
			LEGAL_STATUSES,
			v,
		);
		const direction = this.optionalEnum(
			raw.direction,
			"direction",
			PROPERTY_DIRECTIONS,
			v,
		);
		const media = this.parseMedia(raw.media, v);
		const priceVnd = this.requiredNumber(raw.priceVnd, "priceVnd", v, {
			min: 0,
			integer: true,
		});
		v.throwIfInvalid();

		const existingProperty = this.store.getProperty(tenant, code!);
		if (existingProperty) {
			this.audit(
				tenant,
				options,
				"real-estate.property-created",
				existingProperty.id,
				{
					code,
					title,
					projectCode,
					type,
					province,
					district,
					priceVnd,
					reasonCode: "PROPERTY_EXISTS",
				},
				this.snapshot(existingProperty),
				"denied",
			);
			throw new ApiError(
				"PROPERTY_EXISTS",
				`Property ${code} already exists in this tenant`,
				409,
				{ code },
			);
		}
		if (projectCode && !this.store.getProject(tenant, projectCode)) {
			throw new ApiError(
				"PROJECT_NOT_FOUND",
				`Project ${projectCode} does not exist`,
				404,
				{ code: projectCode },
			);
		}
		const now = this.now();
		const property: Property = {
			id: randomUUID(),
			tenantId: tenant,
			code: code!,
			title: title!,
			projectCode,
			type: type as PropertyType,
			province: province!,
			district: district!,
			ward,
			address,
			lat,
			lng,
			areaM2: areaM2!,
			bedrooms,
			bathrooms,
			legalStatus: legalStatus as LegalStatus,
			direction: direction as PropertyDirection | undefined,
			media,
			priceVnd: priceVnd!,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertProperty(property);
		this.audit(
			tenant,
			options,
			"real-estate.property-created",
			property.id,
			this.snapshot(property),
			projectCode
				? this.snapshot(this.store.getProject(tenant, projectCode))
				: undefined,
		);
		return property;
	}

	listProperties(
		tenantId: string,
		query: ListPropertiesQuery = {},
	): PaginatedResult<Property> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const province = this.optionalString(query.province, "province", v);
		const district = this.optionalString(query.district, "district", v);
		const type = this.optionalEnum(query.type, "type", PROPERTY_TYPES, v);
		const projectCode = this.optionalString(
			query.projectCode,
			"projectCode",
			v,
		);
		v.throwIfInvalid();
		const filtered = sortNewest(
			this.store
				.listProperties(tenant)
				.filter(
					(p) =>
						(!province || sameText(p.province, province)) &&
						(!district || sameText(p.district, district)) &&
						(!type || p.type === type) &&
						(!projectCode || p.projectCode === projectCode),
				),
		);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			filtered.slice(start, start + page.pageSize),
			filtered.length,
			page,
		);
	}

	getProperty(tenantId: string, code: string): Property {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const property = this.store.getProperty(
			tenant,
			assertNonEmptyString(code, "code"),
		);
		if (!property) {
			throw new ApiError(
				"PROPERTY_NOT_FOUND",
				`Property ${code} does not exist`,
				404,
				{ code },
			);
		}
		return property;
	}

	// ── RE-02: listings ────────────────────────────────────────────

	createListing(
		tenantId: string,
		input: CreateListingInput,
		options: CallOptions = {},
	): PropertyListing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const now = this.now();
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const propertyCode = this.parseCode(
			raw.propertyCode,
			"propertyCode",
			v,
		);
		const kind = this.requiredEnum(raw.kind, "kind", LISTING_KINDS, v);
		const priceVnd = this.optionalNumber(raw.priceVnd, "priceVnd", v, {
			min: 0,
			integer: true,
		});
		let status: ListingStatus = "draft";
		if (raw.status !== undefined) {
			const parsed = this.optionalEnum(
				raw.status,
				"status",
				LISTING_STATUSES,
				v,
			);
			if (parsed && parsed !== "draft" && parsed !== "pending") {
				v.add(
					"status",
					"INVALID_TRANSITION",
					"New listings can only be created in draft or pending status",
				);
			} else if (parsed) {
				status = parsed as ListingStatus;
			}
		}
		const expiresAt =
			this.optionalDate(raw.expiresAt, "expiresAt", v) ??
			now +
				getNumberSetting(tenant, "realEstate.listingDays", DEFAULT_LISTING_DAYS) *
					DAY_MS;
		if (raw.expiresAt !== undefined && expiresAt <= now) {
			v.add(
				"expiresAt",
				"MUST_BE_FUTURE",
				"expiresAt must be in the future",
			);
		}
		const featuredUntil = this.optionalDate(
			raw.featuredUntil,
			"featuredUntil",
			v,
		);
		if (featuredUntil !== undefined && featuredUntil <= now) {
			v.add(
				"featuredUntil",
				"MUST_BE_FUTURE",
				"featuredUntil must be in the future",
			);
		}
		v.throwIfInvalid();

		const property = this.getProperty(tenant, propertyCode!);
		const listing: PropertyListing = {
			id: randomUUID(),
			tenantId: tenant,
			propertyCode: property.code,
			kind: kind as ListingKind,
			priceVnd: priceVnd ?? property.priceVnd,
			status,
			featuredUntil,
			expiresAt,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertListing(listing);
		this.audit(
			tenant,
			options,
			"real-estate.listing-created",
			listing.id,
			this.snapshot(listing),
			this.snapshot(property),
		);
		return listing;
	}

	listListings(
		tenantId: string,
		query: ListListingsQuery = {},
		options: CallOptions = {},
	): PaginatedResult<PropertyListing> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const status = this.optionalEnum(
			query.status,
			"status",
			LISTING_STATUSES,
			v,
		);
		const kind = this.optionalEnum(query.kind, "kind", LISTING_KINDS, v);
		const propertyCode = this.optionalString(
			query.propertyCode,
			"propertyCode",
			v,
		);
		v.throwIfInvalid();
		const filtered = sortNewest(
			this.store
				.listListings(tenant)
				.map((listing) => this.refreshExpiry(tenant, listing, options))
				.filter(
					(l) =>
						(!status || l.status === status) &&
						(!kind || l.kind === kind) &&
						(!propertyCode || l.propertyCode === propertyCode),
				),
		);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			filtered.slice(start, start + page.pageSize),
			filtered.length,
			page,
		);
	}

	getListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): PropertyListing {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const listing = this.store.getListing(
			tenant,
			assertNonEmptyString(listingId, "listingId"),
		);
		if (!listing) {
			throw new ApiError(
				"LISTING_NOT_FOUND",
				`Listing ${listingId} does not exist`,
				404,
				{ listingId },
			);
		}
		return this.refreshExpiry(tenant, listing, options);
	}

	submitListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): PropertyListing {
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["draft", "rejected"],
			"pending",
			options,
			"real-estate.listing-submitted",
		);
		listing.status = "pending";
		listing.rejectReason = undefined;
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-submitted",
			{},
			before,
		);
	}

	approveListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): PropertyListing {
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["pending"],
			"approved",
			options,
			"real-estate.listing-approved",
		);
		listing.status = "approved";
		listing.approvedAt = this.now();
		listing.approvedBy = options.actorId;
		listing.rejectReason = undefined;
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-approved",
			{},
			before,
		);
	}

	rejectListing(
		tenantId: string,
		listingId: string,
		input: RejectListingInput,
		options: CallOptions = {},
	): PropertyListing {
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const reason = this.requiredString(
			raw.rejectReason ?? raw.reason,
			"rejectReason",
			v,
		);
		v.throwIfInvalid();
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["pending"],
			"rejected",
			options,
			"real-estate.listing-rejected",
		);
		listing.status = "rejected";
		listing.rejectReason = reason;
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-rejected",
			{ hasRejectReason: Boolean(reason) },
			before,
		);
	}

	hideListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): PropertyListing {
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["approved", "pending"],
			"hidden",
			options,
			"real-estate.listing-hidden",
		);
		listing.status = "hidden";
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-hidden",
			{},
			before,
		);
	}

	unhideListing(
		tenantId: string,
		listingId: string,
		options: CallOptions = {},
	): PropertyListing {
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["hidden"],
			"approved",
			options,
			"real-estate.listing-unhidden",
		);
		listing.status =
			listing.approvedAt && listing.expiresAt > this.now()
				? "approved"
				: listing.expiresAt > this.now()
					? "pending"
					: "expired";
		if (listing.status === "expired")
			listing.statusBeforeExpiry = "pending";
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-unhidden",
			{},
			before,
		);
	}

	/** Renewal: new expiry (explicit date or days); restores pre-expiry state. */
	renewListing(
		tenantId: string,
		listingId: string,
		input: RenewListingInput = {},
		options: CallOptions = {},
	): PropertyListing {
		const now = this.now();
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const explicit = this.optionalDate(raw.expiresAt, "expiresAt", v);
		const days = this.optionalNumber(raw.days, "days", v, {
			min: 1,
			max: 3650,
			integer: true,
		});
		if (explicit !== undefined && explicit <= now) {
			v.add(
				"expiresAt",
				"MUST_BE_FUTURE",
				"expiresAt must be in the future",
			);
		}
		v.throwIfInvalid();
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["approved", "pending", "expired", "hidden"],
			"approved",
			options,
			"real-estate.listing-renewed",
		);
		const base = Math.max(now, listing.expiresAt);
		listing.expiresAt =
			explicit ??
			base +
				(days ??
					getNumberSetting(tenantId, "realEstate.listingDays", DEFAULT_LISTING_DAYS)) *
					DAY_MS;
		if (listing.status === "expired") {
			listing.status = listing.statusBeforeExpiry ?? "approved";
			listing.statusBeforeExpiry = undefined;
		}
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-renewed",
			{ expiresAt: listing.expiresAt },
			before,
		);
	}

	/** Featured package: set/clear featuredUntil on an approved listing. */
	setFeatured(
		tenantId: string,
		listingId: string,
		input: SetFeaturedInput = {},
		options: CallOptions = {},
	): PropertyListing {
		const now = this.now();
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const clear = raw.featuredUntil === null;
		const explicit = clear
			? undefined
			: this.optionalDate(raw.featuredUntil, "featuredUntil", v);
		const days = this.optionalNumber(raw.days, "days", v, {
			min: 1,
			max: 3650,
			integer: true,
		});
		if (explicit !== undefined && explicit <= now) {
			v.add(
				"featuredUntil",
				"MUST_BE_FUTURE",
				"featuredUntil must be in the future",
			);
		}
		v.throwIfInvalid();
		const listing = this.getListing(tenantId, listingId, options);
		const before = this.snapshot(listing);
		this.assertListingTransition(
			listing,
			["approved"],
			"approved",
			options,
			"real-estate.listing-featured",
		);
		listing.featuredUntil = clear
			? undefined
			: (explicit ??
					now +
						(days ??
							getNumberSetting(tenantId, "realEstate.featuredDays", DEFAULT_FEATURED_DAYS)) *
							DAY_MS);
		return this.saveListing(
			listing,
			options,
			"real-estate.listing-featured",
			{ featuredUntil: listing.featuredUntil ?? null },
			before,
		);
	}

	// ── RE-03: search ──────────────────────────────────────────────

	searchListings(
		tenantId: string,
		query: SearchListingsQuery = {},
		options: CallOptions = {},
	): PaginatedResult<ListingSearchItem> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const now = this.now();
		const v = new FieldValidator();
		const province = this.optionalString(query.province, "province", v);
		const district = this.optionalString(query.district, "district", v);
		const type = this.optionalEnum(query.type, "type", PROPERTY_TYPES, v);
		const kind = this.optionalEnum(query.kind, "kind", LISTING_KINDS, v);
		const priceMin = this.queryNumber(query.priceMin, "priceMin", v, {
			min: 0,
		});
		const priceMax = this.queryNumber(query.priceMax, "priceMax", v, {
			min: 0,
		});
		const areaMin = this.queryNumber(query.areaMin, "areaMin", v, {
			min: 0,
		});
		const areaMax = this.queryNumber(query.areaMax, "areaMax", v, {
			min: 0,
		});
		const bedrooms = this.queryNumber(
			query.bedroomsMin ?? query.bedrooms,
			"bedrooms",
			v,
			{ min: 0, integer: true },
		);
		if (
			priceMin !== undefined &&
			priceMax !== undefined &&
			priceMin > priceMax
		) {
			v.add(
				"priceMin",
				"INVALID_RANGE",
				"priceMin must not be greater than priceMax",
			);
		}
		if (
			areaMin !== undefined &&
			areaMax !== undefined &&
			areaMin > areaMax
		) {
			v.add(
				"areaMin",
				"INVALID_RANGE",
				"areaMin must not be greater than areaMax",
			);
		}
		v.throwIfInvalid();

		const properties = new Map(
			this.store.listProperties(tenant).map((p) => [p.code, p]),
		);
		const matched: ListingSearchItem[] = [];
		for (const raw of this.store.listListings(tenant)) {
			const listing = this.refreshExpiry(tenant, raw, options);
			if (listing.status !== "approved" || listing.expiresAt <= now)
				continue;
			const property = properties.get(listing.propertyCode);
			if (!property) continue;
			if (province && !sameText(property.province, province)) continue;
			if (district && !sameText(property.district, district)) continue;
			if (type && property.type !== type) continue;
			if (kind && listing.kind !== kind) continue;
			if (priceMin !== undefined && listing.priceVnd < priceMin) continue;
			if (priceMax !== undefined && listing.priceVnd > priceMax) continue;
			if (areaMin !== undefined && property.areaM2 < areaMin) continue;
			if (areaMax !== undefined && property.areaM2 > areaMax) continue;
			if (bedrooms !== undefined && (property.bedrooms ?? 0) < bedrooms) {
				continue;
			}
			matched.push({
				...listing,
				featured:
					listing.featuredUntil !== undefined &&
					listing.featuredUntil > now,
				property,
			});
		}
		// Featured first, then newest (stable tie-break by position).
		const sorted = matched
			.map((item, index) => ({ item, index }))
			.sort(
				(a, b) =>
					Number(b.item.featured) - Number(a.item.featured) ||
					b.item.createdAt - a.item.createdAt ||
					b.index - a.index,
			)
			.map(({ item }) => item);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			sorted.slice(start, start + page.pageSize),
			sorted.length,
			page,
		);
	}

	// ── RE-05: leads ───────────────────────────────────────────────

	createLead(
		tenantId: string,
		input: CreateLeadInput,
		options: CallOptions = {},
	): RealEstateLead {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const raw = isRecord(input) ? input : {};
		const listingId = this.optionalString(raw.listingId, "listingId", v);
		let propertyCode =
			raw.propertyCode === undefined || raw.propertyCode === null
				? undefined
				: this.parseCode(raw.propertyCode, "propertyCode", v);
		if (!listingId && !propertyCode) {
			v.add(
				"listingId",
				"REQUIRED",
				"Required: listingId or propertyCode to attach an interested customer",
			);
		}
		const name = this.requiredString(raw.name, "name", v);
		let phone: string | undefined;
		v.check(() => {
			phone = assertPhoneVN(raw.phone, "phone");
		});
		let email: string | undefined;
		v.check(() => {
			email = assertOptionalEmail(raw.email, "email");
		});
		const message = this.optionalString(raw.message, "message", v);
		const crmLeadId = this.optionalString(raw.crmLeadId, "crmLeadId", v);
		v.throwIfInvalid();

		if (listingId) {
			const listing = this.getListing(tenant, listingId, options);
			if (propertyCode && propertyCode !== listing.propertyCode) {
				this.audit(
					tenant,
					options,
					"real-estate.lead-created",
					listing.id,
					{
						listingId,
						propertyCode,
						phoneLast4: phone?.slice(-4),
						hasEmail: Boolean(email),
						reasonCode: "PROPERTY_CODE_MISMATCH",
					},
					this.snapshot(listing),
					"denied",
				);
				throw new ApiError(
					"VALIDATION_FAILED",
					"propertyCode does not match the listing",
					400,
					{
						fields: [
							{
								field: "propertyCode",
								code: "MISMATCH",
								message: `propertyCode must be ${listing.propertyCode} per the listing`,
							},
						],
					},
				);
			}
			propertyCode = listing.propertyCode;
		} else if (propertyCode) {
			this.getProperty(tenant, propertyCode);
		}

		const now = this.now();
		const lead: RealEstateLead = {
			id: randomUUID(),
			tenantId: tenant,
			listingId,
			propertyCode,
			name: name!,
			phone: phone!,
			email,
			message,
			status: "new",
			crmLeadId,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertLead(lead);
		this.audit(tenant, options, "real-estate.lead-created", lead.id, {
			...this.snapshot(lead),
			hasMessage: Boolean(lead.message),
		});
		return lead;
	}

	listLeads(
		tenantId: string,
		query: ListLeadsQuery = {},
	): PaginatedResult<RealEstateLead> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const status = this.optionalEnum(
			query.status,
			"status",
			LEAD_STATUSES,
			v,
		);
		const listingId = this.optionalString(query.listingId, "listingId", v);
		const propertyCode = this.optionalString(
			query.propertyCode,
			"propertyCode",
			v,
		);
		v.throwIfInvalid();
		const filtered = sortNewest(
			this.store
				.listLeads(tenant)
				.filter(
					(l) =>
						(!status || l.status === status) &&
						(!listingId || l.listingId === listingId) &&
						(!propertyCode || l.propertyCode === propertyCode),
				),
		);
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			filtered.slice(start, start + page.pageSize),
			filtered.length,
			page,
		);
	}

	getLead(tenantId: string, leadId: string): RealEstateLead {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const lead = this.store.getLead(
			tenant,
			assertNonEmptyString(leadId, "leadId"),
		);
		if (!lead) {
			throw new ApiError(
				"LEAD_NOT_FOUND",
				`Interested customer ${leadId} does not exist`,
				404,
				{
					leadId,
				},
			);
		}
		return lead;
	}

	transitionLead(
		tenantId: string,
		leadId: string,
		to: unknown,
		options: CallOptions = {},
	): RealEstateLead {
		const v = new FieldValidator();
		const target = this.requiredEnum(to, "status", LEAD_STATUSES, v);
		v.throwIfInvalid();
		const lead = this.getLead(tenantId, leadId);
		const before = this.snapshot(lead);
		const allowed = LEAD_TRANSITIONS[lead.status];
		if (!allowed.includes(target as LeadStatus)) {
			this.audit(
				lead.tenantId,
				options,
				"real-estate.lead-transitioned",
				lead.id,
				{
					status: target,
					allowed: [...allowed],
					reasonCode: "INVALID_TRANSITION",
				},
				before,
				"denied",
			);
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot transition interested customer from ${lead.status} sang ${target}`,
				409,
				{ from: lead.status, to: target, allowed: [...allowed] },
			);
		}
		lead.status = target as LeadStatus;
		lead.updatedAt = this.now();
		this.store.updateLead(lead);
		this.audit(
			lead.tenantId,
			options,
			"real-estate.lead-transitioned",
			lead.id,
			this.snapshot(lead),
			before,
		);
		return lead;
	}

	/** Link/unlink the mirrored customer-crm lead (seam only). */
	updateLead(
		tenantId: string,
		leadId: string,
		input: UpdateLeadInput,
		options: CallOptions = {},
	): RealEstateLead {
		const raw = isRecord(input) ? input : {};
		let lead = this.getLead(tenantId, leadId);
		if (raw.status !== undefined) {
			lead = this.transitionLead(tenantId, leadId, raw.status, options);
		}
		if ("crmLeadId" in raw) {
			const v = new FieldValidator();
			const crmLeadId =
				raw.crmLeadId === null
					? undefined
					: this.requiredString(raw.crmLeadId, "crmLeadId", v);
			v.throwIfInvalid();
			const before = this.snapshot(lead);
			lead.crmLeadId = crmLeadId;
			lead.updatedAt = this.now();
			this.store.updateLead(lead);
			this.audit(
				lead.tenantId,
				options,
				"real-estate.lead-crm-linked",
				lead.id,
				this.snapshot(lead),
				before,
			);
		}
		return lead;
	}

	// ── internals ──────────────────────────────────────────────────

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	/** Approved/pending listings past expiresAt read (and persist) as expired. */
	private refreshExpiry(
		tenant: string,
		listing: PropertyListing,
		options: CallOptions,
	): PropertyListing {
		if (
			(listing.status === "approved" || listing.status === "pending") &&
			listing.expiresAt <= this.now()
		) {
			const before = this.snapshot(listing);
			listing.statusBeforeExpiry = listing.status;
			listing.status = "expired";
			listing.updatedAt = this.now();
			this.store.updateListing(listing);
			this.audit(
				tenant,
				options,
				"real-estate.listing-expired",
				listing.id,
				this.snapshot(listing),
				before,
			);
		}
		return listing;
	}

	private assertListingTransition(
		listing: PropertyListing,
		from: readonly ListingStatus[],
		to: ListingStatus,
		options: CallOptions = {},
		action = "real-estate.listing-transitioned",
	): void {
		if (!from.includes(listing.status)) {
			this.audit(
				listing.tenantId,
				options,
				action,
				listing.id,
				{
					status: to,
					allowedFrom: [...from],
					reasonCode: "INVALID_TRANSITION",
				},
				this.snapshot(listing),
				"denied",
			);
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot transition listing from ${listing.status} sang ${to}`,
				409,
				{ from: listing.status, to, allowedFrom: [...from] },
			);
		}
	}

	private saveListing(
		listing: PropertyListing,
		options: CallOptions,
		action: string,
		extra: Record<string, unknown> = {},
		before?: Record<string, unknown>,
	): PropertyListing {
		listing.updatedAt = this.now();
		this.store.updateListing(listing);
		this.audit(
			listing.tenantId,
			options,
			action,
			listing.id,
			{
				...this.snapshot(listing),
				...extra,
			},
			before,
		);
		return listing;
	}

	private parseCode(
		value: unknown,
		field: string,
		v: FieldValidator,
	): string | undefined {
		if (typeof value !== "string" || value.trim().length === 0) {
			v.add(field, "REQUIRED", `${field} is required`);
			return undefined;
		}
		const code = value.trim();
		if (!REAL_ESTATE_CODE_PATTERN.test(code)) {
			v.add(
				field,
				"INVALID_CODE",
				`${field} may only contain letters, digits, dashes and underscores`,
			);
			return undefined;
		}
		return code;
	}

	private requiredString(
		value: unknown,
		field: string,
		v: FieldValidator,
	): string | undefined {
		if (typeof value !== "string" || value.trim().length === 0) {
			v.add(field, "REQUIRED", `${field} is required`);
			return undefined;
		}
		return value.trim();
	}

	private optionalString(
		value: unknown,
		field: string,
		v: FieldValidator,
	): string | undefined {
		if (value === undefined || value === null || value === "")
			return undefined;
		if (typeof value !== "string") {
			v.add(field, "INVALID_TYPE", `${field} must be a string`);
			return undefined;
		}
		const trimmed = value.trim();
		return trimmed.length > 0 ? trimmed : undefined;
	}

	private requiredEnum<T extends string>(
		value: unknown,
		field: string,
		allowed: readonly T[],
		v: FieldValidator,
	): T | undefined {
		if (typeof value !== "string" || value.trim().length === 0) {
			v.add(field, "REQUIRED", `${field} is required`);
			return undefined;
		}
		return this.optionalEnum(value, field, allowed, v);
	}

	private optionalEnum<T extends string>(
		value: unknown,
		field: string,
		allowed: readonly T[],
		v: FieldValidator,
	): T | undefined {
		if (value === undefined || value === null || value === "")
			return undefined;
		if (typeof value !== "string" || !allowed.includes(value as T)) {
			v.add(
				field,
				"INVALID_ENUM",
				`${field} must be one of: ${allowed.join(", ")}`,
			);
			return undefined;
		}
		return value as T;
	}

	private requiredNumber(
		value: unknown,
		field: string,
		v: FieldValidator,
		rules: NumberRules,
	): number | undefined {
		if (value === undefined || value === null) {
			v.add(field, "REQUIRED", `${field} is required`);
			return undefined;
		}
		return this.optionalNumber(value, field, v, rules);
	}

	private optionalNumber(
		value: unknown,
		field: string,
		v: FieldValidator,
		rules: NumberRules,
	): number | undefined {
		if (value === undefined || value === null) return undefined;
		if (typeof value !== "number" || !Number.isFinite(value)) {
			v.add(field, "INVALID_NUMBER", `${field} must be a valid number`);
			return undefined;
		}
		return checkNumberRules(value, field, v, rules);
	}

	/** Query-string numbers: "1500000000" is accepted, text is not. */
	private queryNumber(
		value: unknown,
		field: string,
		v: FieldValidator,
		rules: NumberRules,
	): number | undefined {
		if (value === undefined || value === null || value === "")
			return undefined;
		const parsed =
			typeof value === "number"
				? value
				: typeof value === "string"
					? Number(value)
					: Number.NaN;
		if (!Number.isFinite(parsed)) {
			v.add(field, "INVALID_NUMBER", `${field} must be a valid number`);
			return undefined;
		}
		return checkNumberRules(parsed, field, v, rules);
	}

	/** Epoch ms number or ISO date/datetime string. */
	private optionalDate(
		value: unknown,
		field: string,
		v: FieldValidator,
	): number | undefined {
		if (value === undefined || value === null) return undefined;
		if (typeof value === "number" && Number.isFinite(value) && value > 0) {
			return Math.trunc(value);
		}
		if (typeof value === "string" && value.trim().length > 0) {
			const parsed = Date.parse(value.trim());
			if (!Number.isNaN(parsed)) return parsed;
		}
		v.add(
			field,
			"INVALID_DATE",
			`${field} must be a valid date/time (ISO or epoch ms)`,
		);
		return undefined;
	}

	private parseMedia(value: unknown, v: FieldValidator): string[] {
		if (value === undefined || value === null) return [];
		if (!Array.isArray(value)) {
			v.add("media", "INVALID_TYPE", "media must be an array URL");
			return [];
		}
		const media: string[] = [];
		value.forEach((entry, index) => {
			if (typeof entry !== "string" || !isValidMediaUrl(entry.trim())) {
				v.add(
					`media[${index}]`,
					"INVALID_URL",
					`media[${index}] must be an http/https URL`,
				);
			} else {
				media.push(entry.trim());
			}
		});
		return media;
	}

	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"address",
					"lat",
					"lng",
					"name",
					"message",
					"rejectReason",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (key === "media" && Array.isArray(entry)) {
				out.mediaCount = entry.length;
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "real-estate",
			objectId,
			module: "real-estate",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}

interface NumberRules {
	min?: number;
	max?: number;
	exclusiveMin?: number;
	integer?: boolean;
}

function checkNumberRules(
	value: number,
	field: string,
	v: FieldValidator,
	rules: NumberRules,
): number | undefined {
	let valid = true;
	if (rules.integer && !Number.isInteger(value)) {
		v.add(field, "NOT_INTEGER", `${field} must be an integer`);
		valid = false;
	}
	if (rules.min !== undefined && value < rules.min) {
		v.add(
			field,
			"TOO_SMALL",
			`${field} must be greater than or equal to ${rules.min}`,
		);
		valid = false;
	}
	if (rules.exclusiveMin !== undefined && value <= rules.exclusiveMin) {
		v.add(
			field,
			"TOO_SMALL",
			`${field} must be greater than ${rules.exclusiveMin}`,
		);
		valid = false;
	}
	if (rules.max !== undefined && value > rules.max) {
		v.add(
			field,
			"TOO_LARGE",
			`${field} must be less than or equal to ${rules.max}`,
		);
		valid = false;
	}
	return valid ? value : undefined;
}

function sameText(a: string, b: string): boolean {
	// Province/district filters: accent/whitespace/case-insensitive.
	return normalizeSearchText(a) === normalizeSearchText(b);
}
