import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryCustomerStore } from "./application/customer-store";
import { CustomerCrmService } from "./application/customer-crm.service";
import { MockWinbackNotifier } from "./application/winback-notifier";
import { CustomerCrmController } from "./presentation/http/customer-crm.controller";

/**
 * Imports AuditActivityModule so customer lifecycle events land in the
 * shared AuditStore. Domain events (customer created/merged) are
 * emitted when callers construct the service with an OutboxStore.
 * Phase-2 Batch 6: the module now also provides the shared OutboxStore
 * and the winback notifier seam (mock sender until a real SMS/email
 * provider is wired at pilot, as with FIN-REMIND-01) so the
 * CRM-WINBACK-01 engine can emit `crm.winback-sent` and callers that
 * own the shared outbox can register the reactivation handlers.
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule],
	controllers: [CustomerCrmController],
	providers: [
		{
			provide: InMemoryCustomerStore,
			useFactory: () =>
				registerPersistentStore(
					"customer-crm:InMemoryCustomerStore",
					new InMemoryCustomerStore(),
				),
		},
		{
			provide: CustomerCrmService,
			inject: [InMemoryCustomerStore, AuditStore, OutboxStore],
			useFactory: (
				store: InMemoryCustomerStore,
				audit: AuditStore,
				outbox: OutboxStore,
			) => {
				const service = new CustomerCrmService(store, {
					audit,
					outbox,
					winbackNotifier: new MockWinbackNotifier(),
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
	],
	exports: [CustomerCrmService, InMemoryCustomerStore],
})
export class CustomerCrmModule {}
