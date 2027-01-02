/**
 * P0-3MANG storefront client: MER Tech reads the live catalog API and
 * MER Rao Vat reads approved classifieds, both scoped by the published
 * site key (never an org id from the browser):
 *
 *   GET  /public/mer-platform/:siteKey/catalog/products[/:slug]
 *   GET  /public/mer-platform/:siteKey/classifieds/listings[/:slug]
 *   POST /public/mer-platform/:siteKey/classifieds/listings
 *   POST /public/mer-platform/:siteKey/classifieds/listings/:slug/report
 *   POST /public/mer-platform/:siteKey/orders/track
 *   GET  /public/mer-platform/:siteKey/sitemap-slugs
 *
 * CATALOG-FIX-2012: MER Tech products come from the catalog ONLY.
 * Legacy CMS tech-products are migrated into the catalog on API
 * start; the storefront never merges a second product store, so an
 * empty/unreachable catalog renders the honest empty state instead
 * of stale CMS rows with dead permalinks. Nothing is invented.
 */
import { merPlatformApiBase, merPlatformSiteKey } from "./mer-platform";
import { idempotencyKeyFor } from "./idempotency";
import {
	isSeedSlug,
	isSeedTitle,
	type ClassifiedListing,
	type TechProduct,
	type TechVariant,
} from "./pillars-data";
import { roundTo } from "@mer/i18n";

export { isSeedSlug, isSeedTitle };

function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function price(value: unknown): number | null {
	const amount = typeof value === "number" ? value : Number(value);
	return Number.isFinite(amount) && amount > 0 ? roundTo(amount) : null;
}

function coverUrl(value: unknown): string {
	const url = text(value);
	if (/^https?:\/\//i.test(url) || url.startsWith("/")) return url;
	return "";
}

function siteBase(): string {
	return `${merPlatformApiBase()}/public/mer-platform/${encodeURIComponent(merPlatformSiteKey())}`;
}

async function getJson(
	path: string,
	fetchImpl: typeof fetch,
	timeoutMs = 2500,
): Promise<unknown> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetchImpl(`${siteBase()}${path}`, {
			signal: controller.signal,
			headers: { accept: "application/json" },
			next: { revalidate: 60 },
		} as RequestInit);
		if (!response.ok) return null;
		const payload = (await response.json()) as { data?: unknown };
		return payload?.data ?? null;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

async function postJson(
	path: string,
	body: Record<string, unknown>,
	fetchImpl: typeof fetch,
	timeoutMs = 8000,
): Promise<{
	ok: boolean;
	status: number;
	data: Record<string, unknown> | null;
	code: string;
}> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetchImpl(`${siteBase()}${path}`, {
			method: "POST",
			signal: controller.signal,
			headers: {
				"content-type": "application/json",
				accept: "application/json",
			},
			body: JSON.stringify(body),
		});
		let parsed: unknown = null;
		try {
			parsed = await response.json();
		} catch {
			parsed = null;
		}
		const record =
			parsed && typeof parsed === "object"
				? (parsed as Record<string, unknown>)
				: {};
		const data =
			record.data && typeof record.data === "object"
				? (record.data as Record<string, unknown>)
				: null;
		const error =
			record.error && typeof record.error === "object"
				? (record.error as Record<string, unknown>)
				: {};
		return {
			ok: response.ok,
			status: response.status,
			data,
			code: text(error.code),
		};
	} catch {
		return { ok: false, status: 0, data: null, code: "NETWORK" };
	} finally {
		clearTimeout(timer);
	}
}

/* ------------------------------------------------------------------ */
/* MER Tech catalog                                                    */
/* ------------------------------------------------------------------ */

/**
 * Defence in depth for the 2026-12-21 seed leak: the backend gate is
 * authoritative, but the storefront mapping independently refuses
 * non-Tech / seed-demo rows and strips internal attribute keys, so a
 * stale or mis-scoped API response can never render demo goods,
 * costPrice or a raw stockState again.
 */
