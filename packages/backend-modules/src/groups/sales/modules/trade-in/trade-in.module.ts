import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CustomerCrmModule } from "../customer-crm/customer-crm.module";
import { CustomerCrmService } from "../customer-crm/application/customer-crm.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryTradeInStore } from "./application/trade-in-store";
import { TradeInService } from "./application/trade-in.service";
import { TradeInController } from "./presentation/http/trade-in.controller";

/**
 * Trade-in (GAP-03). Imports CRM (the tier bonus prices off the
 * customer's effective tier), inventory (a collected device becomes a
 * used unit in stock) and the audit module for the shared AuditStore.
 * Valuations emit `tradein.valuation-completed` and
 * `tradein.device-collected` on the shared outbox pattern.
 */
@Module({
    imports: [AuditActivityModule, CustomerCrmModule, CatalogInventoryModule],
    controllers: [TradeInController],
    providers: [
        {
            provide: InMemoryTradeInStore,
            useFactory: () => new InMemoryTradeInStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: TradeInService,
            inject: [
                InMemoryTradeInStore,
                AuditStore,
                OutboxStore,
                CustomerCrmService,
                CatalogInventoryService,
            ],
            useFactory: (
                store: InMemoryTradeInStore,
                audit: AuditStore,
                outbox: OutboxStore,
                crm: CustomerCrmService,
                inventory: CatalogInventoryService,
            ) => new TradeInService(store, { audit, outbox, crm, inventory }),
        },
    ],
    exports: [TradeInService, InMemoryTradeInStore],
})
export class TradeInModule {}
