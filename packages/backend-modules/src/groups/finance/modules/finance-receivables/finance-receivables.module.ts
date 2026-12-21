import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { AccountingModule } from "../accounting/accounting.module";
import { AccountingService } from "../accounting/application/accounting.service";
import { InMemoryFinanceReceivablesStore } from "./application/finance-receivables-store";
import { FinanceReceivablesService } from "./application/finance-receivables.service";
import { FinanceReceivablesController } from "./presentation/http/finance-receivables.controller";

/**
 * Finance receivables (FIN). Imports the accounting module because
 * every subledger fact that moves money is journaled there, and the
 * audit module for the shared AuditStore. The composition root that
 * owns the shared outbox calls `registerOutboxHandlers` so
 * pur.goods-received and b2b.invoice-issued build the subledger.
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, AccountingModule],
	controllers: [FinanceReceivablesController],
	providers: [
		{
			provide: InMemoryFinanceReceivablesStore,
			useFactory: () =>
				registerPersistentStore(
					"finance-receivables:InMemoryFinanceReceivablesStore",
					new InMemoryFinanceReceivablesStore(),
				),
		},
		{
			provide: FinanceReceivablesService,
			inject: [
				InMemoryFinanceReceivablesStore,
				AuditStore,
				OutboxStore,
				AccountingService,
			],
			useFactory: (
				store: InMemoryFinanceReceivablesStore,
				audit: AuditStore,
				outbox: OutboxStore,
				accounting: AccountingService,
			) => {
				const service = new FinanceReceivablesService(store, {
					audit,
					outbox,
					accounting,
				});
				service.registerOutboxHandlers(outbox);
				return service;
			},
		},
	],
	exports: [FinanceReceivablesService, InMemoryFinanceReceivablesStore],
})
export class FinanceReceivablesModule {}
