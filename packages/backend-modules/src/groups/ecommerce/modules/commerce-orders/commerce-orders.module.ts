import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryCommerceOrdersStore } from "./application/commerce-orders-store";
import { CommerceOrdersService } from "./application/commerce-orders.service";
import { CommerceOrdersController } from "./presentation/http/commerce-orders.controller";

/**
 * Commerce Orders: Botble-style online orders with guarded lifecycle,
 * timeline, tracking and return requests. State is persistent
 * through the snapshot registry so orders survive API restarts.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [CommerceOrdersController],
	providers: [
		{
			provide: InMemoryCommerceOrdersStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-orders:InMemoryCommerceOrdersStore",
					new InMemoryCommerceOrdersStore(),
				),
		},
		{
			provide: CommerceOrdersService,
			inject: [InMemoryCommerceOrdersStore, AuditStore],
			useFactory: (
				store: InMemoryCommerceOrdersStore,
				audit: AuditStore,
			) => new CommerceOrdersService(store, { audit }),
		},
	],
	exports: [CommerceOrdersService, InMemoryCommerceOrdersStore],
})
export class CommerceOrdersModule {}
