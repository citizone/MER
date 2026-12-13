import assert from "node:assert/strict"
import test from "node:test"
import {
    AdvancedWarehouseModule,
    AiCopilotModule,
    ArchitectureOperationsModule,
    AssetsMaintenanceModule,
    AuditActivityModule,
    AutomationApiModule,
    B2bSalesModule,
    BiBudgetingModule,
    CatalogModule,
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
    MerPlatformModule,
    MultiCompanyModule,
    NotificationsModule,
    OmnichannelModule,
    BankQrPaymentsModule,
    PaymentGatewaysModule,
    PerformanceModule,
    WalletPaymentsModule,
    PlatformAdminModule,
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
    ProductPimModule,
    ProductSeoModule,
    ProjectsTasksModule,
    PublicSeoController,
    PurchasingModule,
    ReleaseProgressModule,
    ReportingAlertsModule,
    ServicesBookingModule,
    SocialLiveCommerceModule,
    StrategyOkrModule,
    SupplierPortalModule,
    SupportWarrantyModule,
    UserAccountsModule,
} from "../../packages/backend-modules/src/public"
import * as systemGroup from "../../packages/backend-modules/src/groups/system"
import * as ecommerceGroup from "../../packages/backend-modules/src/groups/ecommerce"
import * as supplyGroup from "../../packages/backend-modules/src/groups/supply"
import * as financeGroup from "../../packages/backend-modules/src/groups/finance"
import * as salesGroup from "../../packages/backend-modules/src/groups/sales"
import * as peopleGroup from "../../packages/backend-modules/src/groups/people"
import * as operationsGroup from "../../packages/backend-modules/src/groups/operations"
import * as industryGroup from "../../packages/backend-modules/src/groups/industry"
import {
    GROUP_FOLDERS,
    MODULE_CATALOG,
    listModulesByFolder,
} from "../../packages/backend-modules/src/module-catalog"

/**
 * ARCH-18 group taxonomy: modules live in group folders, the catalog's
 * folder field matches GROUP_FOLDERS, and each group barrel exports the
 * module classes of its group. The package root keeps re-exporting the
 * same names so existing consumers (apps/api) are untouched.
 */
test("group folders match the catalog classification", () => {
    for (const entry of MODULE_CATALOG) {
        assert.equal(entry.folder, GROUP_FOLDERS[entry.slug], entry.slug)
    }
    assert.deepEqual(
        listModulesByFolder("system")
            .map((entry) => entry.slug)
            .sort(),
        [
            "ai-copilot",
            "architecture-operations",
            "audit-activity",
            "automation-api",
            "classifieds",
            "content-cms",
            "customization-engine",
            "extension-sdk",
            "growth-ai",
            "headless-api",
            "industry-packs",
            "media-publishing",
            "mer-platform",
            "multi-company",
            "notifications",
            "platform-admin",
            "platform-core",
            "platform-seo",
            "real-estate",
            "site-builder",
            "site-operations",
            "user-accounts",
            "website-packs",
        ],
    )
    assert.deepEqual(
        listModulesByFolder("people")
            .map((entry) => entry.slug)
            .sort(),
        ["hrm-payroll", "performance"],
    )
    assert.deepEqual(
        listModulesByFolder("operations")
            .map((entry) => entry.slug)
            .sort(),
        [
            "bi-budgeting",
            "documents-approvals",
            "executive-workspace",
            "projects-tasks",
            "release-progress",
            "reporting-alerts",
            "strategy-okr",
            "support-warranty",
        ],
    )
    assert.deepEqual(
        listModulesByFolder("ecommerce")
            .map((entry) => entry.slug)
            .sort(),
        ["catalog", "omnichannel", "product-pim", "product-seo"],
    )
    assert.deepEqual(
        listModulesByFolder("supply")
            .map((entry) => entry.slug)
            .sort(),
        [
            "advanced-warehouse",
            "catalog-inventory",
            "logistics-fulfilment",
            "purchasing",
            "supplier-portal",
        ],
    )
    assert.deepEqual(
        listModulesByFolder("finance")
            .map((entry) => entry.slug)
            .sort(),
        [
                "accounting",
                "bank-qr-payments",
                "finance-receivables",
                "integrations-invoicing",
                "payment-gateways",
                "wallet-payments",
            ],
    )
    assert.deepEqual(
        listModulesByFolder("sales")
            .map((entry) => entry.slug)
            .sort(),
        [
            "b2b-sales",
            "customer-crm",
            "customer-self-service",
            "marketing-automation",
            "pos-sales",
            "social-live-commerce",
            "trade-in",
        ],
    )
    assert.deepEqual(
        listModulesByFolder("industry")
            .map((entry) => entry.slug)
            .sort(),
        [
            "assets-maintenance",
            "delivery-cod",
            "fnb-kitchen",
            "manufacturing-quality",
            "services-booking",
        ],
    )
})

test("group barrels export the module classes of their group", () => {
    assert.equal(
        systemGroup.ArchitectureOperationsModule,
        ArchitectureOperationsModule,
    )
    assert.equal(systemGroup.AuditActivityModule, AuditActivityModule)
    assert.equal(systemGroup.UserAccountsModule, UserAccountsModule)
    assert.equal(ecommerceGroup.CatalogModule, CatalogModule)
    assert.equal(ecommerceGroup.ProductSeoModule, ProductSeoModule)
    assert.equal(ecommerceGroup.PublicSeoController, PublicSeoController)
    // Batch-2 modules are exported by their own group barrels.
    assert.equal(supplyGroup.PurchasingModule, PurchasingModule)
    assert.equal(supplyGroup.AdvancedWarehouseModule, AdvancedWarehouseModule)
    assert.equal(
        supplyGroup.LogisticsFulfilmentModule,
        LogisticsFulfilmentModule,
    )
    assert.equal(
        financeGroup.FinanceReceivablesModule,
        FinanceReceivablesModule,
    )
    assert.equal(ecommerceGroup.OmnichannelModule, OmnichannelModule)
    assert.equal(salesGroup.B2bSalesModule, B2bSalesModule)
    // Batch-3 modules are exported by their own group barrels.
    assert.equal(systemGroup.MultiCompanyModule, MultiCompanyModule)
    assert.equal(systemGroup.NotificationsModule, NotificationsModule)
    assert.equal(systemGroup.MerPlatformModule, MerPlatformModule)
    assert.equal(peopleGroup.HrmPayrollModule, HrmPayrollModule)
    assert.equal(peopleGroup.PerformanceModule, PerformanceModule)
    assert.equal(operationsGroup.ProjectsTasksModule, ProjectsTasksModule)
    assert.equal(
        operationsGroup.DocumentsApprovalsModule,
        DocumentsApprovalsModule,
    )
    // Batch-4 modules are exported by the industry group barrel.
    assert.equal(industryGroup.ServicesBookingModule, ServicesBookingModule)
    assert.equal(industryGroup.FnbKitchenModule, FnbKitchenModule)
    assert.equal(
        industryGroup.ManufacturingQualityModule,
        ManufacturingQualityModule,
    )
    assert.equal(industryGroup.AssetsMaintenanceModule, AssetsMaintenanceModule)
    assert.equal(industryGroup.DeliveryCodModule, DeliveryCodModule)
    // Batch-4b modules are exported by their own group barrels.
    assert.equal(
        salesGroup.MarketingAutomationModule,
        MarketingAutomationModule,
    )
    assert.equal(operationsGroup.SupportWarrantyModule, SupportWarrantyModule)
    // Phase-2 Batch 7: reporting-alerts and bi-budgeting are exported
    // by the operations barrel.
    assert.equal(operationsGroup.ReportingAlertsModule, ReportingAlertsModule)
    assert.equal(operationsGroup.BiBudgetingModule, BiBudgetingModule)
    // Phase-2 Batch 8: strategy-okr, executive-workspace and
    // release-progress are exported by the operations barrel.
    assert.equal(operationsGroup.StrategyOkrModule, StrategyOkrModule)
    assert.equal(
        operationsGroup.ExecutiveWorkspaceModule,
        ExecutiveWorkspaceModule,
    )
    assert.equal(operationsGroup.ReleaseProgressModule, ReleaseProgressModule)
    // Phase-2 Batch 3: social-live-commerce is exported by the sales barrel.
    assert.equal(
        salesGroup.SocialLiveCommerceModule,
        SocialLiveCommerceModule,
    )
    // Phase-2 Batch 4: ai-copilot is exported by the system barrel.
    assert.equal(systemGroup.AiCopilotModule, AiCopilotModule)
    // Phase-2 Batch 12: platform-admin is exported by the system barrel.
    assert.equal(systemGroup.PlatformAdminModule, PlatformAdminModule)
    assert.equal(systemGroup.PlatformCoreModule, PlatformCoreModule)
    assert.equal(systemGroup.SiteBuilderModule, SiteBuilderModule)
    assert.equal(systemGroup.ContentCmsModule, ContentCmsModule)
    assert.equal(systemGroup.HeadlessApiModule, HeadlessApiModule)
    assert.equal(systemGroup.WebsitePacksModule, WebsitePacksModule)
    assert.equal(systemGroup.CustomizationEngineModule, CustomizationEngineModule)
    assert.equal(systemGroup.SiteOperationsModule, SiteOperationsModule)
    assert.equal(systemGroup.MediaPublishingModule, MediaPublishingModule)
    assert.equal(systemGroup.RealEstateModule, RealEstateModule)
    assert.equal(systemGroup.ClassifiedsModule, ClassifiedsModule)
    assert.equal(systemGroup.ExtensionSdkModule, ExtensionSdkModule)
    // Phase-2 Batch 13: platform-seo is exported by the system barrel.
    assert.equal(systemGroup.PlatformSeoModule, PlatformSeoModule)
    // Phase-2 Batch 16: growth-ai is exported by the system barrel.
    assert.equal(systemGroup.GrowthAiModule, GrowthAiModule)
    // Phase-2 Batch 6: customer-self-service is exported by the sales barrel.
    assert.equal(
        salesGroup.CustomerSelfServiceModule,
        CustomerSelfServiceModule,
    )
    // Phase-2 Batch 5: supplier-portal is exported by the supply barrel.
    assert.equal(supplyGroup.SupplierPortalModule, SupplierPortalModule)
    assert.equal(
        financeGroup.IntegrationsInvoicingModule,
        IntegrationsInvoicingModule,
    )
    assert.equal(financeGroup.PaymentGatewaysModule, PaymentGatewaysModule)
    assert.equal(financeGroup.WalletPaymentsModule, WalletPaymentsModule)
    assert.equal(financeGroup.BankQrPaymentsModule, BankQrPaymentsModule)
    assert.equal(ecommerceGroup.ProductPimModule, ProductPimModule)
    assert.equal(systemGroup.IndustryPacksModule, IndustryPacksModule)
    assert.equal(systemGroup.AutomationApiModule, AutomationApiModule)
    // A barrel never leaks the other group's modules.
    assert.equal(
        (systemGroup as Record<string, unknown>).CatalogModule,
        undefined,
    )
    assert.equal(
        (ecommerceGroup as Record<string, unknown>).UserAccountsModule,
        undefined,
    )
    assert.equal(
        (supplyGroup as Record<string, unknown>).B2bSalesModule,
        undefined,
    )
    assert.equal(
        (salesGroup as Record<string, unknown>).PurchasingModule,
        undefined,
    )
    assert.equal(
        (peopleGroup as Record<string, unknown>).MultiCompanyModule,
        undefined,
    )
    assert.equal(
        (operationsGroup as Record<string, unknown>).HrmPayrollModule,
        undefined,
    )
    assert.equal(
        (industryGroup as Record<string, unknown>).PosSalesModule,
        undefined,
    )
})

interface RouteEntry {
    method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
    path: string
    permission: string
    since:
        | "existing"
        | "ARCH-18"
        | "batch-2"
        | "batch-3"
        | "ARCH-22"
        | "batch-4"
        | "batch-4b"
        | "gap-1"
        | "phase-2"
        | "UP26"
        | "PLAT"
        | "WS-D"
    | "sprint-2"
    | "payments"
    | "NOTIF"
}

const route = (
    method: RouteEntry["method"],
    path: string,
    permission: string,
    since: RouteEntry["since"] = "existing",
): RouteEntry => ({
    method,
    path,
    permission,
    since,
})

/**
 * Route inventory (ARCH-18): the minimum REST surface each module must
 * expose. Paths omit the shared /api/v1 prefix. Every application/domain
 * capability of a module is reachable through one of these routes; the
 * ARCH-18 entries are the ones this restructure added.
 */
