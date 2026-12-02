import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MODULE_CATALOG,
  getModuleClassification,
  isModuleEnabledForPackage,
  listModulesByGroup,
  validateModuleCatalog,
} from '../../packages/backend-modules/src/module-catalog';

const VALID_GROUPS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const VALID_TIERS = ['core', 'extended', 'industry'];

test('every catalog module declares a valid group, tier and package tiers', () => {
  assert.ok(MODULE_CATALOG.length >= 4);
  for (const entry of MODULE_CATALOG) {
    assert.ok(VALID_GROUPS.includes(entry.group), `${entry.slug} group`);
    assert.ok(VALID_TIERS.includes(entry.tier), `${entry.slug} tier`);
    assert.ok(entry.packageTiers.length > 0, `${entry.slug} package tiers`);
  }
  const slugs = MODULE_CATALOG.map((entry) => entry.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'slugs are unique');
});

test('every declared dependency exists in the catalog', () => {
  assert.deepEqual(validateModuleCatalog(), []);
  for (const entry of MODULE_CATALOG) {
    for (const dependency of entry.dependencies) {
      assert.ok(getModuleClassification(dependency), `${entry.slug} -> ${dependency}`);
    }
  }
});

test('the platform modules are classified as group G, tier core', () => {
  for (const slug of ['architecture-operations', 'user-accounts', 'audit-activity']) {
    const entry = getModuleClassification(slug);
    assert.equal(entry?.group, 'G', slug);
    assert.equal(entry?.tier, 'core', slug);
  }
  assert.deepEqual(
    listModulesByGroup('G').map((entry) => entry.slug).sort(),
    ['architecture-operations', 'audit-activity', 'user-accounts'],
  );
  assert.equal(getModuleClassification('user-accounts')?.dependencies.includes('audit-activity'), true);
});

test('entitlement lookup follows package tiers', () => {
  assert.equal(isModuleEnabledForPackage('user-accounts', 'starter'), true);
  assert.equal(isModuleEnabledForPackage('audit-activity', 'enterprise'), true);
  assert.equal(isModuleEnabledForPackage('does-not-exist', 'starter'), false);
});
