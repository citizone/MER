import { randomUUID } from "node:crypto";
import { ApiError, assertNumber, paginate, parsePageQuery } from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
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
import { generateGoogleMerchantFeed, validateMerchantItem } from "../domain/merchant-feed";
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
import type { GscMetrics } from "../domain/audit";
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

export interface PublishProductInput {
	catalogProductId: string;
	slug: string;
	name: string;
	description?: string;
	seoTitle?: string;
	seoDescription?: string;
	images?: { url: string; alt: string }[];
	brand?: string;
	gtin?: string;
	mpn?: string;
	sku: string;
	price: { amount: number; currency: string };
	availability?: PublishedProduct["availability"];
	categoryIds?: string[];
	tagIds?: string[];
	rating?: { average: number; count: number };
}

export interface CategoryInput {
	slug?: string;
	name?: string;
	parentId?: string;
	description?: string;
	seoTitle?: string;
	seoDescription?: string;
}

export interface TagInput {
	slug?: string;
	name?: string;
	description?: string;
	seoTitle?: string;
	seoDescription?: string;
}

export type PublicProductLookup =
	| { kind: "page"; page: PublicProductPage }
	| { kind: "redirect"; toSlug: string; url: string };

export interface ProductSeoCallOptions {
	actorId?: string;
}

export class ProductSeoService {
	private readonly storefronts = new Map<string, StorefrontConfig>();

	constructor(
		private readonly products: PublishedProductStore,
		private readonly categories: CategoryStore,
		private readonly tags: TagStore,
		private readonly redirects: RedirectRegistry,
		private readonly now: () => number = () => Date.now(),
		private readonly landings: LandingPageStore = new InMemoryLandingPageStore(),
		private readonly auditStore?: AuditStore,
	) {}

	private audit(
		tenantId: string,
		options: ProductSeoCallOptions | undefined,
		action: string,
		objectType: string,
		objectId: string,
		before?: Record<string, unknown>,
		after?: Record<string, unknown>,
		metadata?: Record<string, unknown>,
	): void {
		try {
			this.auditStore?.append({
				tenantId,
				actorId: options?.actorId || "system",
				action,
				objectType,
				objectId,
				before,
				after,
				metadata,
			});
		} catch {
			/* audit must never break an SEO write */
		}
	}

	private productSnapshot(
		product: PublishedProduct,
	): Record<string, unknown> {
		return {
			catalogProductId: product.catalogProductId,
			status: product.status,
			slug: product.slug,
			name: product.name,
			seoTitle: product.seoTitle ?? null,
			seoDescription: product.seoDescription ?? null,
			sku: product.sku,
			priceAmount: product.price.amount,
			priceCurrency: product.price.currency,
			availability: product.availability,
			categoryIds: [...product.categoryIds],
			tagIds: [...product.tagIds],
		};
	}

	private taxonomySnapshot(
		item: Category | Tag,
	): Record<string, unknown> {
		return {
			slug: item.slug,
			name: item.name,
			parentId: "parentId" in item ? (item.parentId ?? null) : null,
			seoTitle: item.seoTitle ?? null,
			seoDescription: item.seoDescription ?? null,
		};
	}

