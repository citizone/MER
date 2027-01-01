import { merDelete, merGet, merPatch, merPost, type PageResult } from "./api";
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
  | "accountant"
  | "seller";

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
  accountId: string;
  roles: RoleName[];
  jobRoles: JobRoleName[];
  activeJobRoles?: JobRoleName[];
  permissions: string[];
  allHeldPermissions: string[];
}

export interface VerifyCredentialsResult {
  account: AccountView;
  credentialsVerified: true;
  mfaRequired: boolean;
  mfaEnabled: boolean;
  roles: RoleName[];
  jobRoles: JobRoleName[];
  effectivePermissions: string[];
  loginProof: string;
  loginProofExpiresAt: number;
}

export interface InviteStaffResult {
  account: AccountView;
  inviteToken: string;
}

export interface RegisterCustomerResult {
  account: AccountView;
  verificationToken: string;
}

export interface IssuedAccountSession extends AccountSession {
  apiToken: string;
  apiTokenExpiresAt: number;
}

const base = (orgId: string) => `/orgs/${orgId}/user-accounts`;

export const usersOrgId = (): string => getDefaultOrgId();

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

// ── Accounts ───────────────────────────────────────────────────────────────
export async function listAccounts(
  orgId: string,
  filter: { kind?: AccountKind; status?: AccountStatus; q?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<AccountView>> {
  return toPage<AccountView>(
    await merGet<any>(`${base(orgId)}`, {
      params: { ...filter, page, pageSize },
    }),
    page,
    pageSize
  );
}

/** Own profile via the self endpoints (no user-accounts.read/manage needed). */
export async function getOwnProfile(orgId: string): Promise<AccountView> {
  return merGet<AccountView>(`${base(orgId)}/me/profile`);
}

export async function updateOwnProfile(
  orgId: string,
  body: {
    displayName?: string;
    avatarUrl?: string;
    locale?: string;
    timezone?: string;
    notificationPreferences?: Record<string, boolean>;
  }
): Promise<AccountView> {
  return merPatch<AccountView>(`${base(orgId)}/me/profile`, body);
}

export async function getAccount(
  orgId: string,
  accountId: string
): Promise<AccountView> {
  return merGet<AccountView>(`${base(orgId)}/${encodeURIComponent(accountId)}`);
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
  return merPatch<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/profile`,
    body
  );
}

async function lifecycle(
  orgId: string,
  accountId: string,
  action: "activate" | "suspend" | "close",
  body?: Record<string, unknown>
): Promise<AccountView> {
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/${encodeURIComponent(action)}`,
    body ?? {}
  );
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
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/merge`,
    { duplicateId }
  );
}

export async function changePassword(
  orgId: string,
  accountId: string,
  password: string
): Promise<AccountView> {
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/change-password`,
    { password }
  );
}

export async function assignRole(
  orgId: string,
  accountId: string,
  role: RoleName
): Promise<AccountView> {
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/assign-role`,
    { role }
  );
}

export async function assignJobRole(
  orgId: string,
  accountId: string,
  jobRole: JobRoleName
): Promise<AccountView> {
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/job-roles`,
    { jobRole }
  );
}

export async function removeJobRole(
  orgId: string,
  accountId: string,
  jobRole: JobRoleName
): Promise<AccountView> {
  return merDelete<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/job-roles/${encodeURIComponent(jobRole)}`
  );
}

export async function switchRoleContext(
  orgId: string,
  accountId: string,
  activeJobRoles: JobRoleName[]
): Promise<AccountView> {
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/role-context`,
    {
      activeJobRoles,
    }
  );
}

