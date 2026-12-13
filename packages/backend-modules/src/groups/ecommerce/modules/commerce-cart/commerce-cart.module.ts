import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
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
	imports: [AuditActivityModule],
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
			inject: [InMemoryCommerceCartStore, AuditStore],
			useFactory: (store: InMemoryCommerceCartStore, audit: AuditStore) =>
				new CommerceCartService(store, { audit }),
		},
	],
	exports: [CommerceCartService, InMemoryCommerceCartStore],
})
export class CommerceCartModule {}
