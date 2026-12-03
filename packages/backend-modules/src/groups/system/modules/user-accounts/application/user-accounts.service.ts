import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ApiError, paginate, parsePageQuery } from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
    copyProfile,
    emptyProfile,
    permissionsForRoles,
    roleRequiresMfa,
    toAccountView,
} from "../domain/account";
import type {
    AccountKind,
    AccountProfile,
    AccountSession,
    AccountStatus,
    AccountView,
    RoleName,
    UserAccount,
} from "../domain/account";
import {
    PASSWORD_HISTORY_LIMIT,
    hashPassword,
    isPasswordReused,
    validatePassword,
} from "../domain/password-policy";
import {
    generateRecoveryCodes,
    generateTotpSecret,
    hashRecoveryCode,
    hashTotpSecret,
    verifyTotp,
} from "../domain/totp";
import { InMemoryAccountStore } from "./account-store";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const SYSTEM_ACTOR = "system";

function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

function createOneTimeToken(): { token: string; tokenHash: string } {
    const token = randomBytes(32).toString("hex");
    return { token, tokenHash: hashToken(token) };
}

function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

/**
 * Account lifecycle use cases (USR-02..USR-08). Every mutation emits an
 * audit event through the platform AuditStore contract, so account history
 * lands in the same append-only trail the audit-activity module queries.
 * Passwords, invite/verification tokens, TOTP secrets and recovery codes
 * are only ever stored as hashes on the account record.
 */
export class UserAccountsService {
    /**
     * TOTP secrets, keyed by account id. This in-memory vault stands in for
     * KMS-encrypted storage: the account record itself persists only the
     * SHA-256 hash of the secret (see AccountMfa.secretHash).
     */
    private readonly totpSecretVault = new Map<string, string>();

    constructor(
        private readonly store: InMemoryAccountStore,
        private readonly audit?: AuditStore,
        private readonly now: () => number = () => Date.now(),
    ) {}

    private emit(
        actorId: string,
        action: string,
        account: UserAccount,
        metadata?: Record<string, unknown>,
    ): void {
        this.audit?.append({
            tenantId: account.tenantId,
            actorId,
            action,
            objectType: "user-account",
            objectId: account.id,
            metadata,
        });
    }

    private requireAccount(tenantId: string, accountId: string): UserAccount {
        const account = this.store.getAccountById(accountId);
        // Cross-tenant accounts are invisible: same 404 as a missing account.
        if (!account || account.tenantId !== tenantId.toLowerCase()) {
            throw new ApiError("NOT_FOUND", "Account not found", 404);
        }
        return account;
    }

    private assertEmailAvailable(tenantId: string, email: string): void {
        if (this.store.findAccountByEmail(tenantId, email)) {
            throw new ApiError(
                "ACCOUNT_EMAIL_TAKEN",
                "An account with this email already exists in the tenant",
                409,
            );
        }
    }

    private assertPasswordAcceptable(
        account: UserAccount,
        password: string,
    ): void {
        const policy = validatePassword(password, { email: account.email });
        if (!policy.valid)
            throw new ApiError(
                "PASSWORD_POLICY_VIOLATION",
                policy.errors.join("; "),
                400,
                policy.errors,
            );
        if (isPasswordReused(account, password)) {
            throw new ApiError(
                "PASSWORD_REUSED",
                "Password must not repeat the current or last 5 passwords",
                400,
            );
        }
    }

    private setPassword(account: UserAccount, password: string): void {
        if (account.password) {
            account.passwordHistory = [
                account.password,
                ...account.passwordHistory,
            ].slice(0, PASSWORD_HISTORY_LIMIT);
        }
        account.password = hashPassword(password);
    }

    private refreshRoleDerivedFields(account: UserAccount): void {
        account.permissions = permissionsForRoles(account.roles);
        account.mfaRequired =
            account.roles.some(roleRequiresMfa) && !account.mfa.enabled;
    }

