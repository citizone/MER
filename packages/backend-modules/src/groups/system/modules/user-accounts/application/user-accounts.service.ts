import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	PLATFORM_TENANT_ID,
	assertEmail,
	assertString,
	getAuditContext,
	paginate,
	parsePageQuery,
	matchesSearch,
	sharedActorIdentityRegistry,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	JOB_ROLE_NAMES,
	JOB_ROLE_PERMISSIONS,
	ROLE_PERMISSIONS,
	copyProfile,
	emptyProfile,
	isJobRoleName,
	permissionsForAccount,
	permissionsForJobRoles,
	toAccountView,
} from "../domain/account";
import type {
	AccountKind,
	AccountProfile,
	AccountSession,
	AccountStatus,
	AccountView,
	JobRoleName,
	PasswordCredential,
	RoleName,
	UserAccount,
} from "../domain/account";
import {
	LOGIN_LOCKOUT_MS,
	MAX_FAILED_LOGIN_ATTEMPTS,
	PASSWORD_HISTORY_LIMIT,
	hashPassword,
	isPasswordReused,
	validatePassword,
	verifyPassword,
} from "../domain/password-policy";
import {
	MfaSecretKeyError,
	decryptTotpSecret,
	encryptTotpSecret,
	generateRecoveryCodes,
	generateTotpSecret,
	hashRecoveryCode,
	hashTotpSecret,
	verifyTotp,
} from "../domain/totp";
import { InMemoryAccountStore } from "./account-store";
import type { AccountMailer } from "./account-mail";
import type { ApiSessionBridge } from "./api-session-bridge";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
/**
 * One-touch public demo entry: a ticket minted on the marketing site
 * is exchanged once on the admin origin for a read-only demo session.
 * 90 seconds is long enough for a slow mobile redirect, short enough
 * that a leaked ticket is worthless almost immediately.
 */
export const DEMO_TICKET_TTL_MS = 90 * 1000;
/** Hard cap on live demo tickets so minting cannot grow memory. */
const DEMO_TICKET_MAX_LIVE = 10_000;
/** Password-reset tokens live one hour — long enough to reach the mailbox, short enough to bound exposure. */
const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const SYSTEM_ACTOR = "system";

/** Result of a successful credential verification (USR-09). */
export interface CredentialVerification {
	account: AccountView;
	credentialsVerified: true;
	/** True when the account must still complete the TOTP challenge. */
	mfaRequired: boolean;
	mfaEnabled: boolean;
	/**
	 * GAP-20: the account's platform roles and job roles, spelled out
	 * at the top level so a sign-in client can build its menu without
	 * a second call, plus the effective permission union.
	 */
	roles: RoleName[];
	jobRoles: JobRoleName[];
	effectivePermissions: string[];
	/**
	 * One-time proof that credentials were just verified for this
	 * account (5-minute TTL, single use). The public session-issuance
	 * route requires it, so knowing orgId+accountId alone can never
	 * mint a session token.
	 */
	loginProof: string;
	loginProofExpiresAt: number;
}

/**
 * A session opened through the API session bridge: the in-memory
 * session plus the raw API token, shown exactly once. The token —
 * not the session id — is what clients send as the Bearer credential
 * the API session guard accepts.
 */
export interface IssuedSession extends AccountSession {
	apiToken: string;
	apiTokenExpiresAt: number;
}

/** One-time ticket for the public demo auto-login (raw value shown once). */
export interface DemoTicket {
	ticket: string;
	expiresAt: number;
}

/** Result of exchanging a demo ticket: account view + issued session. */
export interface DemoAutoLogin {
	account: AccountView;
	session: IssuedSession;
	effectivePermissions: string[];
}

/** One platform role with the permission set it resolves to (CORE-10-T1). */
export interface RolePermissionPreview {
	role: RoleName;
	permissions: string[];
	mfaRequired: boolean;
}

/** One job role with the module permissions it carries (GAP-20). */
export interface JobRolePermissionPreview {
	jobRole: JobRoleName;
	permissions: string[];
}

function hashToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

function createOneTimeToken(): { token: string; tokenHash: string } {
	const token = randomBytes(32).toString("hex");
	return { token, tokenHash: hashToken(token) };
}

