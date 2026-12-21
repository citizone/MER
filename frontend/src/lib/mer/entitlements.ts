import { merDelete, merGet, merPost, merPut, type PageResult } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// Package entitlements + solution composer API (Platform P0), org-scoped
// under platform-core. The package tier itself is operator-assigned
// (platform-admin); this surface reads the effective entitlement, edits
// overrides/quotas, and composes/saves solutions (a contact block
// captures a real CRM lead server-side).
// ─────────────────────────────────────────────────────────────────────────────

export type PackageTier = "starter" | "growth" | "business" | "enterprise";
export type QuotaKey = "activeUsers" | "orders30d" | "products" | "storageMb";
export type PackageQuotas = Record<QuotaKey, number | null>;

export interface PackageDefinition {
  tier: PackageTier;
  modules: string[];
  moduleCount: number;
  quotas: PackageQuotas;
}

export interface ModuleEntitlement {
  slug: string;
  name: string;
  group: string;
  tier: string;
  core: boolean;
  entitled: boolean;
  reason: string;
  missingDependencies: string[];
}

export interface EffectiveEntitlements {
  tenantId: string;
  packageTier: PackageTier;
  packageTierSource: "platform-registry" | "default";
  modules: ModuleEntitlement[];
  entitledCount: number;
  totalModules: number;
  quotas: PackageQuotas;
  quotaSources: Record<QuotaKey, "package" | "override">;
  moduleOverrides: Record<string, boolean>;
  quotaOverrides: Partial<Record<QuotaKey, number | null>>;
  version: number;
  updatedAt: number | null;
  updatedBy: string | null;
}

export interface EntitlementsDashboard {
  packages: PackageDefinition[];
  effective: EffectiveEntitlements;
}

const base = (orgId: string) => `/orgs/${orgId}/platform-core`;

export async function getEntitlements(
  orgId: string
): Promise<EntitlementsDashboard> {
  return merGet<EntitlementsDashboard>(`${base(orgId)}/entitlements`);
}

export async function updateEntitlements(
  orgId: string,
  body: {
    moduleOverrides: Record<string, boolean>;
    quotaOverrides: Partial<Record<QuotaKey, number | null>>;
  }
): Promise<EffectiveEntitlements> {
  return merPut<EffectiveEntitlements>(`${base(orgId)}/entitlements`, body);
}

export interface ComposerOptions {
  industryPacks: {
    code: string;
    name: string;
    nameKey: string | null;
    industry: string;
    recommendedModules: string[];
  }[];
  scales: { scale: string; minimumTier: PackageTier }[];
  modules: {
    slug: string;
    name: string;
    group: string;
    tier: string;
    core: boolean;
    packageTiers: PackageTier[];
    dependencies: string[];
  }[];
  packages: PackageDefinition[];
}

export interface ComposeInput {
  industryPackCode?: string;
  scale?: string;
  branches?: number;
  users?: number;
  extraModules?: string[];
  excludeModules?: string[];
}

export interface ComposedSolution {
  industryPackCode: string | null;
  scale: string;
  branches: number;
  users: number;
  modules: string[];
  dependencyModules: string[];
  recommendedTier: PackageTier;
  quotas: PackageQuotas;
  estimate: {
    complexityPoints: number;
    rolloutWaves: { wave: number; labelKey: string; modules: string[] }[];
    quotaWarnings: { quota: QuotaKey; needed: number; limit: number }[];
    estimateNoteKey: string;
  };
}

export interface SavedSolution {
  id: string;
  tenantId: string;
  name: string;
  note: string;
  solution: ComposedSolution;
  crmLeadId: string | null;
  crmCustomerId: string | null;
  createdAt: number;
  updatedAt: number;
}

export async function getComposerOptions(
  orgId: string
): Promise<ComposerOptions> {
  return merGet<ComposerOptions>(`${base(orgId)}/solution-composer/options`);
}

export async function composeSolution(
  orgId: string,
  body: ComposeInput
): Promise<ComposedSolution> {
  return merPost<ComposedSolution>(
    `${base(orgId)}/solution-composer/compose`,
    body
  );
}

export async function saveSolution(
  orgId: string,
  body: ComposeInput & {
    name: string;
    note?: string;
    contact?: { name: string; phone: string; email?: string };
  }
): Promise<SavedSolution> {
  return merPost<SavedSolution>(
    `${base(orgId)}/solution-composer/solutions`,
    body
  );
}

export async function listSavedSolutions(
  orgId: string,
  search?: string
): Promise<PageResult<SavedSolution>> {
  const data = await merGet<any>(`${base(orgId)}/solution-composer/solutions`, {
    params: { search: search || undefined, page: 1, pageSize: 50 },
  });
  if (Array.isArray(data))
    return {
      items: data,
      total: data.length,
      page: 1,
      pageSize: 50,
      totalPages: 1,
    };
  return data as PageResult<SavedSolution>;
}

export async function deleteSavedSolution(
  orgId: string,
  solutionId: string
): Promise<{ deleted: true; id: string }> {
  return merDelete(`${base(orgId)}/solution-composer/solutions/${encodeURIComponent(solutionId)}`);
}
