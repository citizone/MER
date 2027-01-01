import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import {
	UserAccountsModule,
	UserAccountsService,
} from "../../../system/modules/user-accounts/public";
import { InMemoryDocumentsApprovalsStore } from "./application/documents-approvals-store";
import { DocumentsApprovalsService } from "./application/documents-approvals.service";
import { DocumentsUp26Service } from "./application/up26-p1.service";
import { DocumentsApprovalsController } from "./presentation/http/documents-approvals.controller";

/**
 * Documents & approvals (DMS). Imports the audit module so document
 * and approval actions land in the shared AuditStore.
 * `dms.approval-approved` / `dms.approval-rejected` are appended to
 * this module's OutboxStore (batch-1/2 pattern).
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, UserAccountsModule],
	controllers: [DocumentsApprovalsController],
	providers: [
		{
			provide: InMemoryDocumentsApprovalsStore,
			useFactory: () =>
				registerPersistentStore(
					"documents-approvals:InMemoryDocumentsApprovalsStore",
					new InMemoryDocumentsApprovalsStore(),
				),
		},
		{
			provide: DocumentsApprovalsService,
			inject: [
				InMemoryDocumentsApprovalsStore,
				AuditStore,
				OutboxStore,
				UserAccountsService,
			],
			useFactory: (
				store: InMemoryDocumentsApprovalsStore,
				audit: AuditStore,
				outbox: OutboxStore,
				accounts: UserAccountsService,
			) =>
				new DocumentsApprovalsService(store, {
					audit,
					outbox,
					accounts,
				}),
		},
		{
			provide: DocumentsUp26Service,
			inject: [
				InMemoryDocumentsApprovalsStore,
				DocumentsApprovalsService,
				AuditStore,
			],
			useFactory: (
				store: InMemoryDocumentsApprovalsStore,
				main: DocumentsApprovalsService,
				audit: AuditStore,
			) => new DocumentsUp26Service(store, main, audit),
		},
	],
	exports: [
		DocumentsApprovalsService,
		DocumentsUp26Service,
		InMemoryDocumentsApprovalsStore,
	],
})
export class DocumentsApprovalsModule {}