export const ROUTE_INVENTORY: Record<string, RouteEntry[]> = {
    catalog: [
        route("GET", "/orgs/:orgId/products", "catalog.product.read"),
        route(
            "GET",
            "/orgs/:orgId/products/:productId",
            "catalog.product.read",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/products",
            "catalog.product.manage",
            "ARCH-18",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/products/:productId",
            "catalog.product.manage",
            "ARCH-18",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/products/:productId",
            "catalog.product.manage",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/products/:productId/variants",
            "catalog.product.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/products/:productId/variants",
            "catalog.product.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/products/:productId/variants/:variantId",
            "catalog.product.read",
            "gap-1",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/products/:productId/variants/:variantId",
            "catalog.product.manage",
            "gap-1",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/products/:productId/variants/:variantId",
            "catalog.product.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/products/search",
            "catalog.product.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/products/facets",
            "catalog.product.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/products/:productId/build-quote",
            "catalog.product.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/products/sku-rules",
            "catalog.product.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/products/sku-rules",
            "catalog.product.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/products/:productId/combo-availability",
            "catalog.product.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/products/:productId/convert-quantity",
            "catalog.product.read",
            "phase-2",
        ),
    ],
    "architecture-operations": [
        route(
            "GET",
            "/orgs/:orgId/traces",
            "architecture-operations.trace.read",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/traces/:correlationId",
            "architecture-operations.trace.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/operations/metrics",
            "architecture-operations.read",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/operations/modules",
            "architecture-operations.read",
            "ARCH-18",
        ),
        route("POST", "/orgs/:orgId/operations/offline-sync/batch", "architecture-operations.manage", "UP26"),
        route("GET", "/orgs/:orgId/operations/offline-sync/operations", "architecture-operations.read", "UP26"),
        route("POST", "/orgs/:orgId/operations/offline-sync/operations/:clientOpId/complete", "architecture-operations.manage", "UP26"),
        route("GET", "/orgs/:orgId/operations/health", "architecture-operations.read", "UP26"),
        route("POST", "/orgs/:orgId/operations/backup-schedules", "architecture-operations.manage", "UP26"),
        route("GET", "/orgs/:orgId/operations/backup-schedules", "architecture-operations.read", "UP26"),
        route("POST", "/orgs/:orgId/operations/backup-schedules/run-due", "architecture-operations.manage", "UP26"),
        route("GET", "/orgs/:orgId/operations/backup-drills", "architecture-operations.read", "UP26"),
        route("POST", "/orgs/:orgId/operations/backup-drills/:drillId/complete", "architecture-operations.manage", "UP26"),
    ],
    "audit-activity": [
        route("GET", "/orgs/:orgId/audit-logs", "audit-activity.read"),
        route(
            "GET",
            "/orgs/:orgId/audit-logs/alerts",
            "audit-activity.read",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/audit-logs/timeline/:userId",
            "audit-activity.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/audit-logs/:eventId",
            "audit-activity.read",
            "ARCH-18",
        ),
        route("GET", "/orgs/:orgId/audit-logs/alerts/feed", "audit-activity.read", "UP26"),
        route("POST", "/orgs/:orgId/audit-logs/trace-package", "audit-activity.read", "UP26"),
        route("POST", "/orgs/:orgId/audit-logs/anomalies/scan", "audit-activity.read", "UP26"),
        route("GET", "/orgs/:orgId/audit-logs/anomalies", "audit-activity.read", "UP26"),
    ],
    "user-accounts": [
        route(
            "GET",
            "/orgs/:orgId/user-accounts",
            "user-accounts.read",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/invite",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/register",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/accept-invite",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/verify-email",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/user-accounts/:accountId",
            "user-accounts.read",
            "ARCH-18",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/user-accounts/:accountId/profile",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/activate",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/suspend",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/close",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/merge",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/change-password",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/assign-role",
            "user-accounts.manage",
        ),
        route(
            "GET",
            "/orgs/:orgId/user-accounts/:accountId/sessions",
            "user-accounts.read",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/sessions",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/user-accounts/:accountId/sessions/:sessionId",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/sessions/revoke-all",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/sessions/:sessionId/trust",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/mfa/enroll",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/mfa/verify",
            "user-accounts.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/mfa/challenge",
            "user-accounts.manage",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/auth/verify-credentials",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/auth/demo-ticket",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/auth/demo-session",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/auth/register",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/auth/forgot-password",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/auth/reset-password",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/user-accounts/roles",
            "user-accounts.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/user-accounts/job-roles",
            "user-accounts.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/job-roles",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/user-accounts/:accountId/job-roles/:jobRole",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/user-accounts/:accountId/role-context",
            "user-accounts.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/user-accounts/:accountId/effective-permissions",
            "user-accounts.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/onboarding/progress",
            "user-accounts.onboarding.read",
            "phase-2",
        ),
        route(
            "PUT",
            "/orgs/:orgId/onboarding/progress/:flowId",
            "user-accounts.onboarding.write",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/onboarding/progress/:flowId",
            "user-accounts.onboarding.write",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/user-accounts/role-templates", "user-accounts.read", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/permissions/simulate", "user-accounts.read", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/auth/otp/request", "user-accounts.manage", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/auth/otp/verify", "user-accounts.manage", "UP26"),
        route("PUT", "/orgs/:orgId/user-accounts/:accountId/data-scope", "user-accounts.manage", "UP26"),
        route("GET", "/orgs/:orgId/user-accounts/:accountId/data-scope", "user-accounts.read", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/:accountId/apply-role-template", "user-accounts.manage", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/:accountId/device-change/request", "user-accounts.manage", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/:accountId/device-change/confirm", "user-accounts.manage", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/:accountId/passkeys/challenge", "user-accounts.manage", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/:accountId/passkeys", "user-accounts.manage", "UP26"),
        route("GET", "/orgs/:orgId/user-accounts/:accountId/passkeys", "user-accounts.read", "UP26"),
        route("GET", "/orgs/:orgId/user-accounts/:accountId/devices", "user-accounts.read", "UP26"),
        route("POST", "/orgs/:orgId/user-accounts/:accountId/devices/revoke", "user-accounts.manage", "UP26"),
    ],
    "product-seo": [
        route(
            "POST",
            "/orgs/:orgId/product-seo/products/:productId/publish",
            "product-seo.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/product-seo/products/:productId/unpublish",
            "product-seo.manage",
        ),
        route(
            "PUT",
            "/orgs/:orgId/product-seo/products/:productId/slug",
            "product-seo.manage",
        ),
        route("GET", "/orgs/:orgId/product-seo/audit", "product-seo.read"),
        route(
            "GET",
            "/orgs/:orgId/product-seo/products",
            "product-seo.read",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/product-seo/categories",
            "product-seo.read",
            "ARCH-18",
        ),
        route(
            "GET",
            "/orgs/:orgId/product-seo/tags",
            "product-seo.read",
            "ARCH-18",
        ),
        route(
            "POST",
            "/orgs/:orgId/product-seo/storefronts",
            "product-seo.manage",
            "ARCH-22",
        ),
        route(
            "GET",
            "/orgs/:orgId/product-seo/storefronts/:slug",
            "product-seo.read",
            "ARCH-22",
        ),
        route(
            "GET",
            "/orgs/:orgId/product-seo/categories/:categoryId/sitelink-fitness",
            "product-seo.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/product-seo/brands",
            "product-seo.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/product-seo/brands",
            "product-seo.read",
            "phase-2",
        ),
        route(
            "PUT",
            "/orgs/:orgId/product-seo/trade-in/config",
            "product-seo.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/product-seo/trade-in/config",
            "product-seo.read",
            "phase-2",
        ),
        route("GET", "/public/:storefront/products/:slug", "public"),
        route("GET", "/public/:storefront/categories/:slug", "public"),
        route("GET", "/public/:storefront/tags/:slug", "public"),
        route("GET", "/public/:storefront/brands/:slug", "public"),
        route("GET", "/public/:storefront/trade-in", "public"),
        route("GET", "/public/:storefront/sitemap.xml", "public"),
        route("GET", "/public/:storefront/sitemaps/:fileName", "public"),
        route("GET", "/public/:storefront/robots.txt", "public"),
        route("GET", "/public/:storefront/feeds/google-merchant.xml", "public"),
        route("POST", "/orgs/:orgId/product-seo/bulk-metadata", "product-seo.manage", "UP26"),
        route("POST", "/orgs/:orgId/product-seo/traffic-alerts", "product-seo.manage", "UP26"),
        route("POST", "/orgs/:orgId/product-seo/feed-auto-fix", "product-seo.manage", "UP26"),
    ],
    "catalog-inventory": [
        route(
            "POST",
            "/orgs/:orgId/inventory/warehouses",
            "catalog-inventory.manage",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/warehouses",
            "catalog-inventory.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/warehouses/:warehouseId",
            "catalog-inventory.read",
            "ARCH-22",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/inventory/warehouses/:warehouseId",
            "catalog-inventory.manage",
            "WS-D",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/inventory/warehouses/:warehouseId",
            "catalog-inventory.manage",
            "WS-D",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/balances",
            "catalog-inventory.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/movements",
            "catalog-inventory.read",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/receipts",
            "catalog-inventory.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/issues",
            "catalog-inventory.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/adjustments",
            "catalog-inventory.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/transfers",
            "catalog-inventory.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/reservations",
            "catalog-inventory.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/reservations/release",
            "catalog-inventory.manage",
        ),
        route(
            "PUT",
            "/orgs/:orgId/inventory/thresholds",
            "catalog-inventory.manage",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/balances/by-condition",
            "catalog-inventory.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/lots",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/lots",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/expiry-thresholds",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/expiry-thresholds",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/inventory/expiry-thresholds/:categoryId",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/expiry-report",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/fefo-suggestion",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/expiry-scan",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/label-templates",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/label-templates",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/label-templates/:templateId",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/inventory/label-templates/:templateId",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/inventory/label-templates/:templateId",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/label-print-jobs",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/label-print-jobs",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/label-print-jobs/:jobId",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/inventory/label-print-jobs/:jobId/mark-printed",
            "catalog-inventory.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/barcodes/:code",
            "catalog-inventory.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/inventory/balances/in-unit",
            "catalog-inventory.read",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/inventory/replenishment-suggestions", "catalog-inventory.read", "UP26"),
        route("PATCH", "/orgs/:orgId/customers/:customerId/consent", "customer-crm.manage", "UP26"),
        route("GET", "/orgs/:orgId/customers/at-risk", "customer-crm.read", "UP26"),
    ],
    "customer-crm": [
        route("POST", "/orgs/:orgId/customers", "customer-crm.manage"),
        route("GET", "/orgs/:orgId/customers", "customer-crm.read"),
        route("POST", "/orgs/:orgId/customers/segments", "customer-crm.manage"),
        route("GET", "/orgs/:orgId/customers/segments", "customer-crm.read"),
        route("POST", "/orgs/:orgId/customers/merge", "customer-crm.manage"),
        route("GET", "/orgs/:orgId/customers/:customerId", "customer-crm.read"),
        route("DELETE", "/orgs/:orgId/customers/:customerId", "customer-crm.manage", "WS-D"),
        route(
            "PATCH",
            "/orgs/:orgId/customers/:customerId",
            "customer-crm.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/segments",
            "customer-crm.manage",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/purchases",
            "customer-crm.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/benefits",
            "customer-crm.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/benefits/birthday-voucher",
            "customer-crm.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/points",
            "customer-crm.read",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/points/transactions",
            "customer-crm.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/points/spend",
            "customer-crm.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/points/adjust",
            "customer-crm.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/points/expire",
            "customer-crm.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/clv",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/winback-campaigns",
            "customer-crm.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/winback-campaigns",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/winback-campaigns/:campaignId/run",
            "customer-crm.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/winback-campaigns/:campaignId/outreaches",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/chains",
            "customer-crm.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/chains/:chainId",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/chains/:chainId/settlement",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/chains/:chainId/transfers",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/chain-points",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/chain-points/transfer",
            "customer-crm.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/chain-points/spend",
            "customer-crm.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/chain-vouchers",
            "customer-crm.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/customers/:customerId/voucher-wallet",
            "customer-crm.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/customers/:customerId/voucher-wallet/:voucherId/redeem",
            "customer-crm.manage",
            "phase-2",
        ),
    ],
    "customer-self-service": [
        route("POST", "/orgs/:orgId/self-service/accounts", "self-service.manage", "phase-2"),
        route("GET", "/orgs/:orgId/self-service/accounts", "self-service.read", "phase-2"),
        route(
            "POST",
            "/orgs/:orgId/self-service/accounts/:accountId/deactivate",
            "self-service.manage",
            "phase-2",
        ),
        route(
            "PUT",
            "/orgs/:orgId/self-service/notification-preferences",
            "self-service.act",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/self-service/orders", "self-service.read", "phase-2"),
        route(
            "GET",
            "/orgs/:orgId/self-service/orders/:source/:orderId",
            "self-service.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/self-service/orders/:source/:orderId/tracking",
            "self-service.read",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/self-service/returns", "self-service.act", "phase-2"),
        route("GET", "/orgs/:orgId/self-service/returns", "self-service.read", "phase-2"),
        route("GET", "/orgs/:orgId/self-service/loyalty", "self-service.read", "phase-2"),
        route("GET", "/orgs/:orgId/self-service/warranty", "self-service.read", "phase-2"),
        route("POST", "/orgs/:orgId/self-service/bookings", "self-service.act", "phase-2"),
        route("GET", "/orgs/:orgId/self-service/bookings", "self-service.read", "phase-2"),
        route("GET", "/orgs/:orgId/self-service/portal-summary", "self-service.read", "UP26"),
        route("POST", "/orgs/:orgId/self-service/orders/:source/:orderId/reorder", "self-service.act", "UP26"),
        route("GET", "/orgs/:orgId/self-service/reorders", "self-service.read", "UP26"),
        route("POST", "/orgs/:orgId/self-service/reorders/:reorderId/confirm", "self-service.act", "UP26"),
        route("GET", "/orgs/:orgId/self-service/wallet", "self-service.read", "UP26"),
        route("POST", "/orgs/:orgId/self-service/wallet/balances", "self-service.manage", "UP26"),
        route("POST", "/orgs/:orgId/self-service/wallet/balances/:balanceId/use", "self-service.act", "UP26"),
    ],
    "reporting-alerts": [
        route("POST", "/orgs/:orgId/reporting/definitions", "reporting.manage", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/definitions", "reporting.read", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/definitions/:definitionId", "reporting.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/reporting/definitions/:definitionId", "reporting.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/reporting/definitions/:definitionId", "reporting.manage", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/reports/:definitionId/run", "reporting.run", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/runs", "reporting.read", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/runs/:runId", "reporting.read", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/metrics", "reporting.read", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/metrics/time-series", "reporting.read", "sprint-2"),
        route("POST", "/orgs/:orgId/reporting/schedules", "reporting.manage", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/schedules", "reporting.read", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/schedules/run-due", "reporting.run", "phase-2"),
        route("PATCH", "/orgs/:orgId/reporting/schedules/:scheduleId", "reporting.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/reporting/schedules/:scheduleId", "reporting.manage", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/alert-rules", "reporting.manage", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/alert-rules", "reporting.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/reporting/alert-rules/:ruleId", "reporting.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/reporting/alert-rules/:ruleId", "reporting.manage", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/alerts/evaluate", "reporting.run", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/alerts/instances", "reporting.read", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/alerts/instances/:instanceId/acknowledge", "reporting.act", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/alerts/instances/:instanceId/escalate", "reporting.act", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/alerts/instances/:instanceId/resolve", "reporting.act", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/purchase-suggestions", "reporting.read", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/purchase-suggestions/:suggestionId/feedback", "reporting.act", "phase-2"),
        route("GET", "/orgs/:orgId/reporting/suggestion-quality", "reporting.read", "phase-2"),
        route("POST", "/orgs/:orgId/reporting/digests/run", "reporting.act", "UP26"),
        route("GET", "/orgs/:orgId/reporting/digests", "reporting.read", "UP26"),
        route("POST", "/orgs/:orgId/reporting/alerts/instances/:instanceId/assign", "reporting.act", "UP26"),
        route("GET", "/orgs/:orgId/reporting/alert-tasks", "reporting.read", "UP26"),
        route("POST", "/orgs/:orgId/reporting/alert-tasks/:taskId/complete", "reporting.act", "UP26"),
        route("GET", "/orgs/:orgId/reporting/revenue/root-cause", "reporting.read", "UP26"),
    ],
    "bi-budgeting": [
        route("POST", "/orgs/:orgId/bi/budgets", "bi.manage", "phase-2"),
        route("GET", "/orgs/:orgId/bi/budgets", "bi.read", "phase-2"),
        route("GET", "/orgs/:orgId/bi/budgets/:budgetId", "bi.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/bi/budgets/:budgetId", "bi.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/bi/budgets/:budgetId", "bi.manage", "phase-2"),
        route("POST", "/orgs/:orgId/bi/budgets/:budgetId/lines", "bi.manage", "phase-2"),
        route("GET", "/orgs/:orgId/bi/budgets/:budgetId/variance", "bi.read", "phase-2"),
        route("POST", "/orgs/:orgId/bi/scenarios", "bi.manage", "phase-2"),
        route("GET", "/orgs/:orgId/bi/scenarios", "bi.read", "phase-2"),
        route("GET", "/orgs/:orgId/bi/scenarios/:scenarioId", "bi.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/bi/scenarios/:scenarioId", "bi.manage", "sprint-2"),
        route("DELETE", "/orgs/:orgId/bi/scenarios/:scenarioId", "bi.manage", "phase-2"),
        route("POST", "/orgs/:orgId/bi/scenarios/:scenarioId/project", "bi.run", "phase-2"),
        route("POST", "/orgs/:orgId/bi/kpis", "bi.manage", "phase-2"),
        route("GET", "/orgs/:orgId/bi/kpis", "bi.read", "phase-2"),
        route("GET", "/orgs/:orgId/bi/kpis/:key/value", "bi.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/bi/kpis/:key", "bi.manage", "sprint-2"),
        route("DELETE", "/orgs/:orgId/bi/kpis/:key", "bi.manage", "phase-2"),
        route("POST", "/orgs/:orgId/bi/widgets", "bi.manage", "phase-2"),
        route("GET", "/orgs/:orgId/bi/widgets", "bi.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/bi/widgets/:widgetId", "bi.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/bi/widgets/:widgetId", "bi.manage", "phase-2"),
        route("POST", "/orgs/:orgId/bi/forecasts/three-scenarios", "bi.run", "UP26"),
        route("GET", "/orgs/:orgId/bi/budgets/:budgetId/org-unit-variance", "bi.read", "UP26"),
        route("GET", "/orgs/:orgId/bi/kpis/:key/confidence", "bi.read", "UP26"),
    ],
    "pos-sales": [
        route("POST", "/orgs/:orgId/pos/shifts", "pos-sales.manage"),
        route("GET", "/orgs/:orgId/pos/shifts", "pos-sales.read"),
        route(
            "GET",
            "/orgs/:orgId/pos/shifts/:shiftId",
            "pos-sales.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/shifts/:shiftId/close",
            "pos-sales.manage",
        ),
        route("POST", "/orgs/:orgId/pos/orders", "pos-sales.manage"),
        route("GET", "/orgs/:orgId/pos/orders", "pos-sales.read"),
        route("GET", "/orgs/:orgId/pos/orders/:orderId", "pos-sales.read"),
        route(
            "GET",
            "/orgs/:orgId/pos/orders/:orderId/receipt",
            "pos-sales.read",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/orders/:orderId/returns",
            "pos-sales.manage",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/orders/:orderId/returns",
            "pos-sales.read",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/orders/:orderId/exchanges",
            "pos-sales.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/orders/:orderId/exchanges",
            "pos-sales.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/buy-backs",
            "pos-sales.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/buy-backs",
            "pos-sales.read",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/orders/:orderId/display-state",
            "pos-sales.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/products/:productId/upsell-suggestions",
            "pos-sales.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/build-orders",
            "pos-sales.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/build-orders",
            "pos-sales.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/build-orders/:buildOrderId",
            "pos-sales.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/build-orders/:buildOrderId/complete",
            "pos-sales.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pos/build-orders/:buildOrderId/cancel",
            "pos-sales.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pos/products/:productId/combo-availability",
            "pos-sales.read",
            "phase-2",
        ),
    ],
    accounting: [
        route("GET", "/orgs/:orgId/accounting/accounts", "accounting.read"),
        route("POST", "/orgs/:orgId/accounting/accounts", "accounting.manage"),
        route(
            "GET",
            "/orgs/:orgId/accounting/accounts/:accountCode",
            "accounting.read",
            "ARCH-22",
        ),
        route(
            "GET",
            "/orgs/:orgId/accounting/journal-entries",
            "accounting.read",
        ),
        route(
            "POST",
            "/orgs/:orgId/accounting/journal-entries",
            "accounting.manage",
        ),
        route(
            "GET",
            "/orgs/:orgId/accounting/journal-entries/:entryId",
            "accounting.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/accounting/ledger/:accountCode",
            "accounting.read",
        ),
        route(
            "GET",
            "/orgs/:orgId/accounting/trial-balance",
            "accounting.read",
        ),
        route(
            "POST",
            "/orgs/:orgId/accounting/periods/:period/lock",
            "accounting.manage",
        ),
        route(
            "POST",
            "/orgs/:orgId/accounting/input-invoices/validate",
            "accounting.manage",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/accounting/health-check", "accounting.read", "UP26"),
    ],
    purchasing: [
        route(
            "POST",
            "/orgs/:orgId/purchasing/suppliers",
            "purchasing.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/suppliers",
            "purchasing.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/suppliers/:supplierId",
            "purchasing.read",
            "batch-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/purchasing/suppliers/:supplierId",
            "purchasing.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/purchasing/orders",
            "purchasing.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/orders",
            "purchasing.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/orders/:orderId",
            "purchasing.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/purchasing/orders/:orderId/approve",
            "purchasing.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/purchasing/orders/:orderId/cancel",
            "purchasing.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/purchasing/orders/:orderId/receipts",
            "purchasing.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/receipts",
            "purchasing.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/receipts/:receiptId",
            "purchasing.read",
            "ARCH-22",
        ),
        route(
            "GET",
            "/orgs/:orgId/purchasing/draft-receipts",
            "purchasing.read",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/purchasing/suggestions", "purchasing.read", "UP26"),
        route("POST", "/orgs/:orgId/purchasing/suggestions", "purchasing.read", "UP26"),
        route("POST", "/orgs/:orgId/purchasing/quotes", "purchasing.manage", "UP26"),
        route("GET", "/orgs/:orgId/purchasing/quotes", "purchasing.read", "UP26"),
        route("GET", "/orgs/:orgId/purchasing/quotes/compare", "purchasing.read", "UP26"),
        route("GET", "/orgs/:orgId/purchasing/price-alerts", "purchasing.read", "UP26"),
        route("POST", "/orgs/:orgId/purchasing/invoices", "purchasing.manage", "UP26"),
        route("GET", "/orgs/:orgId/purchasing/invoices", "purchasing.read", "UP26"),
        route("GET", "/orgs/:orgId/purchasing/invoices/:invoiceId", "purchasing.read", "UP26"),
        route("POST", "/orgs/:orgId/purchasing/invoices/:invoiceId/match", "purchasing.manage", "UP26"),
        route("DELETE", "/orgs/:orgId/purchasing/suppliers/:supplierId", "purchasing.manage", "WS-D"),
        route("PATCH", "/orgs/:orgId/purchasing/orders/:orderId", "purchasing.manage", "WS-D"),
        route("DELETE", "/orgs/:orgId/purchasing/orders/:orderId", "purchasing.manage", "WS-D"),
    ],
    "supplier-portal": [
        route("POST", "/orgs/:orgId/supplier-portal/accounts", "supplier.manage", "phase-2"),
        route("GET", "/orgs/:orgId/supplier-portal/accounts", "supplier.read", "phase-2"),
        route(
            "POST",
            "/orgs/:orgId/supplier-portal/accounts/:accountId/deactivate",
            "supplier.manage",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/supplier-portal/purchase-orders", "supplier.read", "phase-2"),
        route(
            "POST",
            "/orgs/:orgId/supplier-portal/purchase-orders/:orderId/confirm",
            "supplier.act",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/supplier-portal/asn", "supplier.act", "phase-2"),
        route("GET", "/orgs/:orgId/supplier-portal/asn", "supplier.read", "phase-2"),
        route("GET", "/orgs/:orgId/supplier-portal/confirmations", "supplier.read", "phase-2"),
        route("POST", "/orgs/:orgId/supplier-portal/documents", "supplier.act", "phase-2"),
        route("GET", "/orgs/:orgId/supplier-portal/documents", "supplier.read", "phase-2"),
        route(
            "PATCH",
            "/orgs/:orgId/supplier-portal/documents/:documentId/status",
            "supplier.manage",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/supplier-portal/payables", "supplier.read", "phase-2"),
        route("GET", "/orgs/:orgId/supplier-portal/notifications", "supplier.read", "phase-2"),
        route("GET", "/orgs/:orgId/supplier-portal/payment-schedule", "supplier.read", "UP26"),
        route("GET", "/orgs/:orgId/supplier-portal/scorecard", "supplier.read", "UP26"),
    ],
    "advanced-warehouse": [
        route(
            "POST",
            "/orgs/:orgId/warehouse/zones",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/zones",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/zones/:zoneId",
            "advanced-warehouse.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/bins",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/bins",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/bins/:binId",
            "advanced-warehouse.read",
            "ARCH-22",
        ),
        route(
            "PUT",
            "/orgs/:orgId/warehouse/assignments",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/assignments",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/putaway-suggestions",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/pick-tasks",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/pick-tasks",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/pick-tasks/:taskId",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/pick-tasks/:taskId/confirm",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/pick-tasks/:taskId/cancel",
            "advanced-warehouse.manage",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/count-sessions",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/count-sessions",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/warehouse/count-sessions/:sessionId",
            "advanced-warehouse.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/count-sessions/:sessionId/counts",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/warehouse/count-sessions/:sessionId/close",
            "advanced-warehouse.manage",
            "batch-2",
        ),
        route("POST", "/orgs/:orgId/warehouse/pick-waves", "advanced-warehouse.manage", "UP26"),
        route("POST", "/orgs/:orgId/warehouse/pick-waves/:waveId/scan", "advanced-warehouse.manage", "UP26"),
        route("GET", "/orgs/:orgId/warehouse/fefo-promotions", "advanced-warehouse.read", "UP26"),
        route("POST", "/orgs/:orgId/warehouse/cycle-counts/by-location", "advanced-warehouse.manage", "UP26"),
        route("PATCH", "/orgs/:orgId/warehouse/zones/:zoneId", "advanced-warehouse.manage", "WS-D"),
        route("DELETE", "/orgs/:orgId/warehouse/zones/:zoneId", "advanced-warehouse.manage", "WS-D"),
        route("PATCH", "/orgs/:orgId/warehouse/bins/:binId", "advanced-warehouse.manage", "WS-D"),
        route("DELETE", "/orgs/:orgId/warehouse/bins/:binId", "advanced-warehouse.manage", "WS-D"),
    ],
    "finance-receivables": [
        route(
            "GET",
            "/orgs/:orgId/finance/receivables",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/receivables",
            "finance-receivables.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/payables",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/payables",
            "finance-receivables.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/documents/:documentId",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/payments",
            "finance-receivables.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/payments",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/payments/:paymentId",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/aging",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/bank-reconciliation/lines",
            "finance-receivables.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/bank-reconciliation/lines",
            "finance-receivables.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/bank-reconciliation/lines/:lineId",
            "finance-receivables.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/bank-reconciliation/auto-match",
            "finance-receivables.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/bank-reconciliation/lines/:lineId/match",
            "finance-receivables.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/installments/generate-due",
            "finance-receivables.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/installments/sync-statuses",
            "finance-receivables.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/installments",
            "finance-receivables.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/installments",
            "finance-receivables.read",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/installments/:contractId",
            "finance-receivables.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/installments/:contractId/approve",
            "finance-receivables.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/installments/:contractId/reject",
            "finance-receivables.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/installments/:contractId/cancel",
            "finance-receivables.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/debt-reminders/rules",
            "finance-receivables.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/debt-reminders/run",
            "finance-receivables.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/debt-reminders/log",
            "finance-receivables.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/agency-partners",
            "finance-receivables.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/agency-partners",
            "finance-receivables.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/agency-partners/:partnerId",
            "finance-receivables.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/finance/agency-partners/:partnerId",
            "finance-receivables.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/agency-collections",
            "finance-receivables.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/agency-collections",
            "finance-receivables.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/finance/agency-settlements",
            "finance-receivables.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/finance/agency-settlements",
            "finance-receivables.read",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/finance/cashflow-forecast", "finance-receivables.read", "UP26"),
        route("POST", "/orgs/:orgId/omnichannel/fee-statements/import", "omnichannel.manage", "UP26"),
        route("GET", "/orgs/:orgId/omnichannel/fee-statements", "omnichannel.read", "UP26"),
        route("GET", "/orgs/:orgId/omnichannel/fee-statements/report", "omnichannel.read", "UP26"),
    ],
    omnichannel: [
        route(
            "POST",
            "/orgs/:orgId/omnichannel/channels",
            "omnichannel.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/channels",
            "omnichannel.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/channels/:channelId",
            "omnichannel.read",
            "batch-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/omnichannel/channels/:channelId",
            "omnichannel.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/channels/:channelId/availability",
            "omnichannel.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/orders/import",
            "omnichannel.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/orders",
            "omnichannel.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/orders/:orderId",
            "omnichannel.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/pre-orders",
            "omnichannel.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/pre-orders",
            "omnichannel.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/pre-orders/expire-overdue",
            "omnichannel.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/pre-orders/:preOrderId",
            "omnichannel.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/pre-orders/:preOrderId/reserve",
            "omnichannel.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/pre-orders/:preOrderId/cancel",
            "omnichannel.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/pre-orders/:preOrderId/pickup",
            "omnichannel.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/channels/:channelId/prices",
            "omnichannel.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/channels/:channelId/prices",
            "omnichannel.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/price-sync/policy",
            "omnichannel.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/price-sync/policy",
            "omnichannel.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/omnichannel/price-sync/run",
            "omnichannel.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/price-sync/drift",
            "omnichannel.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/omnichannel/price-sync/change-log",
            "omnichannel.read",
            "phase-2",
        ),
    ],
    "b2b-sales": [
        route(
            "POST",
            "/orgs/:orgId/b2b/price-list",
            "b2b-sales.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/b2b/price-list",
            "b2b-sales.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/b2b/quotations",
            "b2b-sales.manage",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/b2b/quotations",
            "b2b-sales.read",
            "batch-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/b2b/quotations/:quotationId",
            "b2b-sales.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/b2b/quotations/:quotationId/send",
            "b2b-sales.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/b2b/quotations/:quotationId/accept",
            "b2b-sales.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/b2b/quotations/:quotationId/orders",
            "b2b-sales.manage",
            "batch-2",
        ),
        route("GET", "/orgs/:orgId/b2b/orders", "b2b-sales.read", "batch-2"),
        route(
            "GET",
            "/orgs/:orgId/b2b/orders/:orderId",
            "b2b-sales.read",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/b2b/orders/:orderId/deliver",
            "b2b-sales.manage",
            "batch-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/b2b/orders/:orderId/invoices",
            "b2b-sales.manage",
            "batch-2",
        ),
        route("GET", "/orgs/:orgId/b2b/invoices", "b2b-sales.read", "batch-2"),
        route(
            "GET",
            "/orgs/:orgId/b2b/invoices/:invoiceId",
            "b2b-sales.read",
            "batch-2",
        ),
        route("POST", "/orgs/:orgId/b2b/quotations/:quotationId/customer-decision", "b2b-sales.manage", "UP26"),
        route("POST", "/orgs/:orgId/b2b/quotations/:quotationId/signature-request", "b2b-sales.manage", "UP26"),
        route("POST", "/orgs/:orgId/b2b/customers/:customerId/credit-terms", "b2b-sales.manage", "UP26"),
        route("GET", "/orgs/:orgId/b2b/customers/:customerId/credit", "b2b-sales.read", "UP26"),
        route("GET", "/orgs/:orgId/b2b/dealer/catalog", "b2b-sales.read", "UP26"),
        route("POST", "/orgs/:orgId/b2b/dealer/orders", "b2b-sales.manage", "UP26"),
        route("GET", "/orgs/:orgId/b2b/dealer/orders", "b2b-sales.read", "UP26"),
    ],
    "hrm-payroll": [
        route(
            "POST",
            "/orgs/:orgId/hrm/departments",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/departments",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/departments/:departmentId",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/hrm/departments/:departmentId",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/positions",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/positions",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/positions/:positionId",
            "hrm-payroll.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/employees",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/employees",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/employees/:employeeId",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/hrm/employees/:employeeId",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/contracts",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/contracts",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/contracts/:contractId",
            "hrm-payroll.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/contracts/:contractId/end",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/attendance/check-in",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/attendance/check-out",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/attendance",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/leave-requests",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/leave-requests",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/leave-requests/:leaveId",
            "hrm-payroll.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/leave-requests/:leaveId/decide",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/payroll-runs",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/payroll-runs",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/payroll-runs/:runId",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/payroll-runs/:runId/payslips",
            "hrm-payroll.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/payroll-runs/:runId/post",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/payroll-runs/:runId/pay",
            "hrm-payroll.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/employees/:employeeId/shift-eligibility",
            "hrm-payroll.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/payroll-runs/:runId/include-commissions",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/store-org-config",
            "hrm-payroll.read",
            "phase-2",
        ),
        route(
            "PUT",
            "/orgs/:orgId/hrm/store-org-config",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/job-postings",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/job-postings",
            "hrm-payroll.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/job-postings/:postingId",
            "hrm-payroll.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/hrm/job-postings/:postingId",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/candidates",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/candidates",
            "hrm-payroll.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/hrm/candidates/:candidateId",
            "hrm-payroll.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/candidates/:candidateId/stage",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/hrm/candidates/:candidateId/convert-to-employee",
            "hrm-payroll.manage",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/hrm/attendance/sites", "hrm-payroll.manage", "UP26"),
        route("GET", "/orgs/:orgId/hrm/attendance/sites", "hrm-payroll.read", "UP26"),
        route("GET", "/orgs/:orgId/hrm/attendance/sites/:siteId/qr-token", "hrm-payroll.manage", "UP26"),
        route("POST", "/orgs/:orgId/hrm/attendance/punch", "hrm-payroll.manage", "UP26"),
        route("POST", "/orgs/:orgId/hrm/attendance/face-punches/:punchId/provider-result", "hrm-payroll.manage", "UP26"),
        route("POST", "/orgs/:orgId/hrm/attendance/shift-day", "hrm-payroll.read", "UP26"),
        route("GET", "/orgs/:orgId/hrm/payroll-runs/:runId/payslips/:employeeId/explanation", "hrm-payroll.read", "UP26"),
        route("GET", "/orgs/:orgId/hrm/payroll-runs/:runId/flow", "hrm-payroll.read", "UP26"),
    ],
    performance: [
        route(
            "POST",
            "/orgs/:orgId/performance/cycles",
            "performance.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/cycles",
            "performance.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/cycles/:cycleId",
            "performance.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/cycles/:cycleId/open",
            "performance.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/cycles/:cycleId/close",
            "performance.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/goals",
            "performance.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/goals",
            "performance.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/goals/:goalId",
            "performance.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/reviews",
            "performance.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/reviews",
            "performance.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/reviews/:reviewId",
            "performance.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/reviews/:reviewId/self-assessment",
            "performance.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/reviews/:reviewId/manager-review",
            "performance.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/reviews/:reviewId/complete",
            "performance.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/employees/:employeeId/history",
            "performance.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/performance/commission-rules",
            "performance.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/commission-rules",
            "performance.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/commission-rules/:ruleId",
            "performance.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/performance/commission-rules/:ruleId",
            "performance.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/performance/commission-rules/:ruleId",
            "performance.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/commission-accruals",
            "performance.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/performance/salespeople/:employeeId/sales-kpi",
            "performance.read",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/performance/kpi/employees", "performance.read", "UP26"),
        route("GET", "/orgs/:orgId/performance/kpi/employees/:employeeId", "performance.read", "UP26"),
        route("GET", "/orgs/:orgId/performance/alerts", "performance.read", "UP26"),
        route("POST", "/orgs/:orgId/performance/quick-assessments", "performance.manage", "UP26"),
        route("GET", "/orgs/:orgId/performance/quick-assessments", "performance.read", "UP26"),
        route("POST", "/orgs/:orgId/performance/improvement-plans", "performance.manage", "UP26"),
        route("GET", "/orgs/:orgId/performance/improvement-plans", "performance.read", "UP26"),
        route("GET", "/orgs/:orgId/performance/improvement-plans/:planId", "performance.read", "UP26"),
        route("POST", "/orgs/:orgId/performance/improvement-plans/:planId/check-ins", "performance.manage", "UP26"),
        route("POST", "/orgs/:orgId/performance/improvement-plans/:planId/complete", "performance.manage", "UP26"),
        route("POST", "/orgs/:orgId/performance/improvement-plans/:planId/cancel", "performance.manage", "UP26"),
    ],
    "projects-tasks": [
        route(
            "POST",
            "/orgs/:orgId/projects",
            "projects-tasks.manage",
            "batch-3",
        ),
        route("GET", "/orgs/:orgId/projects", "projects-tasks.read", "batch-3"),
        route(
            "GET",
            "/orgs/:orgId/projects/tasks",
            "projects-tasks.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/projects/tasks/:taskId",
            "projects-tasks.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/projects/tasks/:taskId/status",
            "projects-tasks.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/projects/tasks/:taskId/time-logs",
            "projects-tasks.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/projects/tasks/:taskId/time-logs",
            "projects-tasks.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/projects/:projectId",
            "projects-tasks.read",
            "batch-3",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/projects/:projectId",
            "projects-tasks.manage",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/projects/:projectId/complete",
            "projects-tasks.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/projects/:projectId/report",
            "projects-tasks.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/projects/:projectId/milestones",
            "projects-tasks.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/projects/:projectId/milestones",
            "projects-tasks.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/projects/:projectId/milestones/:milestoneId/complete",
            "projects-tasks.manage",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/projects/:projectId/tasks",
            "projects-tasks.manage",
            "batch-3",
        ),
        route("POST", "/orgs/:orgId/projects/templates", "projects-tasks.manage", "UP26"),
        route("GET", "/orgs/:orgId/projects/templates", "projects-tasks.read", "UP26"),
        route("GET", "/orgs/:orgId/projects/templates/:templateId", "projects-tasks.read", "UP26"),
        route("POST", "/orgs/:orgId/projects/templates/:templateId/instantiate", "projects-tasks.manage", "UP26"),
        route("POST", "/orgs/:orgId/projects/tasks/:taskId/timer/start", "projects-tasks.manage", "UP26"),
        route("POST", "/orgs/:orgId/projects/timers/:timerId/stop", "projects-tasks.manage", "UP26"),
        route("GET", "/orgs/:orgId/projects/timers/active", "projects-tasks.read", "UP26"),
        route("POST", "/orgs/:orgId/projects/:projectId/auto-assign", "projects-tasks.manage", "UP26"),
        route("GET", "/orgs/:orgId/projects/:projectId/forecast", "projects-tasks.read", "UP26"),
        route("GET", "/orgs/:orgId/projects/:projectId/profitability", "projects-tasks.read", "UP26"),
    ],
    "documents-approvals": [
        route(
            "POST",
            "/orgs/:orgId/documents",
            "documents-approvals.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents",
            "documents-approvals.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents/approvals",
            "documents-approvals.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents/approvals/:workflowId",
            "documents-approvals.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/documents/approvals/:workflowId/decide",
            "documents-approvals.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents/:documentId",
            "documents-approvals.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/documents/:documentId/versions",
            "documents-approvals.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents/:documentId/versions",
            "documents-approvals.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents/:documentId/versions/:versionNumber",
            "documents-approvals.read",
            "ARCH-22",
        ),
        route(
            "POST",
            "/orgs/:orgId/documents/:documentId/approvals",
            "documents-approvals.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/documents/:documentId/signatures",
            "documents-approvals.read",
            "batch-3",
        ),
        route("GET", "/orgs/:orgId/documents/approval-inbox", "documents-approvals.read", "UP26"),
        route("POST", "/orgs/:orgId/documents/approvals/:workflowId/decide-one-tap", "documents-approvals.manage", "UP26"),
        route("POST", "/orgs/:orgId/documents/signing-batches", "documents-approvals.manage", "UP26"),
        route("GET", "/orgs/:orgId/documents/signing-batches", "documents-approvals.read", "UP26"),
        route("POST", "/orgs/:orgId/documents/signing-batches/:batchId/provider-result", "documents-approvals.manage", "UP26"),
        route("POST", "/orgs/:orgId/documents/ocr-jobs", "documents-approvals.manage", "UP26"),
        route("GET", "/orgs/:orgId/documents/ocr-jobs", "documents-approvals.read", "UP26"),
        route("POST", "/orgs/:orgId/documents/ocr-jobs/:jobId/provider-result", "documents-approvals.manage", "UP26"),
    ],
    "multi-company": [
        route(
            "POST",
            "/orgs/:orgId/companies",
            "multi-company.manage",
            "batch-3",
        ),
        route("GET", "/orgs/:orgId/companies", "multi-company.read", "batch-3"),
        route(
            "POST",
            "/orgs/:orgId/companies/intercompany-transactions",
            "multi-company.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/companies/intercompany-transactions",
            "multi-company.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/companies/consolidation",
            "multi-company.read",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/companies/:companyId",
            "multi-company.read",
            "batch-3",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/companies/:companyId",
            "multi-company.manage",
            "batch-3",
        ),
        route(
            "GET",
            "/orgs/:orgId/companies/:companyId/subsidiaries",
            "multi-company.read",
            "batch-3",
        ),
        route(
            "POST",
            "/orgs/:orgId/companies/points-settlements",
            "multi-company.manage",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/companies/consolidated-realtime", "multi-company.read", "UP26"),
        route("GET", "/orgs/:orgId/companies/intercompany-matching", "multi-company.read", "UP26"),
        route("POST", "/orgs/:orgId/companies/accountant-grants", "multi-company.manage", "UP26"),
        route("GET", "/orgs/:orgId/companies/accountant-grants", "multi-company.read", "UP26"),
        route("POST", "/orgs/:orgId/companies/accountant-grants/:grantId/revoke", "multi-company.manage", "UP26"),
        route("GET", "/orgs/:orgId/companies/accountant-portfolio", "multi-company.read", "UP26"),
    ],
    "services-booking": [
        route(
            "POST",
            "/orgs/:orgId/services/offerings",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/services/offerings",
            "services-booking.read",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/services/offerings/:offeringId",
            "services-booking.read",
            "batch-4",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/services/offerings/:offeringId",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/services/bookings",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/services/bookings",
            "services-booking.read",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/services/bookings/:bookingId",
            "services-booking.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/services/bookings/:bookingId/confirm",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/services/bookings/:bookingId/complete",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/services/bookings/:bookingId/cancel",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/services/bookings/:bookingId/no-show",
            "services-booking.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/services/reminders",
            "services-booking.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/services/reminders/dispatch",
            "services-booking.manage",
            "batch-4",
        ),
        route("GET", "/orgs/:orgId/fnb/reports/dish-profit", "fnb-kitchen.read", "UP26"),
        route("GET", "/orgs/:orgId/fnb/reports/table-turnover", "fnb-kitchen.read", "UP26"),
        route("POST", "/orgs/:orgId/services/booking-links", "services-booking.manage", "UP26"),
        route("POST", "/orgs/:orgId/services/booking-links/:token/book", "services-booking.manage", "UP26"),
        route("POST", "/orgs/:orgId/services/treatment-cards", "services-booking.manage", "UP26"),
        route("POST", "/orgs/:orgId/services/treatment-cards/:cardId/redeem", "services-booking.manage", "UP26"),
        route("GET", "/orgs/:orgId/services/treatment-cards", "services-booking.read", "UP26"),
        route("GET", "/orgs/:orgId/services/commissions", "services-booking.read", "UP26"),
        route("POST", "/orgs/:orgId/services/bookings/:bookingId/review", "services-booking.manage", "UP26"),
        route("GET", "/orgs/:orgId/services/reviews/summary", "services-booking.read", "UP26"),
    ],
    "fnb-kitchen": [
        route(
            "POST",
            "/orgs/:orgId/fnb/areas",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route("GET", "/orgs/:orgId/fnb/areas", "fnb-kitchen.read", "batch-4"),
        route(
            "POST",
            "/orgs/:orgId/fnb/tables",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route("GET", "/orgs/:orgId/fnb/tables", "fnb-kitchen.read", "batch-4"),
        route(
            "GET",
            "/orgs/:orgId/fnb/tables/:tableId",
            "fnb-kitchen.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/fnb/tables/:tableId/close",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/fnb/recipes",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route("GET", "/orgs/:orgId/fnb/recipes", "fnb-kitchen.read", "batch-4"),
        route(
            "GET",
            "/orgs/:orgId/fnb/recipes/:dishSku",
            "fnb-kitchen.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/fnb/orders",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/fnb/orders/:orderId",
            "fnb-kitchen.read",
            "batch-4",
        ),
        route("GET", "/orgs/:orgId/fnb/tickets", "fnb-kitchen.read", "batch-4"),
        route(
            "GET",
            "/orgs/:orgId/fnb/tickets/:ticketId",
            "fnb-kitchen.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/fnb/tickets/:ticketId/start",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/fnb/tickets/:ticketId/complete",
            "fnb-kitchen.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/fnb/tickets/:ticketId/cancel",
            "fnb-kitchen.manage",
            "batch-4",
        ),
    ],
    "manufacturing-quality": [
        route(
            "POST",
            "/orgs/:orgId/manufacturing/boms",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/manufacturing/boms",
            "manufacturing-quality.read",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/manufacturing/boms/:bomId",
            "manufacturing-quality.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/manufacturing/orders",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/manufacturing/orders",
            "manufacturing-quality.read",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/manufacturing/orders/:orderId",
            "manufacturing-quality.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/manufacturing/orders/:orderId/start",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/manufacturing/orders/:orderId/qc",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/manufacturing/orders/:orderId/qc",
            "manufacturing-quality.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/manufacturing/orders/:orderId/resolve-hold",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/manufacturing/orders/:orderId/complete",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/manufacturing/orders/:orderId/cancel",
            "manufacturing-quality.manage",
            "batch-4",
        ),
        route("POST", "/orgs/:orgId/manufacturing/bom-explosion", "manufacturing-quality.read", "UP26"),
        route("POST", "/orgs/:orgId/manufacturing/production-plan", "manufacturing-quality.read", "UP26"),
        route("POST", "/orgs/:orgId/manufacturing/lot-traces", "manufacturing-quality.manage", "UP26"),
        route("GET", "/orgs/:orgId/manufacturing/lot-traces/finished/:finishedLot", "manufacturing-quality.read", "UP26"),
        route("GET", "/orgs/:orgId/manufacturing/lot-traces/material/:materialLot", "manufacturing-quality.read", "UP26"),
    ],
    "assets-maintenance": [
        route(
            "POST",
            "/orgs/:orgId/assets",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/assets",
            "assets-maintenance.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/assets/schedules",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/assets/schedules",
            "assets-maintenance.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/assets/schedules/check-due",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/assets/maintenance",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/assets/maintenance",
            "assets-maintenance.read",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/assets/maintenance/:ticketId",
            "assets-maintenance.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/assets/maintenance/:ticketId/start",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/assets/maintenance/:ticketId/complete",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/assets/:assetId",
            "assets-maintenance.read",
            "batch-4",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/assets/:assetId",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/assets/:assetId/retire",
            "assets-maintenance.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/assets/:assetId/depreciation",
            "assets-maintenance.read",
            "batch-4",
        ),
        route("GET", "/orgs/:orgId/assets/lookup/qr", "assets-maintenance.read", "UP26"),
        route("GET", "/orgs/:orgId/assets/reminders", "assets-maintenance.read", "UP26"),
        route("GET", "/orgs/:orgId/assets/idle", "assets-maintenance.read", "UP26"),
        route("GET", "/orgs/:orgId/assets/depreciation-journal-proposals", "assets-maintenance.read", "UP26"),
        route("GET", "/orgs/:orgId/assets/:assetId/qr", "assets-maintenance.read", "UP26"),
        route("POST", "/orgs/:orgId/assets/:assetId/usage", "assets-maintenance.manage", "UP26"),
        route("POST", "/orgs/:orgId/assets/:assetId/usage-plan", "assets-maintenance.manage", "UP26"),
        route("GET", "/orgs/:orgId/assets/:assetId/lifecycle-cost", "assets-maintenance.read", "UP26"),
        route("POST", "/orgs/:orgId/assets/:assetId/depreciation-journal-proposal", "assets-maintenance.manage", "UP26"),
    ],
    "delivery-cod": [
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/deliveries",
            "delivery-cod.read",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/deliveries/:deliveryId",
            "delivery-cod.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries/:deliveryId/assign",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries/:deliveryId/pick",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries/:deliveryId/dispatch",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries/:deliveryId/deliver",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries/:deliveryId/fail",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/deliveries/:deliveryId/return",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/cod/summary",
            "delivery-cod.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/cod/remittances",
            "delivery-cod.manage",
            "batch-4",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/cod/remittances",
            "delivery-cod.read",
            "batch-4",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/fee-tables",
            "delivery-cod.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/fee-tables",
            "delivery-cod.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/fee-tables/:feeTableId",
            "delivery-cod.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/delivery/fee-tables/:feeTableId",
            "delivery-cod.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/delivery/fee-tables/:feeTableId",
            "delivery-cod.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/delivery/sla-windows",
            "delivery-cod.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/sla-windows",
            "delivery-cod.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/delivery/sla-windows/:slaWindowId",
            "delivery-cod.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/delivery/sla-windows/:slaWindowId",
            "delivery-cod.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/delivery/sla-windows/:slaWindowId",
            "delivery-cod.manage",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/delivery/cod/reconcile-batch", "delivery-cod.manage", "UP26"),
        route("POST", "/orgs/:orgId/delivery/cod/settlement-schedule", "delivery-cod.manage", "UP26"),
        route("GET", "/orgs/:orgId/delivery/cod/settlement-calendar", "delivery-cod.read", "UP26"),
        route("GET", "/orgs/:orgId/delivery/failure-alerts", "delivery-cod.read", "UP26"),
    ],
    "logistics-fulfilment": [
        route(
            "POST",
            "/orgs/:orgId/logistics/carriers",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/carriers",
            "logistics.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/carriers/:carrierId",
            "logistics.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/logistics/carriers/:carrierId",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/logistics/carriers/:carrierId",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/carriers/:carrierId/services",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/rate-tables",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/promises",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/rate-quotes",
            "logistics.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/shipments",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/shipments",
            "logistics.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/shipments/:shipmentId",
            "logistics.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/shipments/bulk-dispatch",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/shipments/:shipmentId/cancel",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/shipments/:shipmentId/tracking",
            "logistics.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/tracking/webhooks/:carrierCode",
            "logistics.webhook",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/label-batches",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/label-batches/:batchId",
            "logistics.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/cod-reconciliations",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/cod-reconciliations",
            "logistics.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/cod-reconciliations/:reconciliationId/resolve",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/logistics/routing-rules",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/logistics/routing-rules",
            "logistics.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/logistics/routing-rules/:ruleId",
            "logistics.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/logistics/routing-rules/:ruleId",
            "logistics.manage",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/logistics/carrier-comparison", "logistics.read", "UP26"),
        route("POST", "/orgs/:orgId/logistics/shipments/dispatch-and-label", "logistics.manage", "UP26"),
        route("POST", "/orgs/:orgId/logistics/late-risk", "logistics.manage", "UP26"),
        route("GET", "/orgs/:orgId/logistics/customer-notices", "logistics.read", "UP26"),
        route("POST", "/orgs/:orgId/logistics/customer-notices/:noticeId/provider-result", "logistics.manage", "UP26"),
    ],
    "marketing-automation": [
        route(
            "POST",
            "/orgs/:orgId/marketing/campaigns",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/campaigns",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/campaigns/:campaignId",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/marketing/campaigns/:campaignId",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/campaigns/:campaignId/activate",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/campaigns/:campaignId/pause",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/campaigns/:campaignId/end",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/vouchers",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/vouchers",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/vouchers/:voucherId",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/vouchers/:voucherId/disable",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/vouchers/redeem",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/redemptions",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/evaluate",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/flash-sales",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/flash-sales",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/flash-sales/:itemId",
            "marketing-automation.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/flash-sales/:itemId/reserve",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/flash-sales/reservations/:reservationId/confirm",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/flash-sales/reservations/:reservationId/release",
            "marketing-automation.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/campaigns/record-usage",
            "marketing-automation.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/campaigns/:campaignId/budget-log",
            "marketing-automation.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/carts/activity",
            "marketing-automation.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/marketing/carts",
            "marketing-automation.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/marketing/carts/run-reminders",
            "marketing-automation.manage",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/marketing/journeys", "marketing-automation.manage", "UP26"),
        route("GET", "/orgs/:orgId/marketing/journeys", "marketing-automation.read", "UP26"),
        route("POST", "/orgs/:orgId/marketing/journeys/trigger", "marketing-automation.manage", "UP26"),
        route("POST", "/orgs/:orgId/marketing/journeys/run-due", "marketing-automation.manage", "UP26"),
        route("POST", "/orgs/:orgId/marketing/messages/dispatch", "marketing-automation.manage", "UP26"),
        route("GET", "/orgs/:orgId/marketing/messages", "marketing-automation.read", "UP26"),
        route("POST", "/orgs/:orgId/marketing/personal-offers", "marketing-automation.manage", "UP26"),
        route("GET", "/orgs/:orgId/marketing/personal-offers", "marketing-automation.read", "UP26"),
        route("POST", "/orgs/:orgId/marketing/personal-offers/:offerId/revenue", "marketing-automation.manage", "UP26"),
    ],
    "support-warranty": [
        route(
            "POST",
            "/orgs/:orgId/support/centers",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/centers",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/policy",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "PUT",
            "/orgs/:orgId/support/policy",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/serials",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/serials/from-sale",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/serials",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/serials/:serialId",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/lookup/:serial",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/serials/:serialId/extended-warranty",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/packs",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/claims",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/claims",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/claims/:claimId",
            "support-warranty.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/claims/:claimId/diagnose",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/claims/:claimId/start-repair",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/claims/:claimId/complete",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/claims/:claimId/reject",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/claims/:claimId/approve-exchange",
            "support-warranty.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/support/tickets/from-conversation",
            "support-warranty.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/support/tickets",
            "support-warranty.read",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/integrations/health", "integrations-invoicing.read", "UP26"),
        route("POST", "/orgs/:orgId/support/lookup", "support-warranty.read", "UP26"),
        route("POST", "/orgs/:orgId/support/reply-suggestions", "support-warranty.read", "UP26"),
        route("GET", "/orgs/:orgId/support/sla-alerts", "support-warranty.read", "UP26"),
        route("POST", "/orgs/:orgId/support/claims/:claimId/survey", "support-warranty.manage", "UP26"),
        route("POST", "/orgs/:orgId/support/surveys/:surveyId/submit", "support-warranty.manage", "UP26"),
        route("GET", "/orgs/:orgId/support/surveys/summary", "support-warranty.read", "UP26"),
    ],
    "integrations-invoicing": [
        route(
            "POST",
            "/orgs/:orgId/integrations/providers",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/providers",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/integrations/providers/:providerId",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/payments",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/payments",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/payments/:transactionId",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/payments/:transactionId/succeed",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/payments/:transactionId/fail",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/payments/:transactionId/refund",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/payments/reconcile",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/einvoices",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/einvoices",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/einvoices/by-number/:number",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/einvoices/:einvoiceId",
            "integrations-invoicing.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/einvoices/:einvoiceId/issue",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/einvoices/:einvoiceId/cancel",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/einvoices/:einvoiceId/replace",
            "integrations-invoicing.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/cash-registers",
            "integrations-invoicing.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/cash-registers",
            "integrations-invoicing.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/cash-registers/:registerId",
            "integrations-invoicing.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/integrations/cash-registers/:registerId",
            "integrations-invoicing.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches",
            "integrations-invoicing.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches",
            "integrations-invoicing.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches/:batchId",
            "integrations-invoicing.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches/:batchId/retry",
            "integrations-invoicing.manage",
            "phase-2",
        ),
    ],
    "product-pim": [
        route(
            "POST",
            "/orgs/:orgId/pim/attribute-sets",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/attribute-sets",
            "product-pim.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/attribute-sets/:setId",
            "product-pim.read",
            "batch-4b",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/pim/attribute-sets/:setId",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/profiles",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/profiles",
            "product-pim.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/profiles/by-product/:productId",
            "product-pim.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/profiles/:profileId",
            "product-pim.read",
            "batch-4b",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/pim/profiles/:profileId",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/profiles/:profileId/submit",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/profiles/:profileId/approve",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/profiles/:profileId/reject",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/profiles/:profileId/reopen",
            "product-pim.manage",
            "batch-4b",
        ),
        route(
            "PUT",
            "/orgs/:orgId/pim/profiles/:profileId/channels/:channel",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/profiles/:profileId/channels/:channel",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/profiles/:profileId/versions",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/channel-sku-mappings",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/channel-sku-mappings",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/price-lists",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/price-lists",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/price-lists/:listId",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/pim/price-lists/:listId",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/pim/price-lists/:listId",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/price-resolution",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "PUT",
            "/orgs/:orgId/pim/channel-rule-sets/:channel",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/channel-rule-sets",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/channel-rule-sets/:channel",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/publish-batches/preview",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/publish-batches",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/publish-batches",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/pim/publish-batches/:batchId",
            "product-pim.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/publish-batches/:batchId/publish",
            "product-pim.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/pim/publish-batches/:batchId/resend",
            "product-pim.manage",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/pim/profiles/:profileId/generate-channel-content", "product-pim.manage", "UP26"),
        route("GET", "/orgs/:orgId/pim/profiles/:profileId/data-quality", "product-pim.read", "UP26"),
        route("POST", "/orgs/:orgId/pim/variants", "product-pim.manage", "UP26"),
        route("GET", "/orgs/:orgId/pim/variants", "product-pim.read", "UP26"),
        route("GET", "/orgs/:orgId/pim/variants/:variantId", "product-pim.read", "UP26"),
        route("POST", "/orgs/:orgId/pim/variants/:variantId/sync", "product-pim.manage", "UP26"),
        route("POST", "/orgs/:orgId/pim/variants/:variantId/convert-quantity", "product-pim.read", "UP26"),
        route("GET", "/orgs/:orgId/pim/variants/:variantId/price", "product-pim.read", "UP26"),
    ],
    "industry-packs": [
        route(
            "GET",
            "/orgs/:orgId/industry-packs",
            "industry-packs.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/industry-packs/compare",
            "industry-packs.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/industry-packs/applications",
            "industry-packs.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/industry-packs/configuration",
            "industry-packs.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/industry-packs/:code",
            "industry-packs.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/industry-packs/:code/apply",
            "industry-packs.manage",
            "batch-4b",
        ),
        route("POST", "/orgs/:orgId/industry-packs/starter-kit/:code", "industry-packs.manage", "UP26"),
        route("GET", "/orgs/:orgId/industry-packs/templates/:code", "industry-packs.read", "UP26"),
        route("POST", "/orgs/:orgId/industry-packs/import-preview", "industry-packs.manage", "UP26"),
        route("POST", "/orgs/:orgId/industry-packs/import-preview/:previewId/commit", "industry-packs.manage", "UP26"),
        route("POST", "/orgs/:orgId/industry-packs/upgrade-suggestions", "industry-packs.read", "UP26"),
        route("POST", "/orgs/:orgId/industry-packs/features", "industry-packs.manage", "UP26"),
        route("GET", "/orgs/:orgId/industry-packs/features", "industry-packs.read", "UP26"),
    ],
    "automation-api": [
        route(
            "POST",
            "/orgs/:orgId/automation/api-keys",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/api-keys",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/api-keys/verify",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/api-keys/:keyId/revoke",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/webhooks",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/webhooks",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/webhooks/:subscriptionId",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/webhooks/:subscriptionId/pause",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/webhooks/:subscriptionId/resume",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/webhook-deliveries",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/events/handle",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/rules",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/rules",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/rules/:ruleId",
            "automation-api.read",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/rules/:ruleId/pause",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "POST",
            "/orgs/:orgId/automation/rules/:ruleId/resume",
            "automation-api.manage",
            "batch-4b",
        ),
        route(
            "GET",
            "/orgs/:orgId/automation/executions",
            "automation-api.read",
            "batch-4b",
        ),
        route("GET", "/orgs/:orgId/automation/templates", "automation-api.read", "UP26"),
        route("GET", "/orgs/:orgId/automation/templates/:templateId", "automation-api.read", "UP26"),
        route("POST", "/orgs/:orgId/automation/templates/:templateId/instantiate", "automation-api.manage", "UP26"),
        route("GET", "/orgs/:orgId/automation/partner-events", "automation-api.read", "UP26"),
        route("POST", "/orgs/:orgId/automation/partner-subscriptions", "automation-api.manage", "UP26"),
        route("GET", "/orgs/:orgId/automation/partner-subscriptions", "automation-api.read", "UP26"),
        route("POST", "/orgs/:orgId/automation/rules/dry-run", "automation-api.read", "UP26"),
    ],
    "trade-in": [
        route(
            "GET",
            "/orgs/:orgId/trade-in/condition-grades",
            "trade-in.read",
            "gap-1",
        ),
        route(
            "PUT",
            "/orgs/:orgId/trade-in/condition-grades",
            "trade-in.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/trade-in/subsidies",
            "trade-in.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/trade-in/subsidies",
            "trade-in.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/trade-in/valuations/expire-overdue",
            "trade-in.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/trade-in/valuations",
            "trade-in.manage",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/trade-in/valuations",
            "trade-in.read",
            "gap-1",
        ),
        route(
            "GET",
            "/orgs/:orgId/trade-in/valuations/:valuationId",
            "trade-in.read",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/trade-in/valuations/:valuationId/accept",
            "trade-in.manage",
            "gap-1",
        ),
        route(
            "POST",
            "/orgs/:orgId/trade-in/valuations/:valuationId/collect",
            "trade-in.manage",
            "gap-1",
        ),
        route("POST", "/orgs/:orgId/social/draft-orders/:draftOrderId/confirm", "social.manage", "UP26"),
    ],
    "social-live-commerce": [
        route("POST", "/orgs/:orgId/social/channels", "social.manage", "phase-2"),
        route("GET", "/orgs/:orgId/social/channels", "social.read", "phase-2"),
        route(
            "GET",
            "/orgs/:orgId/social/channels/:channelId",
            "social.read",
            "phase-2",
        ),
        route(
            "PATCH",
            "/orgs/:orgId/social/channels/:channelId",
            "social.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/social/channels/:channelId",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/webhooks/:channelId",
            "social.webhook",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/social/conversations",
            "social.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/social/conversations/:conversationId",
            "social.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/conversations/:conversationId/messages",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/conversations/:conversationId/assign",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/conversations/:conversationId/draft-orders",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/conversations/:conversationId/request-ticket",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/chatbot-flows",
            "social.manage",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/social/chatbot-flows", "social.read", "phase-2"),
        route(
            "PATCH",
            "/orgs/:orgId/social/chatbot-flows/:flowId",
            "social.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/social/chatbot-flows/:flowId",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/chatbot-flows/:flowId/evaluate",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/live-sessions",
            "social.manage",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/social/live-sessions", "social.read", "phase-2"),
        route(
            "PATCH",
            "/orgs/:orgId/social/live-sessions/:sessionId",
            "social.manage",
            "phase-2",
        ),
        route(
            "DELETE",
            "/orgs/:orgId/social/live-sessions/:sessionId",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/live-sessions/:sessionId/comment-rules",
            "social.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/social/live-sessions/:sessionId/comment-rules",
            "social.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/live-sessions/:sessionId/comments/simulate",
            "social.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/social/care-campaigns",
            "social.manage",
            "phase-2",
        ),
        route("GET", "/orgs/:orgId/social/care-campaigns", "social.read", "phase-2"),
        route(
            "POST",
            "/orgs/:orgId/social/conversations/:conversationId/resolve",
            "social.manage",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/social/assignments/stats",
            "social.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/social/draft-orders",
            "social.read",
            "phase-2",
        ),
        route(
            "GET",
            "/orgs/:orgId/social/care-campaigns/logs",
            "social.read",
            "phase-2",
        ),
    ],
    "ai-copilot": [
        route("POST", "/orgs/:orgId/ai/documents/extract", "ai.manage", "phase-2"),
        route(
            "GET",
            "/orgs/:orgId/ai/documents/:extractionId",
            "ai.read",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/ai/documents/:extractionId/accounting-proposal",
            "ai.manage",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/ai/accounting-proposals/:proposalId/approve",
            "ai.approve",
            "phase-2",
        ),
        route(
            "POST",
            "/orgs/:orgId/ai/accounting-proposals/:proposalId/reject",
            "ai.approve",
            "phase-2",
        ),
        route("POST", "/orgs/:orgId/ai/ask", "ai.ask", "phase-2"),
        route("GET", "/orgs/:orgId/ai/suggestions", "ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/ai/forecasts/run", "ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/ai/forecasts/:runId", "ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/ai/anomalies", "ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/ai/drafts", "ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/ai/drafts", "ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/ai/audit-log", "ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/ai/drafts/:draftId/approve", "ai.approve", "UP26"),
        route("POST", "/orgs/:orgId/ai/conversations/summarize", "ai.ask", "UP26"),
    ],
    "strategy-okr": [
        route("POST", "/orgs/:orgId/okr/objectives", "okr.manage", "phase-2"),
        route("GET", "/orgs/:orgId/okr/objectives", "okr.read", "phase-2"),
        route("GET", "/orgs/:orgId/okr/objectives/:objectiveId", "okr.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/okr/objectives/:objectiveId", "okr.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/okr/objectives/:objectiveId", "okr.manage", "phase-2"),
        route("POST", "/orgs/:orgId/okr/objectives/:objectiveId/key-results", "okr.manage", "phase-2"),
        route("GET", "/orgs/:orgId/okr/objectives/:objectiveId/key-results", "okr.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/okr/key-results/:keyResultId", "okr.manage", "phase-2"),
        route("POST", "/orgs/:orgId/okr/key-results/:keyResultId/check-ins", "okr.act", "phase-2"),
        route("GET", "/orgs/:orgId/okr/key-results/:keyResultId/check-ins", "okr.read", "phase-2"),
        route("GET", "/orgs/:orgId/okr/cycles/:cycleId/scorecard", "okr.read", "phase-2"),
        route("POST", "/orgs/:orgId/okr/objectives/:objectiveId/initiatives", "okr.manage", "phase-2"),
        route("GET", "/orgs/:orgId/okr/objectives/:objectiveId/initiatives", "okr.read", "phase-2"),
        route("POST", "/orgs/:orgId/okr/decisions", "okr.manage", "phase-2"),
        route("GET", "/orgs/:orgId/okr/decisions", "okr.read", "phase-2"),
        route("POST", "/orgs/:orgId/okr/decisions/:decisionId/review", "okr.act", "phase-2"),
        route("POST", "/orgs/:orgId/okr/kpi-sync", "okr.act", "UP26"),
        route("POST", "/orgs/:orgId/okr/scenarios/simulate", "okr.read", "UP26"),
        route("GET", "/orgs/:orgId/okr/decisions/verification-board", "okr.read", "UP26"),
    ],
    "executive-workspace": [
        route("POST", "/orgs/:orgId/executive/workspaces", "executive.manage", "phase-2"),
        route("GET", "/orgs/:orgId/executive/workspaces", "executive.read", "phase-2"),
        route("GET", "/orgs/:orgId/executive/workspaces/:workspaceId", "executive.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/executive/workspaces/:workspaceId", "executive.manage", "phase-2"),
        route("GET", "/orgs/:orgId/executive/overview", "executive.read", "phase-2"),
        route("GET", "/orgs/:orgId/executive/briefing", "executive.read", "phase-2"),
        route("GET", "/orgs/:orgId/executive/approvals", "executive.read", "phase-2"),
        route("POST", "/orgs/:orgId/executive/approvals/:workflowId/decide", "executive.act", "phase-2"),
        route("GET", "/orgs/:orgId/executive/action-items", "executive.read", "phase-2"),
        route("GET", "/orgs/:orgId/executive/digest", "executive.read", "UP26"),
        route("POST", "/orgs/:orgId/executive/ask", "executive.read", "UP26"),
        route("GET", "/orgs/:orgId/executive/prioritized-inbox", "executive.read", "UP26"),
        route("GET", "/orgs/:orgId/executive/ceo-dashboard", "executive.read", "sprint-2"),
    ],
    "release-progress": [
        route("GET", "/orgs/:orgId/release/gate-templates", "release.read", "phase-2"),
        route("POST", "/orgs/:orgId/release/releases", "release.manage", "phase-2"),
        route("GET", "/orgs/:orgId/release/releases", "release.read", "phase-2"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId", "release.read", "phase-2"),
        route("PATCH", "/orgs/:orgId/release/releases/:releaseId", "release.manage", "phase-2"),
        route("POST", "/orgs/:orgId/release/releases/:releaseId/gates", "release.manage", "phase-2"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/gates", "release.read", "phase-2"),
        route("POST", "/orgs/:orgId/release/releases/:releaseId/gates/:gateId/sign-off", "release.act", "phase-2"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/progress", "release.read", "phase-2"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/notes", "release.read", "phase-2"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/gates/scorecard", "release.read", "UP26"),
        route("POST", "/orgs/:orgId/release/releases/:releaseId/changes", "release.manage", "UP26"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/changes", "release.read", "UP26"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/changelog", "release.read", "UP26"),
        route("POST", "/orgs/:orgId/release/releases/:releaseId/canary", "release.act", "UP26"),
        route("GET", "/orgs/:orgId/release/releases/:releaseId/canary", "release.read", "UP26"),
        route("POST", "/orgs/:orgId/release/releases/:releaseId/canary/:canaryId/rollback", "release.act", "UP26"),
        route("POST", "/orgs/:orgId/release/releases/:releaseId/canary/:canaryId/promote", "release.act", "UP26"),
    ],
    "platform-admin": [
        route("POST", "/platform/tenants", "platform.tenants.manage", "phase-2"),
        route("GET", "/platform/tenants", "platform.tenants.read", "phase-2"),
        route("GET", "/platform/tenants/:tenantId", "platform.tenants.read", "phase-2"),
        route("POST", "/platform/tenants/:tenantId/suspend", "platform.tenants.manage", "phase-2"),
        route("POST", "/platform/tenants/:tenantId/activate", "platform.tenants.manage", "phase-2"),
        route("GET", "/platform/tenants/:tenantId/branding", "platform.tenants.read", "phase-2"),
        route("PUT", "/platform/tenants/:tenantId/branding", "platform.tenants.manage", "phase-2"),
        route("GET", "/orgs/:orgId/branding", "platform-admin.branding.read", "phase-2"),
        route("GET", "/platform/tenants/industry-templates", "platform.tenants.read", "UP26"),
        route("POST", "/platform/tenants/from-template", "platform.tenants.manage", "UP26"),
        route("GET", "/platform/tenants/health", "platform.tenants.read", "UP26"),
        route("GET", "/platform/tenants/:tenantId/health", "platform.tenants.read", "UP26"),
        route("POST", "/platform/tenants/:tenantId/usage-snapshots", "platform.tenants.manage", "UP26"),
        route("GET", "/platform/tenants/:tenantId/usage-snapshots", "platform.tenants.read", "UP26"),
        route("POST", "/platform/tenants/:tenantId/support-sessions", "platform.support.manage", "UP26"),
        route("GET", "/platform/tenants/:tenantId/support-sessions", "platform.tenants.read", "UP26"),
        route("GET", "/platform/tenants/:tenantId/support-sessions/:sessionId", "platform.tenants.read", "UP26"),
        route("POST", "/platform/tenants/:tenantId/support-sessions/:sessionId/start", "platform.support.manage", "UP26"),
        route("POST", "/platform/tenants/:tenantId/support-sessions/:sessionId/end", "platform.support.manage", "UP26"),
        route("POST", "/orgs/:orgId/support-sessions/:sessionId/consent", "platform-admin.support.consent", "UP26"),
        route("POST", "/orgs/:orgId/support-sessions/:sessionId/decline", "platform-admin.support.consent", "UP26"),
        route("POST", "/orgs/:orgId/support-sessions/:sessionId/revoke", "platform-admin.support.consent", "UP26"),
    ],
    "platform-seo": [
        route("GET", "/orgs/:orgId/seo/settings", "platform-seo.read", "phase-2"),
        route("PUT", "/orgs/:orgId/seo/settings", "platform-seo.manage", "phase-2"),
        route("POST", "/orgs/:orgId/seo/settings/domains", "platform-seo.manage", "phase-2"),
        route("POST", "/orgs/:orgId/seo/settings/domains/:domain/verify", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/metadata/templates", "platform-seo.read", "phase-2"),
        route("PUT", "/orgs/:orgId/seo/metadata/templates/:pageType", "platform-seo.manage", "phase-2"),
        route("POST", "/orgs/:orgId/seo/metadata/resolve", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/rendering/rules", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/rendering/evaluate", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/entities", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/entities", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/slugs", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/slugs", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/slugs/gone", "platform-seo.manage", "phase-2"),
        route("POST", "/orgs/:orgId/seo/redirects", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/redirects", "platform-seo.read", "phase-2"),
        route("DELETE", "/orgs/:orgId/seo/redirects/:redirectId", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/redirects/resolve", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/sitemaps/providers", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/sitemaps/providers", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/sitemaps/index", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/sitemaps/robots", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/schema/registry", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/schema/registry", "platform-seo.manage", "phase-2"),
        route("POST", "/orgs/:orgId/seo/schema/validate", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/schema/render", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/local/business", "platform-seo.read", "phase-2"),
        route("PUT", "/orgs/:orgId/seo/local/business", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/cwv/budgets", "platform-seo.read", "phase-2"),
        route("PUT", "/orgs/:orgId/seo/cwv/budgets/:pageType", "platform-seo.manage", "phase-2"),
        route("POST", "/orgs/:orgId/seo/cwv/measurements", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/cwv/breaches", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/links/suggestions", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/links/graph", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/indexation/urls", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/indexation/urls", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/indexation/crawl", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/search-console/status", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/search-console/sync", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/search-console/metrics", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/audits/run", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/audits", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/audits/:auditId", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/gate", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/sitelinks/readiness", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/searchbox/config", "platform-seo.read", "phase-2"),
        route("PUT", "/orgs/:orgId/seo/searchbox/config", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/searchbox/schema", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/searchbox/validate", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/branches", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/branches", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/branches/:branchId", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/branches/:branchId/schema", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/branches/:branchId/gbp/sync", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/branches/:branchId/gbp", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/branches/:branchId/gbp/review-response", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/gbp/consistency", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/gbp/export", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/regions", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/regions", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/regions/:regionCode", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/regions/selection", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/regions/selection/:visitorId", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/clusters", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/clusters", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/clusters/:clusterId/evaluate", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/search-console/serp/sync", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/search-console/serp", "platform-seo.read", "phase-2"),
        route("GET", "/orgs/:orgId/seo/search-console/serp/trends", "platform-seo.read", "phase-2"),
        route("POST", "/orgs/:orgId/seo/search-console/serp/alerts/evaluate", "platform-seo.manage", "phase-2"),
        route("GET", "/orgs/:orgId/seo/health/pages", "platform-seo.read", "UP26"),
        route("POST", "/orgs/:orgId/seo/health/snapshots/import", "platform-seo.manage", "UP26"),
        route("GET", "/orgs/:orgId/seo/health/snapshots", "platform-seo.read", "UP26"),
        route("GET", "/orgs/:orgId/seo/health/alerts", "platform-seo.read", "UP26"),
        route("POST", "/orgs/:orgId/seo/health/alerts/:alertId/acknowledge", "platform-seo.manage", "UP26"),
        route("POST", "/orgs/:orgId/seo/pages/provision", "platform-seo.manage", "UP26"),
    ],    "growth-ai": [
        route("POST", "/orgs/:orgId/growth-ai/models", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/models", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/prompts", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/prompts", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/usage", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/usage/summary", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/policy", "growth-ai.read", "phase-2"),
        route("PUT", "/orgs/:orgId/growth-ai/policy", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/incidents", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/incidents", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/actions", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/actions", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/actions/:actionId", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/actions/:actionId/approve", "growth-ai.approve", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/actions/:actionId/reject", "growth-ai.approve", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/commands", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/seasonal-events", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/seasonal-events", "growth-ai.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/growth-ai/seasonal-events/:eventId", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/forecasts/run", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/forecasts/:runId", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/forecasts/:runId/reorder-proposals", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/inbox/messages", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/inbox/messages", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/inbox/stats", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/cdp/refresh", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/cdp/customers", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/cdp/segments", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/documents/intake", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/documents/drafts", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/documents/drafts/:draftId", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/pricing/simulate", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/pricing/recommendations", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/offline/batches", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/offline/batches", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/offline/conflicts", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/offline/conflicts/:conflictId/resolve", "growth-ai.approve", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/transfers/recommendations", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/delivery/route-plan", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/reconciliation/run", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/reconciliation/runs", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/tax/checks", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/tax/alerts", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/partners/apps", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/partners/apps", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/partners/apps/:appId/review", "growth-ai.approve", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/partners/apps/:appId/keys", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/partners/apps/:appId/revoke", "growth-ai.approve", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/partners/access-check", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/partners/access-log", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/benchmarks/opt-in", "growth-ai.manage", "phase-2"),
        route("DELETE", "/orgs/:orgId/growth-ai/benchmarks/opt-in", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/benchmarks/snapshots", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/benchmarks/report", "growth-ai.read", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/owner/overview", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/owner/alert-rules", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/owner/alert-rules", "growth-ai.read", "phase-2"),
        route("DELETE", "/orgs/:orgId/growth-ai/owner/alert-rules/:ruleId", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/owner/alerts/evaluate", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/owner/alerts", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/social/listings", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/social/listings/:listingId/variants", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/social/variants/:variantId/approve", "growth-ai.approve", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/social/variants/:variantId/publish", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/social/attributions", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/social/performance", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/payments/qr", "growth-ai.manage", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/payments/installments/quote", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/payments/reconcile", "growth-ai.manage", "phase-2"),
        route("GET", "/orgs/:orgId/growth-ai/payments", "growth-ai.read", "phase-2"),
        route("POST", "/orgs/:orgId/growth-ai/cdp/customers/:customerId/winback-offer", "growth-ai.manage", "UP26"),
        route("POST", "/orgs/:orgId/growth-ai/pricing/auto", "growth-ai.manage", "UP26"),
    ],
    "platform-core": [
        route("GET", "/orgs/:orgId/platform-core/modules", "platform-core.read", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/modules/:slug", "platform-core.read", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/resolve", "platform-core.read", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/site-modules", "platform-core.read", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/history", "platform-core.read", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/enable", "platform-core.manage", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/modules/:slug/disable", "platform-core.manage", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/lifecycle", "platform-core.read", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/lifecycle/install", "platform-core.manage", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/lifecycle/upgrade", "platform-core.manage", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/lifecycle/uninstall", "platform-core.manage", "PLAT"),
        route("POST", "/orgs/:orgId/platform-core/lifecycle/rollback", "platform-core.manage", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/config/:slug", "platform-core.read", "PLAT"),
        route("PUT", "/orgs/:orgId/platform-core/config/:slug", "platform-core.manage", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/flags", "platform-core.read", "PLAT"),
        route("POST", "/platform/feature-flags", "platform.feature-flags.manage", "PLAT"),
        route("PUT", "/platform/feature-flags/:key", "platform.feature-flags.manage", "PLAT"),
        route("PUT", "/orgs/:orgId/platform-core/flags/:key", "platform-core.manage", "PLAT"),
        route("GET", "/orgs/:orgId/platform-core/flags/:key/evaluate", "platform-core.read", "PLAT"),
    ],
    "site-builder": [
        route("GET", "/orgs/:orgId/site-builder/sites", "site-builder.read", "PLAT"),
        route("POST", "/orgs/:orgId/site-builder/sites", "site-builder.manage", "PLAT"),
        route("GET", "/orgs/:orgId/site-builder/sites/:siteId", "site-builder.read", "PLAT"),
        route("PATCH", "/orgs/:orgId/site-builder/sites/:siteId", "site-builder.manage", "PLAT"),
        route("POST", "/orgs/:orgId/site-builder/sites/:siteId/publish", "site-builder.manage", "PLAT"),
        route("POST", "/orgs/:orgId/site-builder/sites/:siteId/suspend", "site-builder.manage", "PLAT"),
        route("GET", "/orgs/:orgId/site-builder/sites/:siteId/theme", "site-builder.read", "PLAT"),
        route("PUT", "/orgs/:orgId/site-builder/sites/:siteId/theme", "site-builder.manage", "PLAT"),
        route("GET", "/orgs/:orgId/site-builder/sites/:siteId/figma-handover", "site-builder.read", "PLAT"),
        route("GET", "/public/sites/resolve", "public", "PLAT"),
    ],
    "content-cms": [
        route("POST", "/orgs/:orgId/content-cms/types", "content-cms.manage", "PLAT"),
        route("GET", "/orgs/:orgId/content-cms/types", "content-cms.read", "PLAT"),
        route("GET", "/orgs/:orgId/content-cms/types/:code", "content-cms.read", "PLAT"),
        route("POST", "/orgs/:orgId/content-cms/entries", "content-cms.manage", "PLAT"),
        route("GET", "/orgs/:orgId/content-cms/entries", "content-cms.read", "PLAT"),
        route("GET", "/orgs/:orgId/content-cms/entries/:entryId", "content-cms.read", "PLAT"),
        route("PATCH", "/orgs/:orgId/content-cms/entries/:entryId", "content-cms.manage", "PLAT"),
        route("POST", "/orgs/:orgId/content-cms/entries/:entryId/transition", "content-cms.manage", "PLAT"),
    ],
    "headless-api": [
        route("POST", "/orgs/:orgId/headless-api/keys", "headless-api.manage", "PLAT"),
        route("GET", "/orgs/:orgId/headless-api/keys", "headless-api.read", "PLAT"),
        route("POST", "/orgs/:orgId/headless-api/keys/:keyId/revoke", "headless-api.manage", "PLAT"),
        route("GET", "/public/sites/:siteId/content/:typeCode", "public", "PLAT"),
        route("GET", "/public/sites/:siteId/content/:typeCode/:slug", "public", "PLAT"),
        route("GET", "/public/sites/:siteId/theme", "public", "PLAT"),
    ],
    "website-packs": [
        route("GET", "/orgs/:orgId/website-packs/blueprints", "website-packs.read", "PLAT"),
        route("GET", "/orgs/:orgId/website-packs/blueprints/:code", "website-packs.read", "PLAT"),
        route("POST", "/orgs/:orgId/website-packs/provision", "website-packs.manage", "PLAT"),
    ],
    "customization-engine": [
        route("POST", "/orgs/:orgId/customization-engine/fields", "customization-engine.manage", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/fields", "customization-engine.read", "PLAT"),
        route("DELETE", "/orgs/:orgId/customization-engine/fields/:fieldId", "customization-engine.manage", "PLAT"),
        route("PUT", "/orgs/:orgId/customization-engine/values/:objectType/:objectId", "customization-engine.manage", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/values/:objectType/:objectId", "customization-engine.read", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/admin-schema/:objectType", "customization-engine.read", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/export", "customization-engine.read", "PLAT"),
        route("POST", "/orgs/:orgId/customization-engine/merge-defaults", "customization-engine.manage", "PLAT"),
        route("POST", "/orgs/:orgId/customization-engine/objects", "customization-engine.manage", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/objects", "customization-engine.read", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/objects/:objectCode", "customization-engine.read", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/objects/:objectCode/admin-schema", "customization-engine.read", "PLAT"),
        route("POST", "/orgs/:orgId/customization-engine/objects/:objectCode/records", "customization-engine.manage", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/objects/:objectCode/records", "customization-engine.read", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/objects/:objectCode/records/:recordId", "customization-engine.read", "PLAT"),
        route("PATCH", "/orgs/:orgId/customization-engine/objects/:objectCode/records/:recordId", "customization-engine.manage", "PLAT"),
        route("DELETE", "/orgs/:orgId/customization-engine/objects/:objectCode/records/:recordId", "customization-engine.manage", "PLAT"),
        route("POST", "/orgs/:orgId/customization-engine/rules", "customization-engine.manage", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/rules", "customization-engine.read", "PLAT"),
        route("DELETE", "/orgs/:orgId/customization-engine/rules/:ruleId", "customization-engine.manage", "PLAT"),
        route("POST", "/orgs/:orgId/customization-engine/import", "customization-engine.manage", "PLAT"),
        route("GET", "/orgs/:orgId/customization-engine/versions", "customization-engine.read", "PLAT"),
        route("POST", "/orgs/:orgId/customization-engine/rollback", "customization-engine.manage", "PLAT"),
    ],
    "site-operations": [
        route("POST", "/orgs/:orgId/site-operations/provision", "site-operations.manage", "PLAT"),
        route("GET", "/orgs/:orgId/site-operations/operations", "site-operations.read", "PLAT"),
        route("GET", "/orgs/:orgId/site-operations/operations/:id", "site-operations.read", "PLAT"),
        route("POST", "/orgs/:orgId/site-operations/operations/:id/checklist/:key/complete", "site-operations.manage", "PLAT"),
        route("POST", "/orgs/:orgId/site-operations/operations/:id/go-live", "site-operations.manage", "PLAT"),
        route("POST", "/orgs/:orgId/site-operations/operations/:id/suspend", "site-operations.manage", "PLAT"),
        route("POST", "/orgs/:orgId/site-operations/operations/:id/resume", "site-operations.manage", "PLAT"),
        route("POST", "/orgs/:orgId/site-operations/upgrade-waves", "site-operations.manage", "PLAT"),
        route("GET", "/orgs/:orgId/site-operations/upgrade-waves", "site-operations.read", "PLAT"),
        route("GET", "/orgs/:orgId/site-operations/upgrade-waves/:id", "site-operations.read", "PLAT"),
        route("POST", "/orgs/:orgId/site-operations/upgrade-waves/:id/run", "site-operations.manage", "PLAT"),
    ],
    "media-publishing": [
        route("POST", "/orgs/:orgId/media-publishing/categories", "media-publishing.manage", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/categories", "media-publishing.read", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/categories/:code", "media-publishing.read", "PLAT"),
        route("PATCH", "/orgs/:orgId/media-publishing/categories/:code", "media-publishing.manage", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/breaking", "media-publishing.manage", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/breaking", "media-publishing.read", "PLAT"),
        route("DELETE", "/orgs/:orgId/media-publishing/breaking/:articleRef", "media-publishing.manage", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/homepage", "media-publishing.read", "PLAT"),
        route("PUT", "/orgs/:orgId/media-publishing/homepage/slots/:slot", "media-publishing.manage", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/homepage/slots/:slot/items", "media-publishing.manage", "PLAT"),
        route("DELETE", "/orgs/:orgId/media-publishing/homepage/slots/:slot/items/:articleRef", "media-publishing.manage", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/homepage/slots/:slot/move", "media-publishing.manage", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/assignments", "media-publishing.manage", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/assignments", "media-publishing.read", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/assignments/publish-due", "media-publishing.manage", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/assignments/:assignmentId", "media-publishing.read", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/assignments/:assignmentId/transition", "media-publishing.manage", "PLAT"),
        route("GET", "/orgs/:orgId/media-publishing/blueprint", "media-publishing.read", "PLAT"),
        route("POST", "/orgs/:orgId/media-publishing/blueprint/register", "media-publishing.manage", "PLAT"),
    ],
    "real-estate": [
        route("GET", "/orgs/:orgId/real-estate/blueprint", "real-estate.read", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/projects", "real-estate.manage", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/projects", "real-estate.read", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/projects/:code", "real-estate.read", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/properties", "real-estate.manage", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/properties", "real-estate.read", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/properties/:code", "real-estate.read", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings", "real-estate.manage", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/listings", "real-estate.read", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/listings/search", "real-estate.read", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/listings/:id", "real-estate.read", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/submit", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/approve", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/reject", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/hide", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/unhide", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/renew", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/listings/:id/featured", "real-estate.manage", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/leads", "real-estate.manage", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/leads", "real-estate.read", "PLAT"),
        route("GET", "/orgs/:orgId/real-estate/leads/:id", "real-estate.read", "PLAT"),
        route("POST", "/orgs/:orgId/real-estate/leads/:id/transition", "real-estate.manage", "PLAT"),
        route("PATCH", "/orgs/:orgId/real-estate/leads/:id", "real-estate.manage", "PLAT"),
    ],
    "classifieds": [
        route("POST", "/orgs/:orgId/classifieds/categories", "classifieds.manage", "PLAT"),
        route("GET", "/orgs/:orgId/classifieds/categories", "classifieds.read", "PLAT"),
        route("GET", "/orgs/:orgId/classifieds/categories/:code", "classifieds.read", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings", "classifieds.manage", "PLAT"),
        route("GET", "/orgs/:orgId/classifieds/listings", "classifieds.read", "PLAT"),
        route("GET", "/orgs/:orgId/classifieds/listings/:listingId", "classifieds.read", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings/:listingId/approve", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings/:listingId/reject", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings/:listingId/renew", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings/:listingId/refresh", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings/:listingId/hide", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/listings/:listingId/show", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/reports", "classifieds.manage", "PLAT"),
        route("GET", "/orgs/:orgId/classifieds/reports", "classifieds.read", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/reports/:reportId/resolve", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/posters/:posterId/block", "classifieds.manage", "PLAT"),
        route("POST", "/orgs/:orgId/classifieds/posters/:posterId/unblock", "classifieds.manage", "PLAT"),
        route("GET", "/orgs/:orgId/classifieds/posters/:posterId/block", "classifieds.read", "PLAT"),
    ],
    "extension-sdk": [
        route("GET", "/orgs/:orgId/extension-sdk/policy", "extension-sdk.read", "PLAT"),
        route("GET", "/orgs/:orgId/extension-sdk/hooks", "extension-sdk.read", "PLAT"),
        route("POST", "/orgs/:orgId/extension-sdk/plugins", "extension-sdk.manage", "PLAT"),
        route("GET", "/orgs/:orgId/extension-sdk/plugins", "extension-sdk.read", "PLAT"),
        route("POST", "/orgs/:orgId/extension-sdk/plugins/:code/install", "extension-sdk.manage", "PLAT"),
        route("POST", "/orgs/:orgId/extension-sdk/plugins/:code/uninstall", "extension-sdk.manage", "PLAT"),
        route("POST", "/orgs/:orgId/extension-sdk/plugins/:code/disable", "extension-sdk.manage", "PLAT"),
        route("POST", "/orgs/:orgId/extension-sdk/plugins/:code/enable", "extension-sdk.manage", "PLAT"),
        route("GET", "/orgs/:orgId/extension-sdk/installed", "extension-sdk.read", "PLAT"),
        route("GET", "/orgs/:orgId/extension-sdk/admin-extensions", "extension-sdk.read", "PLAT"),
    ],
    "payment-gateways": [
        route("GET", "/orgs/:orgId/payment-gateways/dashboard", "payment-gateways.read", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/providers", "payment-gateways.read", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/connections", "payment-gateways.read", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/connections", "payment-gateways.manage", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/connections/:connectionId", "payment-gateways.read", "payments"),
        route("PATCH", "/orgs/:orgId/payment-gateways/connections/:connectionId", "payment-gateways.manage", "payments"),
        route("DELETE", "/orgs/:orgId/payment-gateways/connections/:connectionId", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/connections/:connectionId/test", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/connections/:connectionId/enable", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/connections/:connectionId/disable", "payment-gateways.manage", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/transactions", "payment-gateways.read", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/transactions", "payment-gateways.manage", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/transactions/:transactionId", "payment-gateways.read", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/transactions/:transactionId/cancel", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/transactions/:transactionId/query", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/transactions/:transactionId/refunds", "payment-gateways.manage", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/refunds", "payment-gateways.read", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/refunds/:refundId/complete", "payment-gateways.manage", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/webhook-events", "payment-gateways.read", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/reconciliation", "payment-gateways.read", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/reconciliation/:itemId/resolve", "payment-gateways.manage", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/settings", "payment-gateways.read", "payments"),
        route("PATCH", "/orgs/:orgId/payment-gateways/settings", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/simulator/scenarios", "payment-gateways.manage", "payments"),
        route("POST", "/orgs/:orgId/payment-gateways/webhooks/:provider", "public", "payments"),
        route("GET", "/orgs/:orgId/payment-gateways/webhooks/vnpay", "public", "payments"),
    ],
    "wallet-payments": [
        route("GET", "/orgs/:orgId/wallet-payments/dashboard", "wallet-payments.read", "payments"),
        route("GET", "/orgs/:orgId/wallet-payments/providers", "wallet-payments.read", "payments"),
        route("GET", "/orgs/:orgId/wallet-payments/connections", "wallet-payments.read", "payments"),
        route("POST", "/orgs/:orgId/wallet-payments/sessions", "wallet-payments.manage", "payments"),
        route("GET", "/orgs/:orgId/wallet-payments/transactions", "wallet-payments.read", "payments"),
        route("GET", "/orgs/:orgId/wallet-payments/transactions/:transactionId", "wallet-payments.read", "payments"),
        route("POST", "/orgs/:orgId/wallet-payments/transactions/:transactionId/query", "wallet-payments.manage", "payments"),
        route("POST", "/orgs/:orgId/wallet-payments/transactions/:transactionId/cancel", "wallet-payments.manage", "payments"),
        route("POST", "/orgs/:orgId/wallet-payments/transactions/:transactionId/refunds", "wallet-payments.manage", "payments"),
        route("GET", "/orgs/:orgId/wallet-payments/refunds", "wallet-payments.read", "payments"),
        route("GET", "/orgs/:orgId/wallet-payments/settings", "wallet-payments.read", "payments"),
        route("POST", "/orgs/:orgId/wallet-payments/webhooks/:provider", "public", "payments"),
    ],
    "bank-qr-payments": [
        route("GET", "/orgs/:orgId/bank-qr-payments/dashboard", "bank-qr-payments.read", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/providers", "bank-qr-payments.read", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/connections", "bank-qr-payments.read", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/banks", "bank-qr-payments.read", "payments"),
        route("POST", "/orgs/:orgId/bank-qr-payments/sessions", "bank-qr-payments.manage", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/transactions", "bank-qr-payments.read", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/transactions/:transactionId", "bank-qr-payments.read", "payments"),
        route("POST", "/orgs/:orgId/bank-qr-payments/transactions/:transactionId/query", "bank-qr-payments.manage", "payments"),
        route("POST", "/orgs/:orgId/bank-qr-payments/transactions/:transactionId/cancel", "bank-qr-payments.manage", "payments"),
        route("POST", "/orgs/:orgId/bank-qr-payments/transactions/:transactionId/refunds", "bank-qr-payments.manage", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/refunds", "bank-qr-payments.read", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/reconciliation", "bank-qr-payments.read", "payments"),
        route("POST", "/orgs/:orgId/bank-qr-payments/reconciliation/:itemId/resolve", "bank-qr-payments.manage", "payments"),
        route("GET", "/orgs/:orgId/bank-qr-payments/settings", "bank-qr-payments.read", "payments"),
        route("POST", "/orgs/:orgId/bank-qr-payments/webhooks/:provider", "public", "payments"),
    ],
    notifications: [
        route("GET", "/orgs/:orgId/notifications", "notifications.read", "NOTIF"),
        route("GET", "/orgs/:orgId/notifications/summary", "notifications.read", "NOTIF"),
        route("GET", "/orgs/:orgId/notifications/changes", "notifications.read", "NOTIF"),
        route("GET", "/orgs/:orgId/notifications/preferences", "notifications.read", "NOTIF"),
        route("PATCH", "/orgs/:orgId/notifications/preferences", "notifications.manage", "NOTIF"),
        route("POST", "/orgs/:orgId/notifications/bulk", "notifications.manage", "NOTIF"),
        route("POST", "/orgs/:orgId/notifications/mark-all-read", "notifications.manage", "NOTIF"),
        route("POST", "/orgs/:orgId/notifications", "notifications.compose", "NOTIF"),
        route("GET", "/orgs/:orgId/notifications/:id", "notifications.read", "NOTIF"),
        route("PATCH", "/orgs/:orgId/notifications/:id", "notifications.manage", "NOTIF"),
        route("DELETE", "/orgs/:orgId/notifications/:id", "notifications.manage", "NOTIF"),
    ],
    "mer-platform": [
        route("GET", "/orgs/:orgId/mer-platform/dashboard", "mer-platform.read", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/settings", "mer-platform.read", "PLAT"),
        route("PUT", "/orgs/:orgId/mer-platform/settings", "mer-platform.manage", "PLAT"),
        route("POST", "/orgs/:orgId/mer-platform/settings/publish", "mer-platform.manage", "PLAT"),
        route("POST", "/orgs/:orgId/mer-platform/settings/unpublish", "mer-platform.manage", "PLAT"),
        route("POST", "/orgs/:orgId/mer-platform/items", "mer-platform.manage", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/items", "mer-platform.read", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/items/:itemId", "mer-platform.read", "PLAT"),
        route("PATCH", "/orgs/:orgId/mer-platform/items/:itemId", "mer-platform.manage", "PLAT"),
        route("DELETE", "/orgs/:orgId/mer-platform/items/:itemId", "mer-platform.manage", "PLAT"),
        route("POST", "/orgs/:orgId/mer-platform/items/:itemId/transition", "mer-platform.manage", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/submissions", "mer-platform.read", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/submissions/export.csv", "mer-platform.read", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/submissions/:submissionId", "mer-platform.read", "PLAT"),
        route("PATCH", "/orgs/:orgId/mer-platform/submissions/:submissionId", "mer-platform.manage", "PLAT"),
        route("POST", "/orgs/:orgId/mer-platform/media", "mer-platform.manage", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/media", "mer-platform.read", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/media/:mediaId", "mer-platform.read", "PLAT"),
        route("DELETE", "/orgs/:orgId/mer-platform/media/:mediaId", "mer-platform.manage", "PLAT"),
        route("GET", "/orgs/:orgId/mer-platform/history", "mer-platform.read", "PLAT"),
        route("POST", "/orgs/:orgId/mer-platform/seed-defaults", "mer-platform.manage", "PLAT"),
        route("GET", "/public/mer-platform/:siteKey/content", "public", "PLAT"),
        route("GET", "/public/mer-platform/:siteKey/items/:kind", "public", "PLAT"),
        route("POST", "/public/mer-platform/:siteKey/submissions", "public", "PLAT"),
        route("GET", "/public/mer-platform/:siteKey/media/:mediaId", "public", "PLAT"),
        route("GET", "/public/mer-platform/:siteKey/seo", "public", "PLAT"),
    ],
}
test("route inventory covers every catalog module with the ARCH-18 minimum surface", () => {
    for (const entry of MODULE_CATALOG) {
        const routes = ROUTE_INVENTORY[entry.slug]
        assert.ok(routes && routes.length > 0, `${entry.slug} has routes`)
        for (const r of routes!) {
            assert.ok(
                r.method && r.path.startsWith("/"),
                `${entry.slug} ${r.method} ${r.path}`,
            )
            assert.ok(
                r.permission.length > 0,
                `${entry.slug} ${r.path} permission`,
            )
        }
        // Every module exposes at least one read and follows the org-scoped base.
        assert.ok(
            routes!.some((r) => r.method === "GET"),
            `${entry.slug} has a GET route`,
        )
        assert.ok(
            routes!.every(
                (r) =>
                    r.path.startsWith("/orgs/:orgId/") ||
                    r.path.startsWith("/public/") ||
                    // CORE-01: the platform-admin surface is
                    // platform-scoped by design — tenants are its
                    // resources, not its caller scope.
                    r.path.startsWith("/platform/"),
            ),
            `${entry.slug} routes are org-scoped, public-storefront or platform-scoped`,
        )
    }
    // The ARCH-18 additions promised per module are all present.
    const added = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "ARCH-18").length
    assert.ok(added("catalog") >= 4, "catalog CRUD added")
    assert.ok(
        added("architecture-operations") >= 3,
        "trace list, metrics, registry added",
    )
    assert.ok(added("audit-activity") >= 2, "event detail + alerts added")
    assert.ok(added("user-accounts") >= 5, "list/get/profile/close added")
    assert.ok(added("product-seo") >= 3, "admin lists added")
    // The batch-2 modules register their full REST surface.
    const batch2 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "batch-2").length
    for (const slug of [
        "purchasing",
        "advanced-warehouse",
        "finance-receivables",
        "omnichannel",
        "b2b-sales",
    ]) {
        assert.ok(batch2(slug) >= 8, `${slug} batch-2 routes registered`)
    }
    // The batch-3 modules register their full REST surface.
    const batch3 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "batch-3").length
    for (const slug of [
        "hrm-payroll",
        "performance",
        "projects-tasks",
        "documents-approvals",
        "multi-company",
    ]) {
        assert.ok(batch3(slug) >= 8, `${slug} batch-3 routes registered`)
    }
    // The ARCH-22 sweep closed the remaining service-to-REST gaps:
    // single-record reads and lifecycle actions that services already
    // implemented but no controller exposed.
    const arch22 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "ARCH-22").length
    assert.equal(
        Object.values(ROUTE_INVENTORY)
            .flat()
            .filter((r) => r.since === "ARCH-22").length,
        17,
        "ARCH-22 added 17 routes",
    )
    for (const slug of [
        "accounting",
        "catalog-inventory",
        "pos-sales",
        "purchasing",
        "finance-receivables",
        "performance",
    ]) {
        assert.ok(arch22(slug) >= 1, `${slug} ARCH-22 gap closed`)
    }
    // The batch-4 industry modules register their full REST surface.
    const batch4 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "batch-4").length
    for (const slug of [
        "services-booking",
        "fnb-kitchen",
        "manufacturing-quality",
        "assets-maintenance",
        "delivery-cod",
    ]) {
        assert.ok(batch4(slug) >= 8, `${slug} batch-4 routes registered`)
    }
    // The batch-4b modules register their full REST surface.
    const batch4b = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "batch-4b").length
    for (const slug of [
        "marketing-automation",
        "support-warranty",
        "integrations-invoicing",
        "product-pim",
        "industry-packs",
        "automation-api",
    ]) {
        assert.ok(batch4b(slug) >= 6, `${slug} batch-4b routes registered`)
    }
    // The gap-1 fixes register the catalog variant surface (GAP-01),
    // the CRM spend-tier / points-ledger surface (GAP-05 + GAP-06),
    // the FIN consumer-installment surface (GAP-02) and the whole
    // trade-in module surface (GAP-03), plus the session-3 surfaces:
    // omnichannel pre-orders + click & collect (GAP-08 + GAP-11),
    // POS exchanges + buy-backs (GAP-12) and the INV new/used stock
    // split (GAP-13).
    const gap1 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "gap-1").length
    assert.equal(
        Object.values(ROUTE_INVENTORY)
            .flat()
            .filter((r) => r.since === "gap-1").length,
        42,
        "gap-1 added 42 routes (12 session 1 + 18 session 2 + 12 session 3)",
    )
    assert.ok(gap1("catalog") >= 5, "catalog GAP-01 variant routes")
    assert.ok(
        gap1("customer-crm") >= 7,
        "customer-crm GAP-05/06 benefit + points routes",
    )
    assert.ok(
        gap1("finance-receivables") >= 8,
        "finance-receivables GAP-02 installment routes",
    )
    assert.ok(gap1("trade-in") >= 10, "trade-in GAP-03 routes registered")
    assert.ok(
        gap1("omnichannel") >= 7,
        "omnichannel GAP-08/11 pre-order + click & collect routes",
    )
    assert.ok(gap1("pos-sales") >= 4, "pos-sales GAP-12 exchange routes")
    assert.ok(
        gap1("catalog-inventory") >= 1,
        "catalog-inventory GAP-13 by-condition route",
    )
    // Phase-2 Batch 3: social-live-commerce registers its full REST
    // surface, support-warranty gains the conversation-ticket surface
    // (SUP-TICKET-01) and marketing-automation the budget-cap +
    // abandoned-cart surface (MKT-PROMO-01 remainder, MKT-ABANDON-01).
    const phase2 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "phase-2").length
    assert.ok(
        phase2("social-live-commerce") >= 26,
        "social-live-commerce phase-2 routes registered",
    )
    assert.ok(
        phase2("support-warranty") >= 2,
        "support-warranty SUP-TICKET-01 routes registered",
    )
    assert.ok(
        phase2("marketing-automation") >= 5,
        "marketing-automation MKT leftover routes registered",
    )
    // Phase-2 Batch 4: ai-copilot registers its full REST surface,
    // accounting gains the ACC-EINVOICE-01 validation route and
    // social-live-commerce wires its four leftover service methods.
    assert.ok(
        phase2("ai-copilot") >= 13,
        "ai-copilot phase-2 routes registered",
    )
    assert.ok(
        phase2("accounting") >= 1,
        "accounting ACC-EINVOICE-01 route registered",
    )
    assert.ok(
        phase2("social-live-commerce") >= 30,
        "social-live-commerce leftover routes registered",
    )
    // Phase-2 Batch 5: supplier-portal registers its full REST
    // surface, purchasing gains the ASN draft-receipt list and
    // finance-receivables the FIN-REMIND-01 reminder surface.
    assert.ok(
        phase2("supplier-portal") >= 13,
        "supplier-portal phase-2 routes registered",
    )
    assert.ok(
        phase2("purchasing") >= 1,
        "purchasing draft-receipt route registered",
    )
    assert.ok(
        phase2("finance-receivables") >= 3,
        "finance-receivables FIN-REMIND-01 routes registered",
    )
    // Phase-2 Batch 6: customer-self-service registers its full REST
    // surface, customer-crm gains the CLV + winback surface
    // (CRM-CLV-01, CRM-WINBACK-01) and omnichannel the OMNI-PRICE-01
    // channel price-sync surface.
    assert.ok(
        phase2("customer-self-service") >= 13,
        "customer-self-service phase-2 routes registered",
    )
    assert.ok(
        phase2("customer-crm") >= 5,
        "customer-crm CRM-CLV-01 + CRM-WINBACK-01 routes registered",
    )
    assert.ok(
        phase2("omnichannel") >= 7,
        "omnichannel OMNI-PRICE-01 routes registered",
    )
    // Phase-2 Batch 7: reporting-alerts (DATA) and bi-budgeting (BI)
    // register their full REST surfaces in the operations group.
    assert.ok(
        phase2("reporting-alerts") >= 26,
        "reporting-alerts phase-2 routes registered",
    )
    assert.ok(
        phase2("bi-budgeting") >= 20,
        "bi-budgeting phase-2 routes registered",
    )
    // Phase-2 Batch 8: strategy-okr (STR), executive-workspace (WS)
    // and release-progress (REL) register their REST surfaces in the
    // operations group, and user-accounts gains USR-09 + the
    // role-permission preview (CORE-10-T1).
    assert.ok(
        phase2("strategy-okr") >= 16,
        "strategy-okr phase-2 routes registered",
    )
    assert.ok(
        phase2("executive-workspace") >= 9,
        "executive-workspace phase-2 routes registered",
    )
    assert.ok(
        phase2("release-progress") >= 10,
        "release-progress phase-2 routes registered",
    )
    assert.ok(
        phase2("user-accounts") >= 2,
        "user-accounts USR-09 + role preview routes registered",
    )
    // Phase-2 Batch 11 (PIM completion): catalog gains the PIM-01 SKU
    // rules + PIM-02 combo availability + unit conversion surface,
    // catalog-inventory the trade-unit balance read, pos-sales the
    // per-warehouse combo availability, and product-pim the PIM-03
    // channel profiles / versions / SKU mappings, PIM-04 price lists
    // + resolution, and PIM-05 rule sets + bulk publishing surface.
    assert.ok(phase2("catalog") >= 7, "catalog PIM-01/02 routes registered")
    assert.ok(
        phase2("catalog-inventory") >= 19,
        "catalog-inventory phase-2 routes registered",
    )
    assert.ok(
        phase2("pos-sales") >= 6,
        "pos-sales phase-2 routes registered",
    )
    assert.ok(
        phase2("product-pim") >= 20,
        "product-pim PIM-03/04/05 routes registered",
    )
    // Phase-2 Batch 12: platform-admin (CORE-01 tenant provisioning +
    // CORE-06 per-tenant branding) registers its platform-scoped
    // surface plus the one tenant-facing branding read.
    assert.ok(
        phase2("platform-admin") >= 8,
        "platform-admin CORE-01/06 routes registered",
    )
    // Phase-2 Batch 13: platform-seo (PSEO-01..15) registers the
    // whole-project SEO foundation surface under /orgs/:orgId/seo.
    // Phase-2 Batch 14: the search-visibility extension (PSEO-16..22)
    // adds sitelinks/searchbox, branches + GBP, regions, clusters
    // and SERP-feature routes on the same base path.
    assert.ok(
        phase2("platform-seo") >= 70,
        "platform-seo PSEO routes registered",
    )
    // Phase-2 Batch 16: growth-ai (GRW-01..14 + NC01..04) registers
    // its smart-commerce surface under /orgs/:orgId/growth-ai.
    assert.ok(
        phase2("growth-ai") >= 70,
        "growth-ai GRW routes registered",
    )
})
