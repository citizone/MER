import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { WebsitePacksModule } from "../website-packs/website-packs.module";
import { WebsitePacksService } from "../website-packs/application/website-packs.service";
import { InMemoryRealEstateStore } from "./application/real-estate-store";
import { RealEstateService } from "./application/real-estate.service";
import { RealEstateController } from "./presentation/http/real-estate.controller";

/**
 * Real estate (RE): projects, properties, sale/rent listings with
 * moderation + featured packages + expiry, listing search, and
 * interested-customer leads (crmLeadId is the seam to customer-crm).
 * On boot the 'real-estate' blueprint (RE-07) is registered into
 * WebsitePacksService; duplicates are skipped. State is persistent
 * through the snapshot registry so data survives API restarts.
 */
@Module({
	imports: [AuditActivityModule, WebsitePacksModule],
	controllers: [RealEstateController],
	providers: [
		{
			provide: InMemoryRealEstateStore,
			useFactory: () =>
				registerPersistentStore(
					"real-estate:InMemoryRealEstateStore",
					new InMemoryRealEstateStore(),
				),
		},
		{
			provide: RealEstateService,
			inject: [InMemoryRealEstateStore, AuditStore, WebsitePacksService],
			useFactory: (
				store: InMemoryRealEstateStore,
				audit: AuditStore,
				websitePacks: WebsitePacksService,
			) => new RealEstateService(store, { audit, websitePacks }),
		},
	],
	exports: [RealEstateService, InMemoryRealEstateStore],
})
export class RealEstateModule {}
