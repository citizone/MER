import { Module } from "@nestjs/common";
import { ProductSeoService } from "./application/product-seo.service";
import { InMemoryCategoryStore } from "./domain/category";
import { InMemoryLandingPageStore } from "./domain/landing";
import { InMemoryPublishedProductStore } from "./domain/published-product";
import { RedirectRegistry } from "./domain/slug";
import { InMemoryTagStore } from "./domain/tag";
import { AdminSeoController } from "./presentation/http/admin-seo.controller";
import { PublicSeoController } from "./presentation/http/public-seo.controller";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";

/**
 * modules-product-seo: the public storefront SEO pipeline (published
 * products, categories, tags, slugs/redirects, metadata, JSON-LD,
 * sitemaps, Merchant feed, hreflang, SEO audit). Stores are in-memory
 * behind stable interfaces, ready for PostgreSQL implementations.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [PublicSeoController, AdminSeoController],
	providers: [
		{
			provide: InMemoryPublishedProductStore,
			useFactory: () =>
				registerPersistentStore(
					"product-seo:InMemoryPublishedProductStore",
					new InMemoryPublishedProductStore(),
				),
		},
		{
			provide: InMemoryCategoryStore,
			useFactory: () =>
				registerPersistentStore(
					"product-seo:InMemoryCategoryStore",
					new InMemoryCategoryStore(),
				),
		},
		{
			provide: InMemoryTagStore,
			useFactory: () =>
				registerPersistentStore(
					"product-seo:InMemoryTagStore",
					new InMemoryTagStore(),
				),
		},
		{
			provide: RedirectRegistry,
			useFactory: () =>
				registerPersistentStore(
					"product-seo:RedirectRegistry",
					new RedirectRegistry(),
				),
		},
		{
			provide: InMemoryLandingPageStore,
			useFactory: () =>
				registerPersistentStore(
					"product-seo:InMemoryLandingPageStore",
					new InMemoryLandingPageStore(),
				),
		},
		{
			provide: ProductSeoService,
			inject: [
				InMemoryPublishedProductStore,
				InMemoryCategoryStore,
				InMemoryTagStore,
				RedirectRegistry,
				InMemoryLandingPageStore,
				AuditStore,
			],
			useFactory: (
				products: InMemoryPublishedProductStore,
				categories: InMemoryCategoryStore,
				tags: InMemoryTagStore,
				redirects: RedirectRegistry,
				landings: InMemoryLandingPageStore,
				audit: AuditStore,
			) =>
				// Registered for its own storefront-config map; injected
				// stores are class instances and excluded from the snapshot.
				registerPersistentStore(
					"product-seo:ProductSeoServiceState",
					new ProductSeoService(
						products,
						categories,
						tags,
						redirects,
						undefined,
						landings,
						audit,
					),
				),
		},
	],
	exports: [
		ProductSeoService,
		InMemoryPublishedProductStore,
		InMemoryCategoryStore,
		InMemoryTagStore,
		RedirectRegistry,
		InMemoryLandingPageStore,
	],
})
export class ProductSeoModule {}
