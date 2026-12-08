import {
  merDelete,
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// user-accounts API surface (frontend Phase 6 — FE-15 system screens,
// FEA for modules-user-accounts).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/system/modules/user-accounts/
// domain/account.ts + presentation/http/user-accounts.controller.ts):
// accounts (staff / customer) with lifecycle status, platform roles
// (owner/admin/staff/customer) resolving to permission strings, GAP-20
// job roles with a switchable role context, sessions and TOTP MFA.
// The public AccountView never carries credential or secret material —
// the screens below only ever see that view.
//
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
// ─────────────────────────────────────────────────────────────────────────────

export type AccountKind = "staff" | "customer";
export type AccountStatus = "invited" | "active" | "suspended" | "closed";
export type RoleName = "owner" | "admin" | "staff" | "customer";
export type JobRoleName =
  | "cashier"
  | "salesperson"
  | "warehouse"
  | "technician"
  | "store-manager"
  | "accountant";

export interface AccountProfile {
  avatarUrl?: string;
  locale?: string;
  timezone?: string;
  notificationPreferences: Record<string, boolean>;
}

export interface AccountView {
  id: string;
  tenantId: string;
  kind: AccountKind;
  status: AccountStatus;
  email: string;
  displayName: string;
  roles: RoleName[];
  jobRoles: JobRoleName[];
  activeJobRoles?: JobRoleName[];
  permissions: string[];
  mfaRequired: boolean;
  mfaEnabled: boolean;
  profile: AccountProfile;
  emailVerifiedAt?: number;
  mergedIntoId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AccountSession {
  id: string;
  tenantId: string;
  accountId: string;
  deviceLabel: string;
  trustedDevice: boolean;
  createdAt: number;
  lastSeenAt: number;
  revokedAt?: number;
}

export interface RolePermissions {
  role: RoleName;
  permissions: string[];
}

export interface JobRolePermissions {
  jobRole: JobRoleName;
  permissions: string[];
}

export interface EffectivePermissions {
  permissions: string[];
  heldPermissions?: string[];
  [key: string]: unknown;
}

export interface VerifyCredentialsResult {
  verified: boolean;
  mfaRequired?: boolean;
  accountId?: string;
  [key: string]: unknown;
}

const base = (orgId: string) => `/orgs/${orgId}/user-accounts`;

export const usersOrgId = (): string => getDefaultOrgId();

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
const ACC1 = "ua111111-1111-4111-8111-111111111111";
const ACC2 = "ua222222-2222-4222-8222-222222222222";
const ACC3 = "ua333333-3333-4333-8333-333333333333";
const SES1 = "us111111-1111-4111-8111-111111111111";
const T0 = 1733500000000;

let mockAccounts: AccountView[] = [
  {
    id: ACC1,
    tenantId: "mock",
    kind: "staff",
    status: "active",
    email: "chu.cuahang@mer.shop",
    displayName: "Phạm Chủ Cửa Hàng",
    roles: ["owner"],
    jobRoles: ["store-manager"],
    permissions: ["user-accounts.manage", "user-accounts.read", "audit-activity.read"],
    mfaRequired: false,
    mfaEnabled: true,
    profile: { locale: "vi-VN", timezone: "Asia/Ho_Chi_Minh", notificationPreferences: {} },
    emailVerifiedAt: T0,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: ACC2,
    tenantId: "mock",
    kind: "staff",
    status: "active",
    email: "thu.ngan@mer.shop",
    displayName: "Nguyễn Thu Ngân",
    roles: ["staff"],
    jobRoles: ["cashier", "salesperson"],
    activeJobRoles: ["cashier"],
    permissions: ["user-accounts.read", "pos-sales.read", "pos-sales.manage", "customer-crm.read"],
    mfaRequired: false,
    mfaEnabled: false,
    profile: { notificationPreferences: {} },
    emailVerifiedAt: T0,
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: ACC3,
    tenantId: "mock",
    kind: "customer",
    status: "invited",
    email: "khach.moi@gmail.com",
    displayName: "Trần Khách Mới",
    roles: ["customer"],
    jobRoles: [],
    permissions: [],
    mfaRequired: false,
    mfaEnabled: false,
    profile: { notificationPreferences: {} },
    createdAt: T0,
    updatedAt: T0,
  },
];

let mockSessions: AccountSession[] = [
  {
    id: SES1,
    tenantId: "mock",
    accountId: ACC1,
    deviceLabel: "MER Admin (web) — Chrome",
    trustedDevice: true,
    createdAt: T0,
    lastSeenAt: T0 + 3600000,
  },
];

const mockRoles: RolePermissions[] = [
  { role: "owner", permissions: ["user-accounts.manage", "user-accounts.read", "audit-activity.read"] },
  { role: "admin", permissions: ["user-accounts.manage", "user-accounts.read", "audit-activity.read"] },
  { role: "staff", permissions: ["user-accounts.read"] },
  { role: "customer", permissions: [] },
];

const mockJobRoles: JobRolePermissions[] = [
  { jobRole: "cashier", permissions: ["pos-sales.read", "pos-sales.manage", "customer-crm.read"] },
  { jobRole: "salesperson", permissions: ["pos-sales.read", "pos-sales.manage", "customer-crm.read", "customer-crm.manage", "catalog.product.read"] },
  { jobRole: "warehouse", permissions: ["catalog-inventory.read", "catalog-inventory.manage", "purchasing.read"] },
  { jobRole: "technician", permissions: ["support-warranty.read", "support-warranty.manage", "catalog.product.read"] },
  { jobRole: "store-manager", permissions: ["pos-sales.read", "pos-sales.manage", "catalog-inventory.read", "catalog-inventory.manage", "customer-crm.read", "customer-crm.manage", "hrm-payroll.read", "support-warranty.read"] },
  { jobRole: "accountant", permissions: ["accounting.read", "accounting.manage", "finance-receivables.read", "finance-receivables.manage"] },
];

// ── Accounts ───────────────────────────────────────────────────────────────
export async function listAccounts(
  orgId: string,
  filter: { kind?: AccountKind; status?: AccountStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AccountView>> {
  if (USE_MOCK) {
    const all = mockAccounts.filter(
      a =>
        (!filter.kind || a.kind === filter.kind) &&
        (!filter.status || a.status === filter.status)
    );
    return mockDelay(mockPage(all, page, pageSize));
  }
  return pageOf<AccountView>(base(orgId), { ...filter, page, pageSize });
}

export async function getAccount(
  orgId: string,
  accountId: string
): Promise<AccountView> {
  if (USE_MOCK) {
    return mockDelay(mockAccounts.find(a => a.id === accountId) ?? mockAccounts[0]);
  }
  return merGet<AccountView>(`${base(orgId)}/${accountId}`);
}

export async function updateProfile(
  orgId: string,
  accountId: string,
  body: {
    displayName?: string;
    avatarUrl?: string;
    locale?: string;
    timezone?: string;
    notificationPreferences?: Record<string, boolean>;
  }
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId);
    if (acc) {
      if (body.displayName) acc.displayName = body.displayName;
      acc.profile = {
        ...acc.profile,
        avatarUrl: body.avatarUrl ?? acc.profile.avatarUrl,
        locale: body.locale ?? acc.profile.locale,
        timezone: body.timezone ?? acc.profile.timezone,
        notificationPreferences:
          body.notificationPreferences ?? acc.profile.notificationPreferences,
      };
      acc.updatedAt = Date.now();
    }
    return mockDelay(acc ?? mockAccounts[0]);
  }
  return merPatch<AccountView>(`${base(orgId)}/${accountId}/profile`, body);
}

async function lifecycle(
  orgId: string,
  accountId: string,
  action: "activate" | "suspend" | "close",
  body?: Record<string, unknown>
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId);
    if (acc) {
      acc.status =
        action === "activate" ? "active" : action === "suspend" ? "suspended" : "closed";
      acc.updatedAt = Date.now();
    }
    return mockDelay(acc ?? mockAccounts[0]);
  }
  return merPost<AccountView>(`${base(orgId)}/${accountId}/${action}`, body ?? {});
}

