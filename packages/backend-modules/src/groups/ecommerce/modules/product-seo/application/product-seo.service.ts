import { ApiError, paginate, parsePageQuery } from "@mer/backend-platform";
import type { PaginatedResult } from "@mer/backend-platform";
import {
	buildCategoryBreadcrumb,
	collectCategorySubtreeIds,
} from "../domain/category";
import type { Category, CategoryStore } from "../domain/category";
import { buildHreflangLinks } from "../domain/hreflang";
import type { HreflangLink } from "../domain/hreflang";
import {
	buildBreadcrumbJsonLd,
	buildItemListJsonLd,
	buildProductJsonLd,
} from "../domain/json-ld";
import type { JsonLdObject } from "../domain/json-ld";
import {
	buildPageMetadata,
	formatPrice,
	robotsForPage,
} from "../domain/metadata";
import type { PageMetadata } from "../domain/metadata";
import { generateGoogleMerchantFeed } from "../domain/merchant-feed";
import type { MerchantFeedResult } from "../domain/merchant-feed";
import type {
	PublishStatus,
	PublishedProduct,
	PublishedProductStore,
} from "../domain/published-product";
import {
	RedirectRegistry,
	ensureUniqueSlug,
	slugifyVietnamese,
} from "../domain/slug";
import { generateRobotsTxt, generateSitemaps } from "../domain/sitemap";
import type { GeneratedSitemaps } from "../domain/sitemap";
import { isTagIndexable } from "../domain/tag";
import type { Tag, TagStore } from "../domain/tag";
import { runSeoAudit } from "../domain/audit";
import type { SeoAuditReport } from "../domain/audit";
import {
	InMemoryLandingPageStore,
	TRADE_IN_LANDING_PATH,
	buildTradeInServiceJsonLd,
	defaultBrandTitle,
	evaluateCategorySitelinkFitness,
	tradeInPriceTable,
} from "../domain/landing";
import type {
	BrandLanding,
	CategorySitelinkFitness,
	LandingPageStore,
	TradeInLandingConfig,
	TradeInPriceRow,
} from "../domain/landing";
import { joinUrl } from "../domain/xml";

/**
 * Storefront registry + use cases for modules-product-seo (SEO-01..10).
 * A storefront binds one tenant to a public base URL; every public read
 * resolves the storefront first and then only ever touches that tenant's
 * rows, so one tenant's products can never leak into another storefront.
 */
export interface StorefrontConfig {
	slug: string;
	tenantId: string;
	name: string;
	/** Public storefront origin, e.g. https://shop.example.com */
	baseUrl: string;
	/** URL the SEO files (sitemap, feed) are served from; defaults to baseUrl. */
	publicApiUrl?: string;
	defaultLocale: string;
	locales: readonly string[];
}

export interface PublicProductPage {
	product: PublishedProduct;
	metadata: PageMetadata;
	jsonLd: JsonLdObject[];
	breadcrumbs: { name: string; url: string }[];
	hreflang: HreflangLink[];
}

export interface PublicCategoryPage {
	category: Category;
	products: PublishedProduct[];
	metadata: PageMetadata;
	jsonLd: JsonLdObject[];
	breadcrumbs: { name: string; url: string }[];
	hreflang: HreflangLink[];
}

export interface PublicTagPage {
	tag: Tag;
	products: PublishedProduct[];
	indexable: boolean;
	metadata: PageMetadata;
	hreflang: HreflangLink[];
}

export interface PublicBrandPage {
	landing: BrandLanding;
	/** Every published product carrying the brand. */
	products: PublishedProduct[];
	/** Featured products resolved from the landing's product ids. */
	featuredProducts: PublishedProduct[];
	/** Categories the brand's products live in (inbound link sources). */
	relatedCategories: Category[];
	metadata: PageMetadata;
	jsonLd: JsonLdObject[];
	breadcrumbs: { name: string; url: string }[];
	hreflang: HreflangLink[];
}

export interface PublicTradeInPage {
	config: TradeInLandingConfig;
	priceTable: ReturnType<typeof tradeInPriceTable>;
	cta: { path: string; url: string };
	usedCategoryUrl?: string;
	metadata: PageMetadata;
	jsonLd: JsonLdObject[];
	breadcrumbs: { name: string; url: string }[];
	hreflang: HreflangLink[];
}

