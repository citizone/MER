import { Module } from "@nestjs/common";
import { AuditStore, TraceStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { CustomerCrmModule } from "../customer-crm/customer-crm.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { SupportWarrantyModule } from "../../../operations/modules/support-warranty/support-warranty.module";
import { SupportWarrantyService } from "../../../operations/modules/support-warranty/application/support-warranty.service";
import { CustomerCrmService } from "../customer-crm/application/customer-crm.service";
import { InMemoryPosStore } from "./application/pos-store";
import { PosCheckoutService } from "./application/pos-checkout.service";
import { PosSalesService } from "./application/pos-sales.service";
import { PosSalesController } from "./presentation/http/pos-sales.controller";

/**
 * The integration module of batch-1: imports inventory, CRM and
 * accounting so PosCheckoutService can orchestrate one sale across all
 * four modules against the shared AuditStore (from AuditActivityModule)
 * and a process-wide OutboxStore created here.
 */
@Module({
    imports: [
        AuditActivityModule,
        CatalogInventoryModule,
        CustomerCrmModule,
        AccountingModule,
        SupportWarrantyModule,
    ],
    controllers: [PosSalesController],
    providers: [
        { provide: InMemoryPosStore, useFactory: () => new InMemoryPosStore() },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        { provide: TraceStore, useFactory: () => new TraceStore() },
        {
            provide: PosSalesService,
            inject: [
                InMemoryPosStore,
                AuditStore,
                OutboxStore,
                CatalogInventoryService,
                SupportWarrantyService,
            ],
            useFactory: (
                store: InMemoryPosStore,
                audit: AuditStore,
                outbox: OutboxStore,
                inventory: CatalogInventoryService,
                warranty: SupportWarrantyService,
            ) =>
                new PosSalesService(store, {
                    audit,
                    outbox,
                    inventory,
                    warranty,
                }),
        },
        {
            provide: PosCheckoutService,
            inject: [
                PosSalesService,
                CatalogInventoryService,
                CustomerCrmService,
                AccountingService,
                OutboxStore,
                AuditStore,
                TraceStore,
            ],
            useFactory: (
                pos: PosSalesService,
                inventory: CatalogInventoryService,
                crm: CustomerCrmService,
                accounting: AccountingService,
                outbox: OutboxStore,
                audit: AuditStore,
                traces: TraceStore,
            ) =>
                new PosCheckoutService({
                    pos,
                    inventory,
                    crm,
                    accounting,
                    outbox,
                    audit,
                    traces,
                }),
        },
    ],
    exports: [PosSalesService, PosCheckoutService, InMemoryPosStore],
})
export class PosSalesModule {}
