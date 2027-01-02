/**
 * MER Platform public-content client (module mer-platform).
 *
 * The public site renders admin-managed content from the public,
 * read-only API (GET /api/v1/public/mer-platform/:siteKey/content)
 * when it is reachable, and falls back to the copy built into this
 * app when it is not (API not deployed yet, network failure, nothing
 * published). The fallback is the site exactly as shipped, so wiring
 * this in can never blank or break the public pages.
 *
 * Only published settings/items are ever returned by that API; drafts
 * stay in the admin. Locale is vi/en only, matching the platform rule.
 */

export type MerPlatformLocale = "vi" | "en";

export interface MerPlatformItem {
	kind: string;
	slug: string;
	locale: string;
	title: string;
	summary: string;
	body: string;
	data: Record<string, unknown>;
	sortOrder: number;
}

export interface MerPlatformSettings {
	siteKey: string;
	domain: string;
	siteName: string;
	theme: {
		primaryColor: string;
		accentColor: string;
		backgroundColor: string;
		logoUrl: string;
		bannerUrl: string;
		heroImageUrl: string;
	};
	contact: {
		zaloPhone: string;
		zaloUrl: string;
		messengerUrl: string;
		facebookUrl: string;
		email: string;
		hotline: string;
		addressVi: string;
		addressEn: string;
	};
	home: {
		heroKickerVi: string;
		heroKickerEn: string;
		heroTitleVi: string;
		heroTitleEn: string;
		heroLeadVi: string;
		heroLeadEn: string;
		ctaLabelVi: string;
		ctaLabelEn: string;
		ctaHref: string;
	};
	footer: {
		textVi: string;
		textEn: string;
		copyrightVi: string;
		copyrightEn: string;
	};
	operations: {
		demoEnabled: boolean;
		announcementEnabled: boolean;
		announcementVi: string;
		announcementEn: string;
		announcementHref: string;
		maintenanceEnabled: boolean;
		maintenanceVi: string;
		maintenanceEn: string;
	};
	seo: {
		titleVi: string;
		titleEn: string;
		descriptionVi: string;
		descriptionEn: string;
		ogImageUrl: string;
	};
}

export interface MerPlatformPublicContent {
	siteKey: string;
	domain: string;
	siteName: string;
	version: number;
	settings: MerPlatformSettings;
	items: Record<string, MerPlatformItem[]>;
}

export interface MerPlatformFallback {
	heroKicker: string;
	heroTitle: string;
	heroLead: string;
	ctaLabel: string;
	ctaHref: string;
	zaloUrl: string;
	zaloLabel: string;
	messengerUrl: string;
	seoTitle: string;
	seoDescription: string;
	ogImageUrl: string;
	faq: { question: string; answer: string }[];
	pricing: {
		name: string;
		summary: string;
		features: string[];
		popular: boolean;
		ctaHref: string;
		priceLabel: string;
	}[];
}

export interface MerPlatformResolved extends MerPlatformFallback {
	announcement: string;
	announcementHref: string;
	maintenance: string;
	footerText: string;
	theme: {
		primaryColor: string;
		accentColor: string;
		backgroundColor: string;
	};
	menuItems: { label: string; href: string }[];
	/** True when at least one value came from the published API content. */
	fromApi: boolean;
}

function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function pickLocale(
	settings: MerPlatformSettings,
	section: "home" | "footer" | "operations" | "seo",
	viKey: string,
	enKey: string,
	locale: MerPlatformLocale,
): string {
	const record = settings[section] as unknown as Record<string, unknown>;
	return text(record[locale === "en" ? enKey : viKey]) || text(record[viKey]);
}

/**
 * Merge published API content over the built-in fallback. Pure and
 * total: null/invalid content returns the fallback unchanged, and any
 * empty field in the API content keeps its fallback value.
 */
