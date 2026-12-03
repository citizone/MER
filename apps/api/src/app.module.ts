import { HealthController } from "./health.controller";
import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import {
    AccountingModule,
    AdvancedWarehouseModule,
    ArchitectureOperationsModule,
    AssetsMaintenanceModule,
    AuditActivityModule,
    B2bSalesModule,
    CatalogInventoryModule,
    CatalogModule,
    CustomerCrmModule,
    DeliveryCodModule,
    DocumentsApprovalsModule,
    FinanceReceivablesModule,
    FnbKitchenModule,
    HrmPayrollModule,
    ManufacturingQualityModule,
    MultiCompanyModule,
    OmnichannelModule,
    PerformanceModule,
    PosSalesModule,
    ProductSeoModule,
    ProjectsTasksModule,
    PurchasingModule,
    ServicesBookingModule,
    UserAccountsModule,
} from "@mer/backend-modules";
import { DATABASE, createDatabase } from "@mer/backend-platform";
import { SessionGuard } from "./session.guard";

@Global()
@Module({
    providers: [
        { provide: DATABASE, useFactory: () => createDatabase().initialize() },
    ],
    exports: [DATABASE],
})
class DatabaseModule {}

@Module({
    imports: [
        DatabaseModule,
        CatalogModule,
        ArchitectureOperationsModule,
        AuditActivityModule,
        UserAccountsModule,
        ProductSeoModule,
        CatalogInventoryModule,
        CustomerCrmModule,
        AccountingModule,
        PosSalesModule,
        PurchasingModule,
        AdvancedWarehouseModule,
        FinanceReceivablesModule,
        OmnichannelModule,
        B2bSalesModule,
        HrmPayrollModule,
        PerformanceModule,
        ProjectsTasksModule,
        DocumentsApprovalsModule,
        MultiCompanyModule,
        ServicesBookingModule,
        FnbKitchenModule,
        ManufacturingQualityModule,
        AssetsMaintenanceModule,
        DeliveryCodModule,
    ],
    controllers: [HealthController],
    providers: [{ provide: APP_GUARD, useClass: SessionGuard }],
})
export class AppModule {}
