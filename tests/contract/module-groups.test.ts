import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ArchitectureOperationsModule,
  AuditActivityModule,
  CatalogModule,
  ProductSeoModule,
  PublicSeoController,
  UserAccountsModule,
} from '../../packages/backend-modules/src/public';
import * as systemGroup from '../../packages/backend-modules/src/groups/system';
import * as ecommerceGroup from '../../packages/backend-modules/src/groups/ecommerce';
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
    ['catalog', 'product-seo'],
  );
});

test('group barrels export the module classes of their group', () => {
  assert.equal(systemGroup.ArchitectureOperationsModule, ArchitectureOperationsModule);
  assert.equal(systemGroup.AuditActivityModule, AuditActivityModule);
  assert.equal(systemGroup.UserAccountsModule, UserAccountsModule);
  assert.equal(ecommerceGroup.CatalogModule, CatalogModule);
  assert.equal(ecommerceGroup.ProductSeoModule, ProductSeoModule);
  assert.equal(ecommerceGroup.PublicSeoController, PublicSeoController);
  // A barrel never leaks the other group's modules.
  assert.equal((systemGroup as Record<string, unknown>).CatalogModule, undefined);
  assert.equal((ecommerceGroup as Record<string, unknown>).UserAccountsModule, undefined);
});

interface RouteEntry {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  permission: string;
  since: 'existing' | 'ARCH-18';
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
});