export function resolveMerPlatformContent(
	fallback: MerPlatformFallback,
	content: MerPlatformPublicContent | null | undefined,
	locale: MerPlatformLocale,
): MerPlatformResolved {
	const base: MerPlatformResolved = {
		...fallback,
		announcement: "",
		announcementHref: "",
		maintenance: "",
		footerText: "",
		theme: { primaryColor: "", accentColor: "", backgroundColor: "" },
		menuItems: [],
		fromApi: false,
	};
	if (!content || typeof content !== "object" || !content.settings)
		return base;
	const settings = content.settings;
	const items = content.items ?? {};
	const localItems = (kind: string): MerPlatformItem[] =>
		(Array.isArray(items[kind]) ? items[kind] : []).filter(
			(item) => item && (item.locale === locale || !item.locale),
		);

	const faqItems = localItems("faq").filter(
		(item) => text(item.title) && text(item.body),
	);
	const pricingItems = localItems("pricing-plan").filter((item) =>
		text(item.title),
	);
	const seoItem = localItems("seo").find(
		(item) => text(item.data?.path) === "/",
	);
	const zaloPhone = text(settings.contact?.zaloPhone);
	const resolved: MerPlatformResolved = {
		...base,
		fromApi: true,
		heroKicker:
			pickLocale(
				settings,
				"home",
				"heroKickerVi",
				"heroKickerEn",
				locale,
			) || fallback.heroKicker,
		heroTitle:
			pickLocale(
				settings,
				"home",
				"heroTitleVi",
				"heroTitleEn",
				locale,
			) || fallback.heroTitle,
		heroLead:
			pickLocale(settings, "home", "heroLeadVi", "heroLeadEn", locale) ||
			fallback.heroLead,
		ctaLabel:
			pickLocale(settings, "home", "ctaLabelVi", "ctaLabelEn", locale) ||
			fallback.ctaLabel,
		ctaHref: text(settings.home?.ctaHref) || fallback.ctaHref,
		zaloUrl: text(settings.contact?.zaloUrl) || fallback.zaloUrl,
		zaloLabel: zaloPhone
			? `Zalo ${text(settings.contact?.hotline) || zaloPhone}`
			: fallback.zaloLabel,
		messengerUrl:
			text(settings.contact?.messengerUrl) || fallback.messengerUrl,
		seoTitle:
			text(seoItem?.title) ||
			pickLocale(settings, "seo", "titleVi", "titleEn", locale) ||
			fallback.seoTitle,
		seoDescription:
			text(seoItem?.summary) ||
			pickLocale(
				settings,
				"seo",
				"descriptionVi",
				"descriptionEn",
				locale,
			) ||
			fallback.seoDescription,
		ogImageUrl:
			text(seoItem?.data?.ogImageUrl) ||
			text(settings.seo?.ogImageUrl) ||
			fallback.ogImageUrl,
		faq:
			faqItems.length > 0
				? faqItems.map((item) => ({
						question: text(item.title),
						answer: text(item.body),
					}))
				: fallback.faq,
		pricing:
			pricingItems.length > 0
				? pricingItems.map((item) => ({
						name: text(item.title),
						summary: text(item.summary),
						features: Array.isArray(item.data?.features)
							? item.data.features.filter(
									(feature): feature is string =>
										typeof feature === "string" &&
										feature.trim().length > 0,
								)
							: [],
						popular: item.data?.popular === true,
						ctaHref: text(item.data?.ctaHref) || "/lien-he",
						priceLabel: text(item.data?.priceLabel),
					}))
				: fallback.pricing,
		announcement: settings.operations?.announcementEnabled
			? pickLocale(
					settings,
					"operations",
					"announcementVi",
					"announcementEn",
					locale,
				)
			: "",
		announcementHref: text(settings.operations?.announcementHref),
		maintenance: settings.operations?.maintenanceEnabled
			? pickLocale(
					settings,
					"operations",
					"maintenanceVi",
					"maintenanceEn",
					locale,
				)
			: "",
		footerText: pickLocale(settings, "footer", "textVi", "textEn", locale),
		theme: {
			primaryColor: text(settings.theme?.primaryColor),
			accentColor: text(settings.theme?.accentColor),
			backgroundColor: text(settings.theme?.backgroundColor),
		},
		menuItems: localItems("menu-item")
			.filter((item) => text(item.title) && text(item.data?.href))
			.map((item) => ({
				label: text(item.title),
				href: text(item.data?.href),
			})),
	};
	return resolved;
}

