import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { HrmPayrollModule } from "../hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../hrm-payroll/application/hrm-payroll.service";
import { InMemoryPerformanceStore } from "./application/performance-store";
import { PerformanceService } from "./application/performance.service";
import { PerformanceController } from "./presentation/http/performance.controller";

/**
 * Performance (PERF). Imports HRM so goals and reviews validate against
 * the employee master data, and the audit module so review actions land
 * in the shared AuditStore. `perf.review-completed` is appended to this
 * module's OutboxStore (batch-1/2 pattern).
 */
@Module({
    imports: [AuditActivityModule, HrmPayrollModule],
    controllers: [PerformanceController],
    providers: [
        {
            provide: InMemoryPerformanceStore,
            useFactory: () => new InMemoryPerformanceStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
        {
            provide: PerformanceService,
            inject: [
                InMemoryPerformanceStore,
                AuditStore,
                OutboxStore,
                HrmPayrollService,
            ],
            useFactory: (
                store: InMemoryPerformanceStore,
                audit: AuditStore,
                outbox: OutboxStore,
                hrm: HrmPayrollService,
            ) => new PerformanceService(store, { audit, outbox, hrm }),
        },
    ],
    exports: [PerformanceService, InMemoryPerformanceStore],
})
export class PerformanceModule {}
