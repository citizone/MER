import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogModule } from "../catalog/catalog.module";
import { InMemoryCommercePromotionsStore } from "./application/commerce-promotions-store";
import { CommercePromotionsService } from "./application/commerce-promotions.service";
import { CommercePromotionsController } from "./presentation/http/commerce-promotions.controller";

/**
 * Commerce promotions: Botble-style coupons (validate + idempotent
 * redeem), automatic promotions and flash sales with oversell-proof
 * claims. State is persistent through the snapshot registry so usage
 * counters survive API restarts.
 */
@Module({
	imports: [AuditActivityModule, CatalogModule],
	controllers: [CommercePromotionsController],
	providers: [
		{
			provide: InMemoryCommercePromotionsStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-promotions:InMemoryCommercePromotionsStore",
					new InMemoryCommercePromotionsStore(),
				),
		},
		{
			provide: CommercePromotionsService,
			inject: [InMemoryCommercePromotionsStore, AuditStore],
			useFactory: (
				store: InMemoryCommercePromotionsStore,
				audit: AuditStore,
			) => new CommercePromotionsService(store, { audit }),
		},
	],
	exports: [CommercePromotionsService, InMemoryCommercePromotionsStore],
})
export class CommercePromotionsModule {}
