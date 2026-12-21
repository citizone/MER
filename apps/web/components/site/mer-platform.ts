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
		// leads or orders on mercms.shop.
		const host = window.location.hostname;
		if (host === "localhost" || host === "127.0.0.1") {
			return "http://localhost:13001/api/v1";
		}
	}
	return "https://api.mercms.shop/api/v1";
}

export function merPlatformSiteKey(): string {
	const fromEnv =
		typeof process !== "undefined"
			? process.env.NEXT_PUBLIC_MER_PLATFORM_SITE_KEY
			: undefined;
	return (fromEnv || "mercms").trim().toLowerCase();
}

/**
 * Fetch published content; returns null on any failure so callers use
 * their built-in fallback. Short timeout: the public page must never
 * wait on the admin API.
 */
export async function fetchMerPlatformContent(
	locale?: MerPlatformLocale,
	fetchImpl: typeof fetch = fetch,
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
	content: MerPlatformPublicContent | null | undefined,
	locale: MerPlatformLocale,
): MerPlatformArticle[] {
	const raw = content?.items?.article;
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
