import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryCustomerDeliveryStore } from "./application/customer-delivery-store";
import { CustomerDeliveryService } from "./application/customer-delivery.service";
import { CustomerDeliveryController } from "./presentation/http/customer-delivery.controller";

/**
 * Customer Delivery (group I): customer delivery projects, milestones and handovers for MER Platform go-lives.
 * Records persist through the snapshot registry so they survive API
 * restarts; mutations are audit-logged.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [CustomerDeliveryController],
	providers: [
		{
			provide: InMemoryCustomerDeliveryStore,
			useFactory: () =>
				registerPersistentStore(
					"customer-delivery:InMemoryCustomerDeliveryStore",
					new InMemoryCustomerDeliveryStore(),
				),
		},
		{
			provide: CustomerDeliveryService,
			inject: [InMemoryCustomerDeliveryStore, AuditStore],
			useFactory: (store: InMemoryCustomerDeliveryStore, audit: AuditStore) =>
				new CustomerDeliveryService(store, { audit }),
		},
	],
	exports: [CustomerDeliveryService, InMemoryCustomerDeliveryStore],
})
export class CustomerDeliveryModule {}
