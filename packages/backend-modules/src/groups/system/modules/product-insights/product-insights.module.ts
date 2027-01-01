import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryProductInsightsStore } from "./application/product-insights-store";
import { ProductInsightsService } from "./application/product-insights.service";
import { ProductInsightsController } from "./presentation/http/product-insights.controller";

/**
 * Product Insights (group I): product insight metrics, snapshots and action insights for MER Platform tenants.
 * Records persist through the snapshot registry so they survive API
 * restarts; mutations are audit-logged.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [ProductInsightsController],
	providers: [
		{
			provide: InMemoryProductInsightsStore,
			useFactory: () =>
				registerPersistentStore(
					"product-insights:InMemoryProductInsightsStore",
					new InMemoryProductInsightsStore(),
				),
		},
		{
			provide: ProductInsightsService,
			inject: [InMemoryProductInsightsStore, AuditStore],
			useFactory: (store: InMemoryProductInsightsStore, audit: AuditStore) =>
				new ProductInsightsService(store, { audit }),
		},
	],
	exports: [ProductInsightsService, InMemoryProductInsightsStore],
})
export class ProductInsightsModule {}
