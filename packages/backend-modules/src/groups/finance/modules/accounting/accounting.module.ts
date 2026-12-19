import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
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
	imports: [SharedOutboxModule, AuditActivityModule],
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
			inject: [InMemoryAccountingStore, AuditStore, OutboxStore],
			useFactory: (
				store: InMemoryAccountingStore,
				audit: AuditStore,
				outbox: OutboxStore,
			) => new AccountingService(store, { audit, outbox }),
		},
	],
	exports: [AccountingService, InMemoryAccountingStore],
})
export class AccountingModule {}
