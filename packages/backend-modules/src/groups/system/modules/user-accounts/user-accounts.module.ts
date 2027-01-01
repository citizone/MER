import { Module } from "@nestjs/common";
import {
	AuditStore,
	DATABASE,
	registerPersistentStore,
} from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { InMemoryAccountStore } from "./application/account-store";
import { MockAccountMailer } from "./application/account-mail";
import type { AccountMailer } from "./application/account-mail";
import { ApiSessionBridge } from "./application/api-session-bridge";
import type { ApiSessionDatabase } from "./application/api-session-bridge";
import { UserAccountsService } from "./application/user-accounts.service";
import {
	InMemoryOnboardingProgressStore,
	OnboardingProgressService,
} from "./application/onboarding-progress.service";
import { UserAccountsController } from "./presentation/http/user-accounts.controller";
import { OnboardingController } from "./presentation/http/onboarding.controller";
import { Up26AccountsService } from "./application/up26-accounts.service";

/**
 * Imports AuditActivityModule so lifecycle events are emitted into the
 * same AuditStore instance the audit-log endpoints query.
 *
 * The ApiSessionBridge is built from the platform DATABASE when one
 * is provided (the real API app provides it via its global
 * DatabaseModule); without it the bridge provider resolves to
 * undefined and sessions stay in-memory only, which keeps the module
 * usable in service-level hosts and tests.
 *
 * Password-reset mail goes through the AccountMailer seam; the module
 * wires the deterministic MockAccountMailer (in-memory outbox) until
 * a real provider is configured at pilot.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [UserAccountsController, OnboardingController],
	providers: [
		{
			provide: InMemoryAccountStore,
			useFactory: () =>
				registerPersistentStore(
					"user-accounts:InMemoryAccountStore",
					new InMemoryAccountStore(),
				),
		},
		{
			provide: InMemoryOnboardingProgressStore,
			useFactory: () =>
				registerPersistentStore(
					"user-accounts:InMemoryOnboardingProgressStore",
					new InMemoryOnboardingProgressStore(),
				),
		},
		{
			provide: OnboardingProgressService,
			inject: [InMemoryOnboardingProgressStore, AuditStore],
			useFactory: (
				store: InMemoryOnboardingProgressStore,
				audit: AuditStore,
			) => new OnboardingProgressService(store, audit),
		},
		{
			provide: ApiSessionBridge,
			inject: [{ token: DATABASE, optional: true }],
			useFactory: (db?: ApiSessionDatabase) =>
				db ? new ApiSessionBridge(db) : undefined,
		},
		{
			provide: MockAccountMailer,
			useFactory: () => new MockAccountMailer(),
		},
		{
			provide: UserAccountsService,
			inject: [
				InMemoryAccountStore,
				AuditStore,
				ApiSessionBridge,
				MockAccountMailer,
			],
			useFactory: (
				store: InMemoryAccountStore,
				audit: AuditStore,
				apiSessions?: ApiSessionBridge,
				mailer?: AccountMailer,
			) =>
				new UserAccountsService(
					store,
					audit,
					undefined,
					apiSessions,
					mailer,
				),
		},
		{
			provide: Up26AccountsService,
			inject: [
				InMemoryAccountStore,
				UserAccountsService,
				MockAccountMailer,
				AuditStore,
			],
			useFactory: (
				store: InMemoryAccountStore,
				accounts: UserAccountsService,
				mailer: AccountMailer,
				audit: AuditStore,
			) =>
				registerPersistentStore(
					"user-accounts:Up26AccountsService",
					new Up26AccountsService(store, accounts, mailer, audit),
				),
		},
	],
	exports: [
		UserAccountsService,
		Up26AccountsService,
		OnboardingProgressService,
		InMemoryOnboardingProgressStore,
		InMemoryAccountStore,
		ApiSessionBridge,
		MockAccountMailer,
	],
})
export class UserAccountsModule {}
