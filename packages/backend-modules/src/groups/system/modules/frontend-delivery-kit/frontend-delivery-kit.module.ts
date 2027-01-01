import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryFrontendDeliveryKitStore } from "./application/frontend-delivery-kit-store";
import { FrontendDeliveryKitService } from "./application/frontend-delivery-kit.service";
import { FrontendDeliveryKitController } from "./presentation/http/frontend-delivery-kit.controller";

/**
 * Frontend Delivery Kit (group I): frontend delivery kits: Figma-to-code kits, pages and components with QA status.
 * Records persist through the snapshot registry so they survive API
 * restarts; mutations are audit-logged.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [FrontendDeliveryKitController],
	providers: [
		{
			provide: InMemoryFrontendDeliveryKitStore,
			useFactory: () =>
				registerPersistentStore(
					"frontend-delivery-kit:InMemoryFrontendDeliveryKitStore",
					new InMemoryFrontendDeliveryKitStore(),
				),
		},
		{
			provide: FrontendDeliveryKitService,
			inject: [InMemoryFrontendDeliveryKitStore, AuditStore],
			useFactory: (store: InMemoryFrontendDeliveryKitStore, audit: AuditStore) =>
				new FrontendDeliveryKitService(store, { audit }),
		},
	],
	exports: [FrontendDeliveryKitService, InMemoryFrontendDeliveryKitStore],
})
export class FrontendDeliveryKitModule {}
