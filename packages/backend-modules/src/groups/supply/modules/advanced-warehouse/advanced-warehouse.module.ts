import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../catalog-inventory/application/catalog-inventory.service";
import { InMemoryAdvancedWarehouseStore } from "./application/advanced-warehouse-store";
import { AdvancedWarehouseService } from "./application/advanced-warehouse.service";
import { AdvancedWarehouseController } from "./presentation/http/advanced-warehouse.controller";

/**
 * Advanced warehouse (WMS). Imports the inventory module because every
 * quantity it checks or snapshots comes from the INV ledger, and the
 * audit module so warehouse work lands in the shared AuditStore. The
 * service's `registerOutboxHandlers` is called by the composition root
 * that owns the shared outbox (receipts → putaway, omni orders → picks).
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, CatalogInventoryModule],
	controllers: [AdvancedWarehouseController],
	providers: [
		{
			provide: InMemoryAdvancedWarehouseStore,
			useFactory: () =>
				registerPersistentStore(
					"advanced-warehouse:InMemoryAdvancedWarehouseStore",
					new InMemoryAdvancedWarehouseStore(),
				),
		},
		{
			provide: AdvancedWarehouseService,
			inject: [
				InMemoryAdvancedWarehouseStore,
				AuditStore,
				OutboxStore,
				CatalogInventoryService,
			],
			useFactory: (
				store: InMemoryAdvancedWarehouseStore,
				audit: AuditStore,
				outbox: OutboxStore,
				inventory: CatalogInventoryService,
			) => {
				const service = new AdvancedWarehouseService(store, {
					audit,
					outbox,
					inventory,
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
	],
	exports: [AdvancedWarehouseService, InMemoryAdvancedWarehouseStore],
})
export class AdvancedWarehouseModule {}