/**
 * Slice published content down to what a page actually renders, for
 * the server -> client (RSC) payload and client fetches. The full
 * /content corpus carries every site-copy slug and article in both
 * locales (~1.4MB inline on the live homepage before 011-022); each
 * page declares a JSON spec — kinds, and per kind which of
 * summary/body/data keys survive, optionally restricted to paths,
 * slugs or locales — and gets one standard sliced result back.
 * Settings always pass through (small, resolver-read). Keeping
 * exactly the fields the page's resolver/view reads preserves the
 * rendered page while the rest of the corpus stays server-side.
 * Null/invalid content returns null so fail-closed fallback
 * behavior is untouched.
 */
export interface MerPlatformSliceKindSpec {
	summary?: boolean;
	body?: boolean;
	/** data keys to keep; omitted = keep none. */
	data?: string[];
	/** Keep only items whose data.path is listed (seo kind). */
	paths?: string[];
	slugs?: string[];
	locales?: string[];
}

export interface MerPlatformSliceSpec {
	kinds: Record<string, MerPlatformSliceKindSpec>;
}

export function sliceMerPlatformContent(
	content: MerPlatformPublicContent | null | undefined,
	spec: MerPlatformSliceSpec,
): MerPlatformPublicContent | null {
	if (!content || typeof content !== "object" || !content.settings)
		return null;
	const items: Record<string, MerPlatformItem[]> = {};
	for (const [kind, fields] of Object.entries(spec.kinds)) {
		const rows = Array.isArray(content.items?.[kind])
			? content.items[kind]
			: [];
		const kept = rows.filter(
			(item) =>
				(!fields.paths ||
					fields.paths.includes(text(item.data?.path))) &&
				(!fields.slugs || fields.slugs.includes(item.slug)) &&
				(!fields.locales || fields.locales.includes(item.locale)),
		);
		items[kind] = kept.map((item) => {
			const data: Record<string, unknown> = {};
			for (const key of fields.data ?? []) {
				if (item.data && key in item.data) data[key] = item.data[key];
			}
			return {
				kind: item.kind,
				slug: item.slug,
				locale: item.locale,
				title: item.title,
				summary: fields.summary ? item.summary : "",
				body: fields.body ? item.body : "",
				data,
				sortOrder: item.sortOrder,
			};
		});
	}
	return { ...content, items };
}

/** Homepage landing spec: settings + faq/pricing/seo("/")/menu. */
export const LANDING_SLICE_SPEC: MerPlatformSliceSpec = {
	kinds: {
		faq: { body: true },
		"pricing-plan": {
			summary: true,
			data: ["features", "popular", "ctaHref", "priceLabel"],
		},
		seo: { summary: true, data: ["path", "ogImageUrl"], paths: ["/"] },
		"menu-item": { data: ["href"] },
	},
};

export function sliceMerPlatformContentForLanding(
	content: MerPlatformPublicContent | null | undefined,
): MerPlatformPublicContent | null {
	return sliceMerPlatformContent(content, LANDING_SLICE_SPEC);
}

/**
 * Normalize an API base to the versioned root every public call site
 * appends `/public/mer-platform/...` to. Operators configure this in
 * three shapes in the wild — origin only (`http://api:3001`, the
 * API_ORIGIN compose/dev-local value), origin + `/api`, and the full
 * `.../api/v1` — and only the last one used to work: the others
 * produced `/public/...` or `/api/public/...` 404s on every module.
 */