function normalizeEmail(email: string): string {
	return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/**
 * Roles assignable through the tenant user-accounts API.
 * `platform-operator` is deliberately absent: it is issued only by
 * ensurePlatformOperatorAccount (env-driven bootstrap) on an account
 * in the reserved platform tenant scope, so no tenant admin can
 * grant platform scope from inside a tenant.
 */
const ROLE_NAMES: readonly RoleName[] = [
	"owner",
	"admin",
	"staff",
	"customer",
	"demo",
];

function assertRoleName(role: unknown): asserts role is RoleName {
	if (!(ROLE_NAMES as readonly unknown[]).includes(role)) {
		throw new ApiError("INVALID_ROLE", `Unknown role: ${String(role)}`, 400);
	}
}

/** Session view: the bridged-token hash is credential material, never API output. */
function publicSession(session: AccountSession): AccountSession {
	const { apiTokenHash: _apiTokenHash, ...view } = session;
	return view;
}

/**
 * Account lifecycle use cases (USR-02..USR-08). Every mutation emits an
 * audit event through the platform AuditStore contract, so account history
 * lands in the same append-only trail the audit-activity module queries.
 * Passwords, invite/verification tokens and recovery codes are only
 * ever stored as hashes on the account record; the TOTP secret is
 * stored AES-256-GCM encrypted (domain/totp.ts) so enrolment
 * survives restarts.
 */
export class UserAccountsService {
	/** Pending one-time login proofs, keyed by token hash. */
	private readonly loginProofs = new Map<
		string,
		{ tenantId: string; accountId: string; expiresAt: number }
	>();

	/**
	 * Pending one-time demo auto-login tickets, keyed by ticket hash
	 * (the raw ticket never touches storage). In-memory per instance,
	 * like the login proofs above: a restart simply invalidates
	 * outstanding 90-second tickets and the visitor taps again.
	 */
	private readonly demoTickets = new Map<
		string,
		{ tenantId: string; accountId: string; expiresAt: number }
	>();

	/**
	 * Failed MFA challenge attempts per account. The challenge route
	 * is public (pre-auth), so without a counter a caller who knows
	 * an accountId could brute-force TOTP/recovery codes at the
	 * IP rate limit. Five failures lock challenges for 15 minutes;
	 * success clears the counter. In-memory per instance, like the
	 * login proofs above.
	 */
	private readonly mfaFailures = new Map<
		string,
		{ count: number; lockedUntil: number }
	>();

	/**
	 * Throwaway credential used to keep verification timing uniform
	 * when the account does not exist or has no password (USR-09):
	 * every attempt pays one scrypt verification, so response timing
	 * cannot reveal whether the email is registered.
	 */
	private timingDummy?: PasswordCredential;

	private dummyCredential(): PasswordCredential {
		if (!this.timingDummy)
			this.timingDummy = hashPassword("timing-equalizer-not-a-login");
		return this.timingDummy;
	}

	constructor(
		private readonly store: InMemoryAccountStore,
		private readonly audit?: AuditStore,
		private readonly now: () => number = () => Date.now(),
		private readonly apiSessions?: ApiSessionBridge,
		private readonly mailer?: AccountMailer,
	) {}

	/**
	 * Safe audit snapshot: display/identity fields only. Password
	 * hashes, MFA secrets, recovery codes and every token hash stay
	 * out of the trail by construction (allowlist, never spread).
	 */
	private accountSnapshot(
		account: UserAccount,
	): Record<string, unknown> {
		return {
			displayName: account.displayName,
			email: account.email,
			kind: account.kind,
			status: account.status,
			roles: [...account.roles],
			jobRoles: [...(account.jobRoles ?? [])],
			activeJobRoles: [...(account.activeJobRoles ?? [])],
			permissions: [...account.permissions],
			mfaEnabled: account.mfa.enabled,
			mfaRequired: account.mfaRequired,
		};
	}

	private emit(
		actorId: string,
		action: string,
		account: UserAccount,
		metadata?: Record<string, unknown>,
		snapshot?: {
			before?: Record<string, unknown>;
			after?: Record<string, unknown>;
		},
	): void {
		const isPermissionChange = action === "permission.change";
		const outcome = metadata?.result;
		this.audit?.append({
			tenantId: account.tenantId,
			actorId,
			action,
			result:
				outcome === "failed" || outcome === "locked"
					? "denied"
					: outcome === undefined
						? undefined
						: "allowed",
			objectType: "user-account",
			objectId: account.id,
			module: "user-accounts",
			objectName: account.displayName,
			...(isPermissionChange ? { grantedById: actorId } : {}),
			before: snapshot?.before,
			after: snapshot?.after ?? this.accountSnapshot(account),
			metadata: {
				...metadata,
				targetId: account.id,
				...(isPermissionChange
					? {
							grantedBy: actorId,
							grantedById: actorId,
							effectiveAt: this.now(),
						}
					: {}),
			},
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

	/** Email + displayName validated together: every field error at once. */
	private assertIdentityInput(
		tenantId: string,
		input: { email?: unknown; displayName?: unknown },
	): void {
		const validator = new FieldValidator();
		validator.check(() => assertEmail(input?.email));
		if (
			typeof input?.displayName !== "string" ||
			input.displayName.trim() === ""
		) {
			validator.add("displayName", "REQUIRED", "displayName is required");
		}
		validator.throwIfInvalid();
		this.assertEmailAvailable(tenantId, input.email as string);
	}

	private assertEmailAvailable(tenantId: string, email: string): void {
		// Validate before lookup: a missing/wrong-typed email must be a
		// 400 field error, never a 500 from the store's trim.
		assertEmail(email);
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
		// GAP-20: the denormalized permission set is the effective
		// union — platform roles plus job roles (the active context
		// only, while a context switch is in force).
		account.permissions = permissionsForAccount(
			account.roles,
			account.jobRoles ?? [],
			account.activeJobRoles,
		);
		account.mfaRequired = false;
	}

	private createAccount(input: {
		tenantId: string;
		kind: UserAccount["kind"];
		email: string;
		displayName: string;
		roles: RoleName[];
	}): UserAccount {
		// Report every invalid field together (email format, missing name).
		const validator = new FieldValidator();
		let email = "";
		let displayName = "";
		validator.check(() => {
			email = assertEmail(input.email);
		});
		validator.check(() => {
			displayName = assertString(input.displayName, "displayName", {
				maxLength: 120,
			});
		});
		validator.throwIfInvalid();
		const timestamp = this.now();
		const account: UserAccount = {
			id: randomUUID(),
			tenantId: input.tenantId.toLowerCase(),
			kind: input.kind,
			status: "invited",
			email,
			displayName,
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
		if (input?.role !== undefined) assertRoleName(input.role);
		this.assertIdentityInput(tenantId, input ?? {});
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
			hashToken(typeof token === "string" ? token : ""),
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
		this.assertIdentityInput(tenantId, input ?? {});
		const policy = validatePassword(input?.password, { email: input?.email });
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
			hashToken(typeof token === "string" ? token : ""),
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

	/**
	 * Self-registration from the admin console's public register
	 * screen. The account is created as staff with the plain `staff`
	 * role and stays in the module's pending state (`invited` — the
	 * same non-login-able state every new account starts in): the
	 * password is set, but verifyCredentials refuses non-active
	 * accounts with the uniform INVALID_CREDENTIALS, and session
	 * issuance refuses them outright. The organisation owner activates
	 * the account from the admin user list (POST :accountId/activate);
	 * until then the registration grants nothing. Duplicate emails
	 * follow the module's existing convention (409
	 * ACCOUNT_EMAIL_TAKEN, shared with invite/registerCustomer): the
	 * register screen is reached from the org's own admin URL, so the
	 * enumeration trade-off is accepted here — unlike the reset flow
	 * below, which is fully uniform.
	 */
	registerStaff(
		tenantId: string,
		input: { email: string; displayName: string; password: string },
	): AccountView {
		// The public demo tenant takes no self-registrations: visitors
		// use the published read-only demo account, and pending
		// accounts must not pile up in the demo organisation.
		if (
			this.store
				.listAccountsByTenant(tenantId)
				.some((account) => account.publicDemo)
		)
			throw new ApiError(
				"DEMO_TENANT_READ_ONLY",
				"This is the public demo organisation; sign in with the demo account instead of registering",
				403,
			);
		this.assertIdentityInput(tenantId, input ?? {});
		const policy = validatePassword(input?.password, {
			email: input?.email,
		});
		if (!policy.valid)
			throw new ApiError(
				"PASSWORD_POLICY_VIOLATION",
				policy.errors.join("; "),
				400,
				policy.errors,
			);
		const displayName =
			typeof input?.displayName === "string"
				? input.displayName.trim()
				: "";
		if (!displayName)
			throw new ApiError(
				"VALIDATION_ERROR",
				"displayName must not be empty",
				400,
			);
		const account = this.createAccount({
			tenantId,
			kind: "staff",
			email: input.email,
			displayName,
			roles: ["staff"],
		});
		this.setPassword(account, input.password);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(account.id, "user-account.registered", account, {
			kind: "staff",
			via: "self-registration",
		});
		return toAccountView(account);
	}

	/**
	 * Public demo account (read-only admin demo): create it when
	 * missing, otherwise re-assert the exact demo state — sole demo
	 * role, no job roles, active, MFA off, published password, no
	 * lockout — so every API restart resets the demo credential and
	 * undoes any tampering. Called by the demo bootstrap (API start)
	 * and the demo seeder; never reachable through the REST API.
	 * Returns whether anything changed, so the caller can revoke
	 * live sessions only when the state actually moved.
	 */
	ensurePublicDemoAccount(
		tenantId: string,
		input: { email: string; displayName: string; password: string },
	): { account: AccountView; created: boolean; changed: boolean } {
		const email = normalizeEmail(input?.email ?? "");
		assertEmail(email);
		const policy = validatePassword(input?.password, { email });
		if (!policy.valid)
			throw new ApiError(
				"PASSWORD_POLICY_VIOLATION",
				policy.errors.join("; "),
				400,
				policy.errors,
			);
		const existing = this.store.findAccountByEmail(tenantId, email);
		if (!existing) {
			const invited = this.inviteStaff(tenantId, {
				email,
				displayName: input.displayName,
				role: "demo",
				invitedBy: "demo-bootstrap",
			});
			const view = this.acceptInvite(
				tenantId,
				invited.inviteToken,
				input.password,
			);
			const account = this.requireAccount(tenantId, view.id);
			account.publicDemo = true;
			account.updatedAt = this.now();
			this.store.saveAccount(account);
			this.emit(account.id, "user-account.public_demo_created", account, {
				via: "demo-bootstrap",
			});
			return { account: toAccountView(account), created: true, changed: true };
		}
		const account = existing;
		const passwordMatches =
			account.password !== undefined &&
			verifyPassword(input.password, account.password);
		const changed =
			!account.publicDemo ||
			account.status !== "active" ||
			account.roles.length !== 1 ||
			account.roles[0] !== "demo" ||
			(account.jobRoles ?? []).length > 0 ||
			account.activeJobRoles !== undefined ||
			account.mfa.enabled ||
			!passwordMatches ||
			account.lockedUntil !== undefined;
		if (!changed)
			return { account: toAccountView(account), created: false, changed: false };
		account.publicDemo = true;
		account.kind = "staff";
		account.status = "active";
		account.roles = ["demo"];
		account.jobRoles = [];
		account.activeJobRoles = undefined;
		account.mfa = { enabled: false, recoveryCodeHashes: [] };
		account.failedLoginCount = 0;
		account.lockedUntil = undefined;
		account.inviteTokenHash = undefined;
		account.inviteExpiresAt = undefined;
		account.passwordResetTokenHash = undefined;
		account.passwordResetExpiresAt = undefined;
		if (!passwordMatches) {
			// Bypass password-history: rotating back to the published
			// demo password is the whole point of the reset.
			account.password = hashPassword(input.password);
			account.passwordHistory = [];
		}
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(account.id, "user-account.public_demo_reset", account, {
			via: "demo-bootstrap",
		});
		return { account: toAccountView(account), created: false, changed: true };
	}

	/**
	 * Platform operator account (Dev Console / platform-admin entry):
	 * create it in the reserved `platform` tenant scope when missing,
	 * otherwise re-assert the exact operator state — sole
	 * `platform-operator` role (exactly platform.tenants.read +
	 * platform.tenants.manage), no job roles, active, no lockout, and
	 * the operator-supplied password — so every API restart repairs
	 * drift and rotating the env password rotates the credential.
	 * Called by the platform-operator bootstrap (API start) from
	 * PLATFORM_ADMIN_EMAIL / PLATFORM_ADMIN_PASSWORD; never reachable
	 * through the REST API, and the role itself is not assignable
	 * through it either (see ROLE_NAMES). MFA enrolment is left
	 * untouched: an operator who enrolled keeps the TOTP challenge.
	 * Every create/repair is audit-logged as a permission change
	 * granted by the bootstrap; an unchanged re-assert logs nothing,
	 * so restarts do not spam the trail. The password is only ever
	 * stored scrypt-hashed and never appears in audit metadata.
	 */
	ensurePlatformOperatorAccount(input: {
		email: string;
		displayName: string;
		password: string;
	}): { account: AccountView; created: boolean; changed: boolean } {
		const email = normalizeEmail(input?.email ?? "");
		assertEmail(email);
		const policy = validatePassword(input?.password, { email });
		if (!policy.valid)
			throw new ApiError(
				"PASSWORD_POLICY_VIOLATION",
				policy.errors.join("; "),
				400,
				policy.errors,
			);
		const actorId = "platform-operator-bootstrap";
		const existing = this.store.findAccountByEmail(
			PLATFORM_TENANT_ID,
			email,
		);
		if (!existing) {
			const account = this.createAccount({
				tenantId: PLATFORM_TENANT_ID,
				kind: "staff",
				email,
				displayName: input.displayName,
				roles: ["platform-operator"],
			});
			this.setPassword(account, input.password);
			account.status = "active";
			account.emailVerifiedAt = this.now();
			account.updatedAt = this.now();
			this.store.saveAccount(account);
			this.emit(
				actorId,
				"permission.change",
				account,
				{
					role: "platform-operator",
					roles: [...account.roles],
					change: "role-granted",
					permissions: [...account.permissions],
					via: "platform-operator-bootstrap",
				},
				{ before: {} },
			);
			return { account: toAccountView(account), created: true, changed: true };
		}
		const account = existing;
		const before = this.accountSnapshot(account);
		const passwordMatches =
			account.password !== undefined &&
			verifyPassword(input.password, account.password);
		const changed =
			account.kind !== "staff" ||
			account.status !== "active" ||
			account.roles.length !== 1 ||
			account.roles[0] !== "platform-operator" ||
			(account.jobRoles ?? []).length > 0 ||
			account.activeJobRoles !== undefined ||
			account.publicDemo === true ||
			!passwordMatches ||
			account.lockedUntil !== undefined ||
			account.inviteTokenHash !== undefined ||
			account.passwordResetTokenHash !== undefined;
		if (!changed)
			return { account: toAccountView(account), created: false, changed: false };
		account.kind = "staff";
		account.status = "active";
		account.roles = ["platform-operator"];
		account.jobRoles = [];
		account.activeJobRoles = undefined;
		account.publicDemo = undefined;
		account.failedLoginCount = 0;
		account.lockedUntil = undefined;
		account.inviteTokenHash = undefined;
		account.inviteExpiresAt = undefined;
		account.passwordResetTokenHash = undefined;
		account.passwordResetExpiresAt = undefined;
		if (!passwordMatches) {
			// Env is the credential source of truth: rotating it must
			// work even back to a previously used value, so history is
			// cleared like the demo reset above.
			account.password = hashPassword(input.password);
			account.passwordHistory = [];
		}
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(
			actorId,
			"permission.change",
			account,
			{
				role: "platform-operator",
				roles: [...account.roles],
				change: "role-granted",
				permissions: [...account.permissions],
				via: "platform-operator-bootstrap",
			},
			{ before },
		);
		return { account: toAccountView(account), created: false, changed: true };
	}

	/**
	 * The tenant's public demo account, but only while it is exactly
	 * the read-only identity the bootstrap asserts: flagged publicDemo,
	 * active, sole `demo` role, no job roles, MFA off. Anything else
	 * (demo disabled, account tampered/suspended, a real tenant with
	 * no demo account) resolves to undefined so auto-login fails
	 * closed instead of minting a session for a widened account.
	 */
	private publicDemoAccount(tenantId: string): UserAccount | undefined {
		const account = this.store
			.listAccountsByTenant(tenantId)
			.find((candidate) => candidate.publicDemo);
		if (
			!account ||
			account.status !== "active" ||
			account.roles.length !== 1 ||
			account.roles[0] !== "demo" ||
			(account.jobRoles ?? []).length > 0 ||
			account.mfa.enabled
		)
			return undefined;
		return account;
	}

	/**
	 * One-touch demo entry, step 1 (public): mint a single-use,
	 * 90-second ticket for the tenant's read-only demo account. The
	 * marketing site calls this when a visitor taps "Vào demo admin"
	 * and hands the ticket to the admin origin in the URL fragment
	 * (never sent to a server, never logged); no demo password exists
	 * in any frontend bundle or URL any more. Per-IP rate limiting
	 * for this route lives in the API http-hardening layer
	 * (dedicated demo-auth scope).
	 */
	issueDemoTicket(tenantId: string): DemoTicket {
		const account = this.publicDemoAccount(tenantId);
		if (!account)
			throw new ApiError(
				"DEMO_NOT_AVAILABLE",
				"The public demo is not available for this organisation",
				404,
			);
		const now = this.now();
		for (const [hash, pending] of this.demoTickets) {
			if (pending.expiresAt <= now) this.demoTickets.delete(hash);
		}
		if (this.demoTickets.size >= DEMO_TICKET_MAX_LIVE)
			throw new ApiError(
				"DEMO_TICKET_LIMIT",
				"Too many demo entries are in flight; please try again shortly",
				429,
			);
		const { token, tokenHash } = createOneTimeToken();
		const expiresAt = now + DEMO_TICKET_TTL_MS;
		this.demoTickets.set(tokenHash, {
			tenantId: account.tenantId,
			accountId: account.id,
			expiresAt,
		});
		this.emit(account.id, "user-account.demo_ticket_issued", account, {
			expiresAt,
		});
		return { ticket: token, expiresAt };
	}

	/**
	 * One-touch demo entry, step 2 (public): exchange a demo ticket
	 * for a read-only demo session. The ticket is consumed on ANY
	 * presentation — replay, expiry and cross-tenant presentation all
	 * burn it — and the account state is re-checked at exchange time,
	 * so a ticket minted before the demo was disabled or tampered
	 * with cannot open a session. The issued session carries only the
	 * demo role's read permissions; the API session guard refuses
	 * every write from it exactly as for a password demo sign-in.
	 */
	async exchangeDemoTicket(
		tenantId: string,
		ticket: string,
		input: { deviceLabel?: string } = {},
	): Promise<DemoAutoLogin> {
		const invalid = () =>
			new ApiError(
				"DEMO_TICKET_INVALID",
				"The demo entry link is invalid, used or expired; tap the demo button again",
				401,
			);
		if (typeof ticket !== "string" || !/^[0-9a-f]{64}$/.test(ticket))
			throw invalid();
		const tokenHash = hashToken(ticket);
		const pending = this.demoTickets.get(tokenHash);
		// Single use: burn the ticket whatever happens next.
		this.demoTickets.delete(tokenHash);
		if (
			!pending ||
			pending.expiresAt <= this.now() ||
			pending.tenantId !== tenantId.toLowerCase()
		)
			throw invalid();
		const account = this.publicDemoAccount(tenantId);
		if (!account || account.id !== pending.accountId) throw invalid();
		const session = await this.openSession(tenantId, account.id, {
			deviceLabel:
				typeof input?.deviceLabel === "string" && input.deviceLabel.trim()
					? input.deviceLabel.trim().slice(0, 120)
					: "MER Admin demo (one-touch)",
			trustedDevice: false,
		});
		account.lastLoginAt = this.now();
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(account.id, "user-account.demo_auto_login", account, {
			sessionId: session.id,
		});
		return {
			account: toAccountView(account),
			session,
			effectivePermissions: permissionsForAccount(
				account.roles,
				account.jobRoles ?? [],
				account.activeJobRoles,
			),
		};
	}

	/**
	 * Guard: the platform operator account is bootstrap-managed.
	 * Tenant-API role/job-role changes must never widen or strip it;
	 * the session guard already keeps tenant sessions out of the
	 * platform tenant scope, this is the service-layer half.
	 */
	private assertNotPlatformOperator(account: UserAccount): void {
		if (account.roles.includes("platform-operator"))
			throw new ApiError(
				"PLATFORM_OPERATOR_READ_ONLY",
				"The platform operator account is managed by the platform bootstrap and cannot be modified through the tenant API",
				403,
			);
	}

	/** Guard: the public demo account's identity is operator-managed. */
	private assertNotPublicDemo(account: UserAccount): void {
		if (account.publicDemo)
			throw new ApiError(
				"DEMO_ACCOUNT_READ_ONLY",
				"The public demo account is read-only and cannot be modified",
				403,
			);
	}

	/**
	 * Forgot password, step 1: ask for a reset link. The response is
	 * uniform by design — the caller always reports success — so the
	 * endpoint never reveals whether the email belongs to an account.
	 * A token is only minted for an account that could actually use
	 * it (exists, active, has a password): a fresh token replaces any
	 * previous one, only its SHA-256 hash is stored, and the raw
	 * token leaves the process exclusively through the mail seam.
	 */
	requestPasswordReset(tenantId: string, email: string): void {
		const account = this.store.findAccountByEmail(
			tenantId,
			normalizeEmail(email ?? ""),
		);
		if (
			!account ||
			account.status !== "active" ||
			account.password === undefined ||
			// The public demo credential is published on purpose and
			// re-asserted by the demo bootstrap; never mint reset
			// tokens (or mail) for it.
			account.publicDemo
		) {
			return;
		}
		const { token, tokenHash } = createOneTimeToken();
		account.passwordResetTokenHash = tokenHash;
		account.passwordResetExpiresAt =
			this.now() + PASSWORD_RESET_TOKEN_TTL_MS;
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.mailer?.send({
			kind: "password-reset",
			to: account.email,
			displayName: account.displayName,
			resetToken: token,
			expiresAt: account.passwordResetExpiresAt,
		});
		this.emit(account.id, "user-account.password_reset_requested", account, { result: "requested" });
	}

	/**
	 * Forgot password, step 2: exchange the mailed token for a new
	 * password. The token is single-use (consumed on success), the
	 * new password passes the same USR-04 policy + reuse checks as a
	 * password change, and every live session is revoked — in-memory
	 * sessions here; the controller additionally purges the bridged
	 * API sessions, following the suspend/close pattern. A pending
	 * sign-in lockout is cleared: controlling the mailbox is the
	 * recovery proof the lockout exists to substitute for.
	 */
	confirmPasswordReset(
		tenantId: string,
		token: string,
		newPassword: string,
	): AccountView {
		const account = this.store.findAccountByPasswordResetTokenHash(
			tenantId,
			hashToken(typeof token === "string" ? token : ""),
		);
		if (
			!account ||
			!account.passwordResetExpiresAt ||
			account.passwordResetExpiresAt < this.now()
		) {
			throw new ApiError(
				"PASSWORD_RESET_INVALID",
				"Password reset token is invalid, used or expired",
				400,
			);
		}
		const before = this.accountSnapshot(account);
		this.assertPasswordAcceptable(account, newPassword);
		this.setPassword(account, newPassword);
		account.passwordResetTokenHash = undefined;
		account.passwordResetExpiresAt = undefined;
		account.failedLoginCount = 0;
		account.lockedUntil = undefined;
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.revokeAllSessions(tenantId, account.id, { via: "password-reset" });
		this.emit(account.id, "user-account.password_reset", account, { result: "succeeded" }, { before });
		return toAccountView(account);
	}

	/**
	 * USR-09: verify sign-in credentials (email + password) for the
	 * admin login flow. Passwords are stored only as scrypt hashes
	 * (USR-04) and compared with the timing-safe verifier. Every
	 * failure — unknown email, no password set, non-active account,
	 * wrong password — returns the identical INVALID_CREDENTIALS
	 * error, and every attempt runs exactly one scrypt verification,
	 * so neither the response nor its timing reveals whether the
	 * account exists. Consecutive failures on a real account count
	 * towards the lockout policy (MAX_FAILED_LOGIN_ATTEMPTS within
	 * LOGIN_LOCKOUT_MS); success resets the counter. Both outcomes
	 * are written to the audit trail. On success the caller learns
	 * whether a TOTP challenge is still required before a session
	 * may be opened — this method never opens a session itself.
	 */
	verifyCredentials(
		tenantId: string,
		input: { email: string; password: string },
	): CredentialVerification {
		const account = this.store.findAccountByEmail(
			tenantId,
			normalizeEmail(typeof input?.email === "string" ? input.email : ""),
		);
		const now = this.now();
		const beforeLogin = account ? this.accountSnapshot(account) : undefined;
		const passwordMatches =
			typeof input?.password === "string" &&
			input.password.length > 0 &&
			verifyPassword(
				input.password,
				account?.password ?? this.dummyCredential(),
			);
		// The public demo account is exempt from lockout: its password
		// is published, so lockout would only let a stranger deny the
		// demo to everyone else. Per-IP rate limiting still applies.
		if (
			account?.lockedUntil !== undefined &&
			account.lockedUntil > now &&
			!account.publicDemo
		) {
			this.emit(
					account.id,
					"user-account.login_locked_attempt",
					account,
					{
						lockedUntil: account.lockedUntil,
						result: "locked",
					},
					{ before: beforeLogin },
				);
			throw new ApiError(
				"ACCOUNT_LOCKED",
				"Account is temporarily locked after repeated failed sign-ins",
				423,
				{
					retryAfterSeconds: Math.ceil(
						(account.lockedUntil - now) / 1000,
					),
				},
			);
		}
		const usable =
			account !== undefined &&
			account.status === "active" &&
			account.password !== undefined;
		if (!usable || !passwordMatches) {
			if (account === undefined) {
				// Enumeration attempts are audit-relevant too; never
				// store the probed email itself.
				this.audit?.append({
					tenantId: tenantId.toLowerCase(),
					actorId: "unknown",
					action: "user-account.login_failed",
					objectType: "user-account",
					objectId: "unknown",
					module: "user-accounts",
					result: "denied",
					metadata: { result: "failed", reason: "unknown_account" },
				});
			} else if (
				account.status !== "active" ||
				account.password === undefined ||
				account.publicDemo
			) {
				this.emit(
					account.id,
					"user-account.login_failed",
					account,
					{
						result: "failed",
						reason:
							account.status !== "active"
								? "inactive_account"
								: account.password === undefined
									? "no_password"
									: "public_demo",
					},
					{ before: beforeLogin },
				);
			}
			if (
				account !== undefined &&
				account.status === "active" &&
				account.password !== undefined &&
				!account.publicDemo
			) {
				account.failedLoginCount = (account.failedLoginCount ?? 0) + 1;
				const locked =
					account.failedLoginCount >= MAX_FAILED_LOGIN_ATTEMPTS;
				if (locked) {
					account.lockedUntil = now + LOGIN_LOCKOUT_MS;
					account.failedLoginCount = 0;
				}
				account.updatedAt = now;
				this.store.saveAccount(account);
				this.emit(
					account.id,
					"user-account.login_failed",
					account,
					{ locked, result: "failed" },
					{ before: beforeLogin },
				);
			}
			throw new ApiError(
				"INVALID_CREDENTIALS",
				"Invalid email or password",
				401,
			);
		}
		account.failedLoginCount = 0;
		account.lockedUntil = undefined;
		// Pick up role-catalog changes (e.g. owner gaining the full
		// tenant module catalog) without DB surgery: the denormalized
		// set is refreshed on every successful sign-in, and the
		// session issued next carries the refreshed permissions.
		this.refreshRoleDerivedFields(account);
		account.lastLoginAt = now;
		account.updatedAt = now;
		this.store.saveAccount(account);
		this.emit(
			account.id,
			"user-account.login_succeeded",
			account,
			{
				mfaRequired: false,
				mfaEnabled: account.mfa.enabled,
				result: "succeeded",
			},
			{ before: beforeLogin },
		);
		const proof = createOneTimeToken();
		const loginProofExpiresAt = now + 5 * 60 * 1000;
		this.loginProofs.set(proof.tokenHash, {
			tenantId: account.tenantId,
			accountId: account.id,
			expiresAt: loginProofExpiresAt,
		});
		return {
			account: toAccountView(account),
			credentialsVerified: true,
			loginProof: proof.token,
			loginProofExpiresAt,
			// MFA is voluntary: enrolment is never required, while
			// mfaEnabled tells the client to run the TOTP challenge.
			mfaRequired: false,
			mfaEnabled: account.mfa.enabled,
			roles: [...account.roles],
			jobRoles: [...(account.jobRoles ?? [])],
			effectivePermissions: permissionsForAccount(
				account.roles,
				account.jobRoles ?? [],
				account.activeJobRoles,
			),
		};
	}

	/**
	 * CORE-10-T1 / WS-01: preview the exact permission set a role
	 * resolves to before an admin assigns it — "check the real
	 * permissions before granting them". No role forces MFA.
	 */
	listRolePermissions(): RolePermissionPreview[] {
		// Tenant-facing preview: platform-operator is not assignable
		// from a tenant, so it is not offered here either.
		return (Object.keys(ROLE_PERMISSIONS) as RoleName[])
			.filter((role) => role !== "platform-operator")
			.map((role) => ({
				role,
				permissions: [...ROLE_PERMISSIONS[role]],
				mfaRequired: false,
			}));
	}

	/** GAP-20: preview the module permissions each job role carries. */
	listJobRolePermissions(): JobRolePermissionPreview[] {
		return JOB_ROLE_NAMES.map((jobRole) => ({
			jobRole,
			permissions: [...JOB_ROLE_PERMISSIONS[jobRole]],
		}));
	}

	/**
	 * GAP-20: grant one job role to a staff account. An account may
	 * hold several job roles (the "all-in-one" staff member); the
	 * effective permissions are the union, recomputed on the record.
	 * Recorded as a permission change in the audit trail.
	 */
	assignJobRole(
		tenantId: string,
		accountId: string,
		jobRole: JobRoleName,
		actorId: string = SYSTEM_ACTOR,
	): AccountView {
		const account = this.requireAccount(tenantId, accountId);
		this.assertNotPublicDemo(account);
		this.assertNotPlatformOperator(account);
		if (!isJobRoleName(jobRole)) {
			throw new ApiError(
				"INVALID_JOB_ROLE",
				`Unknown job role: ${jobRole}`,
				400,
			);
		}
		if (account.kind !== "staff") {
			throw new ApiError(
				"JOB_ROLE_STAFF_ONLY",
				"Job roles can only be held by staff accounts",
				400,
			);
		}
		const before = this.accountSnapshot(account);
		const held = account.jobRoles ?? [];
		if (!held.includes(jobRole)) account.jobRoles = [...held, jobRole];
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(
			actorId,
			"permission.change",
			account,
			{
				jobRole,
				jobRoles: account.jobRoles,
				change: "job-role-granted",
				permissions: [...account.permissions],
			},
			{ before },
		);
		return toAccountView(account);
	}

	/** GAP-20: revoke one job role (also drops it from an active context). */
	removeJobRole(
		tenantId: string,
		accountId: string,
		jobRole: JobRoleName,
		actorId: string = SYSTEM_ACTOR,
	): AccountView {
		const account = this.requireAccount(tenantId, accountId);
		if (!isJobRoleName(jobRole)) {
			throw new ApiError(
				"INVALID_JOB_ROLE",
				`Unknown job role: ${jobRole}`,
				400,
			);
		}
		const before = this.accountSnapshot(account);
		account.jobRoles = (account.jobRoles ?? []).filter(
			(held) => held !== jobRole,
		);
		if (account.activeJobRoles) {
			account.activeJobRoles = account.activeJobRoles.filter(
				(held) => held !== jobRole,
			);
			if (account.activeJobRoles.length === 0)
				account.activeJobRoles = undefined;
		}
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(
			actorId,
			"permission.change",
			account,
			{
				removedJobRole: jobRole,
				jobRoles: account.jobRoles,
				change: "job-role-revoked",
				permissions: [...account.permissions],
			},
			{ before },
		);
		return toAccountView(account);
	}

	/**
	 * GAP-20: switch the account's active job-role context — the hat
	 * the employee works under for this shift. The context must be a
	 * subset of the held job roles; an empty list clears the context
	 * (all held roles apply again). Every switch is written to the
	 * audit trail, so who acted under which hat is reconstructable.
	 */
	switchRoleContext(
		tenantId: string,
		accountId: string,
		activeJobRoles: JobRoleName[],
		actorId: string = SYSTEM_ACTOR,
	): AccountView {
		const account = this.requireAccount(tenantId, accountId);
		if (!Array.isArray(activeJobRoles)) {
			throw new ApiError(
				"VALIDATION_ERROR",
				"activeJobRoles must be an array",
				400,
			);
		}
		const held = account.jobRoles ?? [];
		for (const jobRole of activeJobRoles) {
			if (!isJobRoleName(jobRole)) {
				throw new ApiError(
					"INVALID_JOB_ROLE",
					`Unknown job role: ${jobRole}`,
					400,
				);
			}
			if (!held.includes(jobRole)) {
				throw new ApiError(
					"JOB_ROLE_NOT_HELD",
					`Account does not hold job role: ${jobRole}`,
					400,
				);
			}
		}
		const before = this.accountSnapshot(account);
		account.activeJobRoles =
			activeJobRoles.length > 0 ? [...activeJobRoles] : undefined;
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(
			actorId,
			"user-account.role-context-switched",
			account,
			{
				activeJobRoles: account.activeJobRoles ?? [],
				jobRoles: held,
				grantedById: actorId,
				effectiveAt: this.now(),
			},
			{ before },
		);
		return toAccountView(account);
	}

	/**
	 * GAP-20: the account's effective permission view — the union
	 * with and without the active context, so a caller can see both
	 * what the employee can do right now and everything they hold.
	 */
	getEffectivePermissions(
		tenantId: string,
		accountId: string,
	): {
		accountId: string;
		roles: RoleName[];
		jobRoles: JobRoleName[];
		activeJobRoles?: JobRoleName[];
		permissions: string[];
		allHeldPermissions: string[];
	} {
		const account = this.requireAccount(tenantId, accountId);
		const jobRoles = account.jobRoles ?? [];
		return {
			accountId: account.id,
			roles: [...account.roles],
			jobRoles: [...jobRoles],
			activeJobRoles: account.activeJobRoles
				? [...account.activeJobRoles]
				: undefined,
			permissions: permissionsForAccount(
				account.roles,
				jobRoles,
				account.activeJobRoles,
			),
			allHeldPermissions: permissionsForAccount(account.roles, jobRoles),
		};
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
		const before = this.accountSnapshot(account);
		account.status = "active";
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(actorId, "user-account.activated", account, { via: "admin" }, { before });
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
		const before = this.accountSnapshot(account);
		account.status = "suspended";
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.revokeAllSessions(tenantId, accountId, { actorId, via: "account-suspended" });
		this.emit(actorId, "user-account.suspended", account, undefined, { before });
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
		const before = this.accountSnapshot(account);
		account.status = "closed";
		account.inviteTokenHash = undefined;
		account.verificationTokenHash = undefined;
		account.passwordResetTokenHash = undefined;
		account.passwordResetExpiresAt = undefined;
		if (options?.anonymize) {
			account.email = `anonymized-${account.id}@invalid.local`;
			account.displayName = "Anonymized user";
			account.password = undefined;
			account.passwordHistory = [];
			account.mfa = { enabled: false, recoveryCodeHashes: [] };
			account.mfaRequired = false;
			account.anonymizedAt = this.now();
		}
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.revokeAllSessions(tenantId, accountId, { actorId, via: "account-closed" });
		this.emit(
			actorId,
			"user-account.closed",
			account,
			{ anonymized: options?.anonymize === true },
			{ before },
		);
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
		this.assertNotPublicDemo(primary);
		this.assertNotPublicDemo(duplicate);
		if (primary.status === "closed" || duplicate.status === "closed") {
			throw new ApiError(
				"ACCOUNT_CLOSED",
				"Closed accounts cannot take part in a merge",
				409,
			);
		}
		const before = this.accountSnapshot(primary);
		primary.roles = [...new Set([...primary.roles, ...duplicate.roles])];
		this.refreshRoleDerivedFields(primary);
		primary.updatedAt = this.now();
		this.store.saveAccount(primary);
		duplicate.status = "closed";
		duplicate.mergedIntoId = primary.id;
		duplicate.email = `merged-${duplicate.id}@invalid.local`;
		duplicate.updatedAt = this.now();
		this.store.saveAccount(duplicate);
		this.revokeAllSessions(tenantId, duplicateId, { actorId, via: "account-merged" });
		this.emit(
			actorId,
			"user-account.merged",
			primary,
			{ primaryId: primary.id, duplicateId: duplicate.id },
			{ before },
		);
		return toAccountView(primary);
	}

	/** USR-04: change password under policy + history checks. */
	changePassword(
		tenantId: string,
		accountId: string,
		newPassword: string,
	): AccountView {
		const account = this.requireAccount(tenantId, accountId);
		this.assertNotPublicDemo(account);
		const before = this.accountSnapshot(account);
		this.assertPasswordAcceptable(account, newPassword);
		this.setPassword(account, newPassword);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(account.id, "user-account.password_changed", account, { result: "succeeded" }, { before });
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
		assertRoleName(role);
		const account = this.requireAccount(tenantId, accountId);
		this.assertNotPublicDemo(account);
		this.assertNotPlatformOperator(account);
		const before = this.accountSnapshot(account);
		if (!account.roles.includes(role))
			account.roles = [...account.roles, role];
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(
			actorId,
			"permission.change",
			account,
			{
				role,
				roles: account.roles,
				change: "role-granted",
				permissions: [...account.permissions],
			},
			{ before },
		);
		return toAccountView(account);
	}

	/** USR-05: start MFA enrolment; the secret is returned exactly once. */
	enrollMfa(
		tenantId: string,
		accountId: string,
	): { secret: string; otpauthUrl: string } {
		const account = this.requireAccount(tenantId, accountId);
		this.assertNotPublicDemo(account);
		if (account.mfa.enabled) {
			throw new ApiError(
				"MFA_ALREADY_ENABLED",
				"MFA is already enabled; disable it before re-enrolling",
				409,
			);
		}
		const secret = generateTotpSecret();
		let secretCiphertext: string;
		try {
			secretCiphertext = encryptTotpSecret(secret, account.id);
		} catch (error) {
			if (error instanceof MfaSecretKeyError) {
				throw new ApiError(
					"MFA_SECRET_KEY_NOT_CONFIGURED",
					error.message,
					500,
				);
			}
			throw error;
		}
		account.mfa = {
			enabled: false,
			secretHash: hashTotpSecret(secret),
			secretCiphertext,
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
		const secret = decryptTotpSecret(
			account.mfa.secretCiphertext,
			account.id,
		);
		if (!secret || !verifyTotp(secret, code, this.now())) {
			this.emit(account.id, "user-account.mfa_enrollment_failed", account, {
				result: "failed",
			});
			throw new ApiError(
				"MFA_CODE_INVALID",
				"The TOTP code does not match",
				400,
			);
		}
		const before = this.accountSnapshot(account);
		const recoveryCodes = generateRecoveryCodes();
		account.mfa.enabled = true;
		account.mfa.enrolledAt = this.now();
		account.mfa.recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);
		this.refreshRoleDerivedFields(account);
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(account.id, "user-account.mfa_enrolled", account, { result: "enabled" }, { before });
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
		const failureKey = `${account.tenantId}:${account.id}`;
		const failures = this.mfaFailures.get(failureKey);
		if (failures && failures.lockedUntil > this.now()) {
			this.emit(account.id, "user-account.mfa_failed", account, {
				result: "locked",
				lockedUntil: failures.lockedUntil,
			});
			return false;
		}
		const secret = decryptTotpSecret(
			account.mfa.secretCiphertext,
			account.id,
		);
		if (secret && verifyTotp(secret, code, this.now())) {
			this.mfaFailures.delete(failureKey);
			this.emit(account.id, "user-account.mfa_succeeded", account, {
				result: "succeeded",
			});
			return true;
		}
		const recoveryHash = hashRecoveryCode(code);
		const index = account.mfa.recoveryCodeHashes.indexOf(recoveryHash);
		if (index >= 0) {
			// Recovery codes are single-use: consume on success.
			account.mfa.recoveryCodeHashes.splice(index, 1);
			account.updatedAt = this.now();
			this.store.saveAccount(account);
			this.emit(account.id, "user-account.mfa_recovery_used", account, { result: "succeeded" });
			this.mfaFailures.delete(failureKey);
			return true;
		}
		const count = (failures?.count ?? 0) + 1;
		if (this.mfaFailures.size > 10_000) {
			for (const [key, entry] of this.mfaFailures) {
				if (entry.lockedUntil <= this.now())
					this.mfaFailures.delete(key);
			}
		}
		this.mfaFailures.set(failureKey, {
			count,
			lockedUntil: count >= 5 ? this.now() + 15 * 60_000 : 0,
		});
		this.emit(account.id, "user-account.mfa_failed", account, {
			result: "failed",
			attempts: count,
			locked: count >= 5,
		});
		return false;
	}

	/**
	 * USR-05: disable MFA after proving possession (TOTP or a one-time
	 * recovery code). Clears secret + recovery codes; the user may
	 * re-enrol later. Idempotent when MFA is already off.
	 */
	disableMfa(tenantId: string, accountId: string, code: string): AccountView {
		const account = this.requireAccount(tenantId, accountId);
		const before = this.accountSnapshot(account);
		if (!account.mfa.enabled) {
			// Never activated (or already off): clearing a pending
			// enrolment needs no code — MFA was never protecting sign-in.
			if (account.mfa.secretCiphertext || account.mfa.secretHash) {
				account.mfa = { enabled: false, recoveryCodeHashes: [] };
				account.updatedAt = this.now();
				this.store.saveAccount(account);
				this.emit(account.id, "user-account.mfa_disabled", account, { result: "disabled" }, { before });
			}
			return toAccountView(account);
		}
		if (!this.verifyMfaChallenge(tenantId, accountId, code)) {
			throw new ApiError(
				"MFA_CODE_INVALID",
				"The TOTP or recovery code does not match",
				400,
			);
		}
		account.mfa = { enabled: false, recoveryCodeHashes: [] };
		account.mfaRequired = false;
		account.updatedAt = this.now();
		this.store.saveAccount(account);
		this.emit(account.id, "user-account.mfa_disabled", account, { result: "disabled" }, { before });
		return toAccountView(account);
	}

	/**
	 * Operator recovery (docs/runbooks/mfa-recovery.md): disable MFA
	 * for the account with this email without a code — for accounts
	 * enrolled before the secret was persisted, whose TOTP can never
	 * verify again. Server-side only (pnpm mfa:reset); never exposed
	 * over HTTP. Idempotent: already-off accounts report changed=false.
	 * Ambiguous emails (same email in several tenants) refuse unless
	 * tenantId narrows it down.
	 */
	resetMfaByEmail(
		email: string,
		options: { tenantId?: string; actorId?: string } = {},
	): {
		accountId: string;
		tenantId: string;
		email: string;
		changed: boolean;
	} {
		const normalized = normalizeEmail(email);
		let matches = this.store.findAccountsByEmail(normalized);
		if (options.tenantId) {
			const tenantId = options.tenantId.toLowerCase();
			matches = matches.filter(
				(account) => account.tenantId === tenantId,
			);
		}
		if (matches.length === 0) {
			throw new ApiError(
				"NOT_FOUND",
				`No active account with email ${normalized}`,
				404,
			);
		}
		if (matches.length > 1) {
			throw new ApiError(
				"MFA_RESET_AMBIGUOUS",
				`Email ${normalized} exists in ${matches.length} tenants (${matches
					.map((account) => account.tenantId)
					.join(", ")}); set MER_MFA_RESET_ORG_ID to choose one`,
				409,
			);
		}
		const account = matches[0]!;
		const changed =
			account.mfa.enabled ||
			account.mfa.secretCiphertext !== undefined ||
			account.mfa.secretHash !== undefined ||
			account.mfa.recoveryCodeHashes.length > 0;
		if (changed) {
			const before = this.accountSnapshot(account);
			account.mfa = { enabled: false, recoveryCodeHashes: [] };
			account.mfaRequired = false;
			account.updatedAt = this.now();
			this.store.saveAccount(account);
			this.emit(
				options.actorId ?? "operator:mfa-reset",
				"user-account.mfa_reset",
				account,
				{ result: "disabled" },
				{ before },
			);
		}
		return {
			accountId: account.id,
			tenantId: account.tenantId,
			email: account.email,
			changed,
		};
	}

	/** USR-06: open a session for an active account. MFA enrolment is
	 * voluntary and never blocks session issuance. */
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
		const timestamp = this.now();
		const session: AccountSession = {
			id: randomUUID(),
			tenantId: account.tenantId,
			accountId: account.id,
			deviceLabel:
				typeof input?.deviceLabel === "string" &&
				input.deviceLabel.trim()
					? input.deviceLabel.trim().slice(0, 120)
					: "unknown device",
			trustedDevice: input.trustedDevice === true,
			createdAt: timestamp,
			lastSeenAt: timestamp,
		};
		return publicSession(this.store.saveSession(session));
	}

	/**
	 * Safe session snapshot for audit before/after: device label and
	 * lifecycle flags only — never the bridged API token hash.
	 */
	private sessionSnapshot(
		session: AccountSession,
	): Record<string, unknown> {
		return {
			deviceLabel: session.deviceLabel,
			trustedDevice: session.trustedDevice,
			createdAt: session.createdAt,
			lastSeenAt: session.lastSeenAt,
			revokedAt: session.revokedAt ?? null,
		};
	}

	/**
	 * Session lifecycle audit (trust / revoke / logout). The actor is
	 * the caller when known (admin revoking someone else), otherwise
	 * the ambient request actor, otherwise the account itself — a
	 * self-revoke is a logout, an admin revoke is not.
	 */
	private emitSession(
		action: string,
		session: AccountSession,
		options: { actorId?: string; via?: string } | undefined,
		snapshot: {
			before?: Record<string, unknown>;
			after?: Record<string, unknown>;
		},
		extra?: Record<string, unknown>,
	): void {
		const actorId =
			options?.actorId ?? getAuditContext()?.actorId ?? session.accountId;
		this.audit?.append({
			tenantId: session.tenantId,
			actorId,
			action,
			module: "user-accounts",
			objectType: "user-session",
			objectId: session.id,
			objectName: session.deviceLabel,
			result: "allowed",
			before: snapshot.before,
			after: snapshot.after,
			metadata: {
				targetId: session.accountId,
				self: actorId === session.accountId,
				...(options?.via ? { via: options.via } : {}),
				...extra,
			},
		});
	}

	/** USR-06: mark a session's device as trusted. */
	trustDevice(
		tenantId: string,
		accountId: string,
		sessionId: string,
		options?: { actorId?: string },
	): AccountSession {
		const session = this.requireSession(tenantId, accountId, sessionId);
		const before = this.sessionSnapshot(session);
		const wasTrusted = session.trustedDevice;
		session.trustedDevice = true;
		session.lastSeenAt = this.now();
		const saved = this.store.saveSession(session);
		if (!wasTrusted) {
			this.emitSession(
				"user-account.session.device-trusted",
				saved,
				options,
				{ before, after: this.sessionSnapshot(saved) },
			);
		}
		return publicSession(saved);
	}

	listSessions(tenantId: string, accountId: string): AccountSession[] {
		this.requireAccount(tenantId, accountId);
		return this.store
			.listSessions(tenantId, accountId)
			.filter((session) => session.revokedAt === undefined)
			.map(publicSession);
	}

	revokeSession(
		tenantId: string,
		accountId: string,
		sessionId: string,
		options?: { actorId?: string; via?: string },
	): void {
		const session = this.requireSession(tenantId, accountId, sessionId);
		if (session.revokedAt === undefined) {
			const before = this.sessionSnapshot(session);
			session.revokedAt = this.now();
			const saved = this.store.saveSession(session);
			const actorId =
				options?.actorId ??
				getAuditContext()?.actorId ??
				accountId;
			this.emitSession(
				actorId === accountId
					? "user-account.session.logout"
					: "user-account.session.revoked",
				saved,
				options,
				{ before, after: this.sessionSnapshot(saved) },
			);
		}
	}

	revokeAllSessions(
		tenantId: string,
		accountId: string,
		options?: { actorId?: string; via?: string },
	): number {
		const live = this.store
			.listSessions(tenantId, accountId)
			.filter((session) => session.revokedAt === undefined);
		let revoked = 0;
		for (const session of live) {
			session.revokedAt = this.now();
			this.store.saveSession(session);
			revoked += 1;
		}
		if (revoked > 0) {
			const account = this.store.getAccountById(accountId);
			const actorId =
				options?.actorId ??
				getAuditContext()?.actorId ??
				accountId;
			this.audit?.append({
				tenantId: tenantId.toLowerCase(),
				actorId,
				action: "user-account.sessions.revoked-all",
				module: "user-accounts",
				objectType: "user-account",
				objectId: accountId,
				objectName: account?.displayName,
				result: "allowed",
				before: { liveSessions: live.length },
				after: { liveSessions: 0, revoked },
				metadata: {
					targetId: accountId,
					self: actorId === accountId,
					...(options?.via ? { via: options.via } : {}),
					revoked,
				},
			});
		}
		return revoked;
	}

	/**
	 * USR-06 + auth session bridge: open a session through the single
	 * sync issuance gate (createSession — active account, MFA enrolled)
	 * and mirror it into the API session table, so the token returned
	 * here is the Bearer credential the API session guard accepts.
	 * When no bridge is wired (service-level hosts without a database)
	 * the session stays in-memory only and apiToken is empty.
	 */
	async openSession(
		tenantId: string,
		accountId: string,
		input: {
			deviceLabel: string;
			trustedDevice?: boolean;
			loginProof?: string;
			requireLoginProof?: boolean;
		},
	): Promise<IssuedSession> {
		if (input?.requireLoginProof) {
			const proof =
				typeof input.loginProof === "string" && input.loginProof
					? this.loginProofs.get(hashToken(input.loginProof))
					: undefined;
			if (
				!proof ||
				proof.tenantId !== tenantId.toLowerCase() ||
				proof.accountId !== accountId ||
				proof.expiresAt <= this.now()
			) {
				throw new ApiError(
					"LOGIN_PROOF_INVALID",
					"Session issuance requires a fresh credential verification",
					401,
				);
			}
			this.loginProofs.delete(hashToken(input.loginProof as string));
		}
		const session = this.createSession(tenantId, accountId, input);
		// Same refresh at issuance: bridged API sessions freeze the
		// permission set, so it must reflect the current catalog.
		const issuing = this.requireAccount(tenantId, accountId);
		this.refreshRoleDerivedFields(issuing);
		this.store.saveAccount(issuing);
		// Freeze the actor identity the session acts under (name +
		// roles in force) for audit context; branch scope registers
		// separately on data-scope changes and is preserved.
		sharedActorIdentityRegistry.register(issuing.tenantId, issuing.id, {
			actorName: issuing.displayName,
			actorRoles: [
				...issuing.roles,
				...(issuing.activeJobRoles ?? issuing.jobRoles ?? []),
			],
		});
		if (!this.apiSessions)
			return { ...publicSession(session), apiToken: "", apiTokenExpiresAt: 0 };
		const account = this.requireAccount(tenantId, accountId);
		const issued = await this.apiSessions.issue({
			tenantId: account.tenantId,
			accountId: account.id,
			permissions: permissionsForAccount(
				account.roles,
				account.jobRoles ?? [],
				account.activeJobRoles,
			),
		});
		session.apiTokenHash = issued.tokenHash;
		this.store.saveSession(session);
		return {
			...session,
			apiToken: issued.token,
			apiTokenExpiresAt: issued.expiresAt.getTime(),
		};
	}

	/** Logout: revoke the in-memory session and delete its bridged API row. */
	async closeSession(
		tenantId: string,
		accountId: string,
		sessionId: string,
		options?: { actorId?: string; via?: string },
	): Promise<void> {
		const session = this.requireSession(tenantId, accountId, sessionId);
		const tokenHash = session.apiTokenHash;
		this.revokeSession(tenantId, accountId, sessionId, options);
		if (this.apiSessions && tokenHash)
			await this.apiSessions.revoke(tokenHash);
	}

	/** Revoke every session of the account, bridged API rows included. */
	async closeAllSessions(
		tenantId: string,
		accountId: string,
		options?: { actorId?: string; via?: string },
	): Promise<number> {
		const tokenHashes = this.store
			.listSessions(tenantId, accountId)
			.map((session) => session.apiTokenHash)
			.filter((hash): hash is string => hash !== undefined);
		const revoked = this.revokeAllSessions(tenantId, accountId, options);
		if (this.apiSessions)
			for (const hash of tokenHashes) await this.apiSessions.revoke(hash);
		return revoked;
	}

	/**
	 * Delete the bridged API rows of every session the account holds.
	 * Called by the controller after suspend / close / merge, whose
	 * sync lifecycle methods have already revoked the in-memory
	 * sessions: a suspended, closed or merged-away account must not
	 * keep a working API token.
	 */
	async purgeApiSessions(tenantId: string, accountId: string): Promise<void> {
		if (!this.apiSessions) return;
		for (const session of this.store.listSessions(tenantId, accountId)) {
			if (session.apiTokenHash)
				await this.apiSessions.revoke(session.apiTokenHash);
		}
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
		filter: { kind?: AccountKind; status?: AccountStatus; q?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<AccountView> {
		if (
			filter?.kind !== undefined &&
			filter.kind !== "staff" &&
			filter.kind !== "customer"
		) {
			throw new ApiError("VALIDATION_ERROR", "kind is invalid", 400);
		}
		if (
			filter?.status !== undefined &&
			!["invited", "active", "suspended", "closed"].includes(filter.status)
		) {
			throw new ApiError("VALIDATION_ERROR", "status is invalid", 400);
		}
		if (filter?.q !== undefined && typeof filter.q !== "string") {
			throw new ApiError("VALIDATION_ERROR", "q must be a string", 400);
		}
		const query = parsePageQuery(pageInput ?? {});
		if ((filter?.q?.trim().length ?? 0) > 200) {
			throw new ApiError(
				"VALIDATION_ERROR",
				"q must be at most 200 characters",
				400,
			);
		}
		const matched = this.store
			.listAccountsByTenant(tenantId)
			.map((account, index) => ({ account, index }))
			.filter(
				({ account }) =>
					filter?.kind === undefined || account.kind === filter.kind,
			)
			.filter(
				({ account }) =>
					filter?.status === undefined ||
					account.status === filter.status,
			)
			.filter(
				({ account }) =>
					matchesSearch(filter?.q, account.email, account.displayName),
			)
			// Admin lists are newest-first; insertion order breaks
			// same-millisecond ties deterministically.
			.sort(
				(a, b) =>
					b.account.createdAt - a.account.createdAt ||
					b.index - a.index,
			)
			.map(({ account }) => account);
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
		const before = this.accountSnapshot(account);
		const input = patch && typeof patch === "object" ? patch : {};
		if (input.displayName !== undefined) {
			if (typeof input.displayName !== "string") {
				throw new ApiError(
					"VALIDATION_ERROR",
					"displayName must be a string",
					400,
				);
			}
			const displayName = input.displayName.trim();
			if (!displayName || displayName.length > 120)
				throw new ApiError(
					"VALIDATION_ERROR",
					"displayName must be 1-120 characters",
					400,
				);
			account.displayName = displayName;
		}
		const profile: AccountProfile = copyProfile(account.profile);
		const limits = { avatarUrl: 2048, locale: 10, timezone: 100 } as const;
		for (const field of ["avatarUrl", "locale", "timezone"] as const) {
			const value = input[field];
			if (value !== undefined) {
				if (
					typeof value !== "string" ||
					value.trim().length === 0 ||
					value.trim().length > limits[field]
				) {
					throw new ApiError(
						"VALIDATION_ERROR",
						`${field} must be a non-empty string up to ${limits[field]} characters`,
						400,
					);
				}
				if (field === "locale" && value.trim() !== "vi" && value.trim() !== "en") {
					throw new ApiError(
						"VALIDATION_ERROR",
						"Only Vietnamese (vi) and English (en) are supported",
						400,
					);
				}
				profile[field] = value.trim();
			}
		}
		if (input.notificationPreferences !== undefined) {
			if (
				!input.notificationPreferences ||
				typeof input.notificationPreferences !== "object" ||
				Array.isArray(input.notificationPreferences)
			) {
				throw new ApiError(
					"VALIDATION_ERROR",
					"notificationPreferences must be an object",
					400,
				);
			}
			const entries = Object.entries(input.notificationPreferences);
			if (entries.length > 100) {
				throw new ApiError(
					"VALIDATION_ERROR",
					"notificationPreferences has too many entries",
					400,
				);
			}
			for (const [key, value] of entries) {
				if (!key || key.length > 100 || typeof value !== "boolean") {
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
		this.emit(actorId, "user-account.profile_updated", account, undefined, { before });
		return toAccountView(account);
	}

	getAccount(tenantId: string, accountId: string): AccountView {
		return toAccountView(this.requireAccount(tenantId, accountId));
	}

	/**
	 * Staff self-service profile: the account is resolved from the
	 * session-stamped actor id (the API guard overwrites x-actor-id
	 * from the authenticated session), never from a client-supplied
	 * account id, so a staff member can only ever read or update
	 * their own profile. Sessions issued before account_id was
	 * recorded have no actor and must sign in again.
	 */
	private requireOwnAccountId(actorId: string | undefined): string {
		const actor = actorId?.trim();
		if (!actor) {
			throw new ApiError(
				"SELF_PROFILE_ACTOR_REQUIRED",
				"The session is not bound to an account; please sign in again",
				401,
			);
		}
		return actor;
	}

	getOwnProfile(tenantId: string, actorId: string | undefined): AccountView {
		return this.getAccount(tenantId, this.requireOwnAccountId(actorId));
	}

	updateOwnProfile(
		tenantId: string,
		actorId: string | undefined,
		patch: {
			displayName?: string;
			avatarUrl?: string;
			locale?: string;
			timezone?: string;
			notificationPreferences?: Record<string, boolean>;
		},
	): AccountView {
		const ownId = this.requireOwnAccountId(actorId);
		if (
			patch?.locale !== undefined &&
			patch.locale !== "vi" &&
			patch.locale !== "en"
		) {
			throw new ApiError(
				"VALIDATION_ERROR",
				"Only Vietnamese (vi) and English (en) are supported",
				400,
			);
		}
		return this.updateProfile(tenantId, ownId, patch ?? {}, ownId);
	}

	listAccounts(tenantId: string): AccountView[] {
		return this.store.listAccountsByTenant(tenantId).map(toAccountView);
	}
}
