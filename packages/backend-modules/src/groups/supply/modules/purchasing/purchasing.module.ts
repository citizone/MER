import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../catalog-inventory/application/catalog-inventory.service";
import { InMemoryPurchasingStore } from "./application/purchasing-store";
import { PurchasingService } from "./application/purchasing.service";
import { PurchasingController } from "./presentation/http/purchasing.controller";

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
    controllers: [PurchasingController],
    providers: [
        {
            provide: InMemoryPurchasingStore,
            useFactory: () => new InMemoryPurchasingStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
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
            ) => new PurchasingService(store, { audit, outbox, inventory }),
        },
    ],
    exports: [PurchasingService, InMemoryPurchasingStore],
})
export class PurchasingModule {}
