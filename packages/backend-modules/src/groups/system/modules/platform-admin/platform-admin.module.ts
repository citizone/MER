import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { UserAccountsModule } from "../user-accounts/user-accounts.module";
import { UserAccountsService } from "../user-accounts/application/user-accounts.service";
import { InMemoryPlatformTenantStore } from "./application/platform-tenant-store";
import { PlatformAdminService } from "./application/platform-admin.service";
import { PlatformAdminController } from "./presentation/http/platform-admin.controller";
import { DevConsoleService } from "./application/dev-console.service";
import { DevConsoleController } from "./presentation/http/dev-console.controller";
import { TenantBrandingController } from "./presentation/http/tenant-branding.controller";
import { TenantSupportController } from "./presentation/http/tenant-support.controller";

/**
 * Platform administration (CORE-01 + CORE-06). A dedicated module —
 * not part of backend-platform (a contract library with no HTTP
 * surface) and not part of user-accounts (org-scoped by definition):
 * the platform surface operates across tenants, so it gets its own
 * module, its own permission family (`platform.*`) and its own store.
 * It composes user-accounts through its public service only (the
 * first owner is an ordinary invite + accept inside the new tenant)
 * and writes lifecycle status into the shared tenant status registry
 * the session guard enforces.
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, UserAccountsModule],
	controllers: [
		PlatformAdminController,
		TenantBrandingController,
		TenantSupportController,
		DevConsoleController,
	],
	providers: [
		DevConsoleService,
		{
			provide: InMemoryPlatformTenantStore,
			useFactory: () =>
				registerPersistentStore(
					"platform-admin:InMemoryPlatformTenantStore",
					new InMemoryPlatformTenantStore(),
				),
		},
		{
			provide: PlatformAdminService,
			inject: [
				InMemoryPlatformTenantStore,
				UserAccountsService,
				AuditStore,
				OutboxStore,
			],
			useFactory: (
				store: InMemoryPlatformTenantStore,
				accounts: UserAccountsService,
				audit: AuditStore,
				outbox: OutboxStore,
			) => new PlatformAdminService(store, accounts, { audit, outbox }),
		},
	],
	exports: [PlatformAdminService, InMemoryPlatformTenantStore],
})
export class PlatformAdminModule {}
