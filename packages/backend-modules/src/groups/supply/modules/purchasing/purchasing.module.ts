import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../catalog-inventory/application/catalog-inventory.service";
import { InMemoryPurchasingStore } from "./application/purchasing-store";
import { PurchasingService } from "./application/purchasing.service";
import { PurchasingPlanningService } from "./application/purchasing-planning.service";
import { PurchasingController } from "./presentation/http/purchasing.controller";
import { PurchasingPlanningController } from "./presentation/http/purchasing-planning.controller";

/**
 * Imports the inventory module so goods receipts move stock through the
 * shared inventory ledger, and the audit module so purchasing actions
 * land in the shared AuditStore. The service also receives the
 * process-wide OutboxStore pattern used by the batch-1 orchestrators:
 * `pur.goods-received` is appended here and dispatched by the caller
 * that owns the outbox instance (finance subscribes its handlers).
 */
@Module({
	imports: [AuditActivityModule, CatalogInventoryModule],
	controllers: [PurchasingController, PurchasingPlanningController],
	providers: [
		{
			provide: InMemoryPurchasingStore,
			useFactory: () =>
				registerPersistentStore(
					"purchasing:InMemoryPurchasingStore",
					new InMemoryPurchasingStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"purchasing:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: PurchasingService,
			inject: [
				InMemoryPurchasingStore,
				AuditStore,
				OutboxStore,
				CatalogInventoryService,
			],
			useFactory: (
				store: InMemoryPurchasingStore,
				audit: AuditStore,
				outbox: OutboxStore,
				inventory: CatalogInventoryService,
			) => {
				const service = new PurchasingService(store, {
					audit,
					outbox,
					inventory,
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
		{
			// PUR-UP26 planning shares the same store instance.
			provide: PurchasingPlanningService,
			inject: [InMemoryPurchasingStore, AuditStore, CatalogInventoryService],
			useFactory: (
				store: InMemoryPurchasingStore,
				audit: AuditStore,
				inventory: CatalogInventoryService,
			) => new PurchasingPlanningService(store, { audit, inventory }),
		},
	],
	exports: [
		OutboxStore,
		PurchasingService,
		PurchasingPlanningService,
		InMemoryPurchasingStore,
	],
})
export class PurchasingModule {}
