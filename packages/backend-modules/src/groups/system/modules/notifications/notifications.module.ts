import { Module } from "@nestjs/common";
import { registerPersistentStore } from "@mer/backend-platform";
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
	imports: [UserAccountsModule],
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
			inject: [InMemoryNotificationsStore, UserAccountsService],
			useFactory: (
				store: InMemoryNotificationsStore,
				accounts: UserAccountsService,
			) => new NotificationsService(store, { accounts }),
		},
	],
	exports: [NotificationsService, InMemoryNotificationsStore],
})
export class NotificationsModule {}
