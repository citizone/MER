import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { HrmPayrollModule } from "../../../people/modules/hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryAssetsMaintenanceStore } from "./application/assets-maintenance-store";
import { AssetsMaintenanceService } from "./application/assets-maintenance.service";
import { AssetsMaintenanceController } from "./presentation/http/assets-maintenance.controller";

/**
 * Assets & maintenance (AST). Imports HRM so asset ownership
 * (departments) and ticket assignees validate against the employee
 * master data; audit comes from the shared AuditStore.
 */
@Module({
	imports: [AuditActivityModule, HrmPayrollModule],
	controllers: [AssetsMaintenanceController],
	providers: [
		{
			provide: InMemoryAssetsMaintenanceStore,
			useFactory: () =>
				registerPersistentStore(
					"assets-maintenance:InMemoryAssetsMaintenanceStore",
					new InMemoryAssetsMaintenanceStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"assets-maintenance:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: AssetsMaintenanceService,
			inject: [
				InMemoryAssetsMaintenanceStore,
				AuditStore,
				OutboxStore,
				HrmPayrollService,
			],
			useFactory: (
				store: InMemoryAssetsMaintenanceStore,
				audit: AuditStore,
				outbox: OutboxStore,
				hrm: HrmPayrollService,
			) => new AssetsMaintenanceService(store, { audit, outbox, hrm }),
		},
	],
	exports: [AssetsMaintenanceService, InMemoryAssetsMaintenanceStore],
})
export class AssetsMaintenanceModule {}