export const activateAccount = (orgId: string, accountId: string) =>
  lifecycle(orgId, accountId, "activate");
export const suspendAccount = (orgId: string, accountId: string) =>
  lifecycle(orgId, accountId, "suspend");
export const closeAccount = (
  orgId: string,
  accountId: string,
  anonymize = false
) => lifecycle(orgId, accountId, "close", { anonymize });

export async function mergeAccounts(
  orgId: string,
  accountId: string,
  duplicateId: string
): Promise<AccountView> {
  if (USE_MOCK) {
    const dup = mockAccounts.find(a => a.id === duplicateId);
    if (dup) dup.mergedIntoId = accountId;
    return mockDelay(mockAccounts.find(a => a.id === accountId) ?? mockAccounts[0]);
  }
  return merPost<AccountView>(`${base(orgId)}/${accountId}/merge`, { duplicateId });
}

export async function changePassword(
  orgId: string,
  accountId: string,
  password: string
): Promise<AccountView> {
  if (USE_MOCK) return mockDelay(mockAccounts.find(a => a.id === accountId) ?? mockAccounts[0]);
  return merPost<AccountView>(`${base(orgId)}/${accountId}/change-password`, { password });
}

export async function assignRole(
  orgId: string,
  accountId: string,
  role: RoleName
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId);
    if (acc && !acc.roles.includes(role)) acc.roles = [...acc.roles, role];
    return mockDelay(acc ?? mockAccounts[0]);
  }
  return merPost<AccountView>(`${base(orgId)}/${accountId}/assign-role`, { role });
}

