import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ContentCmsModule } from "../content-cms/content-cms.module";
import { ContentCmsService } from "../content-cms/application/content-cms.service";
import { SiteBuilderModule } from "../site-builder/site-builder.module";
import { SiteBuilderService } from "../site-builder/application/site-builder.service";
import { InMemoryHeadlessApiStore } from "./application/headless-api-store";
import { HeadlessApiService } from "./application/headless-api.service";
import { HeadlessApiController } from "./presentation/http/headless-api.controller";
import { HeadlessPublicController } from "./presentation/http/headless-public.controller";

/**
 * Headless Delivery API (HEAD): per-site API keys and the public
 * read surface for customer frontends. The content port serves only
 * published CMS entries; the sites port serves the site (theme
 * included) — both scoped by the tenant recorded on the API key, so
 * a key can never read another tenant's data. Key records are
 * persistent through the snapshot registry (hashes only).
 */
@Module({
	imports: [AuditActivityModule, ContentCmsModule, SiteBuilderModule],
	controllers: [HeadlessApiController, HeadlessPublicController],
	providers: [
		{
			provide: InMemoryHeadlessApiStore,
			useFactory: () =>
				registerPersistentStore(
					"headless-api:InMemoryHeadlessApiStore",
					new InMemoryHeadlessApiStore(),
				),
		},
		{
			provide: HeadlessApiService,
			inject: [
				InMemoryHeadlessApiStore,
				AuditStore,
				ContentCmsService,
				SiteBuilderService,
			],
			useFactory: (
				store: InMemoryHeadlessApiStore,
				audit: AuditStore,
				cms: ContentCmsService,
				sites: SiteBuilderService,
			) =>
				new HeadlessApiService(store, {
					audit,
					content: {
						listPublished: (tenantId, typeCode) =>
							cms.listEntries(tenantId, {
								typeCode,
								status: "published",
								page: "1",
								pageSize: "200",
							}).items,
						getPublishedBySlug: (tenantId, typeCode, slug) =>
							cms
								.listEntries(tenantId, {
									typeCode,
									status: "published",
									page: "1",
									pageSize: "200",
								})
								.items.find((entry) => entry.slug === slug) ?? null,
					},
					sites: {
						getSite: (tenantId, siteId) => {
							try {
								return sites.getSite(tenantId, siteId);
							} catch {
								return null;
							}
						},
					},
				}),
		},
	],
	exports: [HeadlessApiService, InMemoryHeadlessApiStore],
})
export class HeadlessApiModule {}
