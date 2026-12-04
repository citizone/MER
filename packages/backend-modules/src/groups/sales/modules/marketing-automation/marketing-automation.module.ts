import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CustomerCrmModule } from "../../modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../modules/customer-crm/application/customer-crm.service";
import { InMemoryMarketingAutomationStore } from "./application/marketing-automation-store";
import { MarketingAutomationService } from "./application/marketing-automation.service";
import { MarketingAutomationController } from "./presentation/http/marketing-automation.controller";

/**
 * Marketing automation (MKT). The promotion engine reads the customer's
 * CRM segments when a rule is segment-scoped; POS and omnichannel call
 * the service in-process for basket evaluation. Audit comes from the
 * shared AuditStore, campaign and flash-sale events go to the outbox.
 */
@Module({
    imports: [AuditActivityModule, CustomerCrmModule],
    controllers: [MarketingAutomationController],
    providers: [
        {
            provide: InMemoryMarketingAutomationStore,
            useFactory: () => new InMemoryMarketingAutomationStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: MarketingAutomationService,
            inject: [
                InMemoryMarketingAutomationStore,
                AuditStore,
                OutboxStore,
                CustomerCrmService,
            ],
            useFactory: (
                store: InMemoryMarketingAutomationStore,
                audit: AuditStore,
                outbox: OutboxStore,
                crm: CustomerCrmService,
            ) =>
                new MarketingAutomationService(store, {
                    audit,
                    outbox,
                    crm,
                }),
        },
    ],
    exports: [MarketingAutomationService, InMemoryMarketingAutomationStore],
})
export class MarketingAutomationModule {}
