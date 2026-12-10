import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryExtensionSdkStore } from "./application/extension-sdk-store";
import { ExtensionSdkService } from "./application/extension-sdk.service";
import { ExtensionSdkController } from "./presentation/http/extension-sdk.controller";

/**
 * Extension SDK (SDK): the public contract for customer extensions —
 * plugin manifest registry with API-version gating, per-tenant
 * install/disable/uninstall, the standard hook catalog with an
 * isolated event bus, and admin extension points rendered by the
 * shared template_admin admin. Registrations and installs are
 * persistent through the snapshot registry so they survive restarts;
 * hook handlers are code and re-register on boot.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [ExtensionSdkController],
	providers: [
		{
			provide: InMemoryExtensionSdkStore,
			useFactory: () =>
				registerPersistentStore(
					"extension-sdk:InMemoryExtensionSdkStore",
					new InMemoryExtensionSdkStore(),
				),
		},
		{
			provide: ExtensionSdkService,
			inject: [InMemoryExtensionSdkStore, AuditStore],
			useFactory: (store: InMemoryExtensionSdkStore, audit: AuditStore) =>
				new ExtensionSdkService(store, { audit }),
		},
	],
	exports: [ExtensionSdkService, InMemoryExtensionSdkStore],
})
export class ExtensionSdkModule {}
