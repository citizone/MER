import { Module } from "@nestjs/common";
import {
	AuditStore,
	DATABASE,
	registerPersistentStore,
} from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { PosSalesModule } from "../../../sales/modules/pos-sales/pos-sales.module";
import { PosSalesService } from "../../../sales/modules/pos-sales/application/pos-sales.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryFnbKitchenStore } from "./application/fnb-kitchen-store";
import { FnbKitchenService } from "./application/fnb-kitchen.service";
import { FnbKitchenController } from "./presentation/http/fnb-kitchen.controller";
import {
	CafeOperationsRepository,
	type CafeDatabase,
} from "./infrastructure/cafe-operations-repository";

/**
 * F&B / kitchen (FNB). Imports POS (the order of record for every
 * table sale), inventory (recipe ingredients), accounting (revenue)
 * and CRM (guest history) because one table order touches all four;
 * FNB itself owns only areas, tables, recipes and kitchen tickets.
 * Audit comes from the shared AuditStore.
 */
@Module({
	imports: [
		SharedOutboxModule,
		AuditActivityModule,
		PosSalesModule,
		CatalogInventoryModule,
		AccountingModule,
		CustomerCrmModule,
	],
	controllers: [FnbKitchenController],
	providers: [
		{
			provide: CafeOperationsRepository,
			inject: [DATABASE, AuditStore],
			useFactory: (db: CafeDatabase, audit: AuditStore) =>
				new CafeOperationsRepository(db, audit),
		},
		{
			provide: InMemoryFnbKitchenStore,
			useFactory: () =>
				registerPersistentStore(
					"fnb-kitchen:InMemoryFnbKitchenStore",
					new InMemoryFnbKitchenStore(),
				),
		},
		{
			provide: FnbKitchenService,
			inject: [
				InMemoryFnbKitchenStore,
				AuditStore,
				OutboxStore,
				PosSalesService,
				CatalogInventoryService,
				AccountingService,
				CustomerCrmService,
			],
			useFactory: (
				store: InMemoryFnbKitchenStore,
				audit: AuditStore,
				outbox: OutboxStore,
				pos: PosSalesService,
				inventory: CatalogInventoryService,
				accounting: AccountingService,
				crm: CustomerCrmService,
			) =>
				new FnbKitchenService(store, {
					audit,
					outbox,
					pos,
					inventory,
					accounting,
					crm,
				}),
		},
	],
	exports: [FnbKitchenService, InMemoryFnbKitchenStore, CafeOperationsRepository],
})
export class FnbKitchenModule {}
