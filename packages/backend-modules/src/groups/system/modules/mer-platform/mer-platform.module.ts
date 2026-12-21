import { createHash } from "node:crypto";
import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { ManageProducts } from "../../../ecommerce/modules/catalog/application/manage-products";
import { CatalogModule } from "../../../ecommerce/modules/catalog/catalog.module";
import { CommerceOrdersService } from "../../../ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { CommerceCartService } from "../../../ecommerce/modules/commerce-cart/application/commerce-cart.service";
import { CommerceCartModule } from "../../../ecommerce/modules/commerce-cart/commerce-cart.module";
import { CommerceCheckoutService } from "../../../ecommerce/modules/commerce-checkout/application/commerce-checkout.service";
import { CommerceCheckoutModule } from "../../../ecommerce/modules/commerce-checkout/commerce-checkout.module";
import { CommerceReviewsService } from "../../../ecommerce/modules/commerce-reviews/application/commerce-reviews.service";
import { CommerceReviewsModule } from "../../../ecommerce/modules/commerce-reviews/commerce-reviews.module";
import { CommerceShippingTaxService } from "../../../ecommerce/modules/commerce-shipping-tax/application/commerce-shipping-tax.service";
import { CommerceShippingTaxModule } from "../../../ecommerce/modules/commerce-shipping-tax/commerce-shipping-tax.module";
import { NotificationsService } from "../notifications/application/notifications.service";
import { NotificationsModule } from "../notifications/notifications.module";
import { CommerceOrdersModule } from "../../../ecommerce/modules/commerce-orders/commerce-orders.module";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/application/customer-crm.service";
import { CustomerCrmModule } from "../../../sales/modules/customer-crm/customer-crm.module";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ClassifiedsService } from "../classifieds/application/classifieds.service";
import { ClassifiedsModule } from "../classifieds/classifieds.module";
import { PackageEntitlementsService } from "../platform-core/application/package-entitlements.service";
import { PlatformCoreModule } from "../platform-core/platform-core.module";
import { InMemoryMerPlatformStore } from "./application/mer-platform-store";
import { MerPlatformService } from "./application/mer-platform.service";
import { MerPlatformController } from "./presentation/http/mer-platform.controller";
import { MerPlatformPublicController } from "./presentation/http/mer-platform-public.controller";

/**
 * Deterministic reserved demo-org id (same scheme as the demo
 * bootstrap/seeder) so the public catalog can refuse that tenant
 * even if it ever holds the published site key.
 */
function deterministicDemoOrgId(slug: string): string {
	const hash = createHash("sha256")
		.update(`mer:demo-seed:${slug}`)
		.digest("hex");
	const variant = ((parseInt(hash.charAt(16), 16) & 0x3) | 0x8).toString(16);
	return [
		hash.slice(0, 8),
		hash.slice(8, 12),
		`5${hash.slice(13, 16)}`,
		`${variant}${hash.slice(17, 20)}`,
		hash.slice(20, 32),
	].join("-");
}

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
		CommerceCartModule,
		CommerceCheckoutModule,
		CommerceReviewsModule,
		CommerceShippingTaxModule,
		NotificationsModule,
		PlatformCoreModule,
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
				CommerceCartService,
				CommerceCheckoutService,
				CommerceReviewsService,
				CommerceShippingTaxService,
				NotificationsService,
				PackageEntitlementsService,
			],
			useFactory: (
				store: InMemoryMerPlatformStore,
				audit: AuditStore,
				catalog: ManageProducts,
				classifieds: ClassifiedsService,
				crm: CustomerCrmService,
				orders: CommerceOrdersService,
				cart: CommerceCartService,
				checkout: CommerceCheckoutService,
				lists: CommerceReviewsService,
				shippingTax: CommerceShippingTaxService,
				notifications: NotificationsService,
				composer: PackageEntitlementsService,
			) =>
				new MerPlatformService(store, {
					audit,
					catalog,
					classifieds,
					crm,
					composer,
					orders,
					techCommerce: {
						cart,
						checkout,
						lists,
						shippingTax,
						notifications,
					},
					// Owner-org-only public catalog: demo org blocked,
					// configured owner org is the only allowed tenant.
					publicCatalogTenantPolicy: {
						blockedTenantIds: [
							deterministicDemoOrgId(
								process.env.MER_DEMO_ORG_SLUG?.trim().toLowerCase() ||
									"mer-demo",
							),
							...(process.env.MER_DEMO_TENANT_ID?.trim()
								? [process.env.MER_DEMO_TENANT_ID.trim()]
								: []),
						],
						allowedTenantIds: [
							process.env.MER_PLATFORM_OWNER_ORG_ID?.trim() ||
								process.env.NEXT_PUBLIC_MER_ORG_ID?.trim() ||
								"",
						].filter(Boolean),
					},
				}),
		},
	],
	exports: [MerPlatformService, InMemoryMerPlatformStore],
})
export class MerPlatformModule {}
