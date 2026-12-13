import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryCommerceShippingTaxStore } from "./application/commerce-shipping-tax-store";
import { CommerceShippingTaxService } from "./application/commerce-shipping-tax.service";
import { CommerceShippingTaxController } from "./presentation/http/commerce-shipping-tax.controller";

/**
 * Commerce shipping & tax: Botble-style shipping zones/methods with a
 * checkout quote computation, and tax classes with province overrides
 * and inclusive/exclusive calculation. State is persistent through
 * the snapshot registry so configuration survives API restarts.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [CommerceShippingTaxController],
	providers: [
		{
			provide: InMemoryCommerceShippingTaxStore,
			useFactory: () =>
				registerPersistentStore(
					"commerce-shipping-tax:InMemoryCommerceShippingTaxStore",
					new InMemoryCommerceShippingTaxStore(),
				),
		},
		{
			provide: CommerceShippingTaxService,
			inject: [InMemoryCommerceShippingTaxStore, AuditStore],
			useFactory: (
				store: InMemoryCommerceShippingTaxStore,
				audit: AuditStore,
			) => new CommerceShippingTaxService(store, { audit }),
		},
	],
	exports: [CommerceShippingTaxService, InMemoryCommerceShippingTaxStore],
})
export class CommerceShippingTaxModule {}