export async function assignJobRole(
  orgId: string,
  accountId: string,
  jobRole: JobRoleName
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId);
    if (acc && !acc.jobRoles.includes(jobRole))
      acc.jobRoles = [...acc.jobRoles, jobRole];
    return mockDelay(acc ?? mockAccounts[0]);
  }
  return merPost<AccountView>(`${base(orgId)}/${accountId}/job-roles`, { jobRole });
}

export async function removeJobRole(
  orgId: string,
  accountId: string,
  jobRole: JobRoleName
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId);
    if (acc) acc.jobRoles = acc.jobRoles.filter(r => r !== jobRole);
    return mockDelay(acc ?? mockAccounts[0]);
  }
  return merDelete<AccountView>(`${base(orgId)}/${accountId}/job-roles/${jobRole}`);
}

export async function switchRoleContext(
  orgId: string,
  accountId: string,
  activeJobRoles: JobRoleName[]
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId);
    if (acc) acc.activeJobRoles = activeJobRoles;
    return mockDelay(acc ?? mockAccounts[0]);
  }
  return merPost<AccountView>(`${base(orgId)}/${accountId}/role-context`, {
    activeJobRoles,
  });
}

export async function getEffectivePermissions(
  orgId: string,
  accountId: string
): Promise<EffectivePermissions> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.id === accountId) ?? mockAccounts[0];
    return mockDelay({ permissions: acc.permissions });
  }
  return merGet<EffectivePermissions>(
    `${base(orgId)}/${accountId}/effective-permissions`
  );
}

