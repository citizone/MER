import { HealthController } from "./health.controller";
import { Global, Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import {
	AccountingModule,
	AdvancedWarehouseModule,
	AiCopilotModule,
	ArchitectureOperationsModule,
	AssetsMaintenanceModule,
	AuditActivityModule,
	AutomationApiModule,
	B2bSalesModule,
	BiBudgetingModule,
	CatalogInventoryModule,
	CatalogModule,
	CommerceCartModule,
	CommerceCheckoutModule,
	CommerceOrdersModule,
	CommerceTransactionsModule,
	CustomerCrmModule,
	CustomerDeliveryModule,
	DataMigrationModule,
	FrontendDeliveryKitModule,
	ProductInsightsModule,
	CustomerSelfServiceModule,
	DeliveryCodModule,
	DocumentsApprovalsModule,
	ExecutiveWorkspaceModule,
	FinanceReceivablesModule,
	FnbKitchenModule,
	GrowthAiModule,
	HrmPayrollModule,
	IndustryPacksModule,
	IntegrationsInvoicingModule,
	LogisticsFulfilmentModule,
	ManufacturingQualityModule,
	MarketingAutomationModule,
	MultiCompanyModule,
	MerPlatformModule,
	NotificationsModule,
	OmnichannelModule,
	MultivendorModule,
	BankQrPaymentsModule,
	PaymentGatewaysModule,
	PerformanceModule,
	WalletPaymentsModule,
	PlatformAdminModule,
	DevConsoleModule,
	PlatformCoreModule,
	SiteBuilderModule,
	ContentCmsModule,
	HeadlessApiModule,
	WebsitePacksModule,
	CustomizationEngineModule,
	SiteOperationsModule,
	MediaPublishingModule,
	RealEstateModule,
	ClassifiedsModule,
	CommercePromotionsModule,
	CommerceReviewsModule,
	CommerceShippingTaxModule,
	ExtensionSdkModule,
	PlatformSeoModule,
	PosSalesModule,
	ProductPimModule,
	ProductSeoModule,
	ProjectsTasksModule,
	PurchasingModule,
	ReleaseProgressModule,
	ReportingAlertsModule,
	ServicesBookingModule,
	SocialLiveCommerceModule,
	StrategyOkrModule,
	SupplierPortalModule,
	SupportWarrantyModule,
	TradeInModule,
	UserAccountsModule,
} from "@mer/backend-modules";
import { AuditStore, DATABASE, createDatabase } from "@mer/backend-platform";
import { ApiErrorFilter } from "./api-error.filter";
import { ActorIdentityInterceptor } from "./actor-identity.interceptor";
import { RequestTraceInterceptor } from "./request-trace.interceptor";
import { AuditLogInterceptor } from "./audit-log.interceptor";
import { IndexNowInterceptor } from "./indexnow.interceptor";
import { FirstRunBootstrapService } from "./bootstrap/first-run-bootstrap.service";
import { PlatformOperatorBootstrapService } from "./bootstrap/platform-operator-bootstrap.service";
import { DemoAdminBootstrapService } from "./bootstrap/demo-admin-bootstrap.service";
import { MerPlatformBootstrapService } from "./bootstrap/mer-platform-bootstrap.service";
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
		CustomerSelfServiceModule,
		AccountingModule,
		PosSalesModule,
		PurchasingModule,
		SupplierPortalModule,
		AdvancedWarehouseModule,
		LogisticsFulfilmentModule,
		FinanceReceivablesModule,
		OmnichannelModule,
		MultivendorModule,
		B2bSalesModule,
		HrmPayrollModule,
		PerformanceModule,
		ProjectsTasksModule,
		DocumentsApprovalsModule,
		ReportingAlertsModule,
		BiBudgetingModule,
		StrategyOkrModule,
		ExecutiveWorkspaceModule,
		ReleaseProgressModule,
		MultiCompanyModule,
		MerPlatformModule,
		CustomerDeliveryModule,
		DataMigrationModule,
		FrontendDeliveryKitModule,
		ProductInsightsModule,
		NotificationsModule,
		ServicesBookingModule,
		FnbKitchenModule,
		ManufacturingQualityModule,
		AssetsMaintenanceModule,
		DeliveryCodModule,
		MarketingAutomationModule,
		SocialLiveCommerceModule,
		SupportWarrantyModule,
		IntegrationsInvoicingModule,
		ProductPimModule,
		IndustryPacksModule,
		AutomationApiModule,
		AiCopilotModule,
		PlatformAdminModule,
		DevConsoleModule,
		PlatformCoreModule,
		SiteBuilderModule,
		ContentCmsModule,
		HeadlessApiModule,
		WebsitePacksModule,
		CustomizationEngineModule,
		SiteOperationsModule,
		MediaPublishingModule,
		RealEstateModule,
		ClassifiedsModule,
		ExtensionSdkModule,
		PlatformSeoModule,
		GrowthAiModule,
		TradeInModule,
		PaymentGatewaysModule,
		WalletPaymentsModule,
		BankQrPaymentsModule,
		CommerceCartModule,
		CommerceOrdersModule,
		CommerceTransactionsModule,
		CommerceCheckoutModule,
		CommerceShippingTaxModule,
		CommercePromotionsModule,
		CommerceReviewsModule,
	],
	controllers: [HealthController],
	providers: [
		{ provide: APP_GUARD, useClass: SessionGuard },
		{ provide: APP_FILTER, useClass: ApiErrorFilter },
		// Audit first: establishes the ambient audit context for the
		// whole handler chain and generic-logs mutations the service
		// did not already log.
		{
			provide: APP_INTERCEPTOR,
			inject: [AuditStore],
			useFactory: (store: AuditStore) => new AuditLogInterceptor(store),
		},
		{ provide: APP_INTERCEPTOR, useClass: ActorIdentityInterceptor },
		// Dev Console live tail: metadata-only request trace ring buffer.
		{ provide: APP_INTERCEPTOR, useClass: RequestTraceInterceptor },
		// IndexNow auto-submission on public-content mutations
		// (fire-and-forget; MER_INDEXNOW_ENABLED=0 disables). Factory
		// so Nest never tries to inject the submitter/config params.
		{
			provide: APP_INTERCEPTOR,
			useFactory: () => new IndexNowInterceptor(),
		},
		FirstRunBootstrapService,
		// Platform operator (Dev Console / platform-admin sign-in):
		// ensured from PLATFORM_ADMIN_* on every start, no-op without.
		PlatformOperatorBootstrapService,
		// After first-run: the real organisation must exist before
		// the public demo org is ensured (see demo bootstrap docs).
		DemoAdminBootstrapService,
		// After demo: claim the public "mercms" site key for the
		// single real org so customer submissions reach its inbox.
		MerPlatformBootstrapService,
	],
})
export class AppModule {}