	registerStorefront(
		config: StorefrontConfig,
		options?: ProductSeoCallOptions,
	): StorefrontConfig {
		const invalid = (field: string, message: string) =>
			new ApiError("VALIDATION_FAILED", message, 400, {
				fields: [{ field, code: "INVALID_VALUE", message }],
			});
		if (!config || typeof config !== "object" || Array.isArray(config)) {
			throw invalid("storefront", "Storefront config is required");
		}
		const slug = typeof config.slug === "string" ? config.slug.trim() : "";
		if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63) {
			throw invalid("slug", "Storefront slug must be a lowercase slug");
		}
		const tenantId =
			typeof config.tenantId === "string"
				? config.tenantId.trim().toLowerCase()
				: "";
		if (!tenantId) throw invalid("tenantId", "tenantId is required");
		const existing = this.storefronts.get(slug);
		if (existing && existing.tenantId !== tenantId) {
			// Public storefront slugs are global: another tenant must
			// never be able to rebind one and hijack its public URLs.
			throw new ApiError(
				"STOREFRONT_SLUG_TAKEN",
				"Storefront slug is already registered by another tenant",
				409,
				{ slug },
			);
		}
		const origin = (value: unknown, field: string, allowPath = false): string => {
			if (typeof value !== "string") {
				throw invalid(field, `${field} must be an absolute http(s) origin`);
			}
			let url: URL;
			try {
				url = new URL(value);
			} catch {
				throw invalid(field, `${field} must be an absolute http(s) origin`);
			}
			if (
				(url.protocol !== "https:" && url.protocol !== "http:") ||
				url.username ||
				url.password ||
				url.search ||
				url.hash ||
				(!allowPath && url.pathname !== "/" && url.pathname !== "")
			) {
				throw invalid(
					field,
					`${field} must be an http(s) origin without credentials, path, query or fragment`,
				);
			}
			return allowPath ? url.href.replace(/\/+$/, "") : url.origin;
		};
		const localePattern = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/;
		const locales = Array.isArray(config.locales)
			? [...new Set(config.locales)]
			: [];
		if (
			locales.length === 0 ||
			locales.some(
				(locale) => typeof locale !== "string" || !localePattern.test(locale),
			)
		) {
			throw invalid("locales", "locales must be valid locale codes");
		}
		const defaultLocale =
			typeof config.defaultLocale === "string"
				? config.defaultLocale
				: locales[0];
		if (!locales.includes(defaultLocale)) {
			throw invalid(
				"defaultLocale",
				"defaultLocale must be one of locales",
			);
		}
		const normalized: StorefrontConfig = {
			slug,
			tenantId,
			name:
				typeof config.name === "string" && config.name.trim()
					? config.name.trim().slice(0, 200)
					: slug,
			baseUrl: origin(config.baseUrl, "baseUrl"),
			...(config.publicApiUrl !== undefined
				? { publicApiUrl: origin(config.publicApiUrl, "publicApiUrl", true) }
				: {}),
			defaultLocale,
			locales,
		};
		this.storefronts.set(slug, normalized);
		const before = existing
			? {
					slug: existing.slug,
					name: existing.name,
					baseUrl: existing.baseUrl,
					defaultLocale: existing.defaultLocale,
					locales: [...existing.locales],
				}
			: undefined;
		const after = {
			slug: normalized.slug,
			name: normalized.name,
			baseUrl: normalized.baseUrl,
			defaultLocale: normalized.defaultLocale,
			locales: [...normalized.locales],
		};
		if (JSON.stringify(before) !== JSON.stringify(after)) {
			this.audit(
				tenantId,
				options,
				existing
					? "product-seo.storefront.updated"
					: "product-seo.storefront.created",
				"seo-storefront",
				slug,
				before,
				after,
			);
		}
		return normalized;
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


	/** Admin: every storefront bound to this tenant, slug order. */
	listStorefronts(tenantId: string): StorefrontConfig[] {
		return [...this.storefronts.values()]
			.filter((storefront) => storefront.tenantId === tenantId)
			.sort((a, b) => (a.slug < b.slug ? -1 : 1));
	}

	getPublishedProduct(tenantId: string, productId: string): PublishedProduct {
		return this.requireProduct(tenantId, productId);
	}