// ── Onboarding flows (invite / register / accept / verify) ─────────────────
export async function inviteStaff(
  orgId: string,
  body: { email: string; displayName: string; role?: RoleName }
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc: AccountView = {
      id: `ua${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      kind: "staff",
      status: "invited",
      email: body.email,
      displayName: body.displayName,
      roles: [body.role ?? "staff"],
      jobRoles: [],
      permissions: [],
      mfaRequired: (body.role ?? "staff") === "owner" || (body.role ?? "staff") === "admin",
      mfaEnabled: false,
      profile: { notificationPreferences: {} },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockAccounts = [acc, ...mockAccounts];
    return mockDelay(acc);
  }
  return merPost<AccountView>(`${base(orgId)}/invite`, body);
}

export async function registerCustomer(
  orgId: string,
  body: { email: string; displayName: string; password: string }
): Promise<AccountView> {
  if (USE_MOCK) {
    const acc: AccountView = {
      id: `ua${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      kind: "customer",
      status: "active",
      email: body.email,
      displayName: body.displayName,
      roles: ["customer"],
      jobRoles: [],
      permissions: [],
      mfaRequired: false,
      mfaEnabled: false,
      profile: { notificationPreferences: {} },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockAccounts = [acc, ...mockAccounts];
    return mockDelay(acc);
  }
  return merPost<AccountView>(`${base(orgId)}/register`, body);
}

export async function acceptInvite(
  orgId: string,
  body: { token: string; password: string }
): Promise<AccountView> {
  if (USE_MOCK) return mockDelay(mockAccounts[2]);
  return merPost<AccountView>(`${base(orgId)}/accept-invite`, body);
}

export async function verifyEmail(
  orgId: string,
  body: { token: string }
): Promise<AccountView> {
  if (USE_MOCK) return mockDelay(mockAccounts[0]);
  return merPost<AccountView>(`${base(orgId)}/verify-email`, body);
}

export async function verifyCredentials(
  orgId: string,
  body: { email: string; password: string }
): Promise<VerifyCredentialsResult> {
  if (USE_MOCK) {
    const acc = mockAccounts.find(a => a.email === body.email);
    return mockDelay({
      verified: Boolean(acc),
      mfaRequired: acc?.mfaEnabled ?? false,
      accountId: acc?.id,
    });
  }
  return merPost<VerifyCredentialsResult>(
    `${base(orgId)}/auth/verify-credentials`,
    body
  );
}

// ── Roles & job roles (configuration) ──────────────────────────────────────
export async function listRoles(orgId: string): Promise<RolePermissions[]> {
  if (USE_MOCK) return mockDelay(mockRoles);
  const data: any = await merGet<any>(`${base(orgId)}/roles`);
  if (Array.isArray(data)) return data as RolePermissions[];
  return Object.entries(data ?? {}).map(([role, permissions]) => ({
    role: role as RoleName,
    permissions: permissions as string[],
  }));
}

export async function listJobRoles(
  orgId: string
): Promise<JobRolePermissions[]> {
  if (USE_MOCK) return mockDelay(mockJobRoles);
  const data: any = await merGet<any>(`${base(orgId)}/job-roles`);
  if (Array.isArray(data)) return data as JobRolePermissions[];
  return Object.entries(data ?? {}).map(([jobRole, permissions]) => ({
    jobRole: jobRole as JobRoleName,
    permissions: permissions as string[],
  }));
}

// ── Sessions & MFA ─────────────────────────────────────────────────────────
export async function listSessions(
  orgId: string,
  accountId: string
): Promise<AccountSession[]> {
  if (USE_MOCK) {
    return mockDelay(mockSessions.filter(s => s.accountId === accountId));
  }
  const data: any = await merGet<any>(`${base(orgId)}/${accountId}/sessions`);
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createSession(
  orgId: string,
  accountId: string,
  body: { deviceLabel: string; trustedDevice?: boolean }
): Promise<AccountSession> {
  if (USE_MOCK) {
    const s: AccountSession = {
      id: `us${Math.floor(Math.random() * 1e6)}`,
      tenantId: "mock",
      accountId,
      deviceLabel: body.deviceLabel,
      trustedDevice: body.trustedDevice ?? false,
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    mockSessions = [s, ...mockSessions];
    return mockDelay(s);
  }
  return merPost<AccountSession>(`${base(orgId)}/${accountId}/sessions`, body);
}

export async function revokeSession(
  orgId: string,
  accountId: string,
  sessionId: string
): Promise<{ revoked: boolean }> {
  if (USE_MOCK) {
    mockSessions = mockSessions.filter(s => s.id !== sessionId);
    return mockDelay({ revoked: true });
  }
  return merDelete<{ revoked: boolean }>(
    `${base(orgId)}/${accountId}/sessions/${sessionId}`
  );
}

export async function revokeAllSessions(
  orgId: string,
  accountId: string
): Promise<{ revoked: number }> {
  if (USE_MOCK) {
    const n = mockSessions.filter(s => s.accountId === accountId).length;
    mockSessions = mockSessions.filter(s => s.accountId !== accountId);
    return mockDelay({ revoked: n });
  }
  return merPost<{ revoked: number }>(
    `${base(orgId)}/${accountId}/sessions/revoke-all`,
    {}
  );
}

export async function trustDevice(
  orgId: string,
  accountId: string,
  sessionId: string
): Promise<AccountSession> {
  if (USE_MOCK) {
    const s = mockSessions.find(x => x.id === sessionId) ?? mockSessions[0];
    if (s) s.trustedDevice = true;
    return mockDelay(s);
  }
  return merPost<AccountSession>(
    `${base(orgId)}/${accountId}/sessions/${sessionId}/trust`,
    {}
  );
}

export async function enrollMfa(
  orgId: string,
  accountId: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) {
    return mockDelay({ secret: "MOCK-TOTP-SECRET", otpauthUrl: "otpauth://totp/MER:mock" });
  }
  return merPost<Record<string, unknown>>(
    `${base(orgId)}/${accountId}/mfa/enroll`,
    {}
  );
}

export async function verifyMfa(
  orgId: string,
  accountId: string,
  code: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ verified: code.length >= 6 });
  return merPost<Record<string, unknown>>(
    `${base(orgId)}/${accountId}/mfa/verify`,
    { code }
  );
}

export async function challengeMfa(
  orgId: string,
  accountId: string,
  code: string
): Promise<Record<string, unknown>> {
  if (USE_MOCK) return mockDelay({ verified: code.length >= 6 });
  return merPost<Record<string, unknown>>(
    `${base(orgId)}/${accountId}/mfa/challenge`,
    { code }
  );
}