export function normalizeMerApiBase(value: string): string {
	const base = value.trim().replace(/\/+$/, "");
	if (!base) return "";
	if (/\/api\/v1$/i.test(base)) return base;
	if (/\/api$/i.test(base)) return `${base}/v1`;
	return `${base}/api/v1`;
}

export function merPlatformApiBase(): string {
	const env = typeof process !== "undefined" ? process.env : undefined;
	if (typeof window === "undefined") {
		// Server rendering must reach the API next to this process:
		// compose and scripts/dev-local.mjs both inject API_ORIGIN
		// (http://api:3001 / http://127.0.0.1:13001) for exactly this,
		// but nothing read it, so SSR silently called the production
		// API — wrong tenant data locally, a public hairpin + TLS hop
		// in Docker, and stale content whenever prod lagged develop.
		const server =
			env?.MER_API_URL || env?.API_ORIGIN || env?.NEXT_PUBLIC_MER_API_URL;
		if (server) return normalizeMerApiBase(server);
	} else {
		if (env?.NEXT_PUBLIC_MER_API_URL) {
			return normalizeMerApiBase(env.NEXT_PUBLIC_MER_API_URL);
		}
		// Local dev without a build-time public URL talks to the local
		// API (same rule demo-enter already used), never production:
		// forms/cart/checkout from a dev browser must not create real
		// leads or orders on mercms.com.
		const host = window.location.hostname;
		if (host === "localhost" || host === "127.0.0.1") {
			return "http://localhost:13001/api/v1";
		}
	}
	return "https://api.mercms.com/api/v1";
}

export function merPlatformSiteKey(): string {
	const fromEnv =
		typeof process !== "undefined"
			? process.env.NEXT_PUBLIC_MER_PLATFORM_SITE_KEY
			: undefined;
	return (fromEnv || "mercms").trim().toLowerCase();
}

/**
 * In-process dedupe for the default fetch: ISR revalidation renders
 * many pages in the same Node process at once and each one asked
 * for /content — the API log showed ~13 concurrent identical
 * requests. Next's data cache (revalidate: 60 below) does not
 * coalesce across simultaneous page regenerations, so concurrent
 * callers here share one in-flight request and repeats inside a
 * short 10s window reuse its result. Failures (null) are shared
 * only while in flight, never memoised, so the next render retries
 * the API instead of sticking to the fallback. Injected fetchImpl
 * (tests) bypasses the memo entirely.
 */
const CONTENT_MEMO_TTL_MS = 10_000;
const contentMemo = new Map<
	string,
	{ promise: Promise<MerPlatformPublicContent | null>; expiresAt: number }
>();

/**
 * Fetch published content; returns null on any failure so callers use
 * their built-in fallback. Short timeout: the public page must never
 * wait on the admin API.
 */
export async function fetchMerPlatformContent(
	locale?: MerPlatformLocale,
	fetchImpl: typeof fetch = fetch,
): Promise<MerPlatformPublicContent | null> {
	if (fetchImpl !== fetch) return fetchMerPlatformContentOnce(locale, fetchImpl);
	const key = `${merPlatformApiBase()}|${merPlatformSiteKey()}|${locale ?? ""}`;
	const now = Date.now();
	const hit = contentMemo.get(key);
	if (hit && hit.expiresAt > now) return hit.promise;
	const promise = fetchMerPlatformContentOnce(locale, fetchImpl);
	const entry = { promise, expiresAt: now + CONTENT_MEMO_TTL_MS };
	contentMemo.set(key, entry);
	void promise.then((value) => {
		if (value === null && contentMemo.get(key) === entry) {
			contentMemo.delete(key);
		}
	});
	return promise;
}

