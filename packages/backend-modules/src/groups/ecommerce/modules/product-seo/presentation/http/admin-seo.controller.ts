import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ApiError, paginateListIfRequested } from "@mer/backend-platform";
import { ProductSeoService } from "../../application/product-seo.service";
import type {
	CategoryInput,
	PublishProductInput,
	StorefrontConfig,
	TagInput,
} from "../../application/product-seo.service";
import { PRODUCT_SEO_PERMISSION } from "./permission";

/**
 * Admin SEO endpoints (SEO-04, SEO-10; ARCH-18 read additions):
 * publish/unpublish a product's public profile, rename its slug (a 301
 * redirect from the old slug is registered automatically), read the
 * tenant SEO audit report, and list published products, the category
 * tree and tags with their index status. Every
 * handler declares its permission via the shared metadata key; the
 * session guard enforces it.
 */
@Controller({ path: "orgs/:orgId/product-seo", version: "1" })
export class AdminSeoController {
	constructor(
		@Inject(ProductSeoService) private readonly seo: ProductSeoService,
	) {}

	/**
	 * CATALOG-FIX-2012: publish state has ONE source — the catalog.
	 * The SEO projection is auto-generated on every catalog save, so
	 * manual publish/unpublish here is refused with a pointer to the
	 * catalog instead of creating a second publish store.
	 */
	private catalogOwnsPublish(): never {
		throw new ApiError(
			"CATALOG_SOURCE_OF_TRUTH",
			"Publish state is managed in the catalog (Kho & sản phẩm → Sản phẩm); the SEO projection is generated automatically.",
			409,
			{ catalogPath: "/modules/catalog/products" },
		);
	}

	@Post("products/publish")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async publishNew(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: PublishProductInput,
	) {
		void orgId;
		void body;
		return this.catalogOwnsPublish();
	}

	@Get("products/:productId")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async getProduct(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
	) {
		return { data: this.seo.getPublishedProduct(orgId, productId) };
	}

	@Post("products/:productId/publish")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async publish(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
	) {
		void orgId;
		void productId;
		return this.catalogOwnsPublish();
	}

	@Post("products/:productId/unpublish")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async unpublish(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
	) {
		void orgId;
		void productId;
		return this.catalogOwnsPublish();
	}

	@Put("products/:productId/slug")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async renameSlug(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
		@Body() body: { slug: string },
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.seo.renameProductSlug(orgId, productId, body?.slug, { actorId }),
		};
	}

	@Get("audit")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async audit(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.seo.getAuditReport(orgId) };
	}

	@Get("products")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async listProducts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: { status?: string; page?: string; pageSize?: string },
	) {
		const status =
			query.status === "draft" || query.status === "published"
				? query.status
				: undefined;
		return {
			data: this.seo.listPublishedProducts(
				orgId,
				{ status },
				{ page: query.page, pageSize: query.pageSize },
			),
		};
	}

	@Get("categories")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async listCategories(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.seo.listCategoryTree(orgId) };
	}

	@Get("tags")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async listTags(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: paginateListIfRequested(this.seo.listTagsOverview(orgId), page, pageSize) };
	}
	@Post("categories")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async createCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CategoryInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.createCategory(orgId, body, { actorId }) };
	}

	@Patch("categories/:categoryId")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async updateCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
		@Body() body: CategoryInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.updateCategory(orgId, categoryId, body, { actorId }) };
	}

	@Delete("categories/:categoryId")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async deleteCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		this.seo.deleteCategory(orgId, categoryId, { actorId });
		return { data: { deleted: true } };
	}

	@Post("tags")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async createTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: TagInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.createTag(orgId, body, { actorId }) };
	}

	@Get("tags/:tagId")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async getTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tagId") tagId: string,
	) {
		return { data: this.seo.getTagOverview(orgId, tagId) };
	}

	@Patch("tags/:tagId")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async updateTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tagId") tagId: string,
		@Body() body: TagInput,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.updateTag(orgId, tagId, body, { actorId }) };
	}

	@Delete("tags/:tagId")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async deleteTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tagId") tagId: string,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		this.seo.deleteTag(orgId, tagId, { actorId });
		return { data: { deleted: true } };
	}

	@Get("storefronts")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async listStorefronts(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.seo.listStorefronts(orgId) };
	}

	@Post("storefronts")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async registerStorefront(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Omit<StorefrontConfig, "tenantId">,
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.seo.registerStorefront({ ...body, tenantId: orgId }, { actorId }),
		};
	}

	@Get("categories/:categoryId/sitelink-fitness")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async categorySitelinkFitness(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
	) {
		return {
			data: this.seo.getCategorySitelinkFitness(orgId, categoryId),
		};
	}

	@Post("brands")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async upsertBrandLanding(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			brand: string;
			slug?: string;
			logoUrl?: string;
			intro: string;
			seoTitle?: string;
			seoDescription?: string;
			featuredProductIds?: string[];
			status?: "draft" | "published";
		},
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.upsertBrandLanding(orgId, body, { actorId }) };
	}

	@Get("brands")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async listBrandLandings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.seo.listBrandLandings(orgId) };
	}

	@Put("trade-in/config")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async upsertTradeInConfig(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			title: string;
			description: string;
			intro: string;
			ctaPath?: string;
			usedCategoryPath?: string;
			priceRows?: {
				modelLine: string;
				referencePrice: number;
				currency: string;
			}[];
			status?: "draft" | "published";
		},
	
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.upsertTradeInConfig(orgId, body, { actorId }) };
	}

	@Get("trade-in/config")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async getTradeInConfig(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		const config = this.seo.getTradeInConfig(orgId);
		if (!config) {
			throw new ApiError(
				"NOT_FOUND",
				"Trade-in landing is not configured",
				404,
			);
		}
		return { data: config };
	}

	@Get("storefronts/:slug")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.read")
	async getStorefront(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slug") slug: string,
	) {
		const storefront = this.seo.getStorefront(slug);
		if (!storefront || storefront.tenantId !== orgId) {
			throw new ApiError(
				"NOT_FOUND",
				`Storefront not found: ${slug}`,
				404,
			);
		}
		return { data: storefront };
	}

	@Post("bulk-metadata")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async bulkMetadata(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { productIds?: string[]; overwrite?: boolean },
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.bulkGenerateSeoMetadata(orgId, body ?? {}, { actorId }) };
	}

	@Post("traffic-alerts")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async trafficAlerts(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { current: never[]; previous: never[]; clickDropPct?: number; positionDrop?: number }) {
		return { data: this.seo.detectSeoTrafficAlerts(orgId, body) };
	}

	@Post("feed-auto-fix")
	@SetMetadata(PRODUCT_SEO_PERMISSION, "product-seo.manage")
	async feedAutoFix(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { productIds?: string[] },
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.seo.autoFixFeedData(orgId, body ?? {}, { actorId }) };
	}
}
