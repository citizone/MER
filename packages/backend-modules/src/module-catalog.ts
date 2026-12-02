/**
 * Module classification & catalog taxonomy (CORE-11).
 *
 * Every backend module declares its classification here: the product
 * group (A–G), its tier (core / extended / industry), the package tiers
 * that include it, and the other catalog modules it depends on. Tenant
 * enablement is resolved through entitlements (CORE-05): a module is on
 * for a tenant when the tenant's package includes it and every declared
 * dependency is also enabled. See docs/module-classification.md.
 */
export type ModuleGroup = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type ModuleTier = 'core' | 'extended' | 'industry';

export type PackageTier = 'starter' | 'growth' | 'business' | 'enterprise';

export const ALL_PACKAGE_TIERS: readonly PackageTier[] = ['starter', 'growth', 'business', 'enterprise'];

export interface ModuleClassification {
  slug: string;
  name: string;
  group: ModuleGroup;
  tier: ModuleTier;
  packageTiers: readonly PackageTier[];
  dependencies: readonly string[];
}

const CORE_PLATFORM: Pick<ModuleClassification, 'group' | 'tier' | 'packageTiers'> = {
  group: 'G',
  tier: 'core',
  packageTiers: ALL_PACKAGE_TIERS,
};

export const MODULE_CATALOG: readonly ModuleClassification[] = [
  {
    slug: 'architecture-operations',
    name: 'Architecture & Operations',
    ...CORE_PLATFORM,
    dependencies: [],
  },
  {
    slug: 'catalog',
    name: 'Catalog & Inventory',
    group: 'E',
    tier: 'core',
    packageTiers: ALL_PACKAGE_TIERS,
    dependencies: [],
  },
  {
    slug: 'product-seo',
    name: 'Product SEO',
    group: 'E',
    tier: 'extended',
    packageTiers: ['growth', 'business', 'enterprise'],
    dependencies: ['catalog'],
  },
  {
    slug: 'audit-activity',
    name: 'Audit & Activity',
    ...CORE_PLATFORM,
    dependencies: ['architecture-operations'],
  },
  {
    slug: 'user-accounts',
    name: 'User Accounts',
    ...CORE_PLATFORM,
    dependencies: ['audit-activity'],
  },
];

export function getModuleClassification(slug: string): ModuleClassification | undefined {
  return MODULE_CATALOG.find((entry) => entry.slug === slug);
}

export function listModulesByGroup(group: ModuleGroup): ModuleClassification[] {
  return MODULE_CATALOG.filter((entry) => entry.group === group);
}

export function listModulesByTier(tier: ModuleTier): ModuleClassification[] {
  return MODULE_CATALOG.filter((entry) => entry.tier === tier);
}

/**
 * Entitlement check used with CORE-05: a module is available to a tenant
 * when the tenant's package tier includes the module. Dependency modules
 * must be checked the same way before the module is switched on.
 */
export function isModuleEnabledForPackage(slug: string, packageTier: PackageTier): boolean {
  const entry = getModuleClassification(slug);
  return entry !== undefined && entry.packageTiers.includes(packageTier);
}

const VALID_GROUPS: readonly string[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const VALID_TIERS: readonly string[] = ['core', 'extended', 'industry'];

/**
 * Structural validation of a catalog: unique slugs, valid group/tier,
 * at least one package tier, and every dependency present in the catalog.
 * Returns a list of problems (empty when the catalog is sound).
 */
export function validateModuleCatalog(catalog: readonly ModuleClassification[] = MODULE_CATALOG): string[] {
  const problems: string[] = [];
  const slugs = new Set<string>();
  for (const entry of catalog) {
    if (slugs.has(entry.slug)) problems.push(`Duplicate module slug: ${entry.slug}`);
    slugs.add(entry.slug);
    if (!VALID_GROUPS.includes(entry.group)) problems.push(`Module ${entry.slug} has invalid group: ${entry.group}`);
    if (!VALID_TIERS.includes(entry.tier)) problems.push(`Module ${entry.slug} has invalid tier: ${entry.tier}`);
    if (entry.packageTiers.length === 0) problems.push(`Module ${entry.slug} has no package tiers`);
  }
  for (const entry of catalog) {
    for (const dependency of entry.dependencies) {
      if (!slugs.has(dependency)) problems.push(`Module ${entry.slug} depends on unknown module: ${dependency}`);
    }
  }
  return problems;
}
