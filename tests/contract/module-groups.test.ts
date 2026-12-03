import assert from "node:assert/strict";
import test from "node:test";
import {
    AdvancedWarehouseModule,
    ArchitectureOperationsModule,
    AuditActivityModule,
    B2bSalesModule,
    CatalogModule,
    DocumentsApprovalsModule,
    FinanceReceivablesModule,
    HrmPayrollModule,
    MultiCompanyModule,
    OmnichannelModule,
    PerformanceModule,
    ProductSeoModule,
    ProjectsTasksModule,
    PublicSeoController,
    PurchasingModule,
    UserAccountsModule,
} from "../../packages/backend-modules/src/public";
import * as systemGroup from "../../packages/backend-modules/src/groups/system";
import * as ecommerceGroup from "../../packages/backend-modules/src/groups/ecommerce";
import * as supplyGroup from "../../packages/backend-modules/src/groups/supply";
import * as financeGroup from "../../packages/backend-modules/src/groups/finance";
import * as salesGroup from "../../packages/backend-modules/src/groups/sales";
import * as peopleGroup from "../../packages/backend-modules/src/groups/people";
import * as operationsGroup from "../../packages/backend-modules/src/groups/operations";
import {
    GROUP_FOLDERS,
    MODULE_CATALOG,
    listModulesByFolder,
} from "../../packages/backend-modules/src/module-catalog";

/**
 * ARCH-18 group taxonomy: modules live in group folders, the catalog's
 * folder field matches GROUP_FOLDERS, and each group barrel exports the
 * module classes of its group. The package root keeps re-exporting the
 * same names so existing consumers (apps/api) are untouched.
 */
test("group folders match the catalog classification", () => {
    for (const entry of MODULE_CATALOG) {
        assert.equal(entry.folder, GROUP_FOLDERS[entry.slug], entry.slug);
    }
    assert.deepEqual(
        listModulesByFolder("system")
            .map((entry) => entry.slug)
            .sort(),
        [
            "architecture-operations",
            "audit-activity",
            "multi-company",
            "user-accounts",
        ],
    );
    assert.deepEqual(
        listModulesByFolder("people")
            .map((entry) => entry.slug)
            .sort(),
        ["hrm-payroll", "performance"],
    );
    assert.deepEqual(
        listModulesByFolder("operations")
            .map((entry) => entry.slug)
            .sort(),
        ["documents-approvals", "projects-tasks"],
    );
    assert.deepEqual(
        listModulesByFolder("ecommerce")
            .map((entry) => entry.slug)
            .sort(),
        ["catalog", "omnichannel", "product-seo"],
    );
    assert.deepEqual(
        listModulesByFolder("supply")
            .map((entry) => entry.slug)
            .sort(),
        ["advanced-warehouse", "catalog-inventory", "purchasing"],
    );
    assert.deepEqual(
        listModulesByFolder("finance")
            .map((entry) => entry.slug)
            .sort(),
        ["accounting", "finance-receivables"],
    );
    assert.deepEqual(
        listModulesByFolder("sales")
            .map((entry) => entry.slug)
            .sort(),
        ["b2b-sales", "customer-crm", "pos-sales"],
    );
});

test("group barrels export the module classes of their group", () => {
    assert.equal(
        systemGroup.ArchitectureOperationsModule,
        ArchitectureOperationsModule,
    );
    assert.equal(systemGroup.AuditActivityModule, AuditActivityModule);
    assert.equal(systemGroup.UserAccountsModule, UserAccountsModule);
    assert.equal(ecommerceGroup.CatalogModule, CatalogModule);
    assert.equal(ecommerceGroup.ProductSeoModule, ProductSeoModule);
    assert.equal(ecommerceGroup.PublicSeoController, PublicSeoController);
    // Batch-2 modules are exported by their own group barrels.
    assert.equal(supplyGroup.PurchasingModule, PurchasingModule);
    assert.equal(supplyGroup.AdvancedWarehouseModule, AdvancedWarehouseModule);
    assert.equal(
        financeGroup.FinanceReceivablesModule,
        FinanceReceivablesModule,
    );
    assert.equal(ecommerceGroup.OmnichannelModule, OmnichannelModule);
    assert.equal(salesGroup.B2bSalesModule, B2bSalesModule);
    // Batch-3 modules are exported by their own group barrels.
    assert.equal(systemGroup.MultiCompanyModule, MultiCompanyModule);
    assert.equal(peopleGroup.HrmPayrollModule, HrmPayrollModule);
    assert.equal(peopleGroup.PerformanceModule, PerformanceModule);
    assert.equal(operationsGroup.ProjectsTasksModule, ProjectsTasksModule);
    assert.equal(
        operationsGroup.DocumentsApprovalsModule,
        DocumentsApprovalsModule,
    );
    // A barrel never leaks the other group's modules.
    assert.equal(
        (systemGroup as Record<string, unknown>).CatalogModule,
        undefined,
    );
    assert.equal(
        (ecommerceGroup as Record<string, unknown>).UserAccountsModule,
        undefined,
    );
    assert.equal(
        (supplyGroup as Record<string, unknown>).B2bSalesModule,
        undefined,
    );
    assert.equal(
        (salesGroup as Record<string, unknown>).PurchasingModule,
        undefined,
    );
    assert.equal(
        (peopleGroup as Record<string, unknown>).MultiCompanyModule,
        undefined,
    );
    assert.equal(
        (operationsGroup as Record<string, unknown>).HrmPayrollModule,
        undefined,
    );
});