export interface CategoryTreeNode {
	category: Category;
	children: CategoryTreeNode[];
}

export interface TagOverview {
	tag: Tag;
	publishedProductCount: number;
	indexable: boolean;
}

export type PublicProductLookup =
	| { kind: "page"; page: PublicProductPage }
	| { kind: "redirect"; toSlug: string; url: string };

export class ProductSeoService {
	private readonly storefronts = new Map<string, StorefrontConfig>();

	constructor(
		private readonly products: PublishedProductStore,
		private readonly categories: CategoryStore,
		private readonly tags: TagStore,
		private readonly redirects: RedirectRegistry,
		private readonly now: () => number = () => Date.now(),
		private readonly landings: LandingPageStore = new InMemoryLandingPageStore(),
	) {}

	registerStorefront(config: StorefrontConfig): StorefrontConfig {
		this.storefronts.set(config.slug, config);
		return config;
	}

	getStorefront(slug: string): StorefrontConfig | undefined {
		return this.storefronts.get(slug);
	}

	private requireStorefront(slug: string): StorefrontConfig {
		const storefront = this.storefronts.get(slug);
		if (!storefront)
			throw new ApiError(
				"NOT_FOUND",
				`Storefront not found: ${slug}`,
				404,
			);
		return storefront;
	}

	private requireProduct(
		tenantId: string,
		productId: string,
	): PublishedProduct {
		const product = this.products.getById(tenantId, productId);
		if (!product) throw new ApiError("NOT_FOUND", "Product not found", 404);
		return product;
	}

	// ----- Admin use cases -------------------------------------------------

	publishProduct(tenantId: string, productId: string): PublishedProduct {
		const product = this.requireProduct(tenantId, productId);
		product.status = "published";
		product.updatedAt = this.now();
		return this.products.upsert(product);
	}

	unpublishProduct(tenantId: string, productId: string): PublishedProduct {
		const product = this.requireProduct(tenantId, productId);
		product.status = "draft";
		product.updatedAt = this.now();
		return this.products.upsert(product);
	}

	/**
	 * Renames a product slug (SEO-04): the new slug is slugified, made
	 * unique inside the tenant, and the old slug is registered as a 301
	 * redirect straight to the new one.
	 */
	renameProductSlug(
		tenantId: string,
		productId: string,
		requestedSlug: string,
	): PublishedProduct {
		const product = this.requireProduct(tenantId, productId);
		const base = slugifyVietnamese(requestedSlug);
		if (!base)
			throw new ApiError(
				"INVALID_SLUG",
				"Slug must contain at least one letter or digit",
				400,
			);
		const unique = ensureUniqueSlug(base, (slug) =>
			this.products.slugExists(tenantId, slug, product.id),
		);
		if (unique === product.slug) return product;
		const oldSlug = product.slug;
		this.redirects.register(tenantId, oldSlug, unique);
		product.slug = unique;
		product.updatedAt = this.now();
		return this.products.upsert(product);
	}

	getAuditReport(tenantId: string): SeoAuditReport {
		const products = this.products.listByTenant(tenantId);
		const categories = this.categories.listByTenant(tenantId);
		const tags = this.tags.listByTenant(tenantId);
		const existingSlugs = new Set<string>([
			...products
				.filter((product) => product.status === "published")
				.map((product) => product.slug),
			...categories.map((category) => category.slug),
			...tags.map((tag) => tag.slug),
		]);
		return runSeoAudit({
			tenantId,
			products,
			categories,
			tags,
			redirects: this.redirects.entries(tenantId),
			existingSlugs,
			checkedAt: this.now(),
		});
	}

