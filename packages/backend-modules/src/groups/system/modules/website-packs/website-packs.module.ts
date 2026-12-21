import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ContentCmsModule } from "../content-cms/content-cms.module";
import { ContentCmsService } from "../content-cms/application/content-cms.service";
import { PlatformCoreModule } from "../platform-core/platform-core.module";
import { PlatformCoreService } from "../platform-core/application/platform-core.service";
import { SiteBuilderModule } from "../site-builder/site-builder.module";
import { SiteBuilderService } from "../site-builder/application/site-builder.service";
import { WebsitePacksService } from "./application/website-packs.service";
import { WebsitePacksController } from "./presentation/http/website-packs.controller";

/**
 * Website Packs (PACK): industry blueprints (news, ecommerce, …) as
 * configuration over the shared CORE, plus one-touch provisioning —
 * create the site with the blueprint's modules/theme, enable the
 * modules, create CMS content types and seed sample entries. Commerce
 * packs reuse the existing catalog/POS/CRM modules; no admin is ever
 * rebuilt per customer.
 */
@Module({
	imports: [
		AuditActivityModule,
		PlatformCoreModule,
		SiteBuilderModule,
		ContentCmsModule,
	],
	controllers: [WebsitePacksController],
	providers: [
		{
			provide: WebsitePacksService,
			inject: [
				AuditStore,
				PlatformCoreService,
				SiteBuilderService,
				ContentCmsService,
			],
			useFactory: (
				audit: AuditStore,
				platformCore: PlatformCoreService,
				sites: SiteBuilderService,
				cms: ContentCmsService,
			) => new WebsitePacksService({ audit, platformCore, sites, cms }),
		},
	],
	exports: [WebsitePacksService],
})
export class WebsitePacksModule {}
