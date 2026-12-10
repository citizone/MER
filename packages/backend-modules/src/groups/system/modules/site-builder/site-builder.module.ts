import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { PlatformCoreModule } from "../platform-core/platform-core.module";
import { PlatformCoreService } from "../platform-core/application/platform-core.service";
import { InMemorySiteBuilderStore } from "./application/site-builder-store";
import { SiteBuilderService } from "./application/site-builder.service";
import { PublicSiteController } from "./presentation/http/public-site.controller";
import { SiteBuilderController } from "./presentation/http/site-builder.controller";

/**
 * Site & Theme Engine (SITE): many customer websites on one MER —
 * tenant-owned sites with platform-unique domains, theme tokens for
 * Figma-built frontends, the handover contract and public hostname
 * resolution. Module sets are validated against the platform-core
 * manifest registry; site state is persistent through the snapshot
 * registry.
 */
@Module({
	imports: [AuditActivityModule, PlatformCoreModule],
	controllers: [SiteBuilderController, PublicSiteController],
	providers: [
		{
			provide: InMemorySiteBuilderStore,
			useFactory: () =>
				registerPersistentStore(
					"site-builder:InMemorySiteBuilderStore",
					new InMemorySiteBuilderStore(),
				),
		},
		{
			provide: SiteBuilderService,
			inject: [InMemorySiteBuilderStore, AuditStore, PlatformCoreService],
			useFactory: (
				store: InMemorySiteBuilderStore,
				audit: AuditStore,
				platformCore: PlatformCoreService,
			) => new SiteBuilderService(store, { audit, platformCore }),
		},
	],
	exports: [SiteBuilderService, InMemorySiteBuilderStore],
})
export class SiteBuilderModule {}
