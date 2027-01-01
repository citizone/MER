import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryIndustryPacksStore } from "./application/industry-packs-store";
import { IndustryPacksService } from "./application/industry-packs.service";
import { IndustryPacksUp26Service } from "./application/up26-p1.service";
import { IndustryPacksController } from "./presentation/http/industry-packs.controller";

/**
 * Industry packs (ENT). Templates are platform constants validated
 * against the module catalog; this module only keeps the per-tenant
 * application registry. Audit comes from the shared AuditStore.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [IndustryPacksController],
	providers: [
		{
			provide: InMemoryIndustryPacksStore,
			useFactory: () =>
				registerPersistentStore(
					"industry-packs:InMemoryIndustryPacksStore",
					new InMemoryIndustryPacksStore(),
				),
		},
		{
			provide: IndustryPacksService,
			inject: [InMemoryIndustryPacksStore, AuditStore],
			useFactory: (
				store: InMemoryIndustryPacksStore,
				audit: AuditStore,
			) => new IndustryPacksService(store, { audit }),
		},
		{
			provide: IndustryPacksUp26Service,
			inject: [
				InMemoryIndustryPacksStore,
				IndustryPacksService,
				AuditStore,
			],
			useFactory: (
				store: InMemoryIndustryPacksStore,
				main: IndustryPacksService,
				audit: AuditStore,
			) => new IndustryPacksUp26Service(store, main, audit),
		},
	],
	exports: [
		IndustryPacksService,
		IndustryPacksUp26Service,
		InMemoryIndustryPacksStore,
	],
})
export class IndustryPacksModule {}