const TECH_CATEGORY_SLUGS = new Set([
	"mer-tech",
	"linh-kien",
	"cpu-vi-xu-ly",
	"mainboard-bo-mach-chu",
	"ram-bo-nho",
	"o-cung-ssd-hdd",
	"card-do-hoa-vga",
	"nguon-may-tinh-psu",
	"vo-case-may-tinh",
	"tan-nhiet",
	"man-hinh-may-tinh",
	"laptop",
	"laptop-van-phong",
	"laptop-gaming",
	"laptop-do-hoa",
	"pc-may-ban",
	"pc-gaming",
	"pc-van-phong",
	"pc-workstation",
	"dien-thoai",
	"dien-thoai-android",
	"dien-thoai-ios",
	"may-tinh-bang",
	"phu-kien",
	"chuot-ban-phim",
	"tai-nghe-loa",
	"sac-cap-du-phong",
	"op-lung-bao-da",
]);
const SEED_SKU = /^(MER-DEMO-|SEED-|MER-REAL-)/i;
const INTERNAL_ATTRIBUTE_KEYS = new Set([
	"cost",
	"costprice",
	"unitcost",
	"purchaseprice",
	"buyprice",
	"margin",
	"marginpct",
	"profit",
	"stockstate",
	"stockstatus",
	"inventorystate",
	"warehouse",
	"warehousecode",
	"bin",
	"bincode",
	"zone",
	"zonecode",
	"supplier",
	"supplierid",
	"suppliername",
	"demo",
	"isdemo",
	"seed",
	"isseed",
	"industry",
	"industryname",
	"internal",
	"internalnote",
	"adminnote",
	"brand",
	"category",
	"tags",
	"description",
]);
function foldedKey(key: string): string {
	return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}
function isInternalKey(key: string): boolean {
	const folded = foldedKey(key);
	return (
		INTERNAL_ATTRIBUTE_KEYS.has(folded) ||
		folded.startsWith("seed") ||
		folded.startsWith("internal")
	);
}
function publicAttributes(value: unknown): Record<string, string> {
	const attributes: Record<string, string> = {};
	if (value && typeof value === "object") {
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (isInternalKey(key)) continue;
			if (typeof entry === "string" && entry.trim()) {
				attributes[key] = entry.trim();
			}
		}
	}
	return attributes;
}
function hasSeedFlag(value: unknown): boolean {
	if (!value || typeof value !== "object") return false;
	return Object.entries(value as Record<string, unknown>).some(
		([key, entry]) => {
			const folded = foldedKey(key);
			if (folded.startsWith("seed")) return true;
			return (
				["demo", "isdemo", "seed", "isseed"].includes(folded) &&
				["true", "1", "yes"].includes(
					String(entry).trim().toLowerCase(),
				)
			);
		},
	);
}

function toTechVariant(raw: unknown): TechVariant | null {
	if (!raw || typeof raw !== "object") return null;
	const row = raw as Record<string, unknown>;
	const sku = text(row.sku);
	const priceVnd = price(row.priceVnd);
	if (!sku || priceVnd === null) return null;
	if (SEED_SKU.test(sku) || hasSeedFlag(row.attributes)) return null;
	const rawState =
		row.attributes && typeof row.attributes === "object"
			? text(
					(row.attributes as Record<string, unknown>).stockState,
				).toLowerCase()
			: "";
	if (rawState === "expired" || rawState === "damaged") return null;
	const attributes = publicAttributes(row.attributes);
	return {
		id: text(row.id) || sku,
		sku,
		attributes,
		priceVnd,
		compareAtPriceVnd: price(row.compareAtPriceVnd),
		condition: text(row.condition).toLowerCase() || "new",
		availableQuantity:
			typeof row.availableQuantity === "number" &&
			Number.isFinite(row.availableQuantity)
				? row.availableQuantity
				: null,
		isDefault: row.isDefault === true,
	};
}

