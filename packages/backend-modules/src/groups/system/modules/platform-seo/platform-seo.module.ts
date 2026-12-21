import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { ProductSeoModule } from "../../../ecommerce/modules/product-seo/product-seo.module";
import { ProductSeoService } from "../../../ecommerce/modules/product-seo/application/product-seo.service";
import { PlatformSeoService } from "./application/platform-seo.service";
import { InMemoryPlatformSeoStore } from "./application/platform-seo-store";
import { MockSearchProvider } from "./application/search-provider";
import { PlatformSeoVisibilityService } from "./application/platform-seo-visibility.service";
import { InMemoryPlatformSeoVisibilityStore } from "./application/platform-seo-visibility-store";
import { MockGbpProvider } from "./application/gbp-provider";
import { MockSerpProvider } from "./application/serp-provider";
import { PlatformSeoController } from "./presentation/http/platform-seo.controller";
import { PlatformSeoVisibilityController } from "./presentation/http/platform-seo-visibility.controller";
import { PlatformSeoHealthService } from "./application/platform-seo-health.service";
import { PlatformSeoHealthController } from "./presentation/http/platform-seo-health.controller";

/**
 * Platform SEO & Google Search Foundation. A system-group module:
 * it serves every module's public surface (settings, metadata,
 * slugs/redirects, sitemaps, JSON-LD, CWV, linking, indexation,
 * Search Console, audit + gate) rather than one business domain.
 * It composes product-seo through its public service only (product
 * metadata fallback) and audit-activity for the sensitive-event
 * trail; Google access sits behind the SearchProvider seam.
 */
@Module({
	imports: [AuditActivityModule, ProductSeoModule],
	controllers: [
		PlatformSeoController,
		PlatformSeoVisibilityController,
		PlatformSeoHealthController,
	],
	providers: [
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"platform-seo:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: InMemoryPlatformSeoStore,
			useFactory: () =>
				registerPersistentStore(
					"platform-seo:InMemoryPlatformSeoStore",
					new InMemoryPlatformSeoStore(),
				),
		},
		{
			provide: PlatformSeoService,
			inject: [
				InMemoryPlatformSeoStore,
				AuditStore,
				OutboxStore,
				ProductSeoService,
			],
			useFactory: (
				store: InMemoryPlatformSeoStore,
				audit: AuditStore,
				outbox: OutboxStore,
				productSeo: ProductSeoService,
			) =>
				new PlatformSeoService(
					store,
					audit,
					outbox,
					new MockSearchProvider(),
					productSeo,
				),
		},
		{
			// PSEO-UP26 health shares the same store instance.
			provide: PlatformSeoHealthService,
			inject: [PlatformSeoService, InMemoryPlatformSeoStore, AuditStore],
			useFactory: (
				platformSeo: PlatformSeoService,
				store: InMemoryPlatformSeoStore,
				audit: AuditStore,
			) => new PlatformSeoHealthService(platformSeo, store, { audit }),
		},
		{
			provide: PlatformSeoVisibilityService,
			inject: [PlatformSeoService, AuditStore, OutboxStore],
			useFactory: (
				platformSeo: PlatformSeoService,
				audit: AuditStore,
				outbox: OutboxStore,
			) =>
				new PlatformSeoVisibilityService(
					platformSeo,
					registerPersistentStore(
						"platform-seo:InMemoryPlatformSeoVisibilityStore",
						new InMemoryPlatformSeoVisibilityStore(),
					),
					audit,
					outbox,
					new MockGbpProvider(),
					new MockSerpProvider(),
				),
		},
	],
	exports: [
		PlatformSeoService,
		PlatformSeoVisibilityService,
		PlatformSeoHealthService,
	],
})
export class PlatformSeoModule {}
