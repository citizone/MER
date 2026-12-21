import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { PosSalesModule } from "../../../sales/modules/pos-sales/pos-sales.module";
import { PosSalesService } from "../../../sales/modules/pos-sales/application/pos-sales.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { PurchasingModule } from "../../../supply/modules/purchasing/purchasing.module";
import { PurchasingService } from "../../../supply/modules/purchasing/application/purchasing.service";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryReportingAlertsStore } from "./application/reporting-alerts-store";
import { ReportingAlertsService } from "./application/reporting-alerts.service";
import { ReportingAlertsController } from "./presentation/http/reporting-alerts.controller";
import { Up26ReportingService } from "./application/up26-reporting.service";

/**
 * Reporting & Alerts (DATA). Imports the modules whose public
 * services supply its figures — POS (sales), catalog-inventory
 * (stock), purchasing (open orders) and accounting (ledger) — plus
 * the audit module for the shared AuditStore. The module stores
 * only its own artefacts and never touches another module's store.
 */
@Module({
	imports: [
		AuditActivityModule,
		PosSalesModule,
		CatalogInventoryModule,
		PurchasingModule,
		AccountingModule,
	],
	controllers: [ReportingAlertsController],
	providers: [
		{
			provide: InMemoryReportingAlertsStore,
			useFactory: () =>
				registerPersistentStore(
					"reporting-alerts:InMemoryReportingAlertsStore",
					new InMemoryReportingAlertsStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"reporting-alerts:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: ReportingAlertsService,
			inject: [
				InMemoryReportingAlertsStore,
				AuditStore,
				OutboxStore,
				PosSalesService,
				CatalogInventoryService,
				PurchasingService,
				AccountingService,
			],
			useFactory: (
				store: InMemoryReportingAlertsStore,
				audit: AuditStore,
				outbox: OutboxStore,
				posSales: PosSalesService,
				inventory: CatalogInventoryService,
				purchasing: PurchasingService,
				accounting: AccountingService,
			) =>
				new ReportingAlertsService(store, {
					audit,
					outbox,
					posSales,
					inventory,
					purchasing,
					accounting,
				}),
		},
		{
			provide: Up26ReportingService,
			inject: [
				InMemoryReportingAlertsStore,
				ReportingAlertsService,
				PosSalesService,
			],
			useFactory: (
				store: InMemoryReportingAlertsStore,
				reporting: ReportingAlertsService,
				posSales: PosSalesService,
			) =>
				registerPersistentStore(
					"reporting-alerts:Up26ReportingService",
					new Up26ReportingService(store, reporting, posSales),
				),
		},
	],
	exports: [
		ReportingAlertsService,
		InMemoryReportingAlertsStore,
		Up26ReportingService,
	],
})
export class ReportingAlertsModule {}