/** Strip rich-text tags for card summaries (detail keeps plain text). */
function plainText(html: string): string {
	return html
		.replace(/<[^>]*>/g, " ")
		.replace(/&nbsp;/gi, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export function catalogProductToTech(raw: unknown): TechProduct | null {
	if (!raw || typeof raw !== "object") return null;
	const row = raw as Record<string, unknown>;
	const slug = text(row.slug).toLowerCase();
	const title = text(row.name);
	if (!slug || !title) return null;
	if (
		SEED_SKU.test(text(row.sku)) ||
		/^\[demo\]/i.test(title) ||
		/\(seed\)\s*$/i.test(title) ||
		hasSeedFlag(row.attributes)
	) {
		return null;
	}
	const variants = (Array.isArray(row.variants) ? row.variants : [])
		.map(toTechVariant)
		.filter((variant): variant is TechVariant => variant !== null);
	const stockStatus = text(row.stockStatus);
	const categoryIds = Array.isArray(row.categoryIds)
		? row.categoryIds.filter(
				(value): value is string =>
					typeof value === "string" && !!value,
			)
		: [];
	const categorySlugs = Array.isArray(row.categorySlugs)
		? row.categorySlugs.filter(
				(value): value is string =>
					typeof value === "string" && !!value,
			)
		: [];
	const slugList = (value: unknown): string[] =>
		Array.isArray(value)
			? value.filter(
					(entry): entry is string =>
						typeof entry === "string" && !!entry.trim(),
				)
			: [];
	const description = plainText(text(row.description));
	const content = plainText(text(row.content));
	const warrantyMonths =
		typeof row.warrantyMonths === "number" && row.warrantyMonths > 0
			? row.warrantyMonths
			: 0;
	const attributes = publicAttributes(row.attributes);
	// Must actually belong to the MER Tech tree (direct slug, ancestor
	// slug from the backend, or canonical category id) and carry a
	// sellable priced variant — anything else is not a Tech listing.
	const categoryRefs = [
		text(row.categorySlug),
		...categorySlugs,
		text(row.categoryId),
		...categoryIds,
	].map((ref) => ref.trim().toLowerCase());
	if (!categoryRefs.some((ref) => TECH_CATEGORY_SLUGS.has(ref))) return null;
	if (variants.length === 0 || price(row.priceVnd) === null) return null;
	const seo =
		row.seo && typeof row.seo === "object"
			? (row.seo as Record<string, unknown>)
			: {};
	// The storefront sections are the six top-level Tech categories;
	// a product filed under a child slug (cpu-vi-xu-ly, laptop-gaming)
	// must still land in its section for labels/covers/breadcrumbs —
	// categorySlugs carries the ancestors, so pick the section from
	// there and keep the precise slug in categorySlug below.
	const TECH_SECTIONS = [
		"linh-kien",
		"laptop",
		"pc-may-ban",
		"dien-thoai",
		"may-tinh-bang",
		"phu-kien",
	];
	const section =
		TECH_SECTIONS.find((slug) => categoryRefs.includes(slug)) ?? "";
	return {
		slug,
		locale: "vi",
		title,
		summary: description.slice(0, 300),
		body: content || description,
		sortOrder: 0,
		category:
			section ||
			(
				text(row.categorySlug) ||
				categorySlugs[0] ||
				text(row.categoryId) ||
				categoryIds[0] ||
				""
			).toLowerCase(),
		priceVnd: price(row.priceVnd),
		coverImageUrl: coverUrl(row.featuredImage),
		tags: (slugList(row.tagNames).length
			? slugList(row.tagNames)
			: slugList(row.tags)
		).filter(
			(tag) =>
				!["demo-nganh-hang", "demo", "seed"].includes(
					tag.toLowerCase(),
				),
		),
		featured: row.isFeatured === true,
		brand: text(row.brandName),
		brandSlug: text(row.brandSlug).toLowerCase() || undefined,
		categorySlug: text(row.categorySlug).toLowerCase() || undefined,
		categorySlugs,
		relatedSlugs: slugList(row.relatedSlugs),
		upSellSlugs: slugList(row.upSellSlugs),
		crossSellSlugs: slugList(row.crossSellSlugs),
		rating:
			row.rating && typeof row.rating === "object"
				? {
						average:
							typeof (row.rating as Record<string, unknown>)
								.average === "number"
								? ((row.rating as Record<string, unknown>)
										.average as number)
								: null,
						count:
							typeof (row.rating as Record<string, unknown>)
								.count === "number"
								? ((row.rating as Record<string, unknown>)
										.count as number)
								: 0,
					}
				: undefined,
		compareAtPriceVnd: price(row.compareAtPriceVnd),
		stockStatus:
			stockStatus === "in-stock" || stockStatus === "out-of-stock"
				? stockStatus
				: "",
		condition: text(row.condition).toLowerCase() || "new",
		// Bare month count: the view localizes the unit (vi/en).
		warranty: warrantyMonths ? String(warrantyMonths) : "",
		warrantyMonths,
		source: "catalog",
		sku: text(row.sku),
		availableQuantity:
			typeof row.availableQuantity === "number" &&
			Number.isFinite(row.availableQuantity)
				? row.availableQuantity
				: null,
		variants,
		galleryImages: (Array.isArray(row.galleryImages)
			? row.galleryImages
			: []
		)
			.map(coverUrl)
			.filter(Boolean),
		attributes,
		seoIndex: seo.index === false ? false : undefined,
	};
}

/**
 * Live catalog products (first pages, bounded, parallel page fetch
 * after page 1 so a large catalog never serializes into the 2.5s
 * timeout). Null on failure; [] when reachable but empty — both
 * render the honest empty state, never CMS leftovers.
 */
export async function fetchCatalogProducts(
	fetchImpl: typeof fetch = fetch,
): Promise<TechProduct[] | null> {
	const first = (await getJson(
		"/catalog/products?page=1&pageSize=100&sort=newest",
		fetchImpl,
		8000,
	)) as { items?: unknown[]; totalPages?: number } | null;
	if (!first || !Array.isArray(first.items)) return null;
	const products = first.items
		.map(catalogProductToTech)
		.filter((item): item is TechProduct => item !== null);
	const totalPages = Math.min(
		typeof first.totalPages === "number" ? first.totalPages : 1,
		5,
	);
	const rest = await Promise.all(
		Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
			getJson(
				`/catalog/products?page=${index + 2}&pageSize=100&sort=newest`,
				fetchImpl,
				8000,
			),
		),
	);
	for (const next of rest as ({ items?: unknown[] } | null)[]) {
		if (!next || !Array.isArray(next.items)) continue;
		products.push(
			...next.items
				.map(catalogProductToTech)
				.filter((item): item is TechProduct => item !== null),
		);
	}
	return products;
}

export async function fetchCatalogProduct(
	slug: string,
	fetchImpl: typeof fetch = fetch,
): Promise<TechProduct | null> {
	const data = await getJson(
		`/catalog/products/${encodeURIComponent(slug.trim().toLowerCase())}`,
		fetchImpl,
		8000,
	);
	return data ? catalogProductToTech(data) : null;
}

/**
 * CATALOG-FIX-2012: the catalog is the only MER Tech product source.
 * Kept as a named seam so callers state the rule explicitly: CMS
 * tech-product rows are legacy (migrated server-side) and are never
 * merged back into the storefront.
 */
export function mergeTechProducts(
	_cms: readonly TechProduct[],
	catalog: readonly TechProduct[] | null | undefined,
): TechProduct[] {
	return catalog ? [...catalog] : [];
}

/* ------------------------------------------------------------------ */
/* MER Rao Vat classifieds                                             */
/* ------------------------------------------------------------------ */

export function classifiedToListing(raw: unknown): ClassifiedListing | null {
	if (!raw || typeof raw !== "object") return null;
	const row = raw as Record<string, unknown>;
	const slug = text(row.slug).toLowerCase();
	const title = text(row.title);
	if (!slug || !title) return null;
	// Only approved, real listings render: a pending/hidden/rejected
	// row, or a seed fixture the backend approved by mistake, must
	// never reach the board, its detail page or the sitemap.
	const status = text(row.status).toLowerCase();
	if (status && status !== "approved") return null;
	if (
		isSeedSlug(slug) ||
		isSeedSlug(text(row.categoryCode)) ||
		isSeedTitle(title) ||
		hasSeedFlag(row.attributes)
	) {
		return null;
	}
	const description = text(row.description);
	const attributes: Record<string, string> = {};
	if (row.attributes && typeof row.attributes === "object") {
		for (const [key, value] of Object.entries(
			row.attributes as Record<string, unknown>,
		)) {
			if (isInternalKey(key)) continue;
			if (value !== null && value !== undefined && String(value).trim()) {
				attributes[key] = String(value).trim();
			}
		}
	}
	const images = (Array.isArray(row.images) ? row.images : [])
		.map(coverUrl)
		.filter(Boolean);
	return {
		slug,
		locale: "vi",
		title,
		summary: description.slice(0, 300),
		body: description,
		sortOrder: 0,
		category: text(row.categoryCode).toLowerCase(),
		priceVnd: price(row.priceVnd),
		coverImageUrl: images[0] ?? "",
		tags: [],
		featured: false,
		area: text(row.province),
		condition: text(attributes.condition).toLowerCase(),
		sellerLabel: text(row.posterName),
		contactPhone: text(row.posterPhone),
		source: "classifieds",
		listingId: text(row.id),
		expiresAt:
			typeof row.expiresAt === "number" ? row.expiresAt : undefined,
		galleryImages: images,
		attributes,
	};
}

export async function fetchClassifiedListings(
	fetchImpl: typeof fetch = fetch,
): Promise<ClassifiedListing[] | null> {
	const first = (await getJson(
		"/classifieds/listings?page=1&pageSize=100&sort=newest",
		fetchImpl,
		8000,
	)) as { items?: unknown[]; totalPages?: number } | null;
	if (!first || !Array.isArray(first.items)) return null;
	const listings = first.items
		.map(classifiedToListing)
		.filter((item): item is ClassifiedListing => item !== null);
	const totalPages = Math.min(
		typeof first.totalPages === "number" ? first.totalPages : 1,
		5,
	);
	for (let page = 2; page <= totalPages; page += 1) {
		const next = (await getJson(
			`/classifieds/listings?page=${page}&pageSize=100&sort=newest`,
			fetchImpl,
			8000,
		)) as { items?: unknown[] } | null;
		if (!next || !Array.isArray(next.items)) break;
		listings.push(
			...next.items
				.map(classifiedToListing)
				.filter((item): item is ClassifiedListing => item !== null),
		);
	}
	return listings;
}

export async function fetchClassifiedListing(
	slug: string,
	fetchImpl: typeof fetch = fetch,
): Promise<ClassifiedListing | null> {
	const data = await getJson(
		`/classifieds/listings/${encodeURIComponent(slug.trim().toLowerCase())}`,
		fetchImpl,
		8000,
	);
	return data ? classifiedToListing(data) : null;
}

/** Approved backend listings win by slug; CMS-only listings remain. */
export function mergeClassifiedListings(
	cms: readonly ClassifiedListing[],
	backend: readonly ClassifiedListing[] | null | undefined,
): ClassifiedListing[] {
	// Seed fixtures are dropped at the merge seam too, whichever
	// source produced them, so no caller can render one by accident.
	const real = (item: ClassifiedListing) =>
		!isSeedSlug(item.slug) &&
		!isSeedSlug(item.category) &&
		!isSeedTitle(item.title);
	const realCms = cms.filter(real);
	const realBackend = (backend ?? []).filter(real);
	if (realBackend.length === 0) {
		return realCms.map((item) => ({
			...item,
			source: item.source ?? "cms",
		}));
	}
	const backendSlugs = new Set(realBackend.map((item) => item.slug));
	return [
		...realBackend,
		...realCms
			.filter((item) => !backendSlugs.has(item.slug))
			.map((item) => ({
				...item,
				source: item.source ?? ("cms" as const),
			})),
	];
}

export interface PostListingInput {
	title: string;
	category: string;
	priceVnd: number | null;
	area: string;
	description: string;
	name: string;
	phone: string;
	locale?: string;
	honeypot?: string;
}

export type PostListingResult =
	| { ok: true; id: string; slug: string; status: string }
	| { ok: false; status: number; code: string };

/** Post a Rao Vat listing: pending moderation on the backend. */
export async function postClassifiedListing(
	input: PostListingInput,
	fetchImpl: typeof fetch = fetch,
): Promise<PostListingResult> {
	const result = await postJson(
		"/classifieds/listings",
		{
			title: input.title.trim(),
			categoryCode: input.category.trim().toLowerCase(),
			priceVnd:
				input.priceVnd !== null &&
				Number.isFinite(input.priceVnd) &&
				input.priceVnd > 0
					? roundTo(input.priceVnd)
					: undefined,
			province: input.area.trim(),
			description: input.description.trim(),
			name: input.name.trim(),
			phone: input.phone.trim(),
			locale: input.locale ?? "vi",
			website: input.honeypot ?? "",
			idempotencyKey: idempotencyKeyFor("listing", input),
		},
		fetchImpl,
	);
	const id = text(result.data?.id);
	if (!result.ok || !id) {
		return { ok: false, status: result.status, code: result.code };
	}
	return {
		ok: true,
		id,
		slug: text(result.data?.slug),
		status: text(result.data?.status) || "pending",
	};
}

export async function reportClassifiedListing(
	slug: string,
	input: { reason: string; phone?: string; honeypot?: string },
	fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number; code: string }> {
	const result = await postJson(
		`/classifieds/listings/${encodeURIComponent(slug.trim().toLowerCase())}/report`,
		{
			reason: input.reason.trim(),
			reporterPhone: input.phone?.trim() || undefined,
			website: input.honeypot ?? "",
		},
		fetchImpl,
	);
	return { ok: result.ok, status: result.status, code: result.code };
}

/* ------------------------------------------------------------------ */
/* Order tracking + sitemap                                            */
/* ------------------------------------------------------------------ */

export interface TrackedOrder {
	code: string;
	status: string;
	paymentStatus: string;
	paymentMethod: string;
	trackingCode: string | null;
	carrier: string | null;
	items: {
		sku: string;
		name: string;
		quantity: number;
		unitPriceVnd: number;
		lineTotalVnd: number;
	}[];
	grandTotalVnd: number | null;
	paidAmountVnd: number | null;
	timeline: { type: string; message: string; createdAt: number }[];
	createdAt: number | null;
}

export type TrackOrderResult =
	| { ok: true; order: TrackedOrder }
	| { ok: false; status: number; code: string };

export async function trackMerOrder(
	code: string,
	phone: string,
	fetchImpl: typeof fetch = fetch,
): Promise<TrackOrderResult> {
	const result = await postJson(
		"/orders/track",
		{ code: code.trim(), phone: phone.trim() },
		fetchImpl,
	);
	if (!result.ok || !result.data) {
		return { ok: false, status: result.status, code: result.code };
	}
	const row = result.data;
	const totals =
		row.totals && typeof row.totals === "object"
			? (row.totals as Record<string, unknown>)
			: {};
	return {
		ok: true,
		order: {
			code: text(row.code),
			status: text(row.status),
			paymentStatus: text(row.paymentStatus),
			paymentMethod: text(row.paymentMethod),
			trackingCode: text(row.trackingCode) || null,
			carrier: text(row.carrier) || null,
			items: (Array.isArray(row.items) ? row.items : []).map((item) => {
				const entry =
					item && typeof item === "object"
						? (item as Record<string, unknown>)
						: {};
				return {
					sku: text(entry.sku),
					name: text(entry.name),
					quantity: Number(entry.quantity) || 0,
					unitPriceVnd: Number(entry.unitPriceVnd) || 0,
					lineTotalVnd: Number(entry.lineTotalVnd) || 0,
				};
			}),
			grandTotalVnd:
				typeof totals.grandTotalVnd === "number"
					? totals.grandTotalVnd
					: null,
			paidAmountVnd:
				typeof row.paidAmountVnd === "number"
					? row.paidAmountVnd
					: null,
			timeline: (Array.isArray(row.timeline) ? row.timeline : []).map(
				(entry) => {
					const item =
						entry && typeof entry === "object"
							? (entry as Record<string, unknown>)
							: {};
					return {
						type: text(item.type),
						message: text(item.message),
						createdAt: Number(item.createdAt) || 0,
					};
				},
			),
			createdAt: typeof row.createdAt === "number" ? row.createdAt : null,
		},
	};
}

export interface SitemapSlugs {
	tech: { slug: string; updatedAt?: number }[];
	food: { slug: string; updatedAt?: number }[];
	classified: { slug: string; updatedAt?: number }[];
	articles: { slug: string; updatedAt?: number }[];
}

const EMPTY_SITEMAP_SLUGS: SitemapSlugs = {
	tech: [],
	food: [],
	classified: [],
	articles: [],
};

/** Dynamic slugs for sitemap.xml; empty (never throws) when API is down. */
export async function fetchSitemapSlugs(
	fetchImpl: typeof fetch = fetch,
): Promise<SitemapSlugs> {
	const data = (await getJson(
		"/sitemap-slugs",
		fetchImpl,
	)) as Partial<SitemapSlugs> | null;
	if (!data || typeof data !== "object") return EMPTY_SITEMAP_SLUGS;
	const rows = (value: unknown) =>
		(Array.isArray(value) ? value : [])
			.map((entry) => {
				const row =
					entry && typeof entry === "object"
						? (entry as Record<string, unknown>)
						: {};
				// Only a plausible epoch-ms timestamp survives: NaN or an
				// out-of-range number would make Date#toISOString throw
				// in sitemap.ts and 500 the whole sitemap, and a bogus
				// lastmod (1970 / far future) poisons the recrawl signal.
				const updatedAt =
					typeof row.updatedAt === "number" &&
					Number.isFinite(row.updatedAt) &&
					row.updatedAt >= Date.UTC(2020, 0, 1) &&
					row.updatedAt <= Date.now() + 86_400_000
						? row.updatedAt
						: undefined;
				return {
					slug: text(row.slug).toLowerCase(),
					updatedAt,
				};
			})
			.filter(
				(row) =>
					/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) &&
					!isSeedSlug(row.slug),
			);
	return {
		tech: rows(data.tech),
		food: rows(data.food),
		classified: rows(data.classified),
		articles: rows(data.articles),
	};
}

