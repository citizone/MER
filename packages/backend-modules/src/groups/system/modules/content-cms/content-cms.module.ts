import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { CatalogModule } from "../../../ecommerce/modules/catalog/catalog.module";
import { InMemoryContentCmsStore } from "./application/content-cms-store";
import { ContentCmsService } from "./application/content-cms.service";
import { ContentCmsController } from "./presentation/http/content-cms.controller";

/**
 * Headless content CMS (CMS): per-site content types with field
 * schemas, entries validated against them, and the editorial
 * workflow draft -> in_review -> published. State is persistent
 * through the snapshot registry so content survives API restarts.
 */
@Module({
	imports: [AuditActivityModule, CatalogModule],
	controllers: [ContentCmsController],
	providers: [
		{
			provide: InMemoryContentCmsStore,
			useFactory: () =>
				registerPersistentStore(
					"content-cms:InMemoryContentCmsStore",
					new InMemoryContentCmsStore(),
				),
		},
		{
			provide: ContentCmsService,
			inject: [InMemoryContentCmsStore, AuditStore],
			useFactory: (store: InMemoryContentCmsStore, audit: AuditStore) =>
				new ContentCmsService(store, { audit }),
		},
	],
	exports: [ContentCmsService, InMemoryContentCmsStore],
})
export class ContentCmsModule {}
