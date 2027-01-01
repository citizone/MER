import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  merPut,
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
  branding?: Partial<
    Omit<TenantBranding, "tenantId" | "version" | "updatedAt">
  >;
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

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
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

// ── Platform console: tenants ──────────────────────────────────────────────
export async function listTenants(
  filter: { status?: PlatformTenantStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<PlatformTenant>> {
  return toPage<PlatformTenant>(
    await merGet<any>(`/platform/tenants`, {
      params: { ...filter, page, pageSize },
    }),
    page,
    pageSize
  );
}

export async function getTenant(tenantId: string): Promise<PlatformTenant> {
  return merGet<PlatformTenant>(
    `/platform/tenants/${encodeURIComponent(tenantId)}`
  );
}

export async function provisionTenant(
  body: ProvisionTenantBody
): Promise<PlatformTenant> {
  const result: any = await merPost<any>(
    `/platform/tenants`,
    {
      slug: body.slug,
      name: body.name,
      packageTier: body.packageTier,
      ownerEmail: body.ownerEmail,
      ownerName: body.ownerDisplayName || body.name,
      requestKey: body.requestKey,
    },
    { idempotencyKey: body.requestKey }
  );
  // Backend returns { tenant, adminAccount, initialCredentials, replayed }.
  return (result?.tenant ?? result) as PlatformTenant;
}

export async function setTenantSuspended(
  tenantId: string,
  suspended: boolean
): Promise<PlatformTenant> {
  return merPost<PlatformTenant>(
    `/platform/tenants/${encodeURIComponent(tenantId)}/${suspended ? "suspend" : "activate"}`,
    {}
  );
}

export async function updateTenant(
  tenantId: string,
  body: { name?: string; packageTier?: string }
): Promise<PlatformTenant> {
  return merPatch<PlatformTenant>(
    `/platform/tenants/${encodeURIComponent(tenantId)}`,
    body
  );
}

/** Soft delete: suspends the tenant, records stay for audit/billing. */
export async function deleteTenant(tenantId: string): Promise<PlatformTenant> {
  return merDelete<PlatformTenant>(
    `/platform/tenants/${encodeURIComponent(tenantId)}`
  );
}

// ── Branding: platform write + tenant read ─────────────────────────────────
export async function getTenantBrandingAdmin(
  tenantId: string
): Promise<TenantBranding> {
  return merGet<TenantBranding>(
    `/platform/tenants/${encodeURIComponent(tenantId)}/branding`
  );
}

export async function updateTenantBranding(
  tenantId: string,
  body: UpdateBrandingBody
): Promise<TenantBranding> {
  return merPut<TenantBranding>(
    `/platform/tenants/${encodeURIComponent(tenantId)}/branding`,
    body
  );
}

/**
 * Tenant-facing branding read (CORE-06): the org in the route is the
 * scope — a tenant only ever reads its own record. The admin shell
 * calls this to theme itself (components/mer/branding).
 */
export async function getOwnBranding(orgId: string): Promise<TenantBranding> {
  return merGet<TenantBranding>(`/orgs/${encodeURIComponent(orgId)}/branding`);
}
