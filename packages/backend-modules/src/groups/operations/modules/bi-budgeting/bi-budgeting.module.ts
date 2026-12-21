import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { PosSalesModule } from "../../../sales/modules/pos-sales/pos-sales.module";
import { PosSalesService } from "../../../sales/modules/pos-sales/application/pos-sales.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryBiBudgetingStore } from "./application/bi-budgeting-store";
import { BiBudgetingService } from "./application/bi-budgeting.service";
import { BiBudgetingController } from "./presentation/http/bi-budgeting.controller";
import { Up26BiService } from "./application/up26-bi.service";

/**
 * BI & Budgeting (BI). Imports the modules whose public services
 * supply its actuals — accounting (ledger actuals + KPI
 * reconciliation), POS (sales KPIs) and catalog-inventory (stock
 * KPIs) — plus the audit module for the shared AuditStore. Plans
 * and definitions are its own; actuals are never copied.
 */
@Module({
	imports: [
		AuditActivityModule,
		AccountingModule,
		PosSalesModule,
		CatalogInventoryModule,
	],
	controllers: [BiBudgetingController],
	providers: [
		{
			provide: InMemoryBiBudgetingStore,
			useFactory: () =>
				registerPersistentStore(
					"bi-budgeting:InMemoryBiBudgetingStore",
					new InMemoryBiBudgetingStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"bi-budgeting:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: BiBudgetingService,
			inject: [
				InMemoryBiBudgetingStore,
				AuditStore,
				OutboxStore,
				AccountingService,
				PosSalesService,
				CatalogInventoryService,
			],
			useFactory: (
				store: InMemoryBiBudgetingStore,
				audit: AuditStore,
				outbox: OutboxStore,
				accounting: AccountingService,
				posSales: PosSalesService,
				inventory: CatalogInventoryService,
			) =>
				new BiBudgetingService(store, {
					audit,
					outbox,
					accounting,
					posSales,
					inventory,
				}),
		},
		{
			provide: Up26BiService,
			inject: [
				InMemoryBiBudgetingStore,
				BiBudgetingService,
				AccountingService,
				PosSalesService,
			],
			useFactory: (
				store: InMemoryBiBudgetingStore,
				bi: BiBudgetingService,
				accounting: AccountingService,
				posSales: PosSalesService,
			) => new Up26BiService(store, bi, { accounting, posSales }),
		},
	],
	exports: [BiBudgetingService, InMemoryBiBudgetingStore, Up26BiService],
})
export class BiBudgetingModule {}
