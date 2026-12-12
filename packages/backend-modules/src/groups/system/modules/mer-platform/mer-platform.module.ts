import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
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
 */
@Module({
	imports: [AuditActivityModule],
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
			inject: [InMemoryMerPlatformStore, AuditStore],
			useFactory: (store: InMemoryMerPlatformStore, audit: AuditStore) =>
				new MerPlatformService(store, { audit }),
		},
	],
	exports: [MerPlatformService, InMemoryMerPlatformStore],
})
export class MerPlatformModule {}
