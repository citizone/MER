import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CommerceCartModule } from "../commerce-cart/commerce-cart.module";
import { CommerceCartService } from "../commerce-cart/application/commerce-cart.service";
import { CommerceOrdersModule } from "../commerce-orders/commerce-orders.module";
import { CommerceOrdersService } from "../commerce-orders/application/commerce-orders.service";
import { CommerceTransactionsModule } from "../commerce-transactions/commerce-transactions.module";
import { CommerceTransactionsService } from "../commerce-transactions/application/commerce-transactions.service";
import { InMemoryCommerceCheckoutStore } from "./application/commerce-checkout-store";
import { CommerceCheckoutService } from "./application/commerce-checkout.service";
import { CommerceCheckoutController } from "./presentation/http/commerce-checkout.controller";

/**
 * Commerce Checkout: one-step checkout sessions wired to the real
 * cart, orders and transactions services — placing an order creates
 * the order, opens its first ledger row and converts the cart.
 * State is persistent through the snapshot registry.
 */
@Module({
	imports: [
		AuditActivityModule,
		CommerceCartModule,
		CommerceOrdersModule,
		CommerceTransactionsModule,
	],
	controllers: [CommerceCheckoutController],
	providers: [
		{
			provide: InMemoryCommerceCheckoutStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-checkout:InMemoryCommerceCheckoutStore",
					new InMemoryCommerceCheckoutStore(),
				),
		},
		{
			provide: CommerceCheckoutService,
			inject: [
				InMemoryCommerceCheckoutStore,
				AuditStore,
				CommerceCartService,
				CommerceOrdersService,
				CommerceTransactionsService,
			],
			useFactory: (
				store: InMemoryCommerceCheckoutStore,
				audit: AuditStore,
				carts: CommerceCartService,
				orders: CommerceOrdersService,
				transactions: CommerceTransactionsService,
			) =>
				new CommerceCheckoutService(store, {
					audit,
					carts,
					orders,
					transactions,
				}),
		},
	],
	exports: [CommerceCheckoutService, InMemoryCommerceCheckoutStore],
})
export class CommerceCheckoutModule {}
