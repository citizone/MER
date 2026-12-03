import { Module } from "@nestjs/common";
import { AuditStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryAccountStore } from "./application/account-store";
import { UserAccountsService } from "./application/user-accounts.service";
import { UserAccountsController } from "./presentation/http/user-accounts.controller";

/**
 * Imports AuditActivityModule so lifecycle events are emitted into the
 * same AuditStore instance the audit-log endpoints query.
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
            provide: UserAccountsService,
            inject: [InMemoryAccountStore, AuditStore],
            useFactory: (store: InMemoryAccountStore, audit: AuditStore) =>
                new UserAccountsService(store, audit),
        },
    ],
    exports: [UserAccountsService, InMemoryAccountStore],
})
export class UserAccountsModule {}
