import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { AccountingModule } from "../accounting/accounting.module";
import { FinanceReceivablesModule } from "../finance-receivables/finance-receivables.module";
import { FinanceReceivablesService } from "../finance-receivables/application/finance-receivables.service";
import { InMemoryIntegrationsInvoicingStore } from "./application/integrations-invoicing-store";
import { IntegrationsInvoicingService } from "./application/integrations-invoicing.service";
import { IntegrationsInvoicingController } from "./presentation/http/integrations-invoicing.controller";

/**
 * Integrations & invoicing (INT). E-invoice totals are resolved from
 * finance-receivables documents, which themselves converge into the
 * accounting ledger; provider configuration is per tenant. Audit comes
 * from the shared AuditStore, payment and e-invoice events go to the
 * outbox.
 */
@Module({
	imports: [
		SharedOutboxModule,
		AuditActivityModule,
		AccountingModule,
		FinanceReceivablesModule,
	],
	controllers: [IntegrationsInvoicingController],
	providers: [
		{
			provide: InMemoryIntegrationsInvoicingStore,
			useFactory: () =>
				registerPersistentStore(
					"integrations-invoicing:InMemoryIntegrationsInvoicingStore",
					new InMemoryIntegrationsInvoicingStore(),
				),
		},
		{
			provide: IntegrationsInvoicingService,
			inject: [
				InMemoryIntegrationsInvoicingStore,
				AuditStore,
				OutboxStore,
				FinanceReceivablesService,
			],
			useFactory: (
				store: InMemoryIntegrationsInvoicingStore,
				audit: AuditStore,
				outbox: OutboxStore,
				fin: FinanceReceivablesService,
			) =>
				new IntegrationsInvoicingService(store, {
					audit,
					outbox,
					fin,
				}),
		},
	],
	exports: [IntegrationsInvoicingService, InMemoryIntegrationsInvoicingStore],
})
export class IntegrationsInvoicingModule {}
