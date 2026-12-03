import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryOmnichannelStore } from "./application/omnichannel-store";
import { OmnichannelService } from "./application/omnichannel.service";
import { OmnichannelController } from "./presentation/http/omnichannel.controller";

/**
 * Omnichannel (OMNI). Imports inventory, accounting and CRM because an
 * imported channel order is fulfilled by the same service-level
 * pipeline a POS sale uses — issue stock, post revenue, record the
 * purchase — minus the POS shift. Audit comes from the shared
 * AuditStore of the audit-activity module.
 */
@Module({
    imports: [
        AuditActivityModule,
        CatalogInventoryModule,
        AccountingModule,
        CustomerCrmModule,
    ],
    controllers: [OmnichannelController],
    providers: [
        {
            provide: InMemoryOmnichannelStore,
            useFactory: () => new InMemoryOmnichannelStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: OmnichannelService,
            inject: [
                InMemoryOmnichannelStore,
                AuditStore,
                OutboxStore,
                CatalogInventoryService,
                AccountingService,
                CustomerCrmService,
            ],
            useFactory: (
                store: InMemoryOmnichannelStore,
                audit: AuditStore,
                outbox: OutboxStore,
                inventory: CatalogInventoryService,
                accounting: AccountingService,
                crm: CustomerCrmService,
            ) =>
                new OmnichannelService(store, {
                    audit,
                    outbox,
                    inventory,
                    accounting,
                    crm,
                }),
        },
    ],
    exports: [OmnichannelService, InMemoryOmnichannelStore],
})
export class OmnichannelModule {}
