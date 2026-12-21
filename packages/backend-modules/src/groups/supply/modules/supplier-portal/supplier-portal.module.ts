import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { FinanceReceivablesModule } from "../../../finance/modules/finance-receivables/finance-receivables.module";
import { FinanceReceivablesService } from "../../../finance/modules/finance-receivables/application/finance-receivables.service";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { PurchasingModule } from "../purchasing/purchasing.module";
import { PurchasingService } from "../purchasing/application/purchasing.service";
import { InMemorySupplierPortalStore } from "./application/supplier-portal-store";
import { SupplierPortalService } from "./application/supplier-portal.service";
import { SupplierPortalController } from "./presentation/http/supplier-portal.controller";

/**
 * Supplier portal (SUP). Imports purchasing (suppliers and purchase
 * orders stay owned there) and finance-receivables (payables stay
 * owned there) and reads both through their public services; the
 * portal itself owns only accounts, confirmations, ASNs, document
 * metadata and notifications. The shared AuditStore and the
 * process-wide OutboxStore pattern come from the backbone, as in the
 * other supply modules.
 */
@Module({
	imports: [AuditActivityModule, PurchasingModule, FinanceReceivablesModule],
	controllers: [SupplierPortalController],
	providers: [
		{
			provide: InMemorySupplierPortalStore,
			useFactory: () =>
				registerPersistentStore(
					"supplier-portal:InMemorySupplierPortalStore",
					new InMemorySupplierPortalStore(),
				),
		},
		// OutboxStore comes from PurchasingModule (exported): portal and
		// purchasing must share one instance or supplier.asn-created /
		// pur.* events never cross between them.
		{
			provide: SupplierPortalService,
			inject: [
				InMemorySupplierPortalStore,
				AuditStore,
				OutboxStore,
				PurchasingService,
				FinanceReceivablesService,
			],
			useFactory: (
				store: InMemorySupplierPortalStore,
				audit: AuditStore,
				outbox: OutboxStore,
				purchasing: PurchasingService,
				finance: FinanceReceivablesService,
			) => {
				const service = new SupplierPortalService(store, {
					audit,
					outbox,
					purchasing,
					finance,
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
	],
	exports: [SupplierPortalService, InMemorySupplierPortalStore],
})
export class SupplierPortalModule {}
