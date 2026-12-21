import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CommerceCartModule } from "../commerce-cart/commerce-cart.module";
import { CommerceCartService } from "../commerce-cart/application/commerce-cart.service";
import { CommerceOrdersModule } from "../commerce-orders/commerce-orders.module";
import { CommerceOrdersService } from "../commerce-orders/application/commerce-orders.service";
import { CommerceTransactionsModule } from "../commerce-transactions/commerce-transactions.module";
import { CommerceTransactionsService } from "../commerce-transactions/application/commerce-transactions.service";
import { CommercePromotionsModule } from "../commerce-promotions/commerce-promotions.module";
import { CommercePromotionsService } from "../commerce-promotions/application/commerce-promotions.service";
import { CommerceShippingTaxModule } from "../commerce-shipping-tax/commerce-shipping-tax.module";
import { CommerceShippingTaxService } from "../commerce-shipping-tax/application/commerce-shipping-tax.service";
import { CatalogModule } from "../catalog/catalog.module";
import { NotificationsModule } from "../../../system/modules/notifications/notifications.module";
import { NotificationsService } from "../../../system/modules/notifications/application/notifications.service";
import { ManageProducts } from "../catalog/application/manage-products";
import { ProductSeoModule } from "../product-seo/product-seo.module";
import { InMemoryPublishedProductStore } from "../product-seo/domain/published-product";
import { CatalogPriceAuthority } from "../../shared/commerce-price-authority";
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
		CommercePromotionsModule,
		CommerceShippingTaxModule,
		CatalogModule,
		ProductSeoModule,
		NotificationsModule,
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
				CommercePromotionsService,
				CommerceShippingTaxService,
				ManageProducts,
				InMemoryPublishedProductStore,
				NotificationsService,
			],
			useFactory: (
				store: InMemoryCommerceCheckoutStore,
				audit: AuditStore,
				carts: CommerceCartService,
				orders: CommerceOrdersService,
				transactions: CommerceTransactionsService,
				promotions: CommercePromotionsService,
				shippingTax: CommerceShippingTaxService,
				catalog: ManageProducts,
				published: InMemoryPublishedProductStore,
				notify: NotificationsService,
			) =>
				new CommerceCheckoutService(store, {
					audit,
					carts,
					orders,
					transactions,
					promotions,
					shippingTax,
					notify,
					priceAuthority: new CatalogPriceAuthority({
						catalog,
						published,
						promotions,
					}),
				}),
		},
	],
	exports: [CommerceCheckoutService, InMemoryCommerceCheckoutStore],
})
export class CommerceCheckoutModule {}