async function fetchMerPlatformContentOnce(
	locale: MerPlatformLocale | undefined,
	fetchImpl: typeof fetch,
): Promise<MerPlatformPublicContent | null> {
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 5000);
		try {
			const response = await fetchImpl(
				`${merPlatformApiBase()}/public/mer-platform/${encodeURIComponent(merPlatformSiteKey())}/content${locale ? `?locale=${locale}` : ""}`,
				{
					signal: controller.signal,
					headers: { accept: "application/json" },
					next: { revalidate: 60 },
				} as RequestInit,
			);
			if (!response.ok) return null;
			const payload = (await response.json()) as {
				data?: MerPlatformPublicContent;
			};
			const data = payload?.data;
			if (!data || typeof data !== "object" || !data.settings)
				return null;
			return data;
		} finally {
			clearTimeout(timer);
		}
	} catch {
		return null;
	}
}

/**
 * Fetch only the published article items (both locales, so a
 * vi-only article still shows for en visitors). Article lists must
 * not pull the full /content payload: site-copy alone is hundreds
 * of KB per locale. Returns null on any failure.
 */
export async function fetchMerPlatformItems(
	kind: string,
	locale?: MerPlatformLocale,
	fetchImpl: typeof fetch = fetch,
): Promise<MerPlatformItem[] | null> {
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 5000);
		try {
			const response = await fetchImpl(
				`${merPlatformApiBase()}/public/mer-platform/${encodeURIComponent(merPlatformSiteKey())}/items/${encodeURIComponent(kind)}${locale ? `?locale=${locale}` : ""}`,
				{
					signal: controller.signal,
					headers: { accept: "application/json" },
					next: { revalidate: 60 },
				} as RequestInit,
			);
			if (!response.ok) return null;
			const payload = (await response.json()) as {
				data?: MerPlatformItem[];
			};
			return Array.isArray(payload?.data) ? payload.data : null;
		} finally {
			clearTimeout(timer);
		}
	} catch {
		return null;
	}
}

export function fetchMerPlatformArticles(
	fetchImpl: typeof fetch = fetch,
): Promise<MerPlatformItem[] | null> {
	return fetchMerPlatformItems("article", undefined, fetchImpl);
}

/* ------------------------------------------------------------------ */
/* Published articles (kind=article) merged over the static fallback  */
/* ------------------------------------------------------------------ */

export interface MerPlatformArticle {
	slug: string;
	locale: string;
	title: string;
	summary: string;
	body: string;
	/** Cover image URL from the API ("" when none published). */
	coverImageUrl: string;
	categorySlug: string;
	/** YYYY-MM-DD when the API provides one, else "". */
	date: string;
	readingMinutes: number;
	sortOrder: number;
}

/**
 * Legacy shipped covers were square/portrait posters with baked-in
 * headline text that cropped in wide cards (blurred side bands, cut
 * headlines). The seed repairs them in the database on deploy; this
 * map is the render-side safety net for any record not yet repaired,
 * so visitors never see the old posters. Admin-chosen covers (any
 * other URL) pass through untouched.
 */
const LEGACY_ARTICLE_COVERS: Record<string, string> = {
	"/images/mer-fanpage-kho-lech-that-thoat.svg":
		"/images/mer-wide-pain-warehouse-loss.svg",
	"/images/mer-poster-backend.svg": "/images/mer-wide-img-figma-code.svg",
	"/images/mer-wide-poster-backend.svg":
		"/images/mer-wide-img-figma-code.svg",
	"/images/mer-day13-noi-that-bao-gia.svg":
		"/images/mer-wide-hq-estimator.svg",
	"/images/mer-wide-day13-noi-that-bao-gia.svg":
		"/images/mer-wide-hq-estimator.svg",
	"/images/mer-fanpage-sot-inbox.svg":
		"/images/mer-wide-pain-saigon-consult.svg",
};

