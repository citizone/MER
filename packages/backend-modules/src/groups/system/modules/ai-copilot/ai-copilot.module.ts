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
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryAiCopilotStore } from "./application/ai-copilot-store";
import { AiCopilotService } from "./application/ai-copilot.service";
import { AiCopilotController } from "./presentation/http/ai-copilot.controller";

/**
 * AI Copilot (AIC). Imports the modules whose public services it
 * reads — accounting (proposals post through it, input invoices are
 * validated by it), POS (revenue figures), catalog-inventory (stock
 * figures) and purchasing (supplier / lead-time context) — plus the
 * audit module for the shared AuditStore. The copilot owns no
 * business data and never touches another module's store.
 */
@Module({
	imports: [
		AuditActivityModule,
		AccountingModule,
		PosSalesModule,
		CatalogInventoryModule,
		PurchasingModule,
	],
	controllers: [AiCopilotController],
	providers: [
		{
			provide: InMemoryAiCopilotStore,
			useFactory: () =>
				registerPersistentStore(
					"ai-copilot:InMemoryAiCopilotStore",
					new InMemoryAiCopilotStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"ai-copilot:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: AiCopilotService,
			inject: [
				InMemoryAiCopilotStore,
				AuditStore,
				OutboxStore,
				AccountingService,
				PosSalesService,
				CatalogInventoryService,
				PurchasingService,
			],
			useFactory: (
				store: InMemoryAiCopilotStore,
				audit: AuditStore,
				outbox: OutboxStore,
				accounting: AccountingService,
				posSales: PosSalesService,
				inventory: CatalogInventoryService,
				purchasing: PurchasingService,
			) =>
				new AiCopilotService(store, {
					audit,
					outbox,
					accounting,
					posSales,
					inventory,
					purchasing,
				}),
		},
	],
	exports: [AiCopilotService, InMemoryAiCopilotStore],
})
export class AiCopilotModule {}
