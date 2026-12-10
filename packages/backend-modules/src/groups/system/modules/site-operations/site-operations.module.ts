import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { CustomizationEngineModule } from "../customization-engine/customization-engine.module";
import { CustomizationEngineService } from "../customization-engine/application/customization-engine.service";
import { SiteBuilderModule } from "../site-builder/site-builder.module";
import { SiteBuilderService } from "../site-builder/application/site-builder.service";
import { WebsitePacksModule } from "../website-packs/website-packs.module";
import { WebsitePacksService } from "../website-packs/application/website-packs.service";
import { InMemorySiteOperationsStore } from "./application/site-operations-store";
import { SiteOperationsService } from "./application/site-operations.service";
import { SiteOperationsController } from "./presentation/http/site-operations.controller";

/**
 * Site Operations (SOPS): running customer sites after provisioning —
 * handover checklist before go-live, suspend/resume synced with the
 * site record, and CORE/pack upgrade waves that snapshot and verify
 * tenant customizations so upgrades never overwrite customer
 * configuration. Operations records persist through the snapshot
 * registry.
 */
@Module({
	imports: [
		AuditActivityModule,
		WebsitePacksModule,
		SiteBuilderModule,
		CustomizationEngineModule,
	],
	controllers: [SiteOperationsController],
	providers: [
		{
			provide: InMemorySiteOperationsStore,
			useFactory: () =>
				registerPersistentStore(
					"site-operations:InMemorySiteOperationsStore",
					new InMemorySiteOperationsStore(),
				),
		},
		{
			provide: SiteOperationsService,
			inject: [
				InMemorySiteOperationsStore,
				AuditStore,
				WebsitePacksService,
				SiteBuilderService,
				CustomizationEngineService,
			],
			useFactory: (
				store: InMemorySiteOperationsStore,
				audit: AuditStore,
				packs: WebsitePacksService,
				sites: SiteBuilderService,
				customization: CustomizationEngineService,
			) =>
				new SiteOperationsService(store, {
					audit,
					packs,
					sites,
					customization,
				}),
		},
	],
	exports: [SiteOperationsService, InMemorySiteOperationsStore],
})
export class SiteOperationsModule {}
