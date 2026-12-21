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
import { OmnichannelModule } from "../../../ecommerce/modules/omnichannel/omnichannel.module";
import { OmnichannelService } from "../../../ecommerce/modules/omnichannel/application/omnichannel.service";
import { CommerceOrdersModule } from "../../../ecommerce/modules/commerce-orders/commerce-orders.module";
import { CommerceOrdersService } from "../../../ecommerce/modules/commerce-orders/application/commerce-orders.service";
import { B2bSalesModule } from "../../../sales/modules/b2b-sales/b2b-sales.module";
import { B2bSalesService } from "../../../sales/modules/b2b-sales/application/b2b-sales.service";
import { PosSalesModule } from "../../../sales/modules/pos-sales/pos-sales.module";
import { PosSalesService } from "../../../sales/modules/pos-sales/application/pos-sales.service";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryExecutiveWorkspaceStore } from "./application/executive-workspace-store";
import { ExecutiveWorkspaceService } from "./application/executive-workspace.service";
import { ExecutiveWorkspaceController } from "./presentation/http/executive-workspace.controller";

/**
 * Executive Workspace (WS). A composition layer over the modules
 * that own the figures and the decisions — reporting-alerts
 * (metrics + alerts), finance-receivables (aging),
 * documents-approvals (approval workflows) and strategy-okr (cycle
 * scorecard) — plus the audit module for the shared AuditStore. It
 * stores only the role workspace registry. The CEO dashboard
 * aggregate additionally reads POS, omnichannel and B2B orders (and
 * warehouse names) live from their owning modules.
 */
@Module({
	imports: [
		AuditActivityModule,
		ReportingAlertsModule,
		FinanceReceivablesModule,
		DocumentsApprovalsModule,
		StrategyOkrModule,
		PosSalesModule,
		OmnichannelModule,
		B2bSalesModule,
		CommerceOrdersModule,
		CatalogInventoryModule,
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
				PosSalesService,
				OmnichannelService,
				B2bSalesService,
				CommerceOrdersService,
				CatalogInventoryService,
			],
			useFactory: (
				store: InMemoryExecutiveWorkspaceStore,
				audit: AuditStore,
				reporting: ReportingAlertsService,
				finance: FinanceReceivablesService,
				documents: DocumentsApprovalsService,
				okr: StrategyOkrService,
				posSales: PosSalesService,
				omnichannel: OmnichannelService,
				b2bSales: B2bSalesService,
				commerceOrders: CommerceOrdersService,
				inventory: CatalogInventoryService,
			) =>
				new ExecutiveWorkspaceService(store, {
					audit,
					reporting,
					finance,
					documents,
					okr,
					ceoDashboard: { posSales, omnichannel, b2bSales, commerceOrders, inventory },
				}),
		},
	],
	exports: [ExecutiveWorkspaceService, InMemoryExecutiveWorkspaceStore],
})
export class ExecutiveWorkspaceModule {}