	/**
	 * Admin publish form: create (or re-publish) the storefront
	 * projection of a catalog product. Re-publishing the same
	 * catalogProductId updates the existing record in place instead of
	 * minting a duplicate; a slug owned by a different product is a
	 * conflict, never silently reassigned.
	 */
	createPublishedProduct(
		tenantId: string,
		input: PublishProductInput,
		options?: ProductSeoCallOptions,
	): PublishedProduct {
		const body = (input ?? {}) as PublishProductInput;
		const catalogProductId = this.requireText(
			body.catalogProductId,
			"catalogProductId",
			200,
		);
		const name = this.requireText(body.name, "name", 300);
		const sku = this.requireText(body.sku, "sku", 64);
		const slug = slugifyVietnamese(
			typeof body.slug === "string" ? body.slug : "",
		);
		if (!slug) {
			throw new ApiError(
				"INVALID_SLUG",
				"Slug must contain at least one letter or digit",
				400,
			);
		}
		const price = body.price as { amount?: unknown; currency?: unknown } | undefined;
		if (
			!price ||
			typeof price !== "object" ||
			typeof price.amount !== "number" ||
			!Number.isInteger(price.amount) ||
			price.amount < 0 ||
			price.amount > 1_000_000_000_000
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"price.amount must be a non-negative integer amount (VND)",
				400,
			);
		}
		const currency = this.requireText(price.currency, "price.currency", 8);
		const availability = body.availability ?? "in_stock";
		if (
			!["in_stock", "out_of_stock", "preorder", "backorder"].includes(
				availability,
			)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"availability is not a known value",
				400,
			);
		}
		const images = this.optionalImages(body.images);
		// Relation integrity: assigned categories/tags must exist in
		// this tenant — an orphan or cross-tenant id would publish a
		// product into a category page that does not exist here.
		const categoryIds = this.optionalIdList(body.categoryIds, "categoryIds");
		for (const categoryId of categoryIds) {
			if (!this.categories.getById(tenantId, categoryId)) {
				throw new ApiError(
					"CATEGORY_NOT_FOUND",
					`Category ${categoryId} does not exist in this tenant`,
					400,
					{ categoryId },
				);
			}
		}
		const tagIds = this.optionalIdList(body.tagIds, "tagIds");
		for (const tagId of tagIds) {
			if (!this.tags.getById(tenantId, tagId)) {
				throw new ApiError(
					"TAG_NOT_FOUND",
					`Tag ${tagId} does not exist in this tenant`,
					400,
					{ tagId },
				);
			}
		}
		const existing = this.products
			.listByTenant(tenantId)
			.find((product) => product.catalogProductId === catalogProductId);
		const slugOwner = this.products.getBySlug(tenantId, slug);
		if (slugOwner && slugOwner.id !== existing?.id) {
			throw new ApiError(
				"SLUG_TAKEN",
				`Slug ${slug} is already used by another product`,
				409,
			);
		}
		const now = this.now();
		const product: PublishedProduct = {
			id: existing?.id ?? randomUUID(),
			tenantId,
			catalogProductId,
			status: "published",
			slug,
			name,
			description: this.optionalText(body.description, "description", 10000),
			seoTitle: this.optionalText(body.seoTitle, "seoTitle", 300),
			seoDescription: this.optionalText(
				body.seoDescription,
				"seoDescription",
				1000,
			),
			localized: existing?.localized,
			images,
			brand: this.optionalText(body.brand, "brand", 200),
			gtin: this.optionalText(body.gtin, "gtin", 64),
			mpn: this.optionalText(body.mpn, "mpn", 64),
			sku,
			price: { amount: price.amount, currency },
			availability,
			categoryIds,
			tagIds,
			rating: body.rating ?? existing?.rating,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
		const before = existing
			? this.productSnapshot(existing)
			: undefined;
		if (existing && existing.slug !== slug) {
			this.redirects.register(tenantId, existing.slug, slug);
		}
		const saved = this.products.upsert(product);
		const after = this.productSnapshot(saved);
		// Catalog projection sync runs on every catalog save; only a
		// real SEO/publish change belongs in the trail.
		if (JSON.stringify(before) !== JSON.stringify(after)) {
			this.audit(
				tenantId,
				options,
				existing
					? "product-seo.product.updated"
					: "product-seo.product.published",
				"seo-product",
				saved.id,
				before,
				after,
				existing && existing.slug !== slug
					? {
							redirectFrom: existing.slug,
							redirectTo: slug,
						}
					: undefined,
			);
		}
		return saved;
	}

	createCategory(
		tenantId: string,
		input: CategoryInput,
		options?: ProductSeoCallOptions,
	): Category {
		const body = (input ?? {}) as CategoryInput;
		const slug = this.requireSlug(body.slug);
		if (this.categories.getBySlug(tenantId, slug)) {
			throw new ApiError(
				"SLUG_TAKEN",
				`Category slug ${slug} already exists`,
				409,
			);
		}
		const parentId = this.optionalText(body.parentId, "parentId", 200);
		if (parentId && !this.categories.getById(tenantId, parentId)) {
			throw new ApiError("NOT_FOUND", "Parent category not found", 404);
		}
		const now = this.now();
		const created = this.categories.upsert({
			id: randomUUID(),
			tenantId,
			parentId,
			slug,
			name: this.requireText(body.name, "name", 300),
			description: this.optionalText(body.description, "description", 10000),
			seoTitle: this.optionalText(body.seoTitle, "seoTitle", 300),
			seoDescription: this.optionalText(
				body.seoDescription,
				"seoDescription",
				1000,
			),
			createdAt: now,
			updatedAt: now,
		});
		this.audit(
			tenantId,
			options,
			"product-seo.category.created",
			"seo-category",
			created.id,
			undefined,
			this.taxonomySnapshot(created),
		);
		return created;
	}

	updateCategory(
		tenantId: string,
		categoryId: string,
		input: CategoryInput,
		options?: ProductSeoCallOptions,
	): Category {
		const category = this.categories.getById(tenantId, categoryId);
		if (!category) throw new ApiError("NOT_FOUND", "Category not found", 404);
		const before = this.taxonomySnapshot(category);
		const body = (input ?? {}) as CategoryInput;
		if (body.slug !== undefined) {
			const slug = this.requireSlug(body.slug);
			const owner = this.categories.getBySlug(tenantId, slug);
			if (owner && owner.id !== category.id) {
				throw new ApiError(
					"SLUG_TAKEN",
					`Category slug ${slug} already exists`,
					409,
				);
			}
			category.slug = slug;
		}
		if (body.name !== undefined)
			category.name = this.requireText(body.name, "name", 300);
		if (body.parentId !== undefined) {
			const parentId = this.optionalText(body.parentId, "parentId", 200);
			if (parentId) {
				if (!this.categories.getById(tenantId, parentId)) {
					throw new ApiError("NOT_FOUND", "Parent category not found", 404);
				}
				// Reject cycles: the new parent may not be this category
				// or one of its descendants.
				if (collectCategorySubtreeIds(this.categories.listByTenant(tenantId), category.id).has(parentId)) {
					throw new ApiError(
						"VALIDATION_FAILED",
						"parentId would create a category cycle",
						400,
					);
				}
			}
			category.parentId = parentId;
		}
		if (body.description !== undefined)
			category.description = this.optionalText(body.description, "description", 10000);
		if (body.seoTitle !== undefined)
			category.seoTitle = this.optionalText(body.seoTitle, "seoTitle", 300);
		if (body.seoDescription !== undefined)
			category.seoDescription = this.optionalText(body.seoDescription, "seoDescription", 1000);
		category.updatedAt = this.now();
		const saved = this.categories.upsert(category);
		this.audit(
			tenantId,
			options,
			"product-seo.category.updated",
			"seo-category",
			saved.id,
			before,
			this.taxonomySnapshot(saved),
		);
		return saved;
	}

	deleteCategory(
		tenantId: string,
		categoryId: string,
		options?: ProductSeoCallOptions,
	): void {
		const category = this.categories.getById(tenantId, categoryId);
		if (!category) throw new ApiError("NOT_FOUND", "Category not found", 404);
		const hasChildren = this.categories
			.listByTenant(tenantId)
			.some((entry) => entry.parentId === categoryId);
		if (hasChildren) {
			throw new ApiError(
				"CATEGORY_HAS_CHILDREN",
				"Category still has child categories",
				409,
			);
		}
		const before = this.taxonomySnapshot(category);
		this.categories.delete(tenantId, categoryId);
		// Unlink (set-null) instead of leaving orphan references on
		// published products.
		for (const product of this.products.listByTenant(tenantId)) {
			if (product.categoryIds.includes(categoryId)) {
				product.categoryIds = product.categoryIds.filter(
					(entry) => entry !== categoryId,
				);
				product.updatedAt = this.now();
				this.products.upsert(product);
			}
		}
		this.audit(
			tenantId,
			options,
			"product-seo.category.deleted",
			"seo-category",
			categoryId,
			before,
			{ deleted: true },
		);
	}

	createTag(
		tenantId: string,
		input: TagInput,
		options?: ProductSeoCallOptions,
	): Tag {
		const body = (input ?? {}) as TagInput;
		const slug = this.requireSlug(body.slug);
		if (this.tags.getBySlug(tenantId, slug)) {
			throw new ApiError("SLUG_TAKEN", `Tag slug ${slug} already exists`, 409);
		}
		const now = this.now();
		const created = this.tags.upsert({
			id: randomUUID(),
			tenantId,
			slug,
			name: this.requireText(body.name, "name", 300),
			description: this.optionalText(body.description, "description", 10000),
			seoTitle: this.optionalText(body.seoTitle, "seoTitle", 300),
			seoDescription: this.optionalText(body.seoDescription, "seoDescription", 1000),
			createdAt: now,
			updatedAt: now,
		});
		this.audit(
			tenantId,
			options,
			"product-seo.tag.created",
			"seo-tag",
			created.id,
			undefined,
			this.taxonomySnapshot(created),
		);
		return created;
	}

	updateTag(
		tenantId: string,
		tagId: string,
		input: TagInput,
		options?: ProductSeoCallOptions,
	): Tag {
		const tag = this.tags.getById(tenantId, tagId);
		if (!tag) throw new ApiError("NOT_FOUND", "Tag not found", 404);
		const before = this.taxonomySnapshot(tag);
		const body = (input ?? {}) as TagInput;
		if (body.slug !== undefined) {
			const slug = this.requireSlug(body.slug);
			const owner = this.tags.getBySlug(tenantId, slug);
			if (owner && owner.id !== tag.id) {
				throw new ApiError("SLUG_TAKEN", `Tag slug ${slug} already exists`, 409);
			}
			tag.slug = slug;
		}
		if (body.name !== undefined) tag.name = this.requireText(body.name, "name", 300);
		if (body.description !== undefined)
			tag.description = this.optionalText(body.description, "description", 10000);
		if (body.seoTitle !== undefined)
			tag.seoTitle = this.optionalText(body.seoTitle, "seoTitle", 300);
		if (body.seoDescription !== undefined)
			tag.seoDescription = this.optionalText(body.seoDescription, "seoDescription", 1000);
		tag.updatedAt = this.now();
		const saved = this.tags.upsert(tag);
		this.audit(
			tenantId,
			options,
			"product-seo.tag.updated",
			"seo-tag",
			saved.id,
			before,
			this.taxonomySnapshot(saved),
		);
		return saved;
	}

	deleteTag(
		tenantId: string,
		tagId: string,
		options?: ProductSeoCallOptions,
	): void {
		const existingTag = this.tags.getById(tenantId, tagId);
		if (!existingTag) {
			throw new ApiError("NOT_FOUND", "Tag not found", 404);
		}
		const before = this.taxonomySnapshot(existingTag);
		this.tags.delete(tenantId, tagId);
		for (const product of this.products.listByTenant(tenantId)) {
			if (product.tagIds.includes(tagId)) {
				product.tagIds = product.tagIds.filter(
					(entry) => entry !== tagId,
				);
				product.updatedAt = this.now();
				this.products.upsert(product);
			}
		}
		this.audit(
			tenantId,
			options,
			"product-seo.tag.deleted",
			"seo-tag",
			tagId,
			before,
			{ deleted: true },
		);
	}

	getTagOverview(tenantId: string, tagId: string): TagOverview {
		const overview = this.listTagsOverview(tenantId).find(
			(entry) => entry.tag.id === tagId,
		);
		if (!overview) throw new ApiError("NOT_FOUND", "Tag not found", 404);
		return overview;
	}

	private requireText(value: unknown, field: string, maxLength: number): string {
		if (typeof value !== "string" || value.trim().length === 0) {
			throw new ApiError("VALIDATION_FAILED", `${field} is required`, 400);
		}
		const trimmed = value.trim();
		if (trimmed.length > maxLength) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`${field} must be at most ${maxLength} characters`,
				400,
			);
		}
		return trimmed;
	}

	private optionalText(
		value: unknown,
		field: string,
		maxLength: number,
	): string | undefined {
		if (value === undefined || value === null || value === "") return undefined;
		return this.requireText(value, field, maxLength);
	}

	private requireSlug(value: unknown): string {
		const slug = slugifyVietnamese(typeof value === "string" ? value : "");
		if (!slug) {
			throw new ApiError(
				"INVALID_SLUG",
				"Slug must contain at least one letter or digit",
				400,
			);
		}
		return slug;
	}

	private optionalIdList(value: unknown, field: string): string[] {
		if (value === undefined) return [];
		if (
			!Array.isArray(value) ||
			value.some((entry) => typeof entry !== "string" || entry.trim() === "")
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`${field} must be an array of non-empty strings`,
				400,
			);
		}
		return [...new Set(value.map((entry) => entry.trim()))];
	}

	private optionalImages(
		value: unknown,
	): { url: string; alt: string }[] {
		if (value === undefined) return [];
		if (!Array.isArray(value)) {
			throw new ApiError("VALIDATION_FAILED", "images must be an array", 400);
		}
		return value.map((image) => {
			const entry = (image ?? {}) as { url?: unknown; alt?: unknown };
			return {
				url: this.requireText(entry.url, "images.url", 2048),
				alt:
					entry.alt === undefined
						? ""
						: this.optionalText(entry.alt, "images.alt", 500) ?? "",
			};
		});
	}

	publishProduct(
		tenantId: string,
		productId: string,
		options?: ProductSeoCallOptions,
	): PublishedProduct {
		const product = this.requireProduct(tenantId, productId);
		const before = this.productSnapshot(product);
		product.status = "published";
		product.updatedAt = this.now();
		const saved = this.products.upsert(product);
		this.audit(
			tenantId,
			options,
			"product-seo.product.published",
			"seo-product",
			saved.id,
			before,
			this.productSnapshot(saved),
		);
		return saved;
	}

	unpublishProduct(
		tenantId: string,
		productId: string,
		options?: ProductSeoCallOptions,
	): PublishedProduct {
		const product = this.requireProduct(tenantId, productId);
		const before = this.productSnapshot(product);
		product.status = "draft";
		product.updatedAt = this.now();
		const saved = this.products.upsert(product);
		this.audit(
			tenantId,
			options,
			"product-seo.product.unpublished",
			"seo-product",
			saved.id,
			before,
			this.productSnapshot(saved),
		);
		return saved;
	}

	/**
	 * CATALOG-FIX-2012: auto-generated projection from the catalog —
	 * the ONE publish source. The catalog calls this on every product
	 * save: published+priced upserts the projection, anything else
	 * unpublishes it. No second manual publish step exists.
	 */
	syncCatalogProjection(
		tenantId: string,
		input: PublishProductInput | null,
		catalogProductId: string,
		options?: ProductSeoCallOptions,
	): PublishedProduct | undefined {
		const existing = this.products
			.listByTenant(tenantId)
			.find((product) => product.catalogProductId === catalogProductId);
		if (!input) {
			if (!existing || existing.status === "draft") return existing;
			const before = this.productSnapshot(existing);
			existing.status = "draft";
			existing.updatedAt = this.now();
			const saved = this.products.upsert(existing);
			this.audit(
				tenantId,
				options,
				"product-seo.product.unpublished",
				"seo-product",
				saved.id,
				before,
				this.productSnapshot(saved),
				{ catalogProductId },
			);
			return saved;
		}
		const published = this.createPublishedProduct(tenantId, input, options);
		if (published.status !== "published") {
			published.status = "published";
			published.updatedAt = this.now();
			return this.products.upsert(published);
		}
		return published;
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
		options?: ProductSeoCallOptions,
	): PublishedProduct {
		const product = this.requireProduct(tenantId, productId);
		const base = slugifyVietnamese(
			typeof requestedSlug === "string" ? requestedSlug : "",
		);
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
		// Renaming back to a historical slug: it becomes live again,
		// so drop its old redirect first instead of reporting a loop.
		if (this.redirects.resolveFinal(tenantId, unique) === oldSlug) {
			this.redirects.remove(tenantId, unique);
		}
		const before = this.productSnapshot(product);
		this.redirects.register(tenantId, oldSlug, unique);
		product.slug = unique;
		product.updatedAt = this.now();
		const saved = this.products.upsert(product);
		this.audit(
			tenantId,
			options,
			"product-seo.redirect.created",
			"seo-product",
			saved.id,
			before,
			this.productSnapshot(saved),
			{ redirectFrom: oldSlug, redirectTo: unique, statusCode: 301 },
		);
		return saved;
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
		options?: ProductSeoCallOptions,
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
		this.audit(
			tenantId,
			options,
			existing
				? "product-seo.brand-landing.updated"
				: "product-seo.brand-landing.created",
			"seo-brand-landing",
			landing.id,
			existing
				? {
						brand: existing.brand,
						slug: existing.slug,
						status: existing.status,
						seoTitle: existing.seoTitle ?? null,
						seoDescription: existing.seoDescription ?? null,
					}
				: undefined,
			{
				brand: landing.brand,
				slug: landing.slug,
				status: landing.status,
				seoTitle: landing.seoTitle ?? null,
				seoDescription: landing.seoDescription ?? null,
			},
		);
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
		options?: ProductSeoCallOptions,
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
		const beforeConfig = this.landings.findTradeInConfig(tenantId);
		this.landings.saveTradeInConfig(config);
		this.audit(
			tenantId,
			options,
			beforeConfig
				? "product-seo.trade-in-landing.updated"
				: "product-seo.trade-in-landing.created",
			"seo-trade-in-landing",
			tenantId,
			beforeConfig
				? {
						title: beforeConfig.title,
						status: beforeConfig.status,
						priceRowCount: beforeConfig.priceRows.length,
					}
				: undefined,
			{
				title: config.title,
				status: config.status,
				priceRowCount: config.priceRows.length,
			},
		);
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
			// Child files are served at /public/:slug/sitemaps/:fileName;
			// the index must point there, not at the site root.
			sitemapBaseUrl: joinUrl(
				storefront.publicApiUrl ?? storefront.baseUrl,
				`/public/${storefront.slug}/sitemaps`,
			),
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

	// ── SEO-UP26-P1: bulk metadata, traffic alerts, feed auto-fix ──────

	/** Bulk-generate search-standard titles/descriptions from real product data. */
	bulkGenerateSeoMetadata(
		tenantId: string,
		input: { productIds?: string[]; overwrite?: boolean } = {},
		options?: ProductSeoCallOptions,
	) {
		const categories = new Map(
			this.categories.listByTenant(tenantId).map((c) => [c.id, c.name]),
		);
		const clamp = (text: string, limit: number) => {
			const clean = text.replace(/\s+/g, " ").trim();
			if (clean.length <= limit) return clean;
			const cut = clean.slice(0, limit - 1);
			const at = cut.lastIndexOf(" ");
			return `${(at > 20 ? cut.slice(0, at) : cut).trim()}…`;
		};
		const results: {
			productId: string; slug: string; seoTitle: string;
			seoDescription: string; changed: boolean;
		}[] = [];
		for (const product of this.products.listByTenant(tenantId)) {
			if (input.productIds && !input.productIds.includes(product.id)) continue;
			const category = product.categoryIds
				.map((id) => categories.get(id)).find(Boolean);
			const title = clamp(
				[product.name, product.brand, category].filter(Boolean).join(" | "), 60);
			const priceText = product.price.amount > 0
				? `Price: ${formatPrice(product.price.amount, product.price.currency)}.` : "";
			const description = clamp(
				[product.description?.trim() ||
					`${product.name}${product.brand ? ` genuine ${product.brand}` : ""}${category ? ` in group ${category}` : ""}.`,
				 priceText, product.availability === "in_stock" ? "In stock, fast delivery." : ""]
					.filter(Boolean).join(" "), 160);
			const changed = Boolean(input.overwrite) ||
				!product.seoTitle?.trim() || !product.seoDescription?.trim();
			if (changed) {
				const before = this.productSnapshot(product);
				if (input.overwrite || !product.seoTitle?.trim()) product.seoTitle = title;
				if (input.overwrite || !product.seoDescription?.trim())
					product.seoDescription = description;
				product.updatedAt = this.now();
				this.products.upsert(product);
				this.audit(
					tenantId,
					options,
					"product-seo.product.seo-updated",
					"seo-product",
					product.id,
					before,
					this.productSnapshot(product),
					{ bulk: true },
				);
			}
			results.push({ productId: product.id, slug: product.slug,
				seoTitle: product.seoTitle ?? title,
				seoDescription: product.seoDescription ?? description, changed });
		}
		return { generatedAt: this.now(), total: results.length,
			changed: results.filter((r) => r.changed).length, results };
	}

	/**
	 * Ranking/traffic loss alerts: compare two Search Console metric periods.
	 * Seam: metrics are supplied by the Search Console integration (Google partner);
	 * the module does not call Google itself without a real account/permissions.
	 */
	detectSeoTrafficAlerts(
		_tenantId: string,
		input: { current: GscMetrics[]; previous: GscMetrics[];
			clickDropPct?: number; positionDrop?: number },
	) {
		if (!Array.isArray(input?.current) || !Array.isArray(input?.previous))
			throw new ApiError("VALIDATION_FAILED", "current and previous must be arrays of metrics", 400);
		const clickDropPct = input.clickDropPct === undefined ? 30
			: assertNumber(input.clickDropPct, "clickDropPct", { min: 0, max: 100 });
		const positionDrop = input.positionDrop === undefined ? 3
			: assertNumber(input.positionDrop, "positionDrop", { min: 0 });
		const before = new Map(input.previous.map((r) => [r.page, r]));
		const alerts = [];
		for (const row of input.current) {
			const prev = before.get(row.page);
			if (!prev) continue;
			const clickChangePct = prev.clicks > 0
				? Math.round(((row.clicks - prev.clicks) / prev.clicks) * 10000) / 100 : 0;
			const positionChange = Math.round((row.position - prev.position) * 100) / 100;
			const reasons: string[] = [];
			if (clickChangePct <= -clickDropPct) reasons.push(`clicks decreased by ${Math.abs(clickChangePct)}%`);
			if (positionChange >= positionDrop) reasons.push(`ranking dropped by ${positionChange} positions`);
			if (reasons.length)
				alerts.push({ page: row.page, severity: clickChangePct <= -50 || positionChange >= 10 ? "critical" : "warning",
					clicks: row.clicks, previousClicks: prev.clicks, clickChangePct,
					position: row.position, previousPosition: prev.position, positionChange, reasons });
		}
		return { generatedAt: this.now(), source: "search-console-seam",
			partnerStatus: "awaiting-google-search-console-account", alerts };
	}

	/** Auto-fix marketplace/ad-channel data errors fixable from existing data. */
	autoFixFeedData(
		tenantId: string,
		input: { productIds?: string[] } = {},
		options?: ProductSeoCallOptions,
	) {
		const results = [];
		for (const product of this.products.listByTenant(tenantId)) {
			if (product.status !== "published") continue;
			if (input.productIds && !input.productIds.includes(product.id)) continue;
			const errorsBefore = validateMerchantItem(product);
			const before = this.productSnapshot(product);
			const fixes: string[] = [];
			if (!product.slug?.trim() && product.name.trim()) {
				product.slug = ensureUniqueSlug(slugifyVietnamese(product.name),
					(slug) => this.products.slugExists(tenantId, slug, product.id));
				fixes.push("slug");
			}
			if (!(product.description ?? product.seoDescription)?.trim() && product.name.trim()) {
				product.seoDescription = `${product.name}${product.brand ? ` ${product.brand}` : ""} — code ${product.sku}.`;
				fixes.push("description");
			}
			if (!product.price.currency?.trim()) { product.price.currency = "VND"; fixes.push("currency"); }
			if (!product.gtin?.trim() && !product.mpn?.trim() && product.sku?.trim()) {
				product.mpn = product.sku.trim(); fixes.push("mpn-from-sku");
			}
			for (const image of product.images)
				if (!image.alt?.trim()) { image.alt = product.name; fixes.push("image-alt"); break; }
			if (fixes.length) {
				product.updatedAt = this.now();
				this.products.upsert(product);
				this.audit(
					tenantId,
					options,
					"product-seo.product.feed-fixed",
					"seo-product",
					product.id,
					before,
					this.productSnapshot(product),
					{ fixes },
				);
			}
			results.push({ productId: product.id, slug: product.slug, fixes,
				errorsBefore, errorsAfter: validateMerchantItem(product) });
		}
		return { generatedAt: this.now(), total: results.length,
			fixed: results.filter((r) => r.fixes.length).length,
			stillInvalid: results.filter((r) => r.errorsAfter.length).length, results };
	}
}
