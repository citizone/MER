import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { InMemorySupportWarrantyStore } from "./application/support-warranty-store";
import { SupportWarrantyService } from "./application/support-warranty.service";
import { SupportWarrantyController } from "./presentation/http/support-warranty.controller";

/**
 * Support & warranty (SUP). Serials are registered against CRM
 * customers and the SKUs the inventory ledger moves; claims are handled
 * by the tenant's own service centres. Audit comes from the shared
 * AuditStore, claim events go to the outbox.
 */
@Module({
	imports: [
		SharedOutboxModule,
		AuditActivityModule,
		CatalogInventoryModule,
		CustomerCrmModule,
	],
	controllers: [SupportWarrantyController],
	providers: [
		{
			provide: InMemorySupportWarrantyStore,
			useFactory: () =>
				registerPersistentStore(
					"support-warranty:InMemorySupportWarrantyStore",
					new InMemorySupportWarrantyStore(),
				),
		},
		{
			provide: SupportWarrantyService,
			inject: [
				InMemorySupportWarrantyStore,
				AuditStore,
				OutboxStore,
				CustomerCrmService,
			],
			useFactory: (
				store: InMemorySupportWarrantyStore,
				audit: AuditStore,
				outbox: OutboxStore,
				crm: CustomerCrmService,
			) => {
				const service = new SupportWarrantyService(store, {
					audit,
					outbox,
					crm,
				});
				// BUGFIX-2112: social.ticket-requested handler was never
				// registered, so escalated conversations opened no ticket.
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
	],
	exports: [SupportWarrantyService, InMemorySupportWarrantyStore],
})
export class SupportWarrantyModule {}
