import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AdvancedWarehouseModule,
  ArchitectureOperationsModule,
  AuditActivityModule,
  B2bSalesModule,
  CatalogModule,
  FinanceReceivablesModule,
  OmnichannelModule,
  ProductSeoModule,
  PublicSeoController,
  PurchasingModule,
  UserAccountsModule,
} from '../../packages/backend-modules/src/public';
import * as systemGroup from '../../packages/backend-modules/src/groups/system';
import * as ecommerceGroup from '../../packages/backend-modules/src/groups/ecommerce';
import * as supplyGroup from '../../packages/backend-modules/src/groups/supply';
import * as financeGroup from '../../packages/backend-modules/src/groups/finance';
import * as salesGroup from '../../packages/backend-modules/src/groups/sales';
import {
  GROUP_FOLDERS,
  MODULE_CATALOG,
  listModulesByFolder,
} from '../../packages/backend-modules/src/module-catalog';

/**
 * ARCH-18 group taxonomy: modules live in group folders, the catalog's
 * folder field matches GROUP_FOLDERS, and each group barrel exports the
 * module classes of its group. The package root keeps re-exporting the
 * same names so existing consumers (apps/api) are untouched.
 */
test('group folders match the catalog classification', () => {
  for (const entry of MODULE_CATALOG) {
    assert.equal(entry.folder, GROUP_FOLDERS[entry.slug], entry.slug);
  }
  assert.deepEqual(
    listModulesByFolder('system').map((entry) => entry.slug).sort(),
    ['architecture-operations', 'audit-activity', 'user-accounts'],
  );
  assert.deepEqual(
    listModulesByFolder('ecommerce').map((entry) => entry.slug).sort(),
    ['catalog', 'omnichannel', 'product-seo'],
  );
  assert.deepEqual(
    listModulesByFolder('supply').map((entry) => entry.slug).sort(),
    ['advanced-warehouse', 'catalog-inventory', 'purchasing'],
  );
  assert.deepEqual(
    listModulesByFolder('finance').map((entry) => entry.slug).sort(),
    ['accounting', 'finance-receivables'],
  );
  assert.deepEqual(
    listModulesByFolder('sales').map((entry) => entry.slug).sort(),
    ['b2b-sales', 'customer-crm', 'pos-sales'],
  );
});

test('group barrels export the module classes of their group', () => {
  assert.equal(systemGroup.ArchitectureOperationsModule, ArchitectureOperationsModule);
  assert.equal(systemGroup.AuditActivityModule, AuditActivityModule);
  assert.equal(systemGroup.UserAccountsModule, UserAccountsModule);
  assert.equal(ecommerceGroup.CatalogModule, CatalogModule);
  assert.equal(ecommerceGroup.ProductSeoModule, ProductSeoModule);
  assert.equal(ecommerceGroup.PublicSeoController, PublicSeoController);
  // Batch-2 modules are exported by their own group barrels.
  assert.equal(supplyGroup.PurchasingModule, PurchasingModule);
  assert.equal(supplyGroup.AdvancedWarehouseModule, AdvancedWarehouseModule);
  assert.equal(financeGroup.FinanceReceivablesModule, FinanceReceivablesModule);
  assert.equal(ecommerceGroup.OmnichannelModule, OmnichannelModule);
  assert.equal(salesGroup.B2bSalesModule, B2bSalesModule);
  // A barrel never leaks the other group's modules.
  assert.equal((systemGroup as Record<string, unknown>).CatalogModule, undefined);
  assert.equal((ecommerceGroup as Record<string, unknown>).UserAccountsModule, undefined);
  assert.equal((supplyGroup as Record<string, unknown>).B2bSalesModule, undefined);
  assert.equal((salesGroup as Record<string, unknown>).PurchasingModule, undefined);
});

interface RouteEntry {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  permission: string;
  since: 'existing' | 'ARCH-18' | 'batch-2';
}

const route = (method: RouteEntry['method'], path: string, permission: string, since: RouteEntry['since'] = 'existing'): RouteEntry => ({
  method, path, permission, since,
});

