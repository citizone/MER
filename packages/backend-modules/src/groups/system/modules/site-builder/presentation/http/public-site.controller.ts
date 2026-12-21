import { Controller, Get, Inject, Query, SetMetadata } from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { SiteBuilderService } from "../../application/site-builder.service";
import { SITE_BUILDER_PERMISSION } from "./permission";

/**
 * Public site resolution (SITE-07): a customer frontend resolves its
 * hostname to the owning tenant, site and theme. No session: the
 * response carries only public site identity/theme and an explicit
 * status (draft/published/suspended). NOTE for integration: the
 * global SessionGuard must exempt this controller, like the public
 * SEO controller.
 */
@Controller({ path: "public/sites", version: "1" })
export class PublicSiteController {
	constructor(
		@Inject(SiteBuilderService)
		private readonly sites: SiteBuilderService,
	) {}

	@Get("resolve")
	@SetMetadata(SITE_BUILDER_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async resolve(@Query("domain") domain?: string) {
		return { data: this.sites.resolveSiteByDomain(domain) };
	}
}
