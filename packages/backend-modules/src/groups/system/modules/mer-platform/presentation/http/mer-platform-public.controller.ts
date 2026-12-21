import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	Post,
	Query,
	Req,
	Res,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { MerPlatformService } from "../../application/mer-platform.service";
import { MER_PLATFORM_PERMISSION } from "./permission";

/**
 * Public MER Platform delivery: the published settings snapshot and
 * published items for a site key, read-only and session-free so the
 * public frontend (apps/web) can render admin-managed content with a
 * static fallback when this API is unreachable. Drafts, unpublished
 * settings and tenant identity are never exposed. The writes here
 * are the customer form intake (booking/contact/estimate/order/
 * listing, honeypot + rate limited in the service, CRM lead captured
 * downstream), Rao Vặt listing posting/reporting and order tracking;
 * P0-3MANG also serves the MER Tech public catalog, approved
 * classified listings and dynamic sitemap slugs — all scoped to the
 * published site key's tenant, never a client-supplied org id.
 */

/** Structural subset of the Express request/response (no express types dep). */
interface PublicRequest {
	ip?: string;
	socket?: { remoteAddress?: string };
}
interface PublicResponse {
	setHeader(name: string, value: string): void;
	status(code: number): { send(body: Buffer): void };
}
@Controller({ path: "public/mer-platform/:siteKey", version: "1" })
export class MerPlatformPublicController {
	constructor(
		@Inject(MerPlatformService)
		private readonly platform: MerPlatformService,
	) {}

	@Get("content")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async content(
		@Param("siteKey") siteKey: string,
		@Query("locale") locale?: string,
	) {
		return { data: this.platform.publicContent(siteKey, locale) };
	}

	@Get("items/:kind")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async items(
		@Param("siteKey") siteKey: string,
		@Param("kind") kind: string,
		@Query("locale") locale?: string,
	) {
		return { data: this.platform.publicItems(siteKey, kind, locale) };
	}

	@Post("submissions")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async submit(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		// req.ip already honours X-Forwarded-For only when the API's
		// trust-proxy setting is on; never parse the header by hand.
		const ip = req.ip ?? req.socket?.remoteAddress ?? "unknown";
		return { data: this.platform.submitPublic(siteKey, body ?? {}, { ip }) };
	}

	@Get("media/:mediaId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async media(
		@Param("siteKey") siteKey: string,
		@Param("mediaId") mediaId: string,
		@Res() res: PublicResponse,
	) {
		const asset = this.platform.publicMedia(siteKey, mediaId);
		res.setHeader("Content-Type", asset.mime);
		res.setHeader("Content-Length", String(asset.bytes.length));
		// Asset ids are immutable UUIDs; a replaced image is a new id.
		res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader(
			"Content-Disposition",
			`inline; filename="${asset.filename}"`,
		);
		res.status(200).send(asset.bytes);
	}

	@Get("seo")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async seo(
		@Param("siteKey") siteKey: string,
		@Query("path") path?: string,
		@Query("locale") locale?: string,
	) {
		return { data: this.platform.publicSeo(siteKey, path, locale) };
	}

	private ip(req: PublicRequest): string {
		return req.ip ?? req.socket?.remoteAddress ?? "unknown";
	}

	/** MER Tech public catalog: published/active products only. */
	@Get("catalog/products")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async catalogProducts(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
		@Query("q") q?: string,
		@Query("category") category?: string,
		@Query("brand") brand?: string,
		@Query("condition") condition?: string,
		@Query("priceMin") priceMin?: string,
		@Query("priceMax") priceMax?: string,
		@Query("inStock") inStock?: string,
		@Query("sort") sort?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: await this.platform.publicCatalog(
				siteKey,
				{
					q,
					category,
					brand,
					condition,
					priceMin,
					priceMax,
					inStock: inStock === "true" ? true : undefined,
					sort,
					page,
					pageSize,
				},
				{ ip: this.ip(req) },
			),
		};
	}

	@Get("catalog/products/:slug")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async catalogProduct(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform.publicCatalogDetail(siteKey, slug, {
				ip: this.ip(req),
			}),
		};
	}

	/** MER Tech taxonomy tree (categories/brands/tags) for filters. */
	@Get("catalog/taxonomy")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async catalogTaxonomy(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform.publicCatalogTaxonomy(siteKey, {
				ip: this.ip(req),
			}),
		};
	}

	@Get("classifieds/categories")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async classifiedCategories(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicClassifiedCategories(siteKey, {
				ip: this.ip(req),
			}),
		};
	}

	/** MER Rao Vặt public board: approved listings only. */
	@Get("classifieds/listings")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async classifiedListings(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
		@Query("categoryCode") categoryCode?: string,
		@Query("province") province?: string,
		@Query("search") search?: string,
		@Query("priceMin") priceMin?: string,
		@Query("priceMax") priceMax?: string,
		@Query("sort") sort?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.platform.publicClassifiedListings(
				siteKey,
				{
					categoryCode,
					province,
					search,
					priceMin,
					priceMax,
					sort,
					page,
					pageSize,
				},
				{ ip: this.ip(req) },
			),
		};
	}

	@Get("classifieds/listings/:slug")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async classifiedListing(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicClassifiedListing(siteKey, slug, {
				ip: this.ip(req),
			}),
		};
	}

	/** Post a listing: pending moderation, CRM lead + inbox record. */
	@Post("classifieds/listings")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async createClassifiedListing(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicCreateClassifiedListing(
				siteKey,
				body ?? {},
				{ ip: this.ip(req) },
			),
		};
	}

	@Post("classifieds/listings/:slug/report")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async reportClassifiedListing(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicReportClassifiedListing(
				siteKey,
				slug,
				body ?? {},
				{ ip: this.ip(req) },
			),
		};
	}

	/**
	 * Order tracking by code + checkout phone. POST so the phone
	 * never lands in URL/access logs.
	 */
	@Post("orders/track")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async trackOrder(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicOrderTrack(siteKey, body ?? {}, {
				ip: this.ip(req),
			}),
		};
	}

	/** Dynamic sitemap slugs (tech/food/classified/articles). */
	@Get("sitemap-slugs")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async sitemapSlugs(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform.publicSitemapSlugs(siteKey, {
				ip: this.ip(req),
			}),
		};
	}
}
