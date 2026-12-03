import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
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
    imports: [AuditActivityModule, AccountingModule],
    controllers: [FinanceReceivablesController],
    providers: [
        {
            provide: InMemoryFinanceReceivablesStore,
            useFactory: () => new InMemoryFinanceReceivablesStore(),
        },
        { provide: OutboxStore, useFactory: () => new OutboxStore() },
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
            ) =>
                new FinanceReceivablesService(store, {
                    audit,
                    outbox,
                    accounting,
                }),
        },
    ],
    exports: [FinanceReceivablesService, InMemoryFinanceReceivablesStore],
})
export class FinanceReceivablesModule {}
