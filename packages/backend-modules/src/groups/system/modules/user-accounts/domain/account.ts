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
		"user-accounts.onboarding.read",
		"user-accounts.onboarding.write",
		"audit-activity.read",
	],
	admin: [
		"user-accounts.manage",
		"user-accounts.read",
		"user-accounts.onboarding.read",
		"user-accounts.onboarding.write",
		"audit-activity.read",
	],
	staff: [
		"user-accounts.read",
		"user-accounts.onboarding.read",
		"user-accounts.onboarding.write",
	],
	customer: [],
};

/** Roles eligible for mandatory MFA enrolment (USR-05). */
export const MFA_REQUIRED_ROLES: readonly RoleName[] = ["owner", "admin"];

export function roleRequiresMfa(role: RoleName): boolean {
	return MFA_REQUIRED_ROLES.includes(role);
}

/**
 * MFA enrolment is OPTIONAL by default: an owner/admin who has not
 * enrolled yet may skip the enrolment step and sign in with just
 * email + password (they can enrol later from account settings).
 * Set MER_MFA_ENROLLMENT_REQUIRED=true on the server to restore the
 * old behaviour where enrolment blocks the first session. Accounts
 * that HAVE enrolled always face the TOTP challenge either way —
 * this switch only governs the not-yet-enrolled enrolment step.
 */
export function mfaEnrollmentEnforced(): boolean {
	return process.env.MER_MFA_ENROLLMENT_REQUIRED === "true";
}

/** True only when enrolment must block sign-in for this account. */
export function mfaEnrollmentPending(account: {
	roles: readonly RoleName[];
	mfa: { enabled: boolean };
}): boolean {
	return (
		mfaEnrollmentEnforced() &&
		account.roles.some(roleRequiresMfa) &&
		!account.mfa.enabled
	);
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
 * GAP-20: job roles — the functional hats one staff member wears in
 * the store (a cashier who also works the warehouse, a technician
 * who also sells). Job roles are separate from the platform RBAC
 * roles above: platform roles govern account administration, job
 * roles carry the day-to-day module permissions, using the real
 * `<module>.read/.manage` strings the module controllers declare.
 * One account may hold several job roles; its effective permission
 * set is the union over platform roles + held job roles — or, while
 * a role context is active (the employee "clocked in" to one hat
 * for this shift), platform roles + the ACTIVE job roles only.
 */
export type JobRoleName =
	| "cashier"
	| "salesperson"
	| "warehouse"
	| "technician"
	| "store-manager"
	| "accountant";

export const JOB_ROLE_NAMES: readonly JobRoleName[] = [
	"cashier",
	"salesperson",
	"warehouse",
	"technician",
	"store-manager",
	"accountant",
];

export const JOB_ROLE_PERMISSIONS: Record<JobRoleName, readonly string[]> = {
	cashier: ["pos-sales.read", "pos-sales.manage", "customer-crm.read"],
	salesperson: [
		"pos-sales.read",
		"pos-sales.manage",
		"customer-crm.read",
		"customer-crm.manage",
		"catalog.product.read",
	],
	warehouse: [
		"catalog-inventory.read",
		"catalog-inventory.manage",
		"purchasing.read",
	],
	technician: [
		"support-warranty.read",
		"support-warranty.manage",
		"catalog.product.read",
	],
	"store-manager": [
		"pos-sales.read",
		"pos-sales.manage",
		"catalog-inventory.read",
		"catalog-inventory.manage",
		"customer-crm.read",
		"customer-crm.manage",
		"hrm-payroll.read",
		"support-warranty.read",
	],
	accountant: [
		"accounting.read",
		"accounting.manage",
		"finance-receivables.read",
		"finance-receivables.manage",
	],
};

export function isJobRoleName(value: string): value is JobRoleName {
	return (JOB_ROLE_NAMES as readonly string[]).includes(value);
}

export function permissionsForJobRoles(
	jobRoles: readonly JobRoleName[],
): string[] {
	const permissions = new Set<string>();
	for (const role of jobRoles) {
		for (const permission of JOB_ROLE_PERMISSIONS[role])
			permissions.add(permission);
	}
	return [...permissions].sort();
}

/**
 * The full effective permission set of an account: platform roles ∪
 * job roles. When `activeJobRoles` is provided (a role context is
 * set), only those job roles contribute — platform roles always do.
 */
export function permissionsForAccount(
	roles: readonly RoleName[],
	jobRoles: readonly JobRoleName[],
	activeJobRoles?: readonly JobRoleName[],
): string[] {
	const contributing = activeJobRoles ?? jobRoles;
	const permissions = new Set<string>([
		...permissionsForRoles(roles),
		...permissionsForJobRoles(contributing),
	]);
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
	/**
	 * GAP-20: functional job roles the staff member holds (cashier,
	 * warehouse, …). Additive to the platform roles; default empty.
	 */
	jobRoles?: JobRoleName[];
	/**
	 * GAP-20: the job-role context currently in force for this
	 * account (subset of jobRoles). When set, effective permissions
	 * are computed from these roles only (plus platform roles).
	 * Undefined means no context switch — all held job roles apply.
	 */
	activeJobRoles?: JobRoleName[];
	/** Derived from roles via ROLE_PERMISSIONS; kept denormalized for sessions. */
	permissions: string[];
	/** True when a held role requires MFA but enrolment is not complete. */
	mfaRequired: boolean;
	mfa: AccountMfa;
	password?: PasswordCredential;
	/** Most recent previous credentials, newest first (USR-04 history = 5). */
	passwordHistory: PasswordCredential[];
	/** Consecutive failed credential verifications (USR-09 lockout). */
	failedLoginCount?: number;
	/** Epoch ms until which credential verification is locked (USR-09). */
	lockedUntil?: number;
	/** Epoch ms of the last successful credential verification (USR-09). */
	lastLoginAt?: number;
	emailVerifiedAt?: number;
	/** USR-03 profile & preferences; see AccountProfile. */
	profile?: AccountProfile;
	inviteTokenHash?: string;
	inviteExpiresAt?: number;
	verificationTokenHash?: string;
	verificationExpiresAt?: number;
	/** SHA-256 of the password-reset token; the token itself is only ever delivered through the mail seam. */
	passwordResetTokenHash?: string;
	/** Epoch ms after which the password-reset token is refused. */
	passwordResetExpiresAt?: number;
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
	/**
	 * SHA-256 of the bridged API session token (auth session bridge):
	 * the mapping from this in-memory session to its row in the API
	 * session table. The raw token is shown exactly once, at issuance.
	 */
	apiTokenHash?: string;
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
	/** GAP-20: job roles held by the account (empty for non-staff). */
	jobRoles: JobRoleName[];
	/** GAP-20: active job-role context, when one is switched on. */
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

export function toAccountView(account: UserAccount): AccountView {
	return {
		id: account.id,
		tenantId: account.tenantId,
		kind: account.kind,
		status: account.status,
		email: account.email,
		displayName: account.displayName,
		roles: [...account.roles],
		jobRoles: [...(account.jobRoles ?? [])],
		activeJobRoles: account.activeJobRoles
			? [...account.activeJobRoles]
			: undefined,
		permissions: [...account.permissions],
		mfaRequired: mfaEnrollmentPending(account),
		mfaEnabled: account.mfa.enabled,
		profile: copyProfile(account.profile),
		emailVerifiedAt: account.emailVerifiedAt,
		mergedIntoId: account.mergedIntoId,
		createdAt: account.createdAt,
		updatedAt: account.updatedAt,
	};
}
