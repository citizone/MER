import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { InMemoryHrmPayrollStore } from "./application/hrm-payroll-store";
import { HrmPayrollService } from "./application/hrm-payroll.service";
import { HrmPayrollController } from "./presentation/http/hrm-payroll.controller";

/**
 * HRM & payroll (HRM). Imports the audit module so people actions land
 * in the shared AuditStore, and the accounting module because posting a
 * payroll run writes the salary journal (Dr 642 / Cr 334+338+3335)
 * through the shared AccountingService. Domain events
 * (hrm.employee-created, hrm.payroll-posted, hrm.payroll-paid) are
 * appended to this module's OutboxStore, following the batch-1/2
 * pattern: the composition root that owns the shared outbox dispatches
 * them.
 */
@Module({
    imports: [AuditActivityModule, AccountingModule],
    controllers: [HrmPayrollController],
    providers: [
        {
            provide: InMemoryHrmPayrollStore,
            useFactory: () => new InMemoryHrmPayrollStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: HrmPayrollService,
            inject: [
                InMemoryHrmPayrollStore,
                AuditStore,
                OutboxStore,
                AccountingService,
            ],
            useFactory: (
                store: InMemoryHrmPayrollStore,
                audit: AuditStore,
                outbox: OutboxStore,
                accounting: AccountingService,
            ) => new HrmPayrollService(store, { audit, outbox, accounting }),
        },
    ],
    exports: [HrmPayrollService, InMemoryHrmPayrollStore],
})
export class HrmPayrollModule {}
