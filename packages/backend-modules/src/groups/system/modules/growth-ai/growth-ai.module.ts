import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { PosSalesModule } from "../../../sales/modules/pos-sales/pos-sales.module";
import { PosSalesService } from "../../../sales/modules/pos-sales/application/pos-sales.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { PurchasingModule } from "../../../supply/modules/purchasing/purchasing.module";
import { PurchasingService } from "../../../supply/modules/purchasing/application/purchasing.service";
import { AiCopilotModule } from "../ai-copilot/ai-copilot.module";
import { AiCopilotService } from "../ai-copilot/application/ai-copilot.service";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryGrowthAiStore } from "./application/growth-ai-store";
import { GrowthAiService } from "./application/growth-ai.service";
import { GrowthCommerceService } from "./application/growth-commerce.service";
import { GrowthAiController } from "./presentation/http/growth-ai.controller";
import { GrowthCommerceController } from "./presentation/http/growth-commerce.controller";

/**
 * Growth AI & Smart Commerce (GRW). Imports the modules whose public
 * services it reads or executes through — ai-copilot (the AI
 * foundation: extraction), POS (sales history), catalog-inventory
 * (stock), purchasing (supplier context + draft purchase orders),
 * accounting (journal reads + posting approved suggestions), CRM
 * (customer master data) — plus the audit module for the shared
 * AuditStore. growth-ai owns no business data and never touches
 * another module's store: every write into a host happens through
 * the host's service after a human approves the pending action.
 */
@Module({
	imports: [
		AuditActivityModule,
		AiCopilotModule,
		AccountingModule,
		PosSalesModule,
		CatalogInventoryModule,
		PurchasingModule,
		CustomerCrmModule,
	],
	controllers: [GrowthAiController, GrowthCommerceController],
	providers: [
		{
			provide: InMemoryGrowthAiStore,
			useFactory: () =>
				registerPersistentStore(
					"growth-ai:InMemoryGrowthAiStore",
					new InMemoryGrowthAiStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"growth-ai:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: GrowthAiService,
			inject: [
				InMemoryGrowthAiStore,
				AuditStore,
				OutboxStore,
				AccountingService,
				PosSalesService,
				CatalogInventoryService,
				PurchasingService,
				CustomerCrmService,
			],
			useFactory: (
				store: InMemoryGrowthAiStore,
				audit: AuditStore,
				outbox: OutboxStore,
				accounting: AccountingService,
				posSales: PosSalesService,
				inventory: CatalogInventoryService,
				purchasing: PurchasingService,
				customerCrm: CustomerCrmService,
			) =>
				new GrowthAiService(store, {
					audit,
					outbox,
					accounting,
					posSales,
					inventory,
					purchasing,
					customerCrm,
				}),
		},
		{
			provide: GrowthCommerceService,
			inject: [
				InMemoryGrowthAiStore,
				GrowthAiService,
				AiCopilotService,
				AccountingService,
				PurchasingService,
			],
			useFactory: (
				store: InMemoryGrowthAiStore,
				core: GrowthAiService,
				aiCopilot: AiCopilotService,
				accounting: AccountingService,
				purchasing: PurchasingService,
			) =>
				new GrowthCommerceService(store, {
					core,
					aiCopilot,
					accounting,
					purchasing,
				}),
		},
	],
	exports: [GrowthAiService, GrowthCommerceService, InMemoryGrowthAiStore],
})
export class GrowthAiModule {}
