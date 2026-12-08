import { Module } from "@nestjs/common";
import { ProductSeoService } from "./application/product-seo.service";
import { InMemoryCategoryStore } from "./domain/category";
import { InMemoryLandingPageStore } from "./domain/landing";
import { InMemoryPublishedProductStore } from "./domain/published-product";
import { RedirectRegistry } from "./domain/slug";
import { InMemoryTagStore } from "./domain/tag";
import { AdminSeoController } from "./presentation/http/admin-seo.controller";
import { PublicSeoController } from "./presentation/http/public-seo.controller";

/**
 * modules-product-seo: the public storefront SEO pipeline (published
 * products, categories, tags, slugs/redirects, metadata, JSON-LD,
 * sitemaps, Merchant feed, hreflang, SEO audit). Stores are in-memory
 * behind stable interfaces, ready for PostgreSQL implementations.
 */
@Module({
	controllers: [PublicSeoController, AdminSeoController],
	providers: [
		{
			provide: InMemoryPublishedProductStore,
			useFactory: () => new InMemoryPublishedProductStore(),
		},
		{
			provide: InMemoryCategoryStore,
			useFactory: () => new InMemoryCategoryStore(),
		},
		{ provide: InMemoryTagStore, useFactory: () => new InMemoryTagStore() },
		{ provide: RedirectRegistry, useFactory: () => new RedirectRegistry() },
		{
			provide: InMemoryLandingPageStore,
			useFactory: () => new InMemoryLandingPageStore(),
		},
		{
			provide: ProductSeoService,
			inject: [
				InMemoryPublishedProductStore,
				InMemoryCategoryStore,
				InMemoryTagStore,
				RedirectRegistry,
				InMemoryLandingPageStore,
			],
			useFactory: (
				products: InMemoryPublishedProductStore,
				categories: InMemoryCategoryStore,
				tags: InMemoryTagStore,
				redirects: RedirectRegistry,
				landings: InMemoryLandingPageStore,
			) =>
				new ProductSeoService(
					products,
					categories,
					tags,
					redirects,
					undefined,
					landings,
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
