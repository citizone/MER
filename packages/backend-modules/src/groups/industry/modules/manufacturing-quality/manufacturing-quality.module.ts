import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryManufacturingQualityStore } from "./application/manufacturing-quality-store";
import { ManufacturingQualityService } from "./application/manufacturing-quality.service";
import { ManufacturingQualityController } from "./presentation/http/manufacturing-quality.controller";

/**
 * Manufacturing & quality (MRP). Imports inventory because a
 * production order is, in stock terms, a pair of ledger movements —
 * materials out at start, finished goods in at completion — gated by
 * QC. Audit comes from the shared AuditStore.
 */
@Module({
    imports: [AuditActivityModule, CatalogInventoryModule],
    controllers: [ManufacturingQualityController],
    providers: [
        {
            provide: InMemoryManufacturingQualityStore,
            useFactory: () => new InMemoryManufacturingQualityStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: ManufacturingQualityService,
            inject: [
                InMemoryManufacturingQualityStore,
                AuditStore,
                OutboxStore,
                CatalogInventoryService,
            ],
            useFactory: (
                store: InMemoryManufacturingQualityStore,
                audit: AuditStore,
                outbox: OutboxStore,
                inventory: CatalogInventoryService,
            ) =>
                new ManufacturingQualityService(store, {
                    audit,
                    outbox,
                    inventory,
                }),
        },
    ],
    exports: [ManufacturingQualityService, InMemoryManufacturingQualityStore],
})
export class ManufacturingQualityModule {}
