import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CommercePromotionsModule } from "../commerce-promotions/commerce-promotions.module";
import { CommercePromotionsService } from "../commerce-promotions/application/commerce-promotions.service";
import { CatalogModule } from "../catalog/catalog.module";
import { ManageProducts } from "../catalog/application/manage-products";
import { ProductSeoModule } from "../product-seo/product-seo.module";
import { InMemoryPublishedProductStore } from "../product-seo/domain/published-product";
import { CatalogPriceAuthority } from "../../shared/commerce-price-authority";
import { InMemoryCommerceCartStore } from "./application/commerce-cart-store";
import { CommerceCartService } from "./application/commerce-cart.service";
import { CommerceCartController } from "./presentation/http/commerce-cart.controller";

/**
 * Commerce Cart: Botble-style storefront cart (guest token + customer
 * carts, coupon preview, merge on sign-in, abandoned-cart recovery).
 * State is persistent through the snapshot registry so carts survive
 * API restarts.
 */
@Module({
	imports: [
		AuditActivityModule,
		CommercePromotionsModule,
		CatalogModule,
		ProductSeoModule,
	],
	controllers: [CommerceCartController],
	providers: [
		{
			provide: InMemoryCommerceCartStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-cart:InMemoryCommerceCartStore",
					new InMemoryCommerceCartStore(),
				),
		},
		{
			provide: CommerceCartService,
			inject: [
				InMemoryCommerceCartStore,
				AuditStore,
				CommercePromotionsService,
				ManageProducts,
				InMemoryPublishedProductStore,
			],
			useFactory: (
				store: InMemoryCommerceCartStore,
				audit: AuditStore,
				promotions: CommercePromotionsService,
				catalog: ManageProducts,
				published: InMemoryPublishedProductStore,
			) =>
				new CommerceCartService(store, {
					audit,
					promotions,
					priceAuthority: new CatalogPriceAuthority({
						catalog,
						published,
						promotions,
					}),
				}),
		},
	],
	exports: [CommerceCartService, InMemoryCommerceCartStore],
})
export class CommerceCartModule {}