/* ------------------------------------------------------------------ */
/* MER food cart / kitchen tracking (MARK3)                      */
/* ------------------------------------------------------------------ */

export interface FoodDeliveryZone {
	code: string;
	name: string;
	areas: string[];
	feeVnd: number;
	minOrderVnd: number;
	freeAboveVnd: number | null;
}

export interface FoodCartLineInput {
	slug: string;
	quantity: number;
	note?: string;
}

export interface FoodQuoteLine {
	slug: string;
	title: string;
	unit: string;
	unitPriceVnd: number;
	quantity: number;
	lineTotalVnd: number;
	note: string;
}

export type FoodFeeStatus = "configured" | "unconfigured" | "free";

export interface FoodQuote {
	lines: FoodQuoteLine[];
	subtotalVnd: number;
	feeStatus: FoodFeeStatus;
	/** Null exactly when the fee is not configured — never invented. */
	deliveryFeeVnd: number | null;
	totalVnd: number | null;
	deliveryZoneCode: string | null;
	deliveryZoneName: string | null;
	zoneConfigured: boolean;
}

export interface FoodOrderView extends Omit<
	FoodQuote,
	"zoneConfigured" | "deliveryZoneCode"
> {
	code: string;
	status: string;
	preferredDate: string;
	preferredTime: string;
	createdAt: number;
	timeline?: { status: string; at: number; note: string | null }[];
	cancelReason?: string | null;
}