function articleCover(item: MerPlatformItem): string {
	const data = item.data ?? {};
	const cover =
		text(data.coverImageUrl) ||
		text(data.imageUrl) ||
		text(data.coverUrl) ||
		text(data.image);
	return LEGACY_ARTICLE_COVERS[cover] ?? cover;
}

function toArticle(item: MerPlatformItem): MerPlatformArticle | null {
	const slug = text(item.slug).toLowerCase();
	const title = text(item.title);
	if (!slug || !title) return null;
	const data = item.data ?? {};
	const rawDate =
		text(data.date) || text(data.publishedAt) || text(data.publishedDate);
	const minutes = Number(data.readingMinutes);
	return {
		slug,
		locale: text(item.locale).toLowerCase(),
		title,
		summary: text(item.summary),
		body: typeof item.body === "string" ? item.body : "",
		coverImageUrl: articleCover(item),
		categorySlug: text(data.categorySlug) || text(data.category),
		date: /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : "",
		readingMinutes:
			Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 0,
		sortOrder: Number.isFinite(item.sortOrder) ? item.sortOrder : 0,
	};
}

/**
 * Published API articles for one locale, merged by slug: the exact
 * locale wins, then vi, then any locale. Empty/invalid content
 * returns [] so callers keep the static fallback untouched.
 */
export function publishedArticles(
	content:
		| MerPlatformPublicContent
		| MerPlatformItem[]
		| null
		| undefined,
	locale: MerPlatformLocale,
): MerPlatformArticle[] {
	const raw = Array.isArray(content) ? content : content?.items?.article;
	if (!Array.isArray(raw)) return [];
	const bySlug = new Map<string, MerPlatformArticle>();
	const rank = (article: MerPlatformArticle): number =>
		article.locale === locale ? 0 : article.locale === "vi" ? 1 : 2;
	for (const item of raw) {
		if (!item || typeof item !== "object") continue;
		const article = toArticle(item);
		if (!article) continue;
		const current = bySlug.get(article.slug);
		if (!current || rank(article) < rank(current)) {
			bySlug.set(article.slug, article);
		}
	}
	return [...bySlug.values()].sort(
		(a, b) =>
			b.date.localeCompare(a.date) ||
			a.sortOrder - b.sortOrder ||
			a.slug.localeCompare(b.slug),
	);
}

/**
 * Card slice of published articles: every field listing/related
 * cards and category resolution read, without the body — the body
 * is the corpus bulk and only the detail page of that one slug
 * renders it. `keepBodySlug` preserves the body for that slug
 * (detail language switching), all other bodies are dropped.
 */
export function sliceArticlesForCards(
	articles: readonly MerPlatformArticle[],
	keepBodySlug?: string,
): MerPlatformArticle[] {
	return articles.map((article) =>
		article.slug === keepBodySlug || !article.body
			? article
			: { ...article, body: "" },
	);
}

export interface ArticleCategoryRef {
	slug: string;
	name: { vi: string; en: string };
}

/** Diacritic/case/space-insensitive key, so the accented label,
 *  its unaccented form and a hyphenated variant compare equal. */
function categoryKey(value: string): string {
	return value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\u0111/g, "d")
		.replace(/\u0110/g, "D")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

/**
 * Legacy/free-text category labels admins (and the shipped seed)
 * used before categorySlug existed, mapped to the real article
 * category they belong to. Without this the seeded articles carried
 * a free-text operations label, which never
 * equals a category slug, so no category page ever linked them.
 */
const ARTICLE_CATEGORY_ALIASES: Record<string, string> = {
	"kinh-nghiem-van-hanh": "van-hanh",
	"operations-notes": "van-hanh",
	"van-hanh-website": "van-hanh",
};

/**
 * Resolve an API article's category to a real ARTICLE_CATEGORIES
 * slug: exact slug, then vi/en category name (diacritic-insensitive),
 * then the legacy alias map. Returns "" when the admin value names
 * no known category — callers then link the article from the main
 * listing + related strips only, never from a wrong category page.
 */
