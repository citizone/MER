/**
 * P0-3MANG storefront client: MER Tech reads the live catalog API and
 * MER Rao Vặt reads approved classifieds, both scoped by the published
 * site key (never an org id from the browser):
 *
 *   GET  /public/mer-platform/:siteKey/catalog/products[/:slug]
 *   GET  /public/mer-platform/:siteKey/classifieds/listings[/:slug]
 *   POST /public/mer-platform/:siteKey/classifieds/listings
 *   POST /public/mer-platform/:siteKey/classifieds/listings/:slug/report
 *   POST /public/mer-platform/:siteKey/orders/track
 *   GET  /public/mer-platform/:siteKey/sitemap-slugs
 *
 * Every reader is total: on any failure (API down, not deployed yet,
 * empty catalogue) it returns null/[] and callers fall back to the
 * CMS items they already render — the public pages never blank and
 * never invent a product, price, stock state or listing.
 */
import { merPlatformApiBase, merPlatformSiteKey } from "./mer-platform";
import type {
	ClassifiedListing,
	TechProduct,
	TechVariant,
} from "./pillars-data";

function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function price(value: unknown): number | null {
	const amount = typeof value === "number" ? value : Number(value);
	return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null;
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
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null; code: string }> {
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

function toTechVariant(raw: unknown): TechVariant | null {
	if (!raw || typeof raw !== "object") return null;
	const row = raw as Record<string, unknown>;
	const sku = text(row.sku);
	const priceVnd = price(row.priceVnd);
	if (!sku || priceVnd === null) return null;
	const attributes: Record<string, string> = {};
	if (row.attributes && typeof row.attributes === "object") {
		for (const [key, value] of Object.entries(
			row.attributes as Record<string, unknown>,
		)) {
			if (typeof value === "string" && value.trim()) {
				attributes[key] = value.trim();
			}
		}
	}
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
	const variants = (Array.isArray(row.variants) ? row.variants : [])
		.map(toTechVariant)
		.filter((variant): variant is TechVariant => variant !== null);
	const stockStatus = text(row.stockStatus);
	const categoryIds = Array.isArray(row.categoryIds)
		? row.categoryIds.filter(
				(value): value is string => typeof value === "string" && !!value,
			)
		: [];
	const description = plainText(text(row.description));
	const content = plainText(text(row.content));
	const warrantyMonths =
		typeof row.warrantyMonths === "number" && row.warrantyMonths > 0
			? row.warrantyMonths
			: 0;
	const attributes: Record<string, string> = {};
	if (row.attributes && typeof row.attributes === "object") {
		for (const [key, value] of Object.entries(
			row.attributes as Record<string, unknown>,
		)) {
			if (typeof value === "string" && value.trim()) {
				attributes[key] = value.trim();
			}
		}
	}
	return {
		slug,
		locale: "vi",
		title,
		summary: description.slice(0, 300),
		body: content || description,
		sortOrder: 0,
		category: (text(row.categoryId) || categoryIds[0] || "").toLowerCase(),
		priceVnd: price(row.priceVnd),
		coverImageUrl: coverUrl(row.featuredImage),
		tags: Array.isArray(row.tags)
			? row.tags.filter(
					(tag): tag is string => typeof tag === "string" && !!tag.trim(),
				)
			: [],
		featured: false,
		brand: text(row.brandName),
		compareAtPriceVnd: price(row.compareAtPriceVnd),
		stockStatus:
			stockStatus === "in-stock" || stockStatus === "out-of-stock"
				? stockStatus
				: "",
		condition: text(row.condition).toLowerCase() || "new",
		warranty: warrantyMonths ? `${warrantyMonths} tháng` : "",
		source: "catalog",
		sku: text(row.sku),
		availableQuantity:
			typeof row.availableQuantity === "number" &&
			Number.isFinite(row.availableQuantity)
				? row.availableQuantity
				: null,
		variants,
		galleryImages: (Array.isArray(row.galleryImages) ? row.galleryImages : [])
			.map(coverUrl)
			.filter(Boolean),
		attributes,
	};
}

/**
 * Live catalog products (first pages, bounded). Null on failure so
 * callers keep the CMS fallback; [] when the catalog is reachable but
 * empty — callers treat both as "use CMS items".
 */
export async function fetchCatalogProducts(
	fetchImpl: typeof fetch = fetch,
): Promise<TechProduct[] | null> {
	const first = (await getJson(
		"/catalog/products?page=1&pageSize=100&sort=newest",
		fetchImpl,
	)) as { items?: unknown[]; totalPages?: number } | null;
	if (!first || !Array.isArray(first.items)) return null;
	const products = first.items
		.map(catalogProductToTech)
		.filter((item): item is TechProduct => item !== null);
	const totalPages = Math.min(
		typeof first.totalPages === "number" ? first.totalPages : 1,
		5,
	);
	for (let page = 2; page <= totalPages; page += 1) {
		const next = (await getJson(
			`/catalog/products?page=${page}&pageSize=100&sort=newest`,
			fetchImpl,
		)) as { items?: unknown[] } | null;
		if (!next || !Array.isArray(next.items)) break;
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
		`/catalog/products/${encodeURIComponent(slug)}`,
		fetchImpl,
	);
	return data ? catalogProductToTech(data) : null;
}

/**
 * Catalog wins over CMS by slug (live price/stock), CMS-only items
 * keep rendering, catalog-only items are added. With no catalog data
 * the CMS list is returned untouched.
 */
export function mergeTechProducts(
	cms: readonly TechProduct[],
	catalog: readonly TechProduct[] | null | undefined,
): TechProduct[] {
	if (!catalog || catalog.length === 0) {
		return cms.map((item) => ({ ...item, source: item.source ?? "cms" }));
	}
	const catalogSlugs = new Set(catalog.map((item) => item.slug));
	return [
		...catalog,
		...cms
			.filter((item) => !catalogSlugs.has(item.slug))
			.map((item) => ({ ...item, source: item.source ?? ("cms" as const) })),
	];
}

/* ------------------------------------------------------------------ */
/* MER Rao Vặt classifieds                                             */
/* ------------------------------------------------------------------ */

export function classifiedToListing(raw: unknown): ClassifiedListing | null {
	if (!raw || typeof raw !== "object") return null;
	const row = raw as Record<string, unknown>;
	const slug = text(row.slug).toLowerCase();
	const title = text(row.title);
	if (!slug || !title) return null;
	const description = text(row.description);
	const attributes: Record<string, string> = {};
	if (row.attributes && typeof row.attributes === "object") {
		for (const [key, value] of Object.entries(
			row.attributes as Record<string, unknown>,
		)) {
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
		`/classifieds/listings/${encodeURIComponent(slug)}`,
		fetchImpl,
	);
	return data ? classifiedToListing(data) : null;
}

/** Approved backend listings win by slug; CMS-only listings remain. */
export function mergeClassifiedListings(
	cms: readonly ClassifiedListing[],
	backend: readonly ClassifiedListing[] | null | undefined,
): ClassifiedListing[] {
	if (!backend || backend.length === 0) {
		return cms.map((item) => ({ ...item, source: item.source ?? "cms" }));
	}
	const backendSlugs = new Set(backend.map((item) => item.slug));
	return [
		...backend,
		...cms
			.filter((item) => !backendSlugs.has(item.slug))
			.map((item) => ({ ...item, source: item.source ?? ("cms" as const) })),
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

/** Post a Rao Vặt listing: pending moderation on the backend. */
export async function postClassifiedListing(
	input: PostListingInput,
	fetchImpl: typeof fetch = fetch,
): Promise<PostListingResult> {
	const result = await postJson(
		"/classifieds/listings",
		{
			title: input.title,
			categoryCode: input.category,
			priceVnd: input.priceVnd ?? undefined,
			province: input.area,
			description: input.description,
			name: input.name,
			phone: input.phone,
			locale: input.locale ?? "vi",
			website: input.honeypot ?? "",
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
		`/classifieds/listings/${encodeURIComponent(slug)}/report`,
		{
			reason: input.reason,
			reporterPhone: input.phone || undefined,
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
	const result = await postJson("/orders/track", { code, phone }, fetchImpl);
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
				typeof row.paidAmountVnd === "number" ? row.paidAmountVnd : null,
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
	const data = (await getJson("/sitemap-slugs", fetchImpl)) as
		| Partial<SitemapSlugs>
		| null;
	if (!data || typeof data !== "object") return EMPTY_SITEMAP_SLUGS;
	const rows = (value: unknown) =>
		(Array.isArray(value) ? value : [])
			.map((entry) => {
				const row =
					entry && typeof entry === "object"
						? (entry as Record<string, unknown>)
						: {};
				return {
					slug: text(row.slug).toLowerCase(),
					updatedAt:
						typeof row.updatedAt === "number" ? row.updatedAt : undefined,
				};
			})
			.filter((row) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug));
	return {
		tech: rows(data.tech),
		food: rows(data.food),
		classified: rows(data.classified),
		articles: rows(data.articles),
	};
}
