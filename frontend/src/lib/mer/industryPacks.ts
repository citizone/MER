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
  industry: string;
  description: string;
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

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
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

const T0 = 1733500000000;

// ── Pack catalogue ─────────────────────────────────────────────────────────
export async function listPacks(orgId: string): Promise<IndustryPack[]> {
    const data: any = await merGet<any>(base(orgId));
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function getPack(orgId: string, code: string): Promise<IndustryPack> {
    return merGet<IndustryPack>(`${base(orgId)}/${code}`);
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
    return merPost<PackApplication>(`${base(orgId)}/${code}/apply`, { actorId });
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
    return pageOf<PackApplication>(`${base(orgId)}/applications`, { page, pageSize });
}