export function resolveArticleCategorySlug(
	article: Pick<MerPlatformArticle, "categorySlug">,
	categories: readonly ArticleCategoryRef[],
): string {
	const key = categoryKey(article.categorySlug);
	if (!key) return "";
	const known = new Set(categories.map((category) => category.slug));
	if (known.has(key)) return key;
	for (const category of categories) {
		if (
			categoryKey(category.name.vi) === key ||
			categoryKey(category.name.en) === key
		)
			return category.slug;
	}
	const alias = ARTICLE_CATEGORY_ALIASES[key];
	return alias && known.has(alias) ? alias : "";
}

/**
 * Related API articles for one article page: same resolved category
 * first, then the newest others, excluding the article itself and
 * any slug already covered by the static catalogue (those URLs are
 * already linked from the static listing/related plan; repeating
 * them here would duplicate cards, not add coverage). Deterministic:
 * input order is publishedArticles' newest-first sort.
 */
export function relatedManagedArticles(
	articles: readonly MerPlatformArticle[],
	currentSlug: string,
	categories: readonly ArticleCategoryRef[],
	options: {
		count?: number;
		excludeSlugs?: ReadonlySet<string>;
		/** Category of the page doing the linking when it is not itself
		 *  an API article (static article pages). */
		currentCategorySlug?: string;
		/** Deterministic rotation seed (the linking page's slug) so
		 *  many pages linking "the newest" spread across the pool
		 *  instead of every page linking the same three. */
		rotateSeed?: string;
	} = {},
): MerPlatformArticle[] {
	const count = options.count ?? 3;
	const current = articles.find((article) => article.slug === currentSlug);
	const currentCategory =
		options.currentCategorySlug ||
		(current ? resolveArticleCategorySlug(current, categories) : "");
	const pool = articles.filter(
		(article) =>
			article.slug !== currentSlug &&
			!options.excludeSlugs?.has(article.slug),
	);
	const sameCategory = currentCategory
		? pool.filter(
				(article) =>
					resolveArticleCategorySlug(article, categories) ===
					currentCategory,
			)
		: [];
	const rest = pool.filter((article) => !sameCategory.includes(article));
	const ordered = [...sameCategory, ...rest];
	if (!options.rotateSeed || ordered.length <= count) return ordered.slice(0, count);
	let hash = 0;
	for (const char of options.rotateSeed)
		hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	const start = hash % ordered.length;
	return [...ordered.slice(start), ...ordered.slice(0, start)].slice(0, count);
}

/**
 * Merge published API articles over static articles by slug: an API
 * article with a static slug replaces that entry's position (the API
 * version is what the detail page renders), brand-new API slugs are
 * prepended newest-first, and static-only articles keep their order.
 */
export function mergePublishedArticles<T extends { slug: string }>(
	staticArticles: readonly T[],
	apiArticles: readonly MerPlatformArticle[],
): { slug: string; staticArticle?: T; apiArticle?: MerPlatformArticle }[] {
	const apiBySlug = new Map(apiArticles.map((a) => [a.slug, a]));
	const staticSlugs = new Set(staticArticles.map((a) => a.slug));
	const merged: {
		slug: string;
		staticArticle?: T;
		apiArticle?: MerPlatformArticle;
	}[] = apiArticles
		.filter((a) => !staticSlugs.has(a.slug))
		.map((a) => ({ slug: a.slug, apiArticle: a }));
	for (const staticArticle of staticArticles) {
		merged.push({
			slug: staticArticle.slug,
			staticArticle,
			apiArticle: apiBySlug.get(staticArticle.slug),
		});
	}
	return merged;
}

/**
 * API articles to surface on a static article page: only the ones
 * in the same category (related reading, not a sitewide latest
 * widget diluting every page), rotated by the page slug so pages
 * in a large category spread across the pool. Articles whose
 * category does not resolve to any hub are the exception — they
 * have no category page linking them, so they surface here until
 * an admin sets a real categorySlug.
 */
