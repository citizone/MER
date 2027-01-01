import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CustomerCrmModule } from "../../modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../modules/customer-crm/application/customer-crm.service";
import { InMemoryMarketingAutomationStore } from "./application/marketing-automation-store";
import { MarketingAutomationService } from "./application/marketing-automation.service";
import { MarketingUp26Service } from "./application/up26-p1.service";
import { MarketingAutomationController } from "./presentation/http/marketing-automation.controller";

/**
 * Marketing automation (MKT). The promotion engine reads the customer's
 * CRM segments when a rule is segment-scoped; POS and omnichannel call
 * the service in-process for basket evaluation. Audit comes from the
 * shared AuditStore, campaign and flash-sale events go to the outbox.
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, CustomerCrmModule],
	controllers: [MarketingAutomationController],
	providers: [
		{
			provide: InMemoryMarketingAutomationStore,
			useFactory: () =>
				registerPersistentStore(
					"marketing-automation:InMemoryMarketingAutomationStore",
					new InMemoryMarketingAutomationStore(),
				),
		},
		{
			provide: MarketingAutomationService,
			inject: [
				InMemoryMarketingAutomationStore,
				AuditStore,
				OutboxStore,
				CustomerCrmService,
			],
			useFactory: (
				store: InMemoryMarketingAutomationStore,
				audit: AuditStore,
				outbox: OutboxStore,
				crm: CustomerCrmService,
			) => {
				const service = new MarketingAutomationService(store, {
					audit,
					outbox,
					crm,
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
		{
			provide: MarketingUp26Service,
			inject: [
				InMemoryMarketingAutomationStore,
				MarketingAutomationService,
				AuditStore,
			],
			useFactory: (
				store: InMemoryMarketingAutomationStore,
				main: MarketingAutomationService,
				audit: AuditStore,
			) => new MarketingUp26Service(store, main, audit),
		},
	],
	exports: [
		MarketingAutomationService,
		MarketingUp26Service,
		InMemoryMarketingAutomationStore,
	],
})
export class MarketingAutomationModule {}
