import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CommerceOrdersModule } from "../commerce-orders/commerce-orders.module";
import { CommerceOrdersService } from "../commerce-orders/application/commerce-orders.service";
import { InMemoryCommerceTransactionsStore } from "./application/commerce-transactions-store";
import { CommerceTransactionsService } from "./application/commerce-transactions.service";
import { CommerceTransactionsController } from "./presentation/http/commerce-transactions.controller";

/**
 * Commerce Transactions: order payment ledger (charge / refund / void
 * / COD collection / adjustment) linked to payment providers by
 * reference. Imports CommerceOrdersModule to validate orders and
 * project payment status. State is persistent through the snapshot
 * registry so the ledger survives API restarts.
 */
@Module({
	imports: [AuditActivityModule, CommerceOrdersModule],
	controllers: [CommerceTransactionsController],
	providers: [
		{
			provide: InMemoryCommerceTransactionsStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-transactions:InMemoryCommerceTransactionsStore",
					new InMemoryCommerceTransactionsStore(),
				),
		},
		{
			provide: CommerceTransactionsService,
			inject: [
				InMemoryCommerceTransactionsStore,
				AuditStore,
				CommerceOrdersService,
			],
			useFactory: (
				store: InMemoryCommerceTransactionsStore,
				audit: AuditStore,
				orders: CommerceOrdersService,
			) => new CommerceTransactionsService(store, { audit, orders }),
		},
	],
	exports: [CommerceTransactionsService, InMemoryCommerceTransactionsStore],
})
export class CommerceTransactionsModule {}
