import { Module } from "@nestjs/common";
import { AuditStore, DATABASE } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryAccountStore } from "./application/account-store";
import { ApiSessionBridge } from "./application/api-session-bridge";
import type { ApiSessionDatabase } from "./application/api-session-bridge";
import { UserAccountsService } from "./application/user-accounts.service";
import { UserAccountsController } from "./presentation/http/user-accounts.controller";

/**
 * Imports AuditActivityModule so lifecycle events are emitted into the
 * same AuditStore instance the audit-log endpoints query.
 *
 * The ApiSessionBridge is built from the platform DATABASE when one
 * is provided (the real API app provides it via its global
 * DatabaseModule); without it the bridge provider resolves to
 * undefined and sessions stay in-memory only, which keeps the module
 * usable in service-level hosts and tests.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [UserAccountsController],
	providers: [
		{
			provide: InMemoryAccountStore,
			useFactory: () => new InMemoryAccountStore(),
		},
		{
			provide: ApiSessionBridge,
			inject: [{ token: DATABASE, optional: true }],
			useFactory: (db?: ApiSessionDatabase) =>
				db ? new ApiSessionBridge(db) : undefined,
		},
		{
			provide: UserAccountsService,
			inject: [InMemoryAccountStore, AuditStore, ApiSessionBridge],
			useFactory: (
				store: InMemoryAccountStore,
				audit: AuditStore,
				apiSessions?: ApiSessionBridge,
			) => new UserAccountsService(store, audit, undefined, apiSessions),
		},
	],
	exports: [UserAccountsService, InMemoryAccountStore, ApiSessionBridge],
})
export class UserAccountsModule {}