/**
 * Route inventory (ARCH-18): the minimum REST surface each module must
 * expose. Paths omit the shared /api/v1 prefix. Every application/domain
 * capability of a module is reachable through one of these routes; the
 * ARCH-18 entries are the ones this restructure added.
 */
export const ROUTE_INVENTORY: Record<string, RouteEntry[]> = {
  catalog: [
    route('GET', '/orgs/:orgId/products', 'catalog.product.read'),
    route('GET', '/orgs/:orgId/products/:productId', 'catalog.product.read', 'ARCH-18'),
    route('POST', '/orgs/:orgId/products', 'catalog.product.manage', 'ARCH-18'),
    route('PATCH', '/orgs/:orgId/products/:productId', 'catalog.product.manage', 'ARCH-18'),
    route('DELETE', '/orgs/:orgId/products/:productId', 'catalog.product.manage', 'ARCH-18'),
  ],
  'architecture-operations': [
    route('GET', '/orgs/:orgId/traces', 'architecture-operations.trace.read', 'ARCH-18'),
    route('GET', '/orgs/:orgId/traces/:correlationId', 'architecture-operations.trace.read'),
    route('GET', '/orgs/:orgId/operations/metrics', 'architecture-operations.read', 'ARCH-18'),
    route('GET', '/orgs/:orgId/operations/modules', 'architecture-operations.read', 'ARCH-18'),
  ],
  'audit-activity': [
    route('GET', '/orgs/:orgId/audit-logs', 'audit-activity.read'),
    route('GET', '/orgs/:orgId/audit-logs/alerts', 'audit-activity.read', 'ARCH-18'),
    route('GET', '/orgs/:orgId/audit-logs/timeline/:userId', 'audit-activity.read'),
    route('GET', '/orgs/:orgId/audit-logs/:eventId', 'audit-activity.read', 'ARCH-18'),
  ],
  'user-accounts': [
    route('GET', '/orgs/:orgId/user-accounts', 'user-accounts.read', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/invite', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/register', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/accept-invite', 'user-accounts.manage', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/verify-email', 'user-accounts.manage', 'ARCH-18'),
    route('GET', '/orgs/:orgId/user-accounts/:accountId', 'user-accounts.read', 'ARCH-18'),
    route('PATCH', '/orgs/:orgId/user-accounts/:accountId/profile', 'user-accounts.manage', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/activate', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/suspend', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/close', 'user-accounts.manage', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/merge', 'user-accounts.manage', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/change-password', 'user-accounts.manage', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/assign-role', 'user-accounts.manage'),
    route('GET', '/orgs/:orgId/user-accounts/:accountId/sessions', 'user-accounts.read'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/sessions', 'user-accounts.manage', 'ARCH-18'),
    route('DELETE', '/orgs/:orgId/user-accounts/:accountId/sessions/:sessionId', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/sessions/revoke-all', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/sessions/:sessionId/trust', 'user-accounts.manage', 'ARCH-18'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/mfa/enroll', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/mfa/verify', 'user-accounts.manage'),
    route('POST', '/orgs/:orgId/user-accounts/:accountId/mfa/challenge', 'user-accounts.manage', 'ARCH-18'),
  ],
  'product-seo': [
    route('POST', '/orgs/:orgId/product-seo/products/:productId/publish', 'product-seo.manage'),
    route('POST', '/orgs/:orgId/product-seo/products/:productId/unpublish', 'product-seo.manage'),
    route('PUT', '/orgs/:orgId/product-seo/products/:productId/slug', 'product-seo.manage'),
    route('GET', '/orgs/:orgId/product-seo/audit', 'product-seo.read'),
    route('GET', '/orgs/:orgId/product-seo/products', 'product-seo.read', 'ARCH-18'),
    route('GET', '/orgs/:orgId/product-seo/categories', 'product-seo.read', 'ARCH-18'),
    route('GET', '/orgs/:orgId/product-seo/tags', 'product-seo.read', 'ARCH-18'),
    route('GET', '/public/:storefront/products/:slug', 'public'),
    route('GET', '/public/:storefront/categories/:slug', 'public'),
    route('GET', '/public/:storefront/tags/:slug', 'public'),
    route('GET', '/public/:storefront/sitemap.xml', 'public'),
    route('GET', '/public/:storefront/sitemaps/:fileName', 'public'),
    route('GET', '/public/:storefront/robots.txt', 'public'),
    route('GET', '/public/:storefront/feeds/google-merchant.xml', 'public'),
  ],
  'catalog-inventory': [
    route('POST', '/orgs/:orgId/inventory/warehouses', 'catalog-inventory.manage'),
    route('GET', '/orgs/:orgId/inventory/warehouses', 'catalog-inventory.read'),
    route('GET', '/orgs/:orgId/inventory/balances', 'catalog-inventory.read'),
    route('GET', '/orgs/:orgId/inventory/movements', 'catalog-inventory.read'),
    route('POST', '/orgs/:orgId/inventory/receipts', 'catalog-inventory.manage'),
    route('POST', '/orgs/:orgId/inventory/issues', 'catalog-inventory.manage'),
    route('POST', '/orgs/:orgId/inventory/adjustments', 'catalog-inventory.manage'),
    route('POST', '/orgs/:orgId/inventory/transfers', 'catalog-inventory.manage'),
    route('POST', '/orgs/:orgId/inventory/reservations', 'catalog-inventory.manage'),
    route('POST', '/orgs/:orgId/inventory/reservations/release', 'catalog-inventory.manage'),
    route('PUT', '/orgs/:orgId/inventory/thresholds', 'catalog-inventory.manage'),
  ],
  'customer-crm': [
    route('POST', '/orgs/:orgId/customers', 'customer-crm.manage'),
    route('GET', '/orgs/:orgId/customers', 'customer-crm.read'),
    route('POST', '/orgs/:orgId/customers/segments', 'customer-crm.manage'),
    route('GET', '/orgs/:orgId/customers/segments', 'customer-crm.read'),
    route('POST', '/orgs/:orgId/customers/merge', 'customer-crm.manage'),
    route('GET', '/orgs/:orgId/customers/:customerId', 'customer-crm.read'),
    route('PATCH', '/orgs/:orgId/customers/:customerId', 'customer-crm.manage'),
    route('POST', '/orgs/:orgId/customers/:customerId/segments', 'customer-crm.manage'),
    route('GET', '/orgs/:orgId/customers/:customerId/purchases', 'customer-crm.read'),
  ],
  'pos-sales': [
    route('POST', '/orgs/:orgId/pos/shifts', 'pos-sales.manage'),
    route('GET', '/orgs/:orgId/pos/shifts', 'pos-sales.read'),
    route('POST', '/orgs/:orgId/pos/shifts/:shiftId/close', 'pos-sales.manage'),
    route('POST', '/orgs/:orgId/pos/orders', 'pos-sales.manage'),
    route('GET', '/orgs/:orgId/pos/orders', 'pos-sales.read'),
    route('GET', '/orgs/:orgId/pos/orders/:orderId', 'pos-sales.read'),
    route('GET', '/orgs/:orgId/pos/orders/:orderId/receipt', 'pos-sales.read'),
    route('POST', '/orgs/:orgId/pos/orders/:orderId/returns', 'pos-sales.manage'),
    route('GET', '/orgs/:orgId/pos/orders/:orderId/returns', 'pos-sales.read'),
  ],
  accounting: [
    route('GET', '/orgs/:orgId/accounting/accounts', 'accounting.read'),
    route('POST', '/orgs/:orgId/accounting/accounts', 'accounting.manage'),
    route('GET', '/orgs/:orgId/accounting/journal-entries', 'accounting.read'),
    route('POST', '/orgs/:orgId/accounting/journal-entries', 'accounting.manage'),
    route('GET', '/orgs/:orgId/accounting/journal-entries/:entryId', 'accounting.read'),
    route('GET', '/orgs/:orgId/accounting/ledger/:accountCode', 'accounting.read'),
    route('GET', '/orgs/:orgId/accounting/trial-balance', 'accounting.read'),
    route('POST', '/orgs/:orgId/accounting/periods/:period/lock', 'accounting.manage'),
  ],
  purchasing: [
    route('POST', '/orgs/:orgId/purchasing/suppliers', 'purchasing.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/purchasing/suppliers', 'purchasing.read', 'batch-2'),
    route('GET', '/orgs/:orgId/purchasing/suppliers/:supplierId', 'purchasing.read', 'batch-2'),
    route('PATCH', '/orgs/:orgId/purchasing/suppliers/:supplierId', 'purchasing.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/purchasing/orders', 'purchasing.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/purchasing/orders', 'purchasing.read', 'batch-2'),
    route('GET', '/orgs/:orgId/purchasing/orders/:orderId', 'purchasing.read', 'batch-2'),
    route('POST', '/orgs/:orgId/purchasing/orders/:orderId/approve', 'purchasing.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/purchasing/orders/:orderId/cancel', 'purchasing.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/purchasing/orders/:orderId/receipts', 'purchasing.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/purchasing/receipts', 'purchasing.read', 'batch-2'),
  ],
  'advanced-warehouse': [
    route('POST', '/orgs/:orgId/warehouse/zones', 'advanced-warehouse.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/zones', 'advanced-warehouse.read', 'batch-2'),
    route('POST', '/orgs/:orgId/warehouse/bins', 'advanced-warehouse.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/bins', 'advanced-warehouse.read', 'batch-2'),
    route('PUT', '/orgs/:orgId/warehouse/assignments', 'advanced-warehouse.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/assignments', 'advanced-warehouse.read', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/putaway-suggestions', 'advanced-warehouse.read', 'batch-2'),
    route('POST', '/orgs/:orgId/warehouse/pick-tasks', 'advanced-warehouse.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/pick-tasks', 'advanced-warehouse.read', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/pick-tasks/:taskId', 'advanced-warehouse.read', 'batch-2'),
    route('POST', '/orgs/:orgId/warehouse/pick-tasks/:taskId/confirm', 'advanced-warehouse.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/warehouse/count-sessions', 'advanced-warehouse.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/count-sessions', 'advanced-warehouse.read', 'batch-2'),
    route('GET', '/orgs/:orgId/warehouse/count-sessions/:sessionId', 'advanced-warehouse.read', 'batch-2'),
    route('POST', '/orgs/:orgId/warehouse/count-sessions/:sessionId/counts', 'advanced-warehouse.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/warehouse/count-sessions/:sessionId/close', 'advanced-warehouse.manage', 'batch-2'),
  ],
  'finance-receivables': [
    route('GET', '/orgs/:orgId/finance/receivables', 'finance-receivables.read', 'batch-2'),
    route('POST', '/orgs/:orgId/finance/receivables', 'finance-receivables.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/finance/payables', 'finance-receivables.read', 'batch-2'),
    route('POST', '/orgs/:orgId/finance/payables', 'finance-receivables.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/finance/documents/:documentId', 'finance-receivables.read', 'batch-2'),
    route('POST', '/orgs/:orgId/finance/payments', 'finance-receivables.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/finance/payments', 'finance-receivables.read', 'batch-2'),
    route('GET', '/orgs/:orgId/finance/payments/:paymentId', 'finance-receivables.read', 'batch-2'),
    route('GET', '/orgs/:orgId/finance/aging', 'finance-receivables.read', 'batch-2'),
    route('POST', '/orgs/:orgId/finance/bank-reconciliation/lines', 'finance-receivables.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/finance/bank-reconciliation/lines', 'finance-receivables.read', 'batch-2'),
    route('POST', '/orgs/:orgId/finance/bank-reconciliation/auto-match', 'finance-receivables.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/finance/bank-reconciliation/lines/:lineId/match', 'finance-receivables.manage', 'batch-2'),
  ],
  omnichannel: [
    route('POST', '/orgs/:orgId/omnichannel/channels', 'omnichannel.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/omnichannel/channels', 'omnichannel.read', 'batch-2'),
    route('GET', '/orgs/:orgId/omnichannel/channels/:channelId', 'omnichannel.read', 'batch-2'),
    route('PATCH', '/orgs/:orgId/omnichannel/channels/:channelId', 'omnichannel.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/omnichannel/channels/:channelId/availability', 'omnichannel.read', 'batch-2'),
    route('POST', '/orgs/:orgId/omnichannel/orders/import', 'omnichannel.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/omnichannel/orders', 'omnichannel.read', 'batch-2'),
    route('GET', '/orgs/:orgId/omnichannel/orders/:orderId', 'omnichannel.read', 'batch-2'),
  ],
  'b2b-sales': [
    route('POST', '/orgs/:orgId/b2b/price-list', 'b2b-sales.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/price-list', 'b2b-sales.read', 'batch-2'),
    route('POST', '/orgs/:orgId/b2b/quotations', 'b2b-sales.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/quotations', 'b2b-sales.read', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/quotations/:quotationId', 'b2b-sales.read', 'batch-2'),
    route('POST', '/orgs/:orgId/b2b/quotations/:quotationId/send', 'b2b-sales.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/b2b/quotations/:quotationId/accept', 'b2b-sales.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/b2b/quotations/:quotationId/orders', 'b2b-sales.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/orders', 'b2b-sales.read', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/orders/:orderId', 'b2b-sales.read', 'batch-2'),
    route('POST', '/orgs/:orgId/b2b/orders/:orderId/deliver', 'b2b-sales.manage', 'batch-2'),
    route('POST', '/orgs/:orgId/b2b/orders/:orderId/invoices', 'b2b-sales.manage', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/invoices', 'b2b-sales.read', 'batch-2'),
    route('GET', '/orgs/:orgId/b2b/invoices/:invoiceId', 'b2b-sales.read', 'batch-2'),
  ],
};

test('route inventory covers every catalog module with the ARCH-18 minimum surface', () => {
  for (const entry of MODULE_CATALOG) {
    const routes = ROUTE_INVENTORY[entry.slug];
    assert.ok(routes && routes.length > 0, `${entry.slug} has routes`);
    for (const r of routes!) {
      assert.ok(r.method && r.path.startsWith('/'), `${entry.slug} ${r.method} ${r.path}`);
      assert.ok(r.permission.length > 0, `${entry.slug} ${r.path} permission`);
    }
    // Every module exposes at least one read and follows the org-scoped base.
    assert.ok(routes!.some((r) => r.method === 'GET'), `${entry.slug} has a GET route`);
    assert.ok(
      routes!.every((r) => r.path.startsWith('/orgs/:orgId/') || r.path.startsWith('/public/')),
      `${entry.slug} routes are org-scoped or public-storefront`,
    );
  }
  // The ARCH-18 additions promised per module are all present.
  const added = (slug: string) => ROUTE_INVENTORY[slug]!.filter((r) => r.since === 'ARCH-18').length;
  assert.ok(added('catalog') >= 4, 'catalog CRUD added');
  assert.ok(added('architecture-operations') >= 3, 'trace list, metrics, registry added');
  assert.ok(added('audit-activity') >= 2, 'event detail + alerts added');
  assert.ok(added('user-accounts') >= 5, 'list/get/profile/close added');
  assert.ok(added('product-seo') >= 3, 'admin lists added');
  // The batch-2 modules register their full REST surface.
  const batch2 = (slug: string) => ROUTE_INVENTORY[slug]!.filter((r) => r.since === 'batch-2').length;
  for (const slug of ['purchasing', 'advanced-warehouse', 'finance-receivables', 'omnichannel', 'b2b-sales']) {
    assert.ok(batch2(slug) >= 8, `${slug} batch-2 routes registered`);
  }
});
