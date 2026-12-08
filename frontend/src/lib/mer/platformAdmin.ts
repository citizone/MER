import {
  merGet,
  merPost,
  merPut,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// platform-admin API surface (frontend Phase 6 — FEA-42).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/platform-admin/
// domain/platform-admin.ts, CORE-01 + CORE-06). This is the platform
// operator's surface and is deliberately NOT org-scoped: tenants are
// its resources. Two halves:
//   * the platform console — /platform/tenants provisioning,
//     lifecycle (suspend / activate) and per-tenant branding writes,
//     guarded by the platform permissions (platform.tenants.read /
//     platform.tenants.manage) which no tenant role ever carries;
//   * the tenant-facing branding read — GET /orgs/:orgId/branding,
//     the one org-scoped route, which the admin shell itself uses to
//     theme the console (see components/mer/branding).
//
// Provisioning is idempotent by request key: replaying the same key
// returns the original tenant instead of minting a second one.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type PlatformTenantStatus = "active" | "suspended";

export interface PlatformTenant {
  id: string;
  slug: string;
  name: string;
  status: PlatformTenantStatus;
  packageTier: string;
  ownerAccountId: string;
  ownerEmail: string;
  provisioningKey: string;
  createdAt: number;
  updatedAt: number;
}

export interface TenantBranding {
  tenantId: string;
  appName: string;
  logoUrl?: string;
  primaryColor: string;
  accentColor: string;
  timezone: string;
  locale: string;
  industryTemplateId?: string;
  version: number;
  updatedAt: number;
}

export interface ProvisionTenantBody {
  slug: string;
  name: string;
  packageTier: string;
  ownerEmail: string;
  ownerDisplayName?: string;
  requestKey?: string;
  branding?: Partial<Omit<TenantBranding, "tenantId" | "version" | "updatedAt">>;
}

export interface UpdateBrandingBody {
  appName?: string;
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  timezone?: string;
  locale?: string;
  industryTemplateId?: string;
}

export const platformOrgId = (): string => getDefaultOrgId();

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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const TEN1 = "tn111111-1111-4111-8111-111111111111";
const TEN2 = "tn222222-2222-4222-8222-222222222222";
const T0 = 1733500000000;

let mockTenants: PlatformTenant[] = [
  {
    id: TEN1,
    slug: "cua-hang-mer",
    name: "Cửa hàng MER",
    status: "active",
    packageTier: "standard",
    ownerAccountId: "ua111111-1111-4111-8111-111111111111",
    ownerEmail: "chu.cuahang@mer.shop",
    provisioningKey: "prov-mock-1",
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: TEN2,
    slug: "dien-may-xanh-la",
    name: "Điện máy Xanh Lá",
    status: "suspended",
    packageTier: "premium",
    ownerAccountId: "ua222222-2222-4222-8222-222222222222",
    ownerEmail: "owner@xanhla.vn",
    provisioningKey: "prov-mock-2",
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockBrandings: Record<string, TenantBranding> = {
  [TEN1]: {
    tenantId: TEN1,
    appName: "MER — Cửa hàng chính",
    primaryColor: "#6F4E37",
    accentColor: "#E4572E",
    timezone: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    version: 2,
    updatedAt: T0,
  },
  [TEN2]: {
    tenantId: TEN2,
    appName: "Điện máy Xanh Lá",
    primaryColor: "#1B7A43",
    accentColor: "#F5A623",
    timezone: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    version: 1,
    updatedAt: T0,
  },
};

// ── Platform console: tenants ──────────────────────────────────────────────
export async function listTenants(
  filter: { status?: PlatformTenantStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PlatformTenant>> {
  if (USE_MOCK) {
    const all = mockTenants.filter(
      t => !filter.status || t.status === filter.status
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
  return pageOf<PlatformTenant>(`/platform/tenants`, { ...filter, page, pageSize });
}

export async function getTenant(tenantId: string): Promise<PlatformTenant> {
  if (USE_MOCK) {
    return mockDelay(mockTenants.find(t => t.id === tenantId) ?? mockTenants[0]);
  }
  return merGet<PlatformTenant>(`/platform/tenants/${tenantId}`);
}

export async function provisionTenant(
  body: ProvisionTenantBody
): Promise<PlatformTenant> {
  if (USE_MOCK) {
    const replay = mockTenants.find(
      t => body.requestKey && t.provisioningKey === body.requestKey
    );
    if (replay) return mockDelay(replay);
    const t: PlatformTenant = {
      id: `tn${Math.floor(Math.random() * 1e6)}`,
      slug: body.slug,
      name: body.name,
      status: "active",
      packageTier: body.packageTier,
      ownerAccountId: `ua${Math.floor(Math.random() * 1e6)}`,
      ownerEmail: body.ownerEmail,
      provisioningKey: body.requestKey ?? `prov-${Date.now()}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockTenants = [t, ...mockTenants];
    mockBrandings[t.id] = {
      tenantId: t.id,
      appName: body.branding?.appName ?? body.name,
      logoUrl: body.branding?.logoUrl,
      primaryColor: body.branding?.primaryColor ?? "#6F4E37",
      accentColor: body.branding?.accentColor ?? "#E4572E",
      timezone: body.branding?.timezone ?? "Asia/Ho_Chi_Minh",
      locale: body.branding?.locale ?? "vi-VN",
      version: 1,
      updatedAt: Date.now(),
    };
    return mockDelay(t);
  }
  return merPost<PlatformTenant>(`/platform/tenants`, body, {
    idempotencyKey: body.requestKey,
  });
}

export async function setTenantSuspended(
  tenantId: string,
  suspended: boolean
): Promise<PlatformTenant> {
  if (USE_MOCK) {
    const t = mockTenants.find(x => x.id === tenantId) ?? mockTenants[0];
    if (t) {
      t.status = suspended ? "suspended" : "active";
      t.updatedAt = Date.now();
    }
    return mockDelay(t);
  }
  return merPost<PlatformTenant>(
    `/platform/tenants/${tenantId}/${suspended ? "suspend" : "activate"}`,
    {}
  );
}

// ── Branding: platform write + tenant read ─────────────────────────────────
export async function getTenantBrandingAdmin(
  tenantId: string
): Promise<TenantBranding> {
  if (USE_MOCK) {
    return mockDelay(mockBrandings[tenantId] ?? mockBrandings[TEN1]);
  }
  return merGet<TenantBranding>(`/platform/tenants/${tenantId}/branding`);
}

export async function updateTenantBranding(
  tenantId: string,
  body: UpdateBrandingBody
): Promise<TenantBranding> {
  if (USE_MOCK) {
    const current = mockBrandings[tenantId] ?? mockBrandings[TEN1];
    const next: TenantBranding = {
      ...current,
      ...body,
      tenantId,
      version: current.version + 1,
      updatedAt: Date.now(),
    };
    mockBrandings[tenantId] = next;
    return mockDelay(next);
  }
  return merPut<TenantBranding>(`/platform/tenants/${tenantId}/branding`, body);
}

/**
 * Tenant-facing branding read (CORE-06): the org in the route is the
 * scope — a tenant only ever reads its own record. The admin shell
 * calls this to theme itself (components/mer/branding).
 */
export async function getOwnBranding(orgId: string): Promise<TenantBranding> {
  if (USE_MOCK) {
    return mockDelay(mockBrandings[TEN1]);
  }
  return merGet<TenantBranding>(`/orgs/${orgId}/branding`);
}
