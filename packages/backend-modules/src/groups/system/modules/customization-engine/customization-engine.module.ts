import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryCustomizationEngineStore } from "./application/customization-engine-store";
import { CustomizationEngineService } from "./application/customization-engine.service";
import { CustomizationEngineController } from "./presentation/http/customization-engine.controller";

/**
 * Customization Engine (CUST): per-tenant custom fields on standard
 * objects, configured instead of forked. Definitions and values are
 * stored apart from core/blueprint data through the snapshot
 * registry, so core upgrades never overwrite customer configuration.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [CustomizationEngineController],
	providers: [
		{
			provide: InMemoryCustomizationEngineStore,
			useFactory: () =>
				registerPersistentStore(
					"customization-engine:InMemoryCustomizationEngineStore",
					new InMemoryCustomizationEngineStore(),
				),
		},
		{
			provide: CustomizationEngineService,
			inject: [InMemoryCustomizationEngineStore, AuditStore],
			useFactory: (
				store: InMemoryCustomizationEngineStore,
				audit: AuditStore,
			) => new CustomizationEngineService(store, { audit }),
		},
	],
	exports: [CustomizationEngineService, InMemoryCustomizationEngineStore],
})
export class CustomizationEngineModule {}
