import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CustomerCrmModule } from "../customer-crm/customer-crm.module";
import { CustomerCrmService } from "../customer-crm/application/customer-crm.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { FinanceReceivablesModule } from "../../../finance/modules/finance-receivables/finance-receivables.module";
import { FinanceReceivablesService } from "../../../finance/modules/finance-receivables/application/finance-receivables.service";
import { InMemoryB2bSalesStore } from "./application/b2b-sales-store";
import { B2bSalesService } from "./application/b2b-sales.service";
import { B2bSalesController } from "./presentation/http/b2b-sales.controller";

/**
 * B2B sales (SAL). Imports CRM (customers + segments), inventory
 * (delivery), accounting (credit revenue) and finance (the receivable)
 * because one B2B invoice touches all four; audit comes from the
 * shared AuditStore. The composition root registers the
 * fin.payment-received handler on the shared outbox.
 */
@Module({
    imports: [
        AuditActivityModule,
        CustomerCrmModule,
        CatalogInventoryModule,
        AccountingModule,
        FinanceReceivablesModule,
    ],
    controllers: [B2bSalesController],
    providers: [
        {
            provide: InMemoryB2bSalesStore,
            useFactory: () => new InMemoryB2bSalesStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: B2bSalesService,
            inject: [
                InMemoryB2bSalesStore,
                AuditStore,
                OutboxStore,
                CustomerCrmService,
                CatalogInventoryService,
                AccountingService,
                FinanceReceivablesService,
            ],
            useFactory: (
                store: InMemoryB2bSalesStore,
                audit: AuditStore,
                outbox: OutboxStore,
                crm: CustomerCrmService,
                inventory: CatalogInventoryService,
                accounting: AccountingService,
                finance: FinanceReceivablesService,
            ) =>
                new B2bSalesService(store, {
                    audit,
                    outbox,
                    crm,
                    inventory,
                    accounting,
                    finance,
                }),
        },
    ],
    exports: [B2bSalesService, InMemoryB2bSalesStore],
})
export class B2bSalesModule {}
