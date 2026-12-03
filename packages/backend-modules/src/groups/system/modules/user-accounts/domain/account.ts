/**
 * Account domain model (USR-01). Every account belongs to exactly one
 * tenant and has a kind (staff managed by the business, or customer who
 * self-registers) and a lifecycle status. Roles are the platform RBAC
 * roles: a role simply resolves to a set of permission strings checked by
 * the session guard — this module never invents a second permission system.
 */
export type AccountKind = "staff" | "customer";

export type AccountStatus = "invited" | "active" | "suspended" | "closed";

export type RoleName = "owner" | "admin" | "staff" | "customer";

export const ROLE_PERMISSIONS: Record<RoleName, readonly string[]> = {
    owner: [
        "user-accounts.manage",
        "user-accounts.read",
        "audit-activity.read",
    ],
    admin: [
        "user-accounts.manage",
        "user-accounts.read",
        "audit-activity.read",
    ],
    staff: ["user-accounts.read"],
    customer: [],
};

/** Roles that must complete MFA enrolment before a session is issued (USR-05). */
export const MFA_REQUIRED_ROLES: readonly RoleName[] = ["owner", "admin"];

export function roleRequiresMfa(role: RoleName): boolean {
    return MFA_REQUIRED_ROLES.includes(role);
}

export function permissionsForRoles(roles: readonly RoleName[]): string[] {
    const permissions = new Set<string>();
    for (const role of roles) {
        for (const permission of ROLE_PERMISSIONS[role])
            permissions.add(permission);
    }
    return [...permissions].sort();
}

/**
 * Self-service profile & preferences (USR-03): presentation and
 * notification choices the account owner controls. Kept apart from the
 * identity fields (email, roles) that only admins change.
 */
export interface AccountProfile {
    avatarUrl?: string;
    locale?: string;
    timezone?: string;
    notificationPreferences: Record<string, boolean>;
}

export function emptyProfile(): AccountProfile {
    return { notificationPreferences: {} };
}

export function copyProfile(profile?: AccountProfile): AccountProfile {
    if (!profile) return emptyProfile();
    return {
        ...profile,
        notificationPreferences: { ...profile.notificationPreferences },
    };
}

export interface PasswordCredential {
    salt: string;
    hash: string;
}

export interface AccountMfa {
    enabled: boolean;
    /** SHA-256 of the TOTP secret; the secret itself never lands on the record. */
    secretHash?: string;
    /** SHA-256 hashes of one-time recovery codes; codes are shown once. */
    recoveryCodeHashes: string[];
    enrolledAt?: number;
}

export interface UserAccount {
    id: string;
    tenantId: string;
    kind: AccountKind;
    status: AccountStatus;
    email: string;
    displayName: string;
    roles: RoleName[];
    /** Derived from roles via ROLE_PERMISSIONS; kept denormalized for sessions. */
    permissions: string[];
    /** True when a held role requires MFA but enrolment is not complete. */
    mfaRequired: boolean;
    mfa: AccountMfa;
    password?: PasswordCredential;
    /** Most recent previous credentials, newest first (USR-04 history = 5). */
    passwordHistory: PasswordCredential[];
    emailVerifiedAt?: number;
    /** USR-03 profile & preferences; see AccountProfile. */
    profile?: AccountProfile;
    inviteTokenHash?: string;
    inviteExpiresAt?: number;
    verificationTokenHash?: string;
    verificationExpiresAt?: number;
    /** Set on the duplicate when two accounts are merged (USR-02). */
    mergedIntoId?: string;
    anonymizedAt?: number;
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

/** Public view of an account: no credential, token or MFA secret material. */
export interface AccountView {
    id: string;
    tenantId: string;
    kind: AccountKind;
    status: AccountStatus;
    email: string;
    displayName: string;
    roles: RoleName[];
    permissions: string[];
    mfaRequired: boolean;
    mfaEnabled: boolean;
    profile: AccountProfile;
    emailVerifiedAt?: number;
    mergedIntoId?: string;
    createdAt: number;
    updatedAt: number;
}

export function toAccountView(account: UserAccount): AccountView {
    return {
        id: account.id,
        tenantId: account.tenantId,
        kind: account.kind,
        status: account.status,
        email: account.email,
        displayName: account.displayName,
        roles: [...account.roles],
        permissions: [...account.permissions],
        mfaRequired: account.mfaRequired,
        mfaEnabled: account.mfa.enabled,
        profile: copyProfile(account.profile),
        emailVerifiedAt: account.emailVerifiedAt,
        mergedIntoId: account.mergedIntoId,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
    };
}
