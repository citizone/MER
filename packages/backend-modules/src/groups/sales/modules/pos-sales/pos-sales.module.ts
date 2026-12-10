import { Module } from "@nestjs/common";
import {
	AuditStore,
	TraceStore,
	registerPersistentStore,
} from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogInventoryModule } from "../../../supply/modules/catalog-inventory/catalog-inventory.module";
import { AccountingModule } from "../../../finance/modules/accounting/accounting.module";
import { CustomerCrmModule } from "../customer-crm/customer-crm.module";
import { CatalogInventoryService } from "../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import { AccountingService } from "../../../finance/modules/accounting/application/accounting.service";
import { SupportWarrantyModule } from "../../../operations/modules/support-warranty/support-warranty.module";
import { SupportWarrantyService } from "../../../operations/modules/support-warranty/application/support-warranty.service";
import { CustomerCrmService } from "../customer-crm/application/customer-crm.service";
import { CatalogModule } from "../../../ecommerce/modules/catalog/catalog.module";
import { ManageProducts } from "../../../ecommerce/modules/catalog/application/manage-products";
import { HrmPayrollModule } from "../../../people/modules/hrm-payroll/hrm-payroll.module";
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { PerformanceModule } from "../../../people/modules/performance/performance.module";
import { PerformanceService } from "../../../people/modules/performance/application/performance.service";
import { FinanceReceivablesModule } from "../../../finance/modules/finance-receivables/finance-receivables.module";
import { FinanceReceivablesService } from "../../../finance/modules/finance-receivables/application/finance-receivables.service";
import { IntegrationsInvoicingModule } from "../../../finance/modules/integrations-invoicing/integrations-invoicing.module";
import { IntegrationsInvoicingService } from "../../../finance/modules/integrations-invoicing/application/integrations-invoicing.service";
import { InMemoryPosStore } from "./application/pos-store";
import { PosCheckoutService } from "./application/pos-checkout.service";
import { PosSalesService } from "./application/pos-sales.service";
import { PosSalesController } from "./presentation/http/pos-sales.controller";

/**
 * The integration module of batch-1: imports inventory, CRM and
 * accounting so PosCheckoutService can orchestrate one sale across all
 * four modules against the shared AuditStore (from AuditActivityModule)
 * and a process-wide OutboxStore created here. Batch 9 (GAP-16/18)
 * also imports finance-receivables so agency-collection lines are
 * booked at checkout, and passes support-warranty into the checkout
 * orchestrator for per-component build warranties. Phase-2 Batch 10
 * (EINV-CASHREG-01) also imports integrations-invoicing and wires
 * the cash-register sales source into it: the register reports the
 * POS sales of its warehouse, aggregated here from PosSalesService —
 * the wiring lives in this module because it is the one that owns
 * both sides (the GAP-15 composition pattern, no import cycle).
 * Phase-2 Batch 11 (PIM-02) also passes the catalog into the
 * checkout orchestrator so combo lines expand to their components.
 */
@Module({
	imports: [
		AuditActivityModule,
		CatalogInventoryModule,
		CustomerCrmModule,
		AccountingModule,
		SupportWarrantyModule,
		CatalogModule,
		HrmPayrollModule,
		PerformanceModule,
		FinanceReceivablesModule,
		IntegrationsInvoicingModule,
	],
	controllers: [PosSalesController],
	providers: [
		{
			provide: InMemoryPosStore,
			useFactory: () =>
				registerPersistentStore(
					"pos-sales:InMemoryPosStore",
					new InMemoryPosStore(),
				),
		},
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"pos-sales:OutboxStore",
					new OutboxStore(),
				),
		},
		{
			provide: TraceStore,
			useFactory: () =>
				registerPersistentStore(
					"pos-sales:TraceStore",
					new TraceStore(),
				),
		},
		{
			provide: PosSalesService,
			inject: [
				InMemoryPosStore,
				AuditStore,
				OutboxStore,
				CatalogInventoryService,
				SupportWarrantyService,
				ManageProducts,
				HrmPayrollService,
			],
			useFactory: (
				store: InMemoryPosStore,
				audit: AuditStore,
				outbox: OutboxStore,
				inventory: CatalogInventoryService,
				warranty: SupportWarrantyService,
				catalog: ManageProducts,
				hrm: HrmPayrollService,
			) =>
				new PosSalesService(store, {
					audit,
					outbox,
					inventory,
					warranty,
					catalog,
					hrm,
				}),
		},
		{
			provide: PosCheckoutService,
			inject: [
				PosSalesService,
				CatalogInventoryService,
				CustomerCrmService,
				AccountingService,
				OutboxStore,
				AuditStore,
				TraceStore,
				PerformanceService,
				FinanceReceivablesService,
				SupportWarrantyService,
				ManageProducts,
			],
			useFactory: (
				pos: PosSalesService,
				inventory: CatalogInventoryService,
				crm: CustomerCrmService,
				accounting: AccountingService,
				outbox: OutboxStore,
				audit: AuditStore,
				traces: TraceStore,
				performance: PerformanceService,
				finance: FinanceReceivablesService,
				warranty: SupportWarrantyService,
				catalog: ManageProducts,
			) =>
				// Registered for its journal idempotency maps; injected
				// services are class instances and excluded from the snapshot.
				registerPersistentStore(
					"pos-sales:PosCheckoutServiceState",
					new PosCheckoutService({
						pos,
						inventory,
						crm,
						accounting,
						outbox,
						audit,
						traces,
						performance,
						finance,
						warranty,
						catalog,
					}),
				),
		},
		{
			provide: "CASH_REGISTER_SALES_SOURCE_WIRING",
			inject: [IntegrationsInvoicingService, PosSalesService],
			useFactory: (
				integrations: IntegrationsInvoicingService,
				pos: PosSalesService,
			) => {
				integrations.setCashRegisterSalesSource({
					summarizeRegisterSales(
						tenantId,
						warehouseId,
						periodStartMs,
						periodEndMs,
					) {
						const page = pos.listOrders(
							tenantId,
							{},
							{ page: 1, pageSize: 1000 },
						);
						const orders = page.items.filter(
							(order) =>
								order.warehouseId === warehouseId &&
								order.status !== "returned" &&
								order.createdAt >= periodStartMs &&
								order.createdAt <= periodEndMs,
						);
						return {
							orderCount: orders.length,
							subtotal: orders.reduce(
								(sum, order) => sum + order.subtotal,
								0,
							),
							vatAmount: orders.reduce(
								(sum, order) => sum + order.vatAmount,
								0,
							),
							total: orders.reduce(
								(sum, order) => sum + order.total,
								0,
							),
							orderIds: orders.map((order) => order.id),
						};
					},
				});
				return true;
			},
		},
	],
	exports: [PosSalesService, PosCheckoutService, InMemoryPosStore],
})
export class PosSalesModule {}
