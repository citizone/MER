import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { FinanceReceivablesModule } from "../../../finance/modules/finance-receivables/finance-receivables.module";
import { FinanceReceivablesService } from "../../../finance/modules/finance-receivables/application/finance-receivables.service";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { DocumentsApprovalsModule } from "../documents-approvals/documents-approvals.module";
import { DocumentsApprovalsService } from "../documents-approvals/application/documents-approvals.service";
import { ReportingAlertsModule } from "../reporting-alerts/reporting-alerts.module";
import { ReportingAlertsService } from "../reporting-alerts/application/reporting-alerts.service";
import { StrategyOkrModule } from "../strategy-okr/strategy-okr.module";
import { StrategyOkrService } from "../strategy-okr/application/strategy-okr.service";
import { InMemoryExecutiveWorkspaceStore } from "./application/executive-workspace-store";
import { ExecutiveWorkspaceService } from "./application/executive-workspace.service";
import { ExecutiveWorkspaceController } from "./presentation/http/executive-workspace.controller";

/**
 * Executive Workspace (WS). A composition layer over the modules
 * that own the figures and the decisions — reporting-alerts
 * (metrics + alerts), finance-receivables (aging),
 * documents-approvals (approval workflows) and strategy-okr (cycle
 * scorecard) — plus the audit module for the shared AuditStore. It
 * stores only the role workspace registry.
 */
@Module({
	imports: [
		AuditActivityModule,
		ReportingAlertsModule,
		FinanceReceivablesModule,
		DocumentsApprovalsModule,
		StrategyOkrModule,
	],
	controllers: [ExecutiveWorkspaceController],
	providers: [
		{
			provide: InMemoryExecutiveWorkspaceStore,
			useFactory: () =>
				registerPersistentStore(
					"executive-workspace:InMemoryExecutiveWorkspaceStore",
					new InMemoryExecutiveWorkspaceStore(),
				),
		},
		{
			provide: ExecutiveWorkspaceService,
			inject: [
				InMemoryExecutiveWorkspaceStore,
				AuditStore,
				ReportingAlertsService,
				FinanceReceivablesService,
				DocumentsApprovalsService,
				StrategyOkrService,
			],
			useFactory: (
				store: InMemoryExecutiveWorkspaceStore,
				audit: AuditStore,
				reporting: ReportingAlertsService,
				finance: FinanceReceivablesService,
				documents: DocumentsApprovalsService,
				okr: StrategyOkrService,
			) =>
				new ExecutiveWorkspaceService(store, {
					audit,
					reporting,
					finance,
					documents,
					okr,
				}),
		},
	],
	exports: [ExecutiveWorkspaceService, InMemoryExecutiveWorkspaceStore],
})
export class ExecutiveWorkspaceModule {}
