import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { ManageProducts } from "../../../ecommerce/modules/catalog/application/manage-products";
import { CatalogModule } from "../../../ecommerce/modules/catalog/catalog.module";
import { CommerceOrdersService } from "../../../ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { CommerceOrdersModule } from "../../../ecommerce/modules/commerce-orders/commerce-orders.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ClassifiedsService } from "../classifieds/application/classifieds.service";
import { ClassifiedsModule } from "../classifieds/classifieds.module";
import { InMemoryMerPlatformStore } from "./application/mer-platform-store";
import { MerPlatformService } from "./application/mer-platform.service";
import { MerPlatformController } from "./presentation/http/mer-platform.controller";
import { MerPlatformPublicController } from "./presentation/http/mer-platform-public.controller";

/**
 * MER Platform: administration of everything the public frontend and
 * admin shell render — theme, home/static copy, articles, projects,
 * pricing, FAQ, menu/footer, per-page SEO, contact channels and site
 * operations switches — with draft/publish, history and a public
 * read-only delivery API. State is persistent through the snapshot
 * registry (Postgres mer_store_snapshots) so settings survive restarts.
 *
 * P0-3MANG: the public site-key surface also fronts the three
 * pillars' real backends — MER Tech reads the catalog, MER Rao Vặt
 * reads/posts classifieds, every submission captures a CRM lead and
 * order tracking reads commerce-orders — all scoped to the tenant
 * that published the site key.
 */
@Module({
	imports: [
		AuditActivityModule,
		CatalogModule,
		ClassifiedsModule,
		CustomerCrmModule,
		CommerceOrdersModule,
	],
	controllers: [MerPlatformController, MerPlatformPublicController],
	providers: [
		{
			provide: InMemoryMerPlatformStore,
			useFactory: () =>
				registerPersistentStore(
					"mer-platform:InMemoryMerPlatformStore",
					new InMemoryMerPlatformStore(),
				),
		},
		{
			provide: MerPlatformService,
			inject: [
				InMemoryMerPlatformStore,
				AuditStore,
				ManageProducts,
				ClassifiedsService,
				CustomerCrmService,
				CommerceOrdersService,
			],
			useFactory: (
				store: InMemoryMerPlatformStore,
				audit: AuditStore,
				catalog: ManageProducts,
				classifieds: ClassifiedsService,
				crm: CustomerCrmService,
				orders: CommerceOrdersService,
			) =>
				new MerPlatformService(store, {
					audit,
					catalog,
					classifieds,
					crm,
					orders,
				}),
		},
	],
	exports: [MerPlatformService, InMemoryMerPlatformStore],
})
export class MerPlatformModule {}