    private createAccount(input: {
        tenantId: string;
        kind: UserAccount["kind"];
        email: string;
        displayName: string;
        roles: RoleName[];
    }): UserAccount {
        const timestamp = this.now();
        const account: UserAccount = {
            id: randomUUID(),
            tenantId: input.tenantId.toLowerCase(),
            kind: input.kind,
            status: "invited",
            email: normalizeEmail(input.email),
            displayName: input.displayName,
            roles: [...input.roles],
            permissions: [],
            mfaRequired: false,
            mfa: { enabled: false, recoveryCodeHashes: [] },
            profile: emptyProfile(),
            passwordHistory: [],
            createdAt: timestamp,
            updatedAt: timestamp,
        };
        this.refreshRoleDerivedFields(account);
        return this.store.saveAccount(account);
    }

    /** USR-02: invite a staff member; the returned token is shown once. */
    inviteStaff(
        tenantId: string,
        input: {
            email: string;
            displayName: string;
            role?: RoleName;
            invitedBy?: string;
        },
    ): { account: AccountView; inviteToken: string } {
        this.assertEmailAvailable(tenantId, input.email);
        const account = this.createAccount({
            tenantId,
            kind: "staff",
            email: input.email,
            displayName: input.displayName,
            roles: [input.role ?? "staff"],
        });
        const { token, tokenHash } = createOneTimeToken();
        account.inviteTokenHash = tokenHash;
        account.inviteExpiresAt = this.now() + TOKEN_TTL_MS;
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(
            input.invitedBy ?? SYSTEM_ACTOR,
            "user-account.invited",
            account,
            { kind: "staff" },
        );
        return { account: toAccountView(account), inviteToken: token };
    }

    /** USR-02: accept a staff invite by setting the first password. */
    acceptInvite(
        tenantId: string,
        token: string,
        password: string,
    ): AccountView {
        const account = this.store.findAccountByInviteTokenHash(
            tenantId,
            hashToken(token),
        );
        if (
            !account ||
            account.status !== "invited" ||
            !account.inviteExpiresAt ||
            account.inviteExpiresAt < this.now()
        ) {
            throw new ApiError(
                "INVITE_INVALID",
                "Invite token is invalid, used or expired",
                400,
            );
        }
        this.assertPasswordAcceptable(account, password);
        this.setPassword(account, password);
        account.status = "active";
        account.emailVerifiedAt = this.now();
        account.inviteTokenHash = undefined;
        account.inviteExpiresAt = undefined;
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(account.id, "user-account.activated", account, {
            via: "invite",
        });
        return toAccountView(account);
    }

    /** USR-03: customer self-registration; activation needs email verification. */
    registerCustomer(
        tenantId: string,
        input: { email: string; displayName: string; password: string },
    ): { account: AccountView; verificationToken: string } {
        this.assertEmailAvailable(tenantId, input.email);
        const policy = validatePassword(input.password, { email: input.email });
        if (!policy.valid)
            throw new ApiError(
                "PASSWORD_POLICY_VIOLATION",
                policy.errors.join("; "),
                400,
                policy.errors,
            );
        const account = this.createAccount({
            tenantId,
            kind: "customer",
            email: input.email,
            displayName: input.displayName,
            roles: ["customer"],
        });
        this.setPassword(account, input.password);
        const { token, tokenHash } = createOneTimeToken();
        account.verificationTokenHash = tokenHash;
        account.verificationExpiresAt = this.now() + TOKEN_TTL_MS;
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(account.id, "user-account.registered", account, {
            kind: "customer",
        });
        return { account: toAccountView(account), verificationToken: token };
    }

    /** USR-03: verify the email token, which activates the customer account. */
    verifyEmail(tenantId: string, token: string): AccountView {
        const account = this.store.findAccountByVerificationTokenHash(
            tenantId,
            hashToken(token),
        );
        if (
            !account ||
            !account.verificationExpiresAt ||
            account.verificationExpiresAt < this.now()
        ) {
            throw new ApiError(
                "VERIFICATION_INVALID",
                "Verification token is invalid, used or expired",
                400,
            );
        }
        account.emailVerifiedAt = this.now();
        account.status = "active";
        account.verificationTokenHash = undefined;
        account.verificationExpiresAt = undefined;
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(account.id, "user-account.activated", account, {
            via: "email-verification",
        });
        return toAccountView(account);
    }

