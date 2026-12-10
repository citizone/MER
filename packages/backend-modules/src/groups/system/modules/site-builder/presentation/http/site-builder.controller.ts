import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import {
	SiteBuilderService,
	type CreateSiteInput,
	type UpdateSiteInput,
} from "../../application/site-builder.service";
import { SITE_BUILDER_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Site & Theme Engine API (SITE-01/02/05): tenant-scoped site
 * management, theme tokens and the Figma handover contract.
 */
@Controller({ path: "orgs/:orgId/site-builder", version: "1" })
export class SiteBuilderController {
	constructor(
		@Inject(SiteBuilderService)
		private readonly sites: SiteBuilderService,
	) {}

	@Get("sites")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.read")
	async listSites(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.sites.listSites(orgId) };
	}

	@Post("sites")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.manage")
	async createSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateSiteInput & ActorBody,
	) {
		return {
			data: this.sites.createSite(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("sites/:siteId")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.read")
	async getSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
	) {
		return { data: this.sites.getSite(orgId, siteId) };
	}

	@Patch("sites/:siteId")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.manage")
	async updateSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
		@Body() body: UpdateSiteInput & ActorBody,
	) {
		return {
			data: this.sites.updateSite(orgId, siteId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("sites/:siteId/publish")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.manage")
	async publishSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.sites.publishSite(orgId, siteId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("sites/:siteId/suspend")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.manage")
	async suspendSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.sites.suspendSite(orgId, siteId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("sites/:siteId/theme")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.read")
	async getTheme(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
	) {
		return { data: this.sites.getTheme(orgId, siteId) };
	}

	@Put("sites/:siteId/theme")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.manage")
	async updateTheme(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
		@Body() body: Record<string, unknown> & ActorBody,
	) {
		const { actorId, ...theme } = body ?? {};
		return {
			data: this.sites.updateTheme(orgId, siteId, theme, { actorId }),
		};
	}

	@Get("sites/:siteId/figma-handover")
	@SetMetadata(SITE_BUILDER_PERMISSION, "site-builder.read")
	async figmaHandover(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("siteId") siteId: string,
	) {
		return { data: this.sites.getFigmaHandover(orgId, siteId) };
	}
}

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
