import {
  merGet,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// industry-packs API surface (frontend Phase 5 — Industry, FE-13 part).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/industry-packs/
// domain/industry-packs.ts): packs are platform-shipped templates —
// each names the modules a trade needs, the settings those modules
// should start with and the seed datasets to load. Applying a pack is
// recorded per tenant with a full settings snapshot (frozen, so a
// later template change never rewrites a running tenant); applying
// the same pack twice is idempotent, and the tenant configuration
// merges live applications in application order.
//
// The screens: the pack catalogue, a side-by-side compare, the
// tenant's effective configuration, and the application history.
//
// ─────────────────────────────────────────────────────────────────────────────

export interface IndustryPack {
  code: string;
  name: string;
  nameKey?: string;
  industry: string;
  description: string;
  descriptionKey?: string;
  recommendedModules: string[];
  settings: Record<string, unknown>;
  seedDatasets: string[];
}

export type PackApplicationStatus = "applied" | "superseded";

export interface PackApplication {
  id: string;
  tenantId: string;
  packCode: string;
  status: PackApplicationStatus;
  enabledModules: string[];
  appliedSettings: Record<string, unknown>;
  appliedBy?: string;
  createdAt: number;
}

export interface PackSettingDiff {
  key: string;
  a: unknown;
  b: unknown;
}

export interface PackComparison {
  a: string;
  b: string;
  modulesOnlyInA: string[];
  modulesOnlyInB: string[];
  commonModules: string[];
  settingDiffs: PackSettingDiff[];
}

export interface TenantConfiguration {
  tenantId: string;
  applications: PackApplication[];
  enabledModules: string[];
  settings: Record<string, unknown>;
}

const base = (orgId: string) => `/orgs/${orgId}/industry-packs`;

export const industryPacksOrgId = (): string => getDefaultOrgId();

function pageResult<T>(data: any, page: number, pageSize: number): PageResult<T> {
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}


// ── Pack catalogue ─────────────────────────────────────────────────────────
export async function listPacks(orgId: string): Promise<IndustryPack[]> {
    const data: any = await merGet<any>(`${base(orgId)}`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getPack(orgId: string, code: string): Promise<IndustryPack> {
    return merGet<IndustryPack>(`${base(orgId)}/${encodeURIComponent(code)}`);
}

export async function comparePacks(
  orgId: string,
  a: string,
  b: string
): Promise<PackComparison> {
    return merGet<PackComparison>(`${base(orgId)}/compare`, { params: { a, b } });
}

export async function applyPack(
  orgId: string,
  code: string,
  actorId?: string
): Promise<PackApplication> {
    return merPost<PackApplication>(`${base(orgId)}/${encodeURIComponent(code)}/apply`, { actorId });
}

// ── Tenant configuration + application history ─────────────────────────────
export async function getConfiguration(
  orgId: string
): Promise<TenantConfiguration> {
    return merGet<TenantConfiguration>(`${base(orgId)}/configuration`);
}

export async function listApplications(
  orgId: string,
  page = 1,
  pageSize = 20
): Promise<PageResult<PackApplication>> {
    const data: any = await merGet<any>(`${base(orgId)}/applications`, { params: { page, pageSize } });
    return pageResult<PackApplication>(data, page, pageSize);
}

// ── Starter kit / templates / import preview / features (UP26) ─────────────
export interface StarterKit {
  packCode: string;
  enabledModules: string[];
  features: string[];
  templates: { reports: string[]; documents: string[] };
  steps: {
    title: string;
    titleKey?: string;
    titleParams?: Record<string, string | number>;
    estimatedMinutes: number;
    done: boolean;
  }[];
  totalEstimatedMinutes: number;
}
export async function starterKit(orgId: string, code: string): Promise<StarterKit> {
  return merPost<StarterKit>(`${base(orgId)}/starter-kit/${encodeURIComponent(code)}`, {});
}
export async function packTemplates(
  orgId: string,
  code: string
): Promise<{ reports: string[]; documents: string[] }> {
  return merGet(`${base(orgId)}/templates/${encodeURIComponent(code)}`);
}
export interface ImportPreview {
  id: string;
  entity: string;
  status: "previewed" | "committed";
  totalRows: number;
  validRows: Record<string, unknown>[];
  errors: { row: number; field: string; message: string }[];
  createdAt: number;
}
export async function previewImport(
  orgId: string,
  body: { source?: string; entity: string; rows: Record<string, unknown>[] }
): Promise<ImportPreview> {
  return merPost<ImportPreview>(`${base(orgId)}/import-preview`, body);
}
export async function commitImport(
  orgId: string,
  previewId: string
): Promise<Record<string, unknown>> {
  return merPost(`${base(orgId)}/import-preview/${encodeURIComponent(previewId)}/commit`, {});
}
export interface UpgradeSuggestions {
  appliedPacks: string[];
  usage: { ordersPerMonth: number; products: number; users: number; branches: number };
  suggestions: { title: string; reason: string; threshold: number; current: number }[];
}
export async function upgradeSuggestions(
  orgId: string,
  usage: { ordersPerMonth?: number; products?: number; users?: number; branches?: number }
): Promise<UpgradeSuggestions> {
  return merPost<UpgradeSuggestions>(`${base(orgId)}/upgrade-suggestions`, usage);
}
export interface FeatureToggle {
  id: string;
  storeId: string;
  packCode: string;
  feature: string;
  enabled: boolean;
  updatedAt: number;
}
export async function listFeatures(orgId: string, storeId?: string): Promise<FeatureToggle[]> {
  const data: any = await merGet<any>(`${base(orgId)}/features`, { params: { storeId } });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
export async function setFeature(
  orgId: string,
  body: { storeId: string; packCode: string; feature: string; enabled: boolean }
): Promise<FeatureToggle> {
  return merPost<FeatureToggle>(`${base(orgId)}/features`, body);
}
