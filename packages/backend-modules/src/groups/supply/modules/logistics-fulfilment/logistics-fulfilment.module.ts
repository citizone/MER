import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { DeliveryCodModule } from "../../../industry/modules/delivery-cod/delivery-cod.module";
import { DeliveryCodService } from "../../../industry/modules/delivery-cod/application/delivery-cod.service";
import { CatalogInventoryModule } from "../catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../catalog-inventory/application/catalog-inventory.service";
import { InMemoryLogisticsStore } from "./application/logistics-store";
import { LogisticsService } from "./application/logistics.service";
import { LogisticsUp26Service } from "./application/up26-p1.service";
import { LogisticsController } from "./presentation/http/logistics.controller";

/**
 * Logistics & Fulfilment (LOG). Imports inventory (warehouse routing
 * reads available stock through its service — never its tables),
 * delivery-cod (the GAP-10 platform fee/SLA tables feed rate quotes)
 * and the audit module for the shared AuditStore. Shipments reference
 * POS / omnichannel orders by id; order events open draft shipments
 * through the service's outbox handlers, registered by the composition
 * root on the shared outbox (the finance-receivables pattern).
 */
@Module({
	imports: [
		SharedOutboxModule,
		AuditActivityModule,
		CatalogInventoryModule,
		DeliveryCodModule,
	],
	controllers: [LogisticsController],
	providers: [
		{
			provide: InMemoryLogisticsStore,
			useFactory: () =>
				registerPersistentStore(
					"logistics-fulfilment:InMemoryLogisticsStore",
					new InMemoryLogisticsStore(),
				),
		},
		{
			provide: LogisticsService,
			inject: [
				InMemoryLogisticsStore,
				AuditStore,
				OutboxStore,
				CatalogInventoryService,
				DeliveryCodService,
			],
			useFactory: (
				store: InMemoryLogisticsStore,
				audit: AuditStore,
				outbox: OutboxStore,
				inventory: CatalogInventoryService,
				deliveryCod: DeliveryCodService,
			) => {
				const service = new LogisticsService(store, {
					audit,
					outbox,
					inventory,
					deliveryCod,
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
		{
			provide: LogisticsUp26Service,
			inject: [InMemoryLogisticsStore, LogisticsService, AuditStore],
			useFactory: (
				store: InMemoryLogisticsStore,
				main: LogisticsService,
				audit: AuditStore,
			) => new LogisticsUp26Service(store, main, audit),
		},
	],
	exports: [LogisticsService, LogisticsUp26Service, InMemoryLogisticsStore],
})
export class LogisticsFulfilmentModule {}