function moneyOrNull(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseFoodLines(value: unknown): FoodQuoteLine[] {
	return (Array.isArray(value) ? value : []).map((entry) => {
		const row =
			entry && typeof entry === "object"
				? (entry as Record<string, unknown>)
				: {};
		return {
			slug: text(row.slug),
			title: text(row.title),
			unit: text(row.unit),
			unitPriceVnd: Number(row.unitPriceVnd) || 0,
			quantity: Number(row.quantity) || 0,
			lineTotalVnd: Number(row.lineTotalVnd) || 0,
			note: text(row.note),
		};
	});
}

function parseFeeStatus(value: unknown): FoodFeeStatus {
	return value === "configured" || value === "free" ? value : "unconfigured";
}

/** Active delivery zones; configured=false is the honest empty state. */
export async function fetchFoodDeliveryZones(
	fetchImpl: typeof fetch = fetch,
): Promise<{ zones: FoodDeliveryZone[]; configured: boolean } | null> {
	const data = (await getJson(
		"/food/delivery-zones",
		fetchImpl,
		8000,
	)) as Record<string, unknown> | null;
	if (!data || typeof data !== "object") return null;
	const zones = (Array.isArray(data.zones) ? data.zones : []).map((entry) => {
		const row =
			entry && typeof entry === "object"
				? (entry as Record<string, unknown>)
				: {};
		return {
			code: text(row.code),
			name: text(row.name),
			areas: (Array.isArray(row.areas) ? row.areas : [])
				.map((area) => text(area))
				.filter(Boolean),
			feeVnd: Number(row.feeVnd) || 0,
			minOrderVnd: Number(row.minOrderVnd) || 0,
			freeAboveVnd: moneyOrNull(row.freeAboveVnd),
		};
	});
	return { zones, configured: data.configured === true && zones.length > 0 };
}

export type FoodQuoteResult =
	| { ok: true; quote: FoodQuote }
	| { ok: false; status: number; code: string };

/** Backend line guard: slug + integer quantity 1-99 + optional note only. */
function cleanFoodLines(lines: FoodCartLineInput[]): FoodCartLineInput[] {
	return lines.map((line) => ({
		slug: line.slug.trim().toLowerCase(),
		quantity: Math.min(99, Math.max(1, Math.round(line.quantity) || 1)),
		...(line.note?.trim() ? { note: line.note.trim() } : {}),
	}));
}

/** Price a cart server-side (menu prices + configured zone fee). */
export async function quoteFoodOrder(
	input: {
		lines: FoodCartLineInput[];
		zoneCode?: string;
		deliveryArea?: string;
		locale?: "vi" | "en";
	},
	fetchImpl: typeof fetch = fetch,
): Promise<FoodQuoteResult> {
	const result = await postJson(
		"/food/quote",
		{
			lines: cleanFoodLines(input.lines),
			zoneCode: input.zoneCode?.trim().toLowerCase() || undefined,
			deliveryArea: input.deliveryArea?.trim() || undefined,
			// Quote in the same locale the order will be placed in:
			// omitting it defaulted to vi, so an en menu could quote
			// one dish row and order another.
			locale: input.locale ?? "vi",
		},
		fetchImpl,
	);
	if (!result.ok || !result.data) {
		return { ok: false, status: result.status, code: result.code };
	}
	const row = result.data;
	return {
		ok: true,
		quote: {
			lines: parseFoodLines(row.lines),
			subtotalVnd: Number(row.subtotalVnd) || 0,
			feeStatus: parseFeeStatus(row.feeStatus),
			deliveryFeeVnd: moneyOrNull(row.deliveryFeeVnd),
			totalVnd: moneyOrNull(row.totalVnd),
			deliveryZoneCode: text(row.deliveryZoneCode) || null,
			deliveryZoneName: text(row.deliveryZoneName) || null,
			zoneConfigured: row.zoneConfigured === true,
		},
	};
}

export interface PlaceFoodOrderInput {
	name: string;
	phone: string;
	address: string;
	deliveryArea?: string;
	zoneCode?: string;
	note?: string;
	preferredDate?: string;
	preferredTime?: string;
	locale?: string;
	honeypot?: string;
	lines: FoodCartLineInput[];
}

export type PlaceFoodOrderResult =
	| { ok: true; order: FoodOrderView }
	| { ok: false; status: number; code: string };

function parseFoodOrder(row: Record<string, unknown>): FoodOrderView {
	return {
		code: text(row.code),
		status: text(row.status) || "pending",
		lines: parseFoodLines(row.lines),
		subtotalVnd: Number(row.subtotalVnd) || 0,
		feeStatus: parseFeeStatus(row.feeStatus),
		deliveryFeeVnd: moneyOrNull(row.deliveryFeeVnd),
		totalVnd: moneyOrNull(row.totalVnd),
		deliveryZoneName: text(row.deliveryZoneName) || null,
		preferredDate: text(row.preferredDate),
		preferredTime: text(row.preferredTime),
		createdAt: Number(row.createdAt) || 0,
		timeline: (Array.isArray(row.timeline) ? row.timeline : []).map(
			(entry) => {
				const item =
					entry && typeof entry === "object"
						? (entry as Record<string, unknown>)
						: {};
				return {
					status: text(item.status),
					at: Number(item.at) || 0,
					note: text(item.note) || null,
				};
			},
		),
		cancelReason: text(row.cancelReason) || null,
	};
}

/** Place a multi-dish food order; success only after the API stores it. */
export async function placeFoodOrder(
	input: PlaceFoodOrderInput,
	fetchImpl: typeof fetch = fetch,
): Promise<PlaceFoodOrderResult> {
	const result = await postJson(
		"/food/orders",
		{
			name: input.name.trim(),
			phone: input.phone.trim(),
			address: input.address.trim(),
			deliveryArea: input.deliveryArea?.trim() || undefined,
			zoneCode: input.zoneCode?.trim().toLowerCase() || undefined,
			note: input.note?.trim() || undefined,
			preferredDate: input.preferredDate || undefined,
			preferredTime: input.preferredTime || undefined,
			locale: input.locale ?? "vi",
			website: input.honeypot ?? "",
			lines: cleanFoodLines(input.lines),
			idempotencyKey: idempotencyKeyFor("food-order", input),
		},
		fetchImpl,
	);
	if (!result.ok || !result.data || !text(result.data.code)) {
		return { ok: false, status: result.status, code: result.code };
	}
	return { ok: true, order: parseFoodOrder(result.data) };
}

/** Track a food order by code + phone. */
export async function trackFoodOrder(
	code: string,
	phone: string,
	fetchImpl: typeof fetch = fetch,
): Promise<PlaceFoodOrderResult> {
	const result = await postJson(
		"/food/orders/track",
		{ code: code.trim().toUpperCase(), phone: phone.trim() },
		fetchImpl,
	);
	if (!result.ok || !result.data) {
		return { ok: false, status: result.status, code: result.code };
	}
	return { ok: true, order: parseFoodOrder(result.data) };
}
