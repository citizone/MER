import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryReleaseProgressStore } from "./application/release-progress-store";
import { ReleaseProgressService } from "./application/release-progress.service";
import { ReleaseProgressController } from "./presentation/http/release-progress.controller";

/**
 * Release Progress (REL). Owns releases and their quality-gate
 * checklist; the evidence behind a gate lives in the owning modules
 * and CI systems and is referenced, never copied. Imports only the
 * audit module for the shared AuditStore.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [ReleaseProgressController],
	providers: [
		{
			provide: InMemoryReleaseProgressStore,
			useFactory: () =>
				registerPersistentStore(
					"release-progress:InMemoryReleaseProgressStore",
					new InMemoryReleaseProgressStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"release-progress:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: ReleaseProgressService,
			inject: [InMemoryReleaseProgressStore, AuditStore, OutboxStore],
			useFactory: (
				store: InMemoryReleaseProgressStore,
				audit: AuditStore,
				outbox: OutboxStore,
			) => new ReleaseProgressService(store, { audit, outbox }),
		},
	],
	exports: [ReleaseProgressService, InMemoryReleaseProgressStore],
})
export class ReleaseProgressModule {}