export async function getEffectivePermissions(
  orgId: string,
  accountId: string
): Promise<EffectivePermissions> {
  return merGet<EffectivePermissions>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/effective-permissions`
  );
}

// ── Onboarding flows (invite / register / accept / verify) ─────────────────
export async function inviteStaff(
  orgId: string,
  body: { email: string; displayName: string; role?: RoleName }
): Promise<InviteStaffResult> {
  return merPost<InviteStaffResult>(`${base(orgId)}/invite`, body);
}

export async function registerCustomer(
  orgId: string,
  body: { email: string; displayName: string; password: string }
): Promise<RegisterCustomerResult> {
  return merPost<RegisterCustomerResult>(`${base(orgId)}/register`, body);
}

export async function acceptInvite(
  orgId: string,
  body: { token: string; password: string }
): Promise<AccountView> {
  return merPost<AccountView>(`${base(orgId)}/accept-invite`, body);
}

export async function verifyEmail(
  orgId: string,
  body: { token: string }
): Promise<AccountView> {
  return merPost<AccountView>(`${base(orgId)}/verify-email`, body);
}

export async function verifyCredentials(
  orgId: string,
  body: { email: string; password: string }
): Promise<VerifyCredentialsResult> {
  return merPost<VerifyCredentialsResult>(
    `${base(orgId)}/auth/verify-credentials`,
    body
  );
}

// ── Roles & job roles (configuration) ──────────────────────────────────────
export async function listRoles(orgId: string): Promise<RolePermissions[]> {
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
  const data: any = await merGet<any>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/sessions`
  );
  return Array.isArray(data) ? data : (data?.items ?? []);
}

export async function createSession(
  orgId: string,
  accountId: string,
  body: { deviceLabel: string; trustedDevice?: boolean; loginProof?: string }
): Promise<IssuedAccountSession> {
  return merPost<IssuedAccountSession>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/sessions`,
    body
  );
}

export async function revokeSession(
  orgId: string,
  accountId: string,
  sessionId: string
): Promise<{ revoked: boolean }> {
  return merDelete<{ revoked: boolean }>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/sessions/${encodeURIComponent(sessionId)}`
  );
}

export async function revokeAllSessions(
  orgId: string,
  accountId: string
): Promise<{ revoked: number }> {
  return merPost<{ revoked: number }>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/sessions/revoke-all`,
    {}
  );
}

export async function trustDevice(
  orgId: string,
  accountId: string,
  sessionId: string
): Promise<AccountSession> {
  return merPost<AccountSession>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/sessions/${encodeURIComponent(sessionId)}/trust`,
    {}
  );
}

export async function enrollMfa(
  orgId: string,
  accountId: string
): Promise<{ secret: string; otpauthUrl: string }> {
  return merPost<{ secret: string; otpauthUrl: string }>(
    `${base(orgId)}/${accountId}/mfa/enroll`,
    {}
  );
}

export async function verifyMfa(
  orgId: string,
  accountId: string,
  code: string
): Promise<{ recoveryCodes: string[] }> {
  return merPost<{ recoveryCodes: string[] }>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/mfa/verify`,
    { code }
  );
}

export async function challengeMfa(
  orgId: string,
  accountId: string,
  code: string
): Promise<{ verified: boolean }> {
  return merPost<{ verified: boolean }>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/mfa/challenge`,
    { code }
  );
}

/** Disable MFA (USR-05); an enabled enrolment requires a valid code. */
export async function disableMfa(
  orgId: string,
  accountId: string,
  code: string
): Promise<AccountView> {
  return merPost<AccountView>(
    `${base(orgId)}/${encodeURIComponent(accountId)}/mfa/disable`,
    {
      code,
    }
  );
}

export interface RoleTemplate {
  id: string;
  industry: string;
  name: string;
  description: string;
  roles: RoleName[];
  jobRoles: JobRoleName[];
  permissions: string[];
}

/** Industry role templates with their resolved permission sets. */
export async function listRoleTemplates(
  orgId: string
): Promise<RoleTemplate[]> {
  return merGet<RoleTemplate[]>(`${base(orgId)}/role-templates`);
}

export interface PermissionSimulation {
  roles: RoleName[];
  jobRoles: JobRoleName[];
  permissions: string[];
  dataScope: {
    branchIds: string[];
    channelIds: string[];
    recordIds: string[];
  };
  checks: {
    permission: string;
    branchId?: string;
    channelId?: string;
    recordId?: string;
    allowed: boolean;
    reasons: string[];
  }[];
}

/** Preview the effective permissions a role combination resolves to. */
export async function simulatePermissions(
  orgId: string,
  input: {
    roles?: RoleName[];
    jobRoles?: JobRoleName[];
    templateId?: string;
    dataScope?: {
      branchIds?: string[];
      channelIds?: string[];
      recordIds?: string[];
    };
    checks?: {
      permission: string;
      branchId?: string;
      channelId?: string;
      recordId?: string;
    }[];
  }
): Promise<PermissionSimulation> {
  return merPost<PermissionSimulation>(
    `${base(orgId)}/permissions/simulate`,
    input
  );
}