interface RouteEntry {
    method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    path: string;
    permission: string;
    since: "existing" | "ARCH-18" | "batch-2" | "batch-3" | "ARCH-22";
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
});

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
        route("GET", "/public/:storefront/products/:slug", "public"),
        route("GET", "/public/:storefront/categories/:slug", "public"),
        route("GET", "/public/:storefront/tags/:slug", "public"),
        route("GET", "/public/:storefront/sitemap.xml", "public"),
        route("GET", "/public/:storefront/sitemaps/:fileName", "public"),
        route("GET", "/public/:storefront/robots.txt", "public"),
        route("GET", "/public/:storefront/feeds/google-merchant.xml", "public"),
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
    ],
    "customer-crm": [
        route("POST", "/orgs/:orgId/customers", "customer-crm.manage"),
        route("GET", "/orgs/:orgId/customers", "customer-crm.read"),
        route("POST", "/orgs/:orgId/customers/segments", "customer-crm.manage"),
        route("GET", "/orgs/:orgId/customers/segments", "customer-crm.read"),
        route("POST", "/orgs/:orgId/customers/merge", "customer-crm.manage"),
        route("GET", "/orgs/:orgId/customers/:customerId", "customer-crm.read"),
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
    ],
};

test("route inventory covers every catalog module with the ARCH-18 minimum surface", () => {
    for (const entry of MODULE_CATALOG) {
        const routes = ROUTE_INVENTORY[entry.slug];
        assert.ok(routes && routes.length > 0, `${entry.slug} has routes`);
        for (const r of routes!) {
            assert.ok(
                r.method && r.path.startsWith("/"),
                `${entry.slug} ${r.method} ${r.path}`,
            );
            assert.ok(
                r.permission.length > 0,
                `${entry.slug} ${r.path} permission`,
            );
        }
        // Every module exposes at least one read and follows the org-scoped base.
        assert.ok(
            routes!.some((r) => r.method === "GET"),
            `${entry.slug} has a GET route`,
        );
        assert.ok(
            routes!.every(
                (r) =>
                    r.path.startsWith("/orgs/:orgId/") ||
                    r.path.startsWith("/public/"),
            ),
            `${entry.slug} routes are org-scoped or public-storefront`,
        );
    }
    // The ARCH-18 additions promised per module are all present.
    const added = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "ARCH-18").length;
    assert.ok(added("catalog") >= 4, "catalog CRUD added");
    assert.ok(
        added("architecture-operations") >= 3,
        "trace list, metrics, registry added",
    );
    assert.ok(added("audit-activity") >= 2, "event detail + alerts added");
    assert.ok(added("user-accounts") >= 5, "list/get/profile/close added");
    assert.ok(added("product-seo") >= 3, "admin lists added");
    // The batch-2 modules register their full REST surface.
    const batch2 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "batch-2").length;
    for (const slug of [
        "purchasing",
        "advanced-warehouse",
        "finance-receivables",
        "omnichannel",
        "b2b-sales",
    ]) {
        assert.ok(batch2(slug) >= 8, `${slug} batch-2 routes registered`);
    }
    // The batch-3 modules register their full REST surface.
    const batch3 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "batch-3").length;
    for (const slug of [
        "hrm-payroll",
        "performance",
        "projects-tasks",
        "documents-approvals",
        "multi-company",
    ]) {
        assert.ok(batch3(slug) >= 8, `${slug} batch-3 routes registered`);
    }
    // The ARCH-22 sweep closed the remaining service-to-REST gaps:
    // single-record reads and lifecycle actions that services already
    // implemented but no controller exposed.
    const arch22 = (slug: string) =>
        ROUTE_INVENTORY[slug]!.filter((r) => r.since === "ARCH-22").length;
    assert.equal(
        Object.values(ROUTE_INVENTORY)
            .flat()
            .filter((r) => r.since === "ARCH-22").length,
        17,
        "ARCH-22 added 17 routes",
    );
    for (const slug of [
        "accounting",
        "catalog-inventory",
        "pos-sales",
        "purchasing",
        "finance-receivables",
        "performance",
    ]) {
        assert.ok(arch22(slug) >= 1, `${slug} ARCH-22 gap closed`);
    }
});
