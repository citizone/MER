import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { WebsitePacksModule } from "../website-packs/website-packs.module";
import { WebsitePacksService } from "../website-packs/application/website-packs.service";
import { InMemoryMediaPublishingStore } from "./application/media-publishing-store";
import { MediaPublishingService } from "./application/media-publishing.service";
import { MediaPublishingController } from "./presentation/http/media-publishing.controller";

/**
 * Media publishing (NEWS): the newsroom layer over the shared CMS —
 * category tree, breaking news, homepage slot curation and the
 * editorial assignment workflow with scheduled publication. On
 * startup it registers the complete news-pro blueprint into
 * WebsitePacksService (NEWS-07); an already-registered code is
 * skipped quietly. Note the blueprint lists the "media-publishing"
 * module slug, so the module must be present in the platform
 * catalog/registry for registration validation to pass. State is
 * persistent through the snapshot registry.
 */
@Module({
	imports: [AuditActivityModule, WebsitePacksModule],
	controllers: [MediaPublishingController],
	providers: [
		{
			provide: InMemoryMediaPublishingStore,
			useFactory: () =>
				registerPersistentStore(
					"media-publishing:InMemoryMediaPublishingStore",
					new InMemoryMediaPublishingStore(),
				),
		},
		{
			provide: MediaPublishingService,
			inject: [InMemoryMediaPublishingStore, AuditStore, WebsitePacksService],
			useFactory: (
				store: InMemoryMediaPublishingStore,
				audit: AuditStore,
				packs: WebsitePacksService,
			) => {
				const service = new MediaPublishingService(store, { audit, packs });
				service.registerBlueprint();
				return service;
			},
		},
	],
	exports: [MediaPublishingService, InMemoryMediaPublishingStore],
})
export class MediaPublishingModule {}
