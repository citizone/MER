import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { UserAccountsModule } from "../user-accounts/user-accounts.module";
import { UserAccountsService } from "../user-accounts/application/user-accounts.service";
import { InMemoryNotificationsStore } from "./application/notifications-store";
import { NotificationsService } from "./application/notifications.service";
import { NotificationsController } from "./presentation/http/notifications.controller";

/**
 * Notifications: per-recipient in-app messages and alerts with
 * read/archive lifecycle, preferences, polling deltas and an
 * admin/owner compose path. Imports UserAccountsModule so compose
 * resolves recipients against the tenant's real accounts. State is
 * persistent through the snapshot registry so notifications survive
 * API restarts.
 */
@Module({
	imports: [AuditActivityModule, UserAccountsModule],
	controllers: [NotificationsController],
	providers: [
		{
			provide: InMemoryNotificationsStore,
			useFactory: () =>
				registerPersistentStore(
					"notifications:InMemoryNotificationsStore",
					new InMemoryNotificationsStore(),
				),
		},
		{
			provide: NotificationsService,
			inject: [InMemoryNotificationsStore, UserAccountsService, AuditStore],
			useFactory: (
				store: InMemoryNotificationsStore,
				accounts: UserAccountsService,
				audit: AuditStore,
			) => new NotificationsService(store, { accounts, audit }),
		},
	],
	exports: [NotificationsService, InMemoryNotificationsStore],
})
export class NotificationsModule {}