    activate(
        tenantId: string,
        accountId: string,
        actorId: string = SYSTEM_ACTOR,
    ): AccountView {
        const account = this.requireAccount(tenantId, accountId);
        if (account.status === "closed")
            throw new ApiError(
                "ACCOUNT_CLOSED",
                "A closed account cannot be activated",
                409,
            );
        account.status = "active";
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(actorId, "user-account.activated", account, { via: "admin" });
        return toAccountView(account);
    }

    /** USR-02: suspension immediately revokes every live session. */
    suspend(
        tenantId: string,
        accountId: string,
        actorId: string = SYSTEM_ACTOR,
    ): AccountView {
        const account = this.requireAccount(tenantId, accountId);
        if (account.status === "closed")
            throw new ApiError(
                "ACCOUNT_CLOSED",
                "A closed account cannot be suspended",
                409,
            );
        account.status = "suspended";
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.revokeAllSessions(tenantId, accountId);
        this.emit(actorId, "user-account.suspended", account);
        return toAccountView(account);
    }

    /**
     * USR-02: close an account. With anonymize=true the personal data is
     * wiped (email/name replaced, credentials and MFA cleared) while the
     * account id and its audit history remain for traceability.
     */
    close(
        tenantId: string,
        accountId: string,
        actorId: string = SYSTEM_ACTOR,
        options?: { anonymize?: boolean },
    ): AccountView {
        const account = this.requireAccount(tenantId, accountId);
        account.status = "closed";
        account.inviteTokenHash = undefined;
        account.verificationTokenHash = undefined;
        if (options?.anonymize) {
            account.email = `anonymized-${account.id}@invalid.local`;
            account.displayName = "Anonymized user";
            account.password = undefined;
            account.passwordHistory = [];
            account.mfa = { enabled: false, recoveryCodeHashes: [] };
            account.mfaRequired = false;
            account.anonymizedAt = this.now();
            this.totpSecretVault.delete(account.id);
        }
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.revokeAllSessions(tenantId, accountId);
        this.emit(actorId, "user-account.closed", account, {
            anonymized: options?.anonymize === true,
        });
        return toAccountView(account);
    }

    /**
     * USR-02: merge a duplicate account into the primary one. The primary
     * keeps its identity and gains the union of roles; the duplicate is
     * closed with mergedIntoId pointing at the primary, so its history
     * stays reachable and its sessions are revoked.
     */
    mergeAccounts(
        tenantId: string,
        primaryId: string,
        duplicateId: string,
        actorId: string = SYSTEM_ACTOR,
    ): AccountView {
        if (primaryId === duplicateId)
            throw new ApiError(
                "MERGE_SELF",
                "An account cannot be merged into itself",
                400,
            );
        const primary = this.requireAccount(tenantId, primaryId);
        const duplicate = this.requireAccount(tenantId, duplicateId);
        if (primary.status === "closed" || duplicate.status === "closed") {
            throw new ApiError(
                "ACCOUNT_CLOSED",
                "Closed accounts cannot take part in a merge",
                409,
            );
        }
        primary.roles = [...new Set([...primary.roles, ...duplicate.roles])];
        this.refreshRoleDerivedFields(primary);
        primary.updatedAt = this.now();
        this.store.saveAccount(primary);
        duplicate.status = "closed";
        duplicate.mergedIntoId = primary.id;
        duplicate.email = `merged-${duplicate.id}@invalid.local`;
        duplicate.updatedAt = this.now();
        this.store.saveAccount(duplicate);
        this.revokeAllSessions(tenantId, duplicateId);
        this.emit(actorId, "user-account.merged", primary, {
            primaryId: primary.id,
            duplicateId: duplicate.id,
        });
        return toAccountView(primary);
    }

    /** USR-04: change password under policy + history checks. */
    changePassword(
        tenantId: string,
        accountId: string,
        newPassword: string,
    ): AccountView {
        const account = this.requireAccount(tenantId, accountId);
        this.assertPasswordAcceptable(account, newPassword);
        this.setPassword(account, newPassword);
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(account.id, "user-account.password_changed", account);
        return toAccountView(account);
    }