	/**
	 * ARCH-18: paginated admin listing of the tenant's published-product
	 * profiles, optionally filtered by publish status, newest first.
	 */
	listPublishedProducts(
		tenantId: string,
		filter: { status?: PublishStatus } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PublishedProduct> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.products
			.listByTenant(tenantId)
			.filter(
				(product) =>
					filter.status === undefined ||
					product.status === filter.status,
			)
			.sort((a, b) => b.updatedAt - a.updatedAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/** ARCH-18: the tenant's category tree, roots first, children nested. */
	listCategoryTree(tenantId: string): CategoryTreeNode[] {
		const categories = this.categories.listByTenant(tenantId);
		const nodes = new Map<string, CategoryTreeNode>();
		for (const category of categories)
			nodes.set(category.id, { category, children: [] });
		const roots: CategoryTreeNode[] = [];
		for (const category of categories) {
			const node = nodes.get(category.id)!;
			const parent = category.parentId
				? nodes.get(category.parentId)
				: undefined;
			if (parent) parent.children.push(node);
			else roots.push(node);
		}
		return roots;
	}

	/**
	 * ARCH-18: tags with their published-product count and index status,
	 * so admins see which tag pages Google may index (SEO-03 policy).
	 */
	listTagsOverview(tenantId: string): TagOverview[] {
		const published = this.products
			.listByTenant(tenantId)
			.filter((product) => product.status === "published");
		return this.tags.listByTenant(tenantId).map((tag) => {
			const publishedProductCount = published.filter((product) =>
				product.tagIds.includes(tag.id),
			).length;
			return {
				tag,
				publishedProductCount,
				indexable: isTagIndexable(publishedProductCount),
			};
		});
	}

	// ----- Public pages ----------------------------------------------------

	private productUrl(storefront: StorefrontConfig, slug: string): string {
		return joinUrl(storefront.baseUrl, `/products/${slug}`);
	}

	getPublicProduct(
		storefrontSlug: string,
		slug: string,
	): PublicProductLookup | undefined {
		const storefront = this.requireStorefront(storefrontSlug);
		const product = this.products.getBySlug(storefront.tenantId, slug);
		if (!product || product.status !== "published") {
			const target = this.redirects.resolve(storefront.tenantId, slug);
			if (target)
				return {
					kind: "redirect",
					toSlug: target,
					url: this.productUrl(storefront, target),
				};
			return undefined;
		}
		const categories = this.categories.listByTenant(storefront.tenantId);
		const primaryCategory = product.categoryIds
			.map((id) => categories.find((category) => category.id === id))
			.find((category) => category !== undefined);
		const breadcrumbCategories = primaryCategory
			? buildCategoryBreadcrumb(categories, primaryCategory.id)
			: [];
		const breadcrumbs = [
			{ name: storefront.name, url: storefront.baseUrl },
			...breadcrumbCategories.map((category) => ({
				name: category.name,
				url: joinUrl(
					storefront.baseUrl,
					`/categories/${category.slug}`,
				),
			})),
			{
				name: product.name,
				url: this.productUrl(storefront, product.slug),
			},
		];
		const url = this.productUrl(storefront, product.slug);
		const metadata = buildPageMetadata({
			pageType: "product",
			baseUrl: storefront.baseUrl,
			path: `/products/${product.slug}`,
			vars: {
				name: product.name,
				brand: product.brand ?? "",
				price: formatPrice(
					product.price.amount,
					product.price.currency,
				),
				category: primaryCategory?.name ?? "",
				storefront: storefront.name,
			},
			title: product.seoTitle,
			description: product.seoDescription,
			robots: robotsForPage({
				pageType: "product",
				status: product.status,
			}),
			imageUrl: product.images[0]?.url,
			locale: storefront.defaultLocale,
		});
		return {
			kind: "page",
			page: {
				product,
				metadata,
				jsonLd: [
					buildProductJsonLd(product, url),
					buildBreadcrumbJsonLd(breadcrumbs),
				],
				breadcrumbs,
				hreflang: buildHreflangLinks({
					baseUrl: storefront.baseUrl,
					path: `/products/${product.slug}`,
					locales: storefront.locales,
					defaultLocale: storefront.defaultLocale,
				}),
			},
		};
	}

	getPublicCategory(
		storefrontSlug: string,
		slug: string,
	): PublicCategoryPage | undefined {
		const storefront = this.requireStorefront(storefrontSlug);
		const category = this.categories.getBySlug(storefront.tenantId, slug);
		if (!category) return undefined;
		const categories = this.categories.listByTenant(storefront.tenantId);
		const subtreeIds = collectCategorySubtreeIds(categories, category.id);
		const products = this.products
			.listByTenant(storefront.tenantId)
			.filter(
				(product) =>
					product.status === "published" &&
					product.categoryIds.some((id) => subtreeIds.has(id)),
			);
		const breadcrumbCategories = buildCategoryBreadcrumb(
			categories,
			category.id,
		);
		const breadcrumbs = [
			{ name: storefront.name, url: storefront.baseUrl },
			...breadcrumbCategories.map((entry) => ({
				name: entry.name,
				url: joinUrl(storefront.baseUrl, `/categories/${entry.slug}`),
			})),
		];
		const metadata = buildPageMetadata({
			pageType: "category",
			baseUrl: storefront.baseUrl,
			path: `/categories/${category.slug}`,
			vars: { name: category.name, storefront: storefront.name },
			description: category.description,
			robots: robotsForPage({ pageType: "category" }),
			locale: storefront.defaultLocale,
		});
		return {
			category,
			products,
			metadata,
			jsonLd: [
				buildBreadcrumbJsonLd(breadcrumbs),
				buildItemListJsonLd(
					products.map((product) => ({
						name: product.name,
						url: this.productUrl(storefront, product.slug),
					})),
				),
			],
			breadcrumbs,
			hreflang: buildHreflangLinks({
				baseUrl: storefront.baseUrl,
				path: `/categories/${category.slug}`,
				locales: storefront.locales,
				defaultLocale: storefront.defaultLocale,
			}),
		};
	}

	getPublicTag(
		storefrontSlug: string,
		slug: string,
	): PublicTagPage | undefined {
		const storefront = this.requireStorefront(storefrontSlug);
		const tag = this.tags.getBySlug(storefront.tenantId, slug);
		if (!tag) return undefined;
		const products = this.products
			.listByTenant(storefront.tenantId)
			.filter(
				(product) =>
					product.status === "published" &&
					product.tagIds.includes(tag.id),
			);
		const metadata = buildPageMetadata({
			pageType: "tag",
			baseUrl: storefront.baseUrl,
			path: `/tags/${tag.slug}`,
			vars: { name: tag.name, storefront: storefront.name },
			robots: robotsForPage({
				pageType: "tag",
				publishedCount: products.length,
			}),
			locale: storefront.defaultLocale,
		});
		return {
			tag,
			products,
			indexable: isTagIndexable(products.length),
			metadata,
			hreflang: buildHreflangLinks({
				baseUrl: storefront.baseUrl,
				path: `/tags/${tag.slug}`,
				locales: storefront.locales,
				defaultLocale: storefront.defaultLocale,
			}),
		};
	}

	// ----- Landing pages (SEO-11..13) --------------------------------------

	private storefrontForTenant(
		tenantId: string,
	): StorefrontConfig | undefined {
		return [...this.storefronts.values()].find(
			(storefront) => storefront.tenantId === tenantId,
		);
	}

	private renderedCategoryTitle(
		storefront: StorefrontConfig | undefined,
		category: Category,
	): string {
		if (!storefront) return category.name;
		return buildPageMetadata({
			pageType: "category",
			baseUrl: storefront.baseUrl,
			path: `/categories/${category.slug}`,
			vars: { name: category.name, storefront: storefront.name },
			robots: robotsForPage({ pageType: "category" }),
		}).title;
	}

	/**
	 * Sitelink fitness of one category page (SEO-11): the PSEO-16
	 * preconditions specialized for category pages — own title/H1/
	 * description, intro thickness, depth from home, self-referencing
	 * canonical, sitemap presence and outbound link coverage.
	 */
	getCategorySitelinkFitness(
		tenantId: string,
		categoryId: string,
	): CategorySitelinkFitness {
		const category = this.categories.getById(tenantId, categoryId);
		if (!category)
			throw new ApiError("NOT_FOUND", "Category not found", 404);
		const storefront = this.storefrontForTenant(tenantId);
		const categories = this.categories.listByTenant(tenantId);
		const chain = buildCategoryBreadcrumb(categories, category.id);
		const title = this.renderedCategoryTitle(storefront, category);
		const otherTitles = categories
			.filter((entry) => entry.id !== category.id)
			.map((entry) => this.renderedCategoryTitle(storefront, entry));
		const expectedCanonicalUrl = storefront
			? joinUrl(storefront.baseUrl, `/categories/${category.slug}`)
			: "";
		let canonicalUrl = "";
		let inSitemap = false;
		if (storefront) {
			canonicalUrl = buildPageMetadata({
				pageType: "category",
				baseUrl: storefront.baseUrl,
				path: `/categories/${category.slug}`,
				vars: { name: category.name, storefront: storefront.name },
				description: category.description,
				robots: robotsForPage({ pageType: "category" }),
			}).canonicalUrl;
			inSitemap = this.getSitemaps(storefront.slug).files.some((file) =>
				file.xml.includes(expectedCanonicalUrl),
			);
		}
		const subtreeIds = collectCategorySubtreeIds(categories, category.id);
		const publishedProductCount = this.products
			.listByTenant(tenantId)
			.filter(
				(product) =>
					product.status === "published" &&
					product.categoryIds.some((id) => subtreeIds.has(id)),
			).length;
		return evaluateCategorySitelinkFitness({
			categoryId: category.id,
			slug: category.slug,
			title,
			otherTitles,
			h1: category.name,
			description: category.description,
			clicksFromHome: Math.max(1, chain.length),
			canonicalUrl,
			expectedCanonicalUrl,
			inSitemap,
			childCategoryCount: categories.filter(
				(entry) => entry.parentId === category.id,
			).length,
			publishedProductCount,
		});
	}

	/**
	 * Creates or updates a brand landing page (SEO-12). Featured
	 * products are validated by id against the tenant's published
	 * products; the result warns when the page's title would collide
	 * with a category page title (cannibalization) or when no
	 * published product carries the brand yet.
	 */
	upsertBrandLanding(
		tenantId: string,
		input: {
			brand: string;
			slug?: string;
			logoUrl?: string;
			intro: string;
			seoTitle?: string;
			seoDescription?: string;
			featuredProductIds?: string[];
			status?: "draft" | "published";
		},
	): { landing: BrandLanding; warnings: string[] } {
		const brand = input.brand?.trim();
		if (!brand) throw new ApiError("VALIDATION", "brand is required", 400);
		const featuredProductIds = input.featuredProductIds ?? [];
		for (const productId of featuredProductIds) {
			if (!this.products.getById(tenantId, productId))
				throw new ApiError(
					"VALIDATION",
					`featuredProductIds references unknown product ${productId}`,
					400,
				);
		}
		const baseSlug = slugifyVietnamese(input.slug ?? brand);
		if (!baseSlug)
			throw new ApiError(
				"INVALID_SLUG",
				"Slug must contain at least one letter or digit",
				400,
			);
		const existing = this.landings
			.listBrandLandings(tenantId)
			.find((landing) => landing.brand === brand);
		const slug =
			existing?.slug ??
			ensureUniqueSlug(
				baseSlug,
				(candidate) =>
					this.landings.findBrandLanding(tenantId, candidate) !==
					undefined,
			);
		const landing: BrandLanding = {
			id: existing?.id ?? `brand-${slug}`,
			tenantId,
			brand,
			slug,
			intro: input.intro ?? "",
			featuredProductIds,
			status: input.status ?? existing?.status ?? "draft",
			createdAt: existing?.createdAt ?? this.now(),
			updatedAt: this.now(),
			...((input.logoUrl ?? existing?.logoUrl)
				? { logoUrl: input.logoUrl ?? existing?.logoUrl }
				: {}),
			...((input.seoTitle ?? existing?.seoTitle)
				? { seoTitle: input.seoTitle ?? existing?.seoTitle }
				: {}),
			...((input.seoDescription ?? existing?.seoDescription)
				? {
						seoDescription:
							input.seoDescription ?? existing?.seoDescription,
					}
				: {}),
		};
		this.landings.saveBrandLanding(landing);
		const warnings: string[] = [];
		const storefront = this.storefrontForTenant(tenantId);
		const title =
			landing.seoTitle ??
			defaultBrandTitle(brand, storefront?.name ?? "");
		const categoryTitles = this.categories
			.listByTenant(tenantId)
			.map((category) =>
				this.renderedCategoryTitle(storefront, category),
			);
		if (
			categoryTitles.some(
				(categoryTitle) =>
					categoryTitle.trim().toLowerCase() ===
					title.trim().toLowerCase(),
			)
		)
			warnings.push(
				`Brand page title "${title}" collides with a category page title; change seoTitle to avoid cannibalization`,
			);
		const hasProducts = this.products
			.listByTenant(tenantId)
			.some(
				(product) =>
					product.status === "published" && product.brand === brand,
			);
		if (!hasProducts)
			warnings.push(
				`No published product carries brand "${brand}" yet; the landing page would be thin`,
			);
		return { landing, warnings };
	}

	listBrandLandings(tenantId: string): BrandLanding[] {
		return this.landings.listBrandLandings(tenantId);
	}

	getPublicBrandPage(
		storefrontSlug: string,
		slug: string,
	): PublicBrandPage | undefined {
		const storefront = this.requireStorefront(storefrontSlug);
		const landing = this.landings.findBrandLanding(
			storefront.tenantId,
			slug,
		);
		if (!landing || landing.status !== "published") return undefined;
		const published = this.products
			.listByTenant(storefront.tenantId)
			.filter((product) => product.status === "published");
		const products = published
			.filter((product) => product.brand === landing.brand)
			.sort((a, b) => a.name.localeCompare(b.name));
		const featuredProducts = landing.featuredProductIds
			.map((id) => published.find((product) => product.id === id))
			.filter((product) => product !== undefined);
		const categories = this.categories.listByTenant(storefront.tenantId);
		const relatedCategoryIds = new Set(
			products.flatMap((product) => product.categoryIds),
		);
		const relatedCategories = categories.filter((category) =>
			relatedCategoryIds.has(category.id),
		);
		const url = joinUrl(storefront.baseUrl, `/brands/${landing.slug}`);
		const breadcrumbs = [
			{ name: storefront.name, url: storefront.baseUrl },
			{ name: landing.brand, url },
		];
		const metadata = buildPageMetadata({
			pageType: "landing",
			baseUrl: storefront.baseUrl,
			path: `/brands/${landing.slug}`,
			vars: { name: landing.brand, storefront: storefront.name },
			title:
				landing.seoTitle ??
				defaultBrandTitle(landing.brand, storefront.name),
			description: landing.seoDescription ?? landing.intro,
			robots: robotsForPage({ pageType: "landing" }),
			imageUrl: landing.logoUrl,
			locale: storefront.defaultLocale,
		});
		const brandJsonLd: JsonLdObject = {
			"@context": "https://schema.org",
			"@type": "Brand",
			name: landing.brand,
			url,
		};
		if (landing.logoUrl) brandJsonLd.logo = landing.logoUrl;
		if (landing.intro) brandJsonLd.description = landing.intro;
		return {
			landing,
			products,
			featuredProducts,
			relatedCategories,
			metadata,
			jsonLd: [
				brandJsonLd,
				buildBreadcrumbJsonLd(breadcrumbs),
				buildItemListJsonLd(
					products.map((product) => ({
						name: product.name,
						url: this.productUrl(storefront, product.slug),
					})),
				),
			],
			breadcrumbs,
			hreflang: buildHreflangLinks({
				baseUrl: storefront.baseUrl,
				path: `/brands/${landing.slug}`,
				locales: storefront.locales,
				defaultLocale: storefront.defaultLocale,
			}),
		};
	}

	/** Creates or replaces the trade-in landing configuration (SEO-13). */
	upsertTradeInConfig(
		tenantId: string,
		input: {
			title: string;
			description: string;
			intro: string;
			ctaPath?: string;
			usedCategoryPath?: string;
			priceRows?: TradeInPriceRow[];
			status?: "draft" | "published";
		},
	): TradeInLandingConfig {
		if (!input.title?.trim())
			throw new ApiError("VALIDATION", "title is required", 400);
		for (const row of input.priceRows ?? []) {
			if (!row.modelLine?.trim() || !(row.referencePrice > 0))
				throw new ApiError(
					"VALIDATION",
					"each price row needs a modelLine and a positive referencePrice",
					400,
				);
		}
		const config: TradeInLandingConfig = {
			tenantId,
			title: input.title,
			description: input.description ?? "",
			intro: input.intro ?? "",
			ctaPath: input.ctaPath ?? TRADE_IN_LANDING_PATH,
			priceRows: input.priceRows ?? [],
			status: input.status ?? "draft",
			updatedAt: this.now(),
			...(input.usedCategoryPath
				? { usedCategoryPath: input.usedCategoryPath }
				: {}),
		};
		this.landings.saveTradeInConfig(config);
		return config;
	}

	getTradeInConfig(tenantId: string): TradeInLandingConfig | undefined {
		return this.landings.findTradeInConfig(tenantId);
	}

	getPublicTradeInPage(
		storefrontSlug: string,
	): PublicTradeInPage | undefined {
		const storefront = this.requireStorefront(storefrontSlug);
		const config = this.landings.findTradeInConfig(storefront.tenantId);
		if (!config || config.status !== "published") return undefined;
		const url = joinUrl(storefront.baseUrl, TRADE_IN_LANDING_PATH);
		const breadcrumbs = [
			{ name: storefront.name, url: storefront.baseUrl },
			{ name: config.title, url },
		];
		const metadata = buildPageMetadata({
			pageType: "landing",
			baseUrl: storefront.baseUrl,
			path: TRADE_IN_LANDING_PATH,
			vars: { name: config.title, storefront: storefront.name },
			title: config.title,
			description: config.description,
			robots: robotsForPage({ pageType: "landing" }),
			locale: storefront.defaultLocale,
		});
		return {
			config,
			priceTable: tradeInPriceTable(config.priceRows),
			cta: {
				path: config.ctaPath,
				url: joinUrl(storefront.baseUrl, config.ctaPath),
			},
			...(config.usedCategoryPath
				? {
						usedCategoryUrl: joinUrl(
							storefront.baseUrl,
							config.usedCategoryPath,
						),
					}
				: {}),
			metadata,
			jsonLd: [
				buildTradeInServiceJsonLd({
					name: config.title,
					url,
					description: config.description,
					providerName: storefront.name,
					priceRows: config.priceRows,
				}),
				buildBreadcrumbJsonLd(breadcrumbs),
			],
			breadcrumbs,
			hreflang: buildHreflangLinks({
				baseUrl: storefront.baseUrl,
				path: TRADE_IN_LANDING_PATH,
				locales: storefront.locales,
				defaultLocale: storefront.defaultLocale,
			}),
		};
	}

	// ----- SEO files -------------------------------------------------------

	getSitemaps(storefrontSlug: string): GeneratedSitemaps {
		const storefront = this.requireStorefront(storefrontSlug);
		const products = this.products.listByTenant(storefront.tenantId);
		const tagProductCounts = new Map<string, number>();
		for (const product of products) {
			if (product.status !== "published") continue;
			for (const tagId of product.tagIds)
				tagProductCounts.set(
					tagId,
					(tagProductCounts.get(tagId) ?? 0) + 1,
				);
		}
		const landingPages: { path: string; updatedAt: number }[] =
			this.landings
				.listBrandLandings(storefront.tenantId)
				.filter((landing) => landing.status === "published")
				.map((landing) => ({
					path: `/brands/${landing.slug}`,
					updatedAt: landing.updatedAt,
				}));
		const tradeInConfig = this.landings.findTradeInConfig(
			storefront.tenantId,
		);
		if (tradeInConfig?.status === "published")
			landingPages.push({
				path: TRADE_IN_LANDING_PATH,
				updatedAt: tradeInConfig.updatedAt,
			});
		return generateSitemaps({
			siteBaseUrl: storefront.baseUrl,
			sitemapBaseUrl: storefront.publicApiUrl ?? storefront.baseUrl,
			products,
			categories: this.categories.listByTenant(storefront.tenantId),
			tags: this.tags.listByTenant(storefront.tenantId),
			tagProductCounts,
			staticPages: [
				{ path: "/", updatedAt: this.now() },
				...landingPages,
			],
		});
	}

	getRobotsTxt(storefrontSlug: string): string {
		const storefront = this.requireStorefront(storefrontSlug);
		const sitemapUrl = joinUrl(
			storefront.publicApiUrl ?? storefront.baseUrl,
			"/sitemap.xml",
		);
		return generateRobotsTxt({ sitemapUrl });
	}

	getMerchantFeed(storefrontSlug: string): MerchantFeedResult {
		const storefront = this.requireStorefront(storefrontSlug);
		return generateGoogleMerchantFeed(
			this.products.listByTenant(storefront.tenantId),
			{
				baseUrl: storefront.baseUrl,
				storefrontName: storefront.name,
				generatedAt: this.now(),
			},
		);
	}
}
