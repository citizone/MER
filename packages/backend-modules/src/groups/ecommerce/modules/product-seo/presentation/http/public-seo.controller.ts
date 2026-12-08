import {
	Controller,
	Get,
	Header,
	Inject,
	NotFoundException,
	Param,
} from "@nestjs/common";
import { ProductSeoService } from "../../application/product-seo.service";

/**
 * Public storefront SEO endpoints (SEO-05..SEO-09). No session is
 * required: the global SessionGuard exempts this controller (same
 * mechanism as HealthController) and every read is scoped to the tenant
 * bound to the `:storefront` slug, serving published data only. Renamed
 * product slugs answer with a 301 redirect payload pointing at the new
 * canonical URL.
 */
@Controller({ path: "public/:storefront", version: "1" })
export class PublicSeoController {
	constructor(
		@Inject(ProductSeoService) private readonly seo: ProductSeoService,
	) {}

	@Get("products/:slug")
	async product(
		@Param("storefront") storefront: string,
		@Param("slug") slug: string,
	) {
		const lookup = this.seo.getPublicProduct(storefront, slug);
		if (!lookup) throw new NotFoundException();
		if (lookup.kind === "redirect")
			return { redirect: { status: 301, to: lookup.url } };
		return { data: lookup.page };
	}

	@Get("categories/:slug")
	async category(
		@Param("storefront") storefront: string,
		@Param("slug") slug: string,
	) {
		const page = this.seo.getPublicCategory(storefront, slug);
		if (!page) throw new NotFoundException();
		return { data: page };
	}

	@Get("tags/:slug")
	async tag(
		@Param("storefront") storefront: string,
		@Param("slug") slug: string,
	) {
		const page = this.seo.getPublicTag(storefront, slug);
		if (!page) throw new NotFoundException();
		return { data: page };
	}

	@Get("brands/:slug")
	async brand(
		@Param("storefront") storefront: string,
		@Param("slug") slug: string,
	) {
		const page = this.seo.getPublicBrandPage(storefront, slug);
		if (!page) throw new NotFoundException();
		return { data: page };
	}

	@Get("trade-in")
	async tradeIn(@Param("storefront") storefront: string) {
		const page = this.seo.getPublicTradeInPage(storefront);
		if (!page) throw new NotFoundException();
		return { data: page };
	}

	@Get("sitemap.xml")
	@Header("Content-Type", "application/xml; charset=utf-8")
	async sitemapIndex(@Param("storefront") storefront: string) {
		return this.seo.getSitemaps(storefront).indexXml;
	}

	@Get("sitemaps/:fileName")
	@Header("Content-Type", "application/xml; charset=utf-8")
	async sitemapFile(
		@Param("storefront") storefront: string,
		@Param("fileName") fileName: string,
	) {
		const file = this.seo
			.getSitemaps(storefront)
			.files.find((entry) => entry.name === fileName);
		if (!file) throw new NotFoundException();
		return file.xml;
	}

	@Get("robots.txt")
	@Header("Content-Type", "text/plain; charset=utf-8")
	async robots(@Param("storefront") storefront: string) {
		return this.seo.getRobotsTxt(storefront);
	}

	@Get("feeds/google-merchant.xml")
	@Header("Content-Type", "application/xml; charset=utf-8")
	async merchantFeed(@Param("storefront") storefront: string) {
		return this.seo.getMerchantFeed(storefront).xml;
	}
}
