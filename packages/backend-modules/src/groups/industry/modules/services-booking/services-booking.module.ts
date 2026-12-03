import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { HrmPayrollModule } from "../../../people/modules/hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { InMemoryServicesBookingStore } from "./application/services-booking-store";
import { ServicesBookingService } from "./application/services-booking.service";
import { ServicesBookingController } from "./presentation/http/services-booking.controller";

/**
 * Services & booking (SVC). Imports HRM (the provider on every booking
 * is an employee), CRM (the customer and their visit history) and
 * accounting (revenue when a booking completes), because one completed
 * appointment touches all three; audit comes from the shared
 * AuditStore.
 */
@Module({
    imports: [
        AuditActivityModule,
        HrmPayrollModule,
        CustomerCrmModule,
        AccountingModule,
    ],
    controllers: [ServicesBookingController],
    providers: [
        {
            provide: InMemoryServicesBookingStore,
            useFactory: () => new InMemoryServicesBookingStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: ServicesBookingService,
            inject: [
                InMemoryServicesBookingStore,
                AuditStore,
                OutboxStore,
                HrmPayrollService,
                CustomerCrmService,
                AccountingService,
            ],
            useFactory: (
                store: InMemoryServicesBookingStore,
                audit: AuditStore,
                outbox: OutboxStore,
                hrm: HrmPayrollService,
                crm: CustomerCrmService,
                accounting: AccountingService,
            ) =>
                new ServicesBookingService(store, {
                    audit,
                    outbox,
                    hrm,
                    crm,
                    accounting,
                }),
        },
    ],
    exports: [ServicesBookingService, InMemoryServicesBookingStore],
})
export class ServicesBookingModule {}
