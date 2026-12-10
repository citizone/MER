import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ApiError } from "@mer/backend-platform";
import { ProductSeoService } from "../../application/product-seo.service";
import type { StorefrontConfig } from "../../application/product-seo.service";
import {
	PRODUCT_SEO_MANAGE,
	PRODUCT_SEO_PERMISSION,
	PRODUCT_SEO_READ,
} from "./permission";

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

	@Post("products/:productId/publish")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
	async publish(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
	) {
		return { data: this.seo.publishProduct(orgId, productId) };
	}

	@Post("products/:productId/unpublish")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
	async unpublish(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
	) {
		return { data: this.seo.unpublishProduct(orgId, productId) };
	}

	@Put("products/:productId/slug")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
	async renameSlug(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId") productId: string,
		@Body() body: { slug: string },
	) {
		return {
			data: this.seo.renameProductSlug(orgId, productId, body.slug),
		};
	}

	@Get("audit")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
	async audit(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.seo.getAuditReport(orgId) };
	}

	@Get("products")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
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
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
	async listCategories(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.seo.listCategoryTree(orgId) };
	}

	@Get("tags")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
	async listTags(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.seo.listTagsOverview(orgId) };
	}
	@Post("storefronts")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
	async registerStorefront(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Omit<StorefrontConfig, "tenantId">,
	) {
		return {
			data: this.seo.registerStorefront({ ...body, tenantId: orgId }),
		};
	}

	@Get("categories/:categoryId/sitelink-fitness")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
	async categorySitelinkFitness(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
	) {
		return {
			data: this.seo.getCategorySitelinkFitness(orgId, categoryId),
		};
	}

	@Post("brands")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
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
	) {
		return { data: this.seo.upsertBrandLanding(orgId, body) };
	}

	@Get("brands")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
	async listBrandLandings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.seo.listBrandLandings(orgId) };
	}

	@Put("trade-in/config")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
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
	) {
		return { data: this.seo.upsertTradeInConfig(orgId, body) };
	}

	@Get("trade-in/config")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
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
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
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
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
	async bulkMetadata(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { productIds?: string[]; overwrite?: boolean }) {
		return { data: this.seo.bulkGenerateSeoMetadata(orgId, body ?? {}) };
	}

	@Post("traffic-alerts")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
	async trafficAlerts(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { current: never[]; previous: never[]; clickDropPct?: number; positionDrop?: number }) {
		return { data: this.seo.detectSeoTrafficAlerts(orgId, body) };
	}

	@Post("feed-auto-fix")
	@SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
	async feedAutoFix(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { productIds?: string[] }) {
		return { data: this.seo.autoFixFeedData(orgId, body ?? {}) };
	}
}
