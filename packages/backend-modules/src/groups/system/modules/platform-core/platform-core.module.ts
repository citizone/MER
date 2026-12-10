import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryPlatformCoreStore } from "./application/platform-core-store";
import { PlatformCoreService } from "./application/platform-core.service";
import { PlatformCoreController } from "./presentation/http/platform-core.controller";
import { PlatformFeatureFlagsController } from "./presentation/http/platform-feature-flags.controller";

/**
 * MER Platform Core (PLAT): the framework kernel — module manifest
 * registry, dependency resolution and per-site enable/disable.
 * Manifests derive from the module catalog; enablement state is
 * persistent through the snapshot registry, so toggling a module
 * for a site survives restarts and never touches module data.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [PlatformCoreController, PlatformFeatureFlagsController],
	providers: [
		{
			provide: InMemoryPlatformCoreStore,
			useFactory: () =>
				registerPersistentStore(
					"platform-core:InMemoryPlatformCoreStore",
					new InMemoryPlatformCoreStore(),
				),
		},
		{
			provide: PlatformCoreService,
			inject: [InMemoryPlatformCoreStore, AuditStore],
			useFactory: (store: InMemoryPlatformCoreStore, audit: AuditStore) =>
				new PlatformCoreService(store, { audit }),
		},
	],
	exports: [PlatformCoreService, InMemoryPlatformCoreStore],
})
export class PlatformCoreModule {}
