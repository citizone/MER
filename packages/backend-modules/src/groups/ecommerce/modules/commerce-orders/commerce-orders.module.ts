import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogModule } from "../catalog/catalog.module";
import { ManageProducts } from "../catalog/application/manage-products";
import { ProductSeoModule } from "../product-seo/product-seo.module";
import { InMemoryPublishedProductStore } from "../product-seo/domain/published-product";
import { CatalogPriceAuthority } from "../../shared/commerce-price-authority";
import { CommercePromotionsModule } from "../commerce-promotions/commerce-promotions.module";
import { CommercePromotionsService } from "../commerce-promotions/application/commerce-promotions.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryCommerceOrdersStore } from "./application/commerce-orders-store";
import { CommerceOrdersService } from "./application/commerce-orders.service";
import { CommerceOrdersController } from "./presentation/http/commerce-orders.controller";

/**
 * Commerce Orders: Botble-style online orders with guarded lifecycle,
 * timeline, tracking and return requests. Lines are server-priced via
 * the catalog/storefront price authority and tracked SKUs reserve
 * stock in catalog-inventory at creation (released on cancel/return).
 * State is persistent through the snapshot registry so orders survive
 * API restarts.
 */
@Module({
	imports: [
		AuditActivityModule,
		CatalogModule,
		ProductSeoModule,
		CommercePromotionsModule,
		CatalogInventoryModule,
	],
	controllers: [CommerceOrdersController],
	providers: [
		{
			provide: InMemoryCommerceOrdersStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-orders:InMemoryCommerceOrdersStore",
					new InMemoryCommerceOrdersStore(),
				),
		},
		{
			provide: CommerceOrdersService,
			inject: [
				InMemoryCommerceOrdersStore,
				AuditStore,
				ManageProducts,
				InMemoryPublishedProductStore,
				CommercePromotionsService,
				CatalogInventoryService,
			],
			useFactory: (
				store: InMemoryCommerceOrdersStore,
				audit: AuditStore,
				catalog: ManageProducts,
				published: InMemoryPublishedProductStore,
				promotions: CommercePromotionsService,
				inventory: CatalogInventoryService,
			) =>
				new CommerceOrdersService(store, {
					audit,
					priceAuthority: new CatalogPriceAuthority({
						catalog,
						published,
						promotions,
					}),
					inventory,
					promotions,
					comboCatalog: catalog,
				}),
		},
	],
	exports: [CommerceOrdersService, InMemoryCommerceOrdersStore],
})
export class CommerceOrdersModule {}