export function managedArticlesForStaticPage(
	articles: readonly MerPlatformArticle[],
	staticSlug: string,
	staticCategorySlug: string,
	categories: readonly ArticleCategoryRef[],
	options: { count?: number; excludeSlugs?: ReadonlySet<string> } = {},
): MerPlatformArticle[] {
	const pool = articles.filter(
		(article) => !options.excludeSlugs?.has(article.slug),
	);
	const sameCategory = pool.filter(
		(article) =>
			resolveArticleCategorySlug(article, categories) ===
			staticCategorySlug,
	);
	const unresolved = pool.filter(
		(article) => resolveArticleCategorySlug(article, categories) === "",
	);
	const ordered = sameCategory.length > 0 ? sameCategory : unresolved;
	const count = options.count ?? 3;
	if (ordered.length <= count) return ordered;
	let hash = 0;
	for (const char of staticSlug)
		hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	const start = hash % ordered.length;
	return [...ordered.slice(start), ...ordered.slice(0, start)].slice(0, count);
}

/**
 * Flex pricing config for the price tool (Muse 009 wave 3): the
 * published mer-platform item kind "price-tool" (slug flex-pricing)
 * carries the FlexPricingConfig override in its data, edited in
 * admin and stored in the database. Missing/unpublished/invalid
 * content falls back to the built-in defaults, field by field.
 */
import {
	mergeFlexPricingConfig,
	type FlexPricingConfig,
} from "./price-tool-data";

export function resolveFlexPricingConfig(
	content: MerPlatformPublicContent | null | undefined,
): FlexPricingConfig {
	const items = content?.items?.["price-tool"];
	const item = Array.isArray(items)
		? items.find((entry) => entry && entry.slug === "flex-pricing") ??
			items[0]
		: undefined;
	return mergeFlexPricingConfig(
		item?.data as Partial<FlexPricingConfig> | undefined,
	);
}

/**
 * Landing site copy (Muse 010): the published mer-platform item kind
 * "site-copy" (slug "landing", one per locale) carries the landing
 * dictionary in data.copy.landing, keyed by the mer.landing.* suffix.
 * Merge is fail-closed per field: only keys that exist in the
 * built-in dictionary and non-empty string values override, so a
 * missing/unpublished/invalid item renders the shipped copy exactly.
 * {{moduleCount}} / {{routeCount}} tokens resolve from
 * platform-stats at render time — counts are never baked into the DB.
 */
import { landingText, type LandingKey } from "../landing/locales";
import { MODULE_COUNT, formatRouteCount } from "./platform-stats";

export function resolveLandingCopy(
	content: MerPlatformPublicContent | null | undefined,
	locale: MerPlatformLocale,
): Record<LandingKey, string> {
	const fallback = landingText[locale];
	const items = content?.items?.["site-copy"];
	const item = Array.isArray(items)
		? items.find(
				(entry) =>
					entry && entry.slug === "landing" && entry.locale === locale,
			)
		: undefined;
	const landing = (item?.data as { copy?: { landing?: unknown } } | undefined)
		?.copy?.landing;
	if (!landing || typeof landing !== "object" || Array.isArray(landing)) {
		return { ...fallback };
	}
	const overrides = landing as Record<string, unknown>;
	const out: Record<LandingKey, string> = { ...fallback };
	for (const key of Object.keys(fallback) as LandingKey[]) {
		const suffix = key.startsWith("mer.landing.")
			? key.slice("mer.landing.".length)
			: key;
		const value = overrides[suffix];
		if (typeof value === "string" && value.trim()) {
			out[key] = value
				.split("{{moduleCount}}")
				.join(String(MODULE_COUNT))
				.split("{{routeCount}}")
				.join(formatRouteCount(locale));
		}
	}
	return out;
}
