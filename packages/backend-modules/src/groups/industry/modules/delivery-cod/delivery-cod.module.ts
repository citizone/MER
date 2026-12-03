import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { HrmPayrollModule } from "../../../people/modules/hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryDeliveryCodStore } from "./application/delivery-cod-store";
import { DeliveryCodService } from "./application/delivery-cod.service";
import { DeliveryCodController } from "./presentation/http/delivery-cod.controller";

/**
 * Delivery & COD (LOG). Deliveries reference POS, B2B and
 * omnichannel orders by id — no runtime dependency on the sales
 * modules is needed — while in-house shippers validate against HRM
 * employee master data. Audit comes from the shared AuditStore.
 */
@Module({
    imports: [AuditActivityModule, HrmPayrollModule],
    controllers: [DeliveryCodController],
    providers: [
        {
            provide: InMemoryDeliveryCodStore,
            useFactory: () => new InMemoryDeliveryCodStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: DeliveryCodService,
            inject: [
                InMemoryDeliveryCodStore,
                AuditStore,
                OutboxStore,
                HrmPayrollService,
            ],
            useFactory: (
                store: InMemoryDeliveryCodStore,
                audit: AuditStore,
                outbox: OutboxStore,
                hrm: HrmPayrollService,
            ) => new DeliveryCodService(store, { audit, outbox, hrm }),
        },
    ],
    exports: [DeliveryCodService, InMemoryDeliveryCodStore],
})
export class DeliveryCodModule {}
