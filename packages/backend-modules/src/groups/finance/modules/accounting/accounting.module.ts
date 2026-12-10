import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryAccountingStore } from "./application/accounting-store";
import { AccountingService } from "./application/accounting.service";
import { AccountingController } from "./presentation/http/accounting.controller";

/**
 * Imports AuditActivityModule so journal postings land in the shared
 * AuditStore. Domain events are emitted when callers construct the
 * service with an OutboxStore (see the POS checkout orchestration).
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [AccountingController],
	providers: [
		{
			provide: InMemoryAccountingStore,
			useFactory: () =>
				registerPersistentStore(
					"accounting:InMemoryAccountingStore",
					new InMemoryAccountingStore(),
				),
		},
		{
			provide: AccountingService,
			inject: [InMemoryAccountingStore, AuditStore],
			useFactory: (store: InMemoryAccountingStore, audit: AuditStore) =>
				new AccountingService(store, { audit }),
		},
	],
	exports: [AccountingService, InMemoryAccountingStore],
})
export class AccountingModule {}
