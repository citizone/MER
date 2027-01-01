import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../audit-activity/audit-activity.module";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { InMemoryMultiCompanyStore } from "./application/multi-company-store";
import { MultiCompanyService } from "./application/multi-company.service";
import { MultiCompanyUp26Service } from "./application/up26-p1.service";
import { MultiCompanyController } from "./presentation/http/multi-company.controller";

/**
 * Multi-company governance (GOV). Imports the audit module so registry
 * actions land in the shared AuditStore, and the accounting module
 * because the reduced consolidation reads trial balances through the
 * shared AccountingService.
 */
@Module({
	imports: [AuditActivityModule, AccountingModule],
	controllers: [MultiCompanyController],
	providers: [
		{
			provide: InMemoryMultiCompanyStore,
			useFactory: () =>
				registerPersistentStore(
					"multi-company:InMemoryMultiCompanyStore",
					new InMemoryMultiCompanyStore(),
				),
		},
		{
			provide: MultiCompanyService,
			inject: [InMemoryMultiCompanyStore, AuditStore, AccountingService],
			useFactory: (
				store: InMemoryMultiCompanyStore,
				audit: AuditStore,
				accounting: AccountingService,
			) => new MultiCompanyService(store, { audit, accounting }),
		},
		{
			provide: MultiCompanyUp26Service,
			inject: [
				InMemoryMultiCompanyStore,
				MultiCompanyService,
				AuditStore,
			],
			useFactory: (
				store: InMemoryMultiCompanyStore,
				main: MultiCompanyService,
				audit: AuditStore,
			) => new MultiCompanyUp26Service(store, main, audit),
		},
	],
	exports: [
		MultiCompanyService,
		MultiCompanyUp26Service,
		InMemoryMultiCompanyStore,
	],
})
export class MultiCompanyModule {}