    /**
     * USR-08: assign an RBAC role. Recorded as a (sensitive) permission
     * change in the audit trail. Roles that require MFA flag the account:
     * sessions are refused until MFA enrolment completes.
     */
    assignRole(
        tenantId: string,
        accountId: string,
        role: RoleName,
        actorId: string = SYSTEM_ACTOR,
    ): AccountView {
        const account = this.requireAccount(tenantId, accountId);
        if (!account.roles.includes(role))
            account.roles = [...account.roles, role];
        this.refreshRoleDerivedFields(account);
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(actorId, "permission.change", account, {
            role,
            roles: account.roles,
        });
        return toAccountView(account);
    }

    /** USR-05: start MFA enrolment; the secret is returned exactly once. */
    enrollMfa(
        tenantId: string,
        accountId: string,
    ): { secret: string; otpauthUrl: string } {
        const account = this.requireAccount(tenantId, accountId);
        const secret = generateTotpSecret();
        this.totpSecretVault.set(account.id, secret);
        account.mfa = {
            enabled: false,
            secretHash: hashTotpSecret(secret),
            recoveryCodeHashes: [],
        };
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        const label = encodeURIComponent(`MER:${account.email}`);
        const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=MER`;
        return { secret, otpauthUrl };
    }

    /** USR-05: confirm enrolment with a TOTP code; issues one-time recovery codes. */
    verifyMfaEnrollment(
        tenantId: string,
        accountId: string,
        code: string,
    ): { recoveryCodes: string[] } {
        const account = this.requireAccount(tenantId, accountId);
        const secret = this.totpSecretVault.get(account.id);
        if (!secret || !verifyTotp(secret, code, this.now())) {
            throw new ApiError(
                "MFA_CODE_INVALID",
                "The TOTP code does not match",
                400,
            );
        }
        const recoveryCodes = generateRecoveryCodes();
        account.mfa.enabled = true;
        account.mfa.enrolledAt = this.now();
        account.mfa.recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);
        this.refreshRoleDerivedFields(account);
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(account.id, "user-account.mfa_enrolled", account);
        return { recoveryCodes };
    }

    /** USR-05: verify a sign-in MFA challenge — TOTP, or a one-time recovery code. */
    verifyMfaChallenge(
        tenantId: string,
        accountId: string,
        code: string,
    ): boolean {
        const account = this.requireAccount(tenantId, accountId);
        if (!account.mfa.enabled) return false;
        const secret = this.totpSecretVault.get(account.id);
        if (secret && verifyTotp(secret, code, this.now())) return true;
        const recoveryHash = hashRecoveryCode(code);
        const index = account.mfa.recoveryCodeHashes.indexOf(recoveryHash);
        if (index >= 0) {
            // Recovery codes are single-use: consume on success.
            account.mfa.recoveryCodeHashes.splice(index, 1);
            account.updatedAt = this.now();
            this.store.saveAccount(account);
            this.emit(account.id, "user-account.mfa_recovery_used", account);
            return true;
        }
        return false;
    }

    /** USR-06: open a session for an active account; MFA-required roles must be enrolled. */
    createSession(
        tenantId: string,
        accountId: string,
        input: { deviceLabel: string; trustedDevice?: boolean },
    ): AccountSession {
        const account = this.requireAccount(tenantId, accountId);
        if (account.status !== "active")
            throw new ApiError(
                "ACCOUNT_NOT_ACTIVE",
                "Only active accounts can open sessions",
                403,
            );
        if (account.mfaRequired) {
            throw new ApiError(
                "MFA_REQUIRED",
                "This role requires MFA enrolment before a session can be issued",
                403,
            );
        }
        const timestamp = this.now();
        const session: AccountSession = {
            id: randomUUID(),
            tenantId: account.tenantId,
            accountId: account.id,
            deviceLabel: input.deviceLabel,
            trustedDevice: input.trustedDevice === true,
            createdAt: timestamp,
            lastSeenAt: timestamp,
        };
        return this.store.saveSession(session);
    }

    /** USR-06: mark a session's device as trusted. */
    trustDevice(
        tenantId: string,
        accountId: string,
        sessionId: string,
    ): AccountSession {
        const session = this.requireSession(tenantId, accountId, sessionId);
        session.trustedDevice = true;
        session.lastSeenAt = this.now();
        return this.store.saveSession(session);
    }

    listSessions(tenantId: string, accountId: string): AccountSession[] {
        this.requireAccount(tenantId, accountId);
        return this.store
            .listSessions(tenantId, accountId)
            .filter((session) => session.revokedAt === undefined);
    }

    revokeSession(
        tenantId: string,
        accountId: string,
        sessionId: string,
    ): void {
        const session = this.requireSession(tenantId, accountId, sessionId);
        if (session.revokedAt === undefined) {
            session.revokedAt = this.now();
            this.store.saveSession(session);
        }
    }

    revokeAllSessions(tenantId: string, accountId: string): number {
        let revoked = 0;
        for (const session of this.store.listSessions(tenantId, accountId)) {
            if (session.revokedAt === undefined) {
                session.revokedAt = this.now();
                this.store.saveSession(session);
                revoked += 1;
            }
        }
        return revoked;
    }

    private requireSession(
        tenantId: string,
        accountId: string,
        sessionId: string,
    ): AccountSession {
        const session = this.store.getSession(sessionId);
        if (
            !session ||
            session.tenantId !== tenantId.toLowerCase() ||
            session.accountId !== accountId
        ) {
            throw new ApiError("NOT_FOUND", "Session not found", 404);
        }
        return session;
    }

    /**
     * ARCH-18: filtered, paginated account listing for the admin API.
     * Filters are exact matches on kind/status; ordering is stable by
     * creation time so pages do not drift between requests.
     */
    listAccountsPage(
        tenantId: string,
        filter: { kind?: AccountKind; status?: AccountStatus } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AccountView> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listAccountsByTenant(tenantId)
            .filter(
                (account) =>
                    filter.kind === undefined || account.kind === filter.kind,
            )
            .filter(
                (account) =>
                    filter.status === undefined ||
                    account.status === filter.status,
            )
            .sort((a, b) => a.createdAt - b.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize).map(toAccountView),
            matched.length,
            query,
        );
    }

    /**
     * USR-03: update the account profile & preferences. Identity fields
     * (email, roles, status) are deliberately not patchable here; display
     * name is the one identity-adjacent field the profile owns.
     */
    updateProfile(
        tenantId: string,
        accountId: string,
        patch: {
            displayName?: string;
            avatarUrl?: string;
            locale?: string;
            timezone?: string;
            notificationPreferences?: Record<string, boolean>;
        },
        actorId: string = SYSTEM_ACTOR,
    ): AccountView {
        const account = this.requireAccount(tenantId, accountId);
        if (account.status === "closed")
            throw new ApiError(
                "ACCOUNT_CLOSED",
                "A closed account cannot be updated",
                409,
            );
        if (patch.displayName !== undefined) {
            const displayName = patch.displayName.trim();
            if (!displayName)
                throw new ApiError(
                    "VALIDATION_ERROR",
                    "displayName must not be empty",
                    400,
                );
            account.displayName = displayName;
        }
        const profile: AccountProfile = copyProfile(account.profile);
        for (const field of ["avatarUrl", "locale", "timezone"] as const) {
            const value = patch[field];
            if (value !== undefined) {
                if (typeof value !== "string" || value.trim().length === 0) {
                    throw new ApiError(
                        "VALIDATION_ERROR",
                        `${field} must be a non-empty string`,
                        400,
                    );
                }
                profile[field] = value.trim();
            }
        }
        if (patch.notificationPreferences !== undefined) {
            for (const [key, value] of Object.entries(
                patch.notificationPreferences,
            )) {
                if (typeof value !== "boolean") {
                    throw new ApiError(
                        "VALIDATION_ERROR",
                        `notificationPreferences.${key} must be a boolean`,
                        400,
                    );
                }
                profile.notificationPreferences[key] = value;
            }
        }
        account.profile = profile;
        account.updatedAt = this.now();
        this.store.saveAccount(account);
        this.emit(actorId, "user-account.profile_updated", account);
        return toAccountView(account);
    }

    getAccount(tenantId: string, accountId: string): AccountView {
        return toAccountView(this.requireAccount(tenantId, accountId));
    }

    listAccounts(tenantId: string): AccountView[] {
        return this.store.listAccountsByTenant(tenantId).map(toAccountView);
    }
}
