import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { WebsitePacksModule } from "../website-packs/website-packs.module";
import { WebsitePacksService } from "../website-packs/application/website-packs.service";
import { InMemoryClassifiedsStore } from "./application/classifieds-store";
import { ClassifiedsService } from "./application/classifieds.service";
import { ClassifiedsController } from "./presentation/http/classifieds.controller";

/**
 * Classifieds (CLS): listing categories with attribute schemas,
 * moderated listings with a 30-day lifecycle, anti-spam gates and
 * violation reports. The service registers the `classifieds`
 * blueprint (CLS-07) into WebsitePacksService on construction.
 * State is persistent through the snapshot registry so listings
 * survive API restarts.
 */
@Module({
	imports: [AuditActivityModule, WebsitePacksModule],
	controllers: [ClassifiedsController],
	providers: [
		{
			provide: InMemoryClassifiedsStore,
			useFactory: () =>
				registerPersistentStore(
					"classifieds:InMemoryClassifiedsStore",
					new InMemoryClassifiedsStore(),
				),
		},
		{
			provide: ClassifiedsService,
			inject: [InMemoryClassifiedsStore, AuditStore, WebsitePacksService],
			useFactory: (
				store: InMemoryClassifiedsStore,
				audit: AuditStore,
				packs: WebsitePacksService,
			) => new ClassifiedsService(store, { audit, packs }),
		},
	],
	exports: [ClassifiedsService, InMemoryClassifiedsStore],
})
export class ClassifiedsModule {}
