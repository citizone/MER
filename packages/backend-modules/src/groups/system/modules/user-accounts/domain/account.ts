/**
 * Account domain model (USR-01). Every account belongs to exactly one
 * tenant and has a kind (staff managed by the business, or customer who
 * self-registers) and a lifecycle status. Roles are the platform RBAC
 * roles: a role simply resolves to a set of permission strings checked by
 * the session guard — this module never invents a second permission system.
 */
export type AccountKind = "staff" | "customer";

export type AccountStatus = "invited" | "active" | "suspended" | "closed";

export type RoleName =
	| "owner"
	| "admin"
	| "staff"
	| "customer"
	| "demo"
	| "platform-operator";

/**
 * The platform operator's exact permission set: the two
 * platform-scope strings the platform-admin / dev-console surfaces
 * declare. This role is only meaningful on an account in the
 * reserved `platform` tenant scope — the API session guard refuses
 * every `platform.*` route for any other tenant, whatever the
 * session carries — and it is never assignable through the tenant
 * user-accounts API (see UserAccountsService.ensurePlatformOperatorAccount,
 * the env-driven bootstrap path that is its only issuer).
 */
export const PLATFORM_OPERATOR_PERMISSIONS: readonly string[] = [
	"platform.tenants.manage",
	"platform.tenants.read",
];

/**
 * Every tenant-scoped module permission declared by the module
 * controllers (`SetMetadata(*_PERMISSION, "...")` or a
 * `Require*Permission("...")` decorator). The tenant
 * owner/admin hold the full catalog — without it the session guard
 * forbids them from their own modules (reporting, BI, executive…).
 * Platform-scope permissions (`platform.*`, platform-admin module)
 * are deliberately NOT here: a tenant owner must never gain
 * cross-tenant platform scope. A contract test scans controller
 * sources and fails if a declared permission is missing below.
 */
export const TENANT_MODULE_PERMISSIONS: readonly string[] = [
	"accounting.manage",
	"accounting.read",
	"advanced-warehouse.manage",
	"advanced-warehouse.read",
	"ai.approve",
	"ai.ask",
	"ai.manage",
	"ai.read",
	"architecture-operations.manage",
	"architecture-operations.read",
	"architecture-operations.trace.read",
	"assets-maintenance.manage",
	"assets-maintenance.read",
	"audit-activity.manage",
	"audit-activity.read",
	"automation-api.manage",
	"automation-api.read",
	"bi.manage",
	"bi.read",
	"bi.run",
	"b2b-sales.manage",
	"b2b-sales.read",
	"catalog-inventory.manage",
	"catalog-inventory.read",
	"catalog.product.manage",
	"catalog.product.read",
	"classifieds.manage",
	"classifieds.read",
	"commerce-cart.manage",
	"commerce-cart.read",
	"commerce-checkout.manage",
	"commerce-checkout.read",
	"commerce-orders.manage",
	"commerce-orders.read",
	"commerce-promotions.manage",
	"commerce-promotions.read",
	"commerce-reviews.manage",
	"commerce-reviews.read",
	"commerce-shipping-tax.manage",
	"commerce-shipping-tax.read",
	"commerce-transactions.manage",
	"commerce-transactions.read",
	"content-cms.manage",
	"content-cms.read",
	"customer-crm.manage",
	"customer-crm.read",
	"customer-delivery.manage",
	"customer-delivery.read",
	"customization-engine.manage",
	"customization-engine.read",
	"delivery-cod.manage",
	"data-migration.manage",
	"data-migration.read",
	"delivery-cod.read",
	"documents-approvals.manage",
	"documents-approvals.read",
	"executive.act",
	"executive.manage",
	"executive.read",
	"extension-sdk.manage",
	"extension-sdk.read",
	"finance-receivables.manage",
	"finance-receivables.read",
	"frontend-delivery-kit.manage",
	"frontend-delivery-kit.read",
	"fnb-kitchen.manage",
	"fnb-kitchen.read",
	"growth-ai.approve",
	"growth-ai.manage",
	"growth-ai.read",
	"headless-api.manage",
	"headless-api.read",
	"hrm-payroll.manage",
	"hrm-payroll.read",
	"integrations-invoicing.manage",
	"integrations-invoicing.read",
	"industry-packs.manage",
	"industry-packs.read",
	"logistics.manage",
	"logistics.read",
	"logistics.webhook",
	"manufacturing-quality.manage",
	"manufacturing-quality.read",
	"mer-platform.manage",
	"mer-platform.read",
	"marketing-automation.manage",
	"marketing-automation.read",
	"media-publishing.manage",
	"media-publishing.read",
	"multivendor.manage",
	"multivendor.read",
	"multivendor.seller",
	"multi-company.manage",
	"multi-company.read",
	"notifications.compose",
	"notifications.manage",
	"notifications.read",
	"okr.act",
	"okr.manage",
	"okr.read",
	"bank-qr-payments.manage",
	"bank-qr-payments.read",
	"omnichannel.manage",
	"omnichannel.read",
	"payment-gateways.manage",
	"payment-gateways.read",
	"performance.manage",
	"performance.read",
	"platform-admin.branding.read",
	"platform-admin.support.consent",
	"platform-core.manage",
	"platform-core.read",
	"platform-seo.manage",
	"platform-seo.read",
	"pos-sales.manage",
	"pos-sales.read",
	"product-pim.manage",
	"product-insights.manage",
	"product-insights.read",
	"product-pim.read",
	"product-seo.manage",
	"product-seo.read",
	"projects-tasks.manage",
	"projects-tasks.read",
	"purchasing.manage",
	"purchasing.read",
	"real-estate.manage",
	"real-estate.read",
	"release.act",
	"release.manage",
	"release.read",
	"reporting.act",
	"reporting.manage",
	"reporting.read",
	"reporting.run",
	"self-service.act",
	"self-service.manage",
	"self-service.read",
	"services-booking.manage",
	"services-booking.read",
	"site-builder.manage",
	"site-builder.read",
	"site-operations.manage",
	"site-operations.read",
	"social.manage",
	"social.read",
	"social.webhook",
	"supplier.act",
	"supplier.manage",
	"supplier.read",
	"support-warranty.manage",
	"support-warranty.read",
	"trade-in.manage",
	"trade-in.read",
	"user-accounts.manage",
	"user-accounts.onboarding.read",
	"user-accounts.onboarding.write",
	"user-accounts.read",
	"user-accounts.self.read",
	"user-accounts.self.write",
	"wallet-payments.manage",
	"wallet-payments.read",
	"website-packs.manage",
	"website-packs.read",
];

/**
 * Marker permission carried only by the read-only demo role. The API
 * session guard keys its hard write-block on this string, so a demo
 * session is refused every non-GET request at the guard — before any
 * handler runs — regardless of how individual module permissions are
 * named. It is deliberately NOT part of TENANT_MODULE_PERMISSIONS:
 * owner/admin must never hold it, or their own writes would block.
 */
export const DEMO_READONLY_PERMISSION = "demo.readonly";

/**
 * Read surfaces withheld from the public demo even though they are
 * `.read`: account administration (other users' emails), API-key /
 * extension / platform configuration screens. The demo tenant holds
 * only seeded demo data, but there is no reason for a public visitor
 * to enumerate accounts or integration settings.
 */
const DEMO_WITHHELD_READ_PERMISSIONS: ReadonlySet<string> = new Set([
	"customer-delivery.read",
	"data-migration.read",
	"frontend-delivery-kit.read",
	"user-accounts.read",
	"automation-api.read",
	"headless-api.read",
	"extension-sdk.read",
	"platform-core.read",
	"platform-seo.read",
	"platform-admin.branding.read",
]);

/**
 * The demo role: every tenant module `.read` permission (dashboard,
 * orders, inventory, CRM, reports, …) plus the read-only marker.
 * No `.manage` / `.act` / `.run` / `.write` / `.approve` permission
 * is ever included; permissionsForAccount additionally strips any
 * write permission a job role or second platform role would add.
 */
export const DEMO_ROLE_PERMISSIONS: readonly string[] = [
	...TENANT_MODULE_PERMISSIONS.filter(
		(permission) =>
			permission.endsWith(".read") &&
			!DEMO_WITHHELD_READ_PERMISSIONS.has(permission),
	),
	DEMO_READONLY_PERMISSION,
];

export const ROLE_PERMISSIONS: Record<RoleName, readonly string[]> = {
	owner: TENANT_MODULE_PERMISSIONS,
	admin: TENANT_MODULE_PERMISSIONS,
	demo: DEMO_ROLE_PERMISSIONS,
	staff: [
		// Own notifications: read/manage only the recipient's own rows
		// (enforced in the notifications service); compose stays
		// owner/admin via TENANT_MODULE_PERMISSIONS.
		"notifications.manage",
		"notifications.read",
		"user-accounts.read",
		"user-accounts.onboarding.read",
		"user-accounts.onboarding.write",
		"user-accounts.self.read",
		"user-accounts.self.write",
	],
	customer: [],
	"platform-operator": PLATFORM_OPERATOR_PERMISSIONS,
};

/**
 * MFA (USR-05) is voluntary: no role is ever forced to enrol, and
 * enrolment never blocks sign-in. An account that has enrolled on its
 * own still faces the TOTP challenge at login (see mfaEnabled).
 */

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
	| "accountant"
	| "seller";

export const JOB_ROLE_NAMES: readonly JobRoleName[] = [
	"cashier",
	"salesperson",
	"warehouse",
	"technician",
	"store-manager",
	"accountant",
	"seller",
];

export const JOB_ROLE_PERMISSIONS: Record<JobRoleName, readonly string[]> = {
	cashier: [
		"pos-sales.read",
		"pos-sales.manage",
		"customer-crm.read",
		"payment-gateways.read",
		"wallet-payments.read",
		"bank-qr-payments.read",
	],
	salesperson: [
		"pos-sales.read",
		"pos-sales.manage",
		"customer-crm.read",
		"customer-crm.manage",
		"catalog.product.read",
		"commerce-cart.read",
		"commerce-checkout.read",
		"commerce-orders.read",
		"commerce-orders.manage",
		"commerce-transactions.read",
		"commerce-promotions.read",
		"commerce-reviews.read",
		"commerce-reviews.manage",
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
	"integrations-invoicing.manage",
	"integrations-invoicing.read",
		"support-warranty.read",
		"payment-gateways.read",
		"wallet-payments.read",
		"bank-qr-payments.read",
		"commerce-cart.read",
		"commerce-checkout.read",
		"commerce-orders.read",
		"commerce-orders.manage",
		"commerce-transactions.read",
		"commerce-transactions.manage",
		"commerce-promotions.read",
		"commerce-promotions.manage",
		"commerce-shipping-tax.read",
		"commerce-shipping-tax.manage",
		"commerce-reviews.read",
		"commerce-reviews.manage",
	],
	accountant: [
		"accounting.read",
		"accounting.manage",
		"finance-receivables.read",
		"finance-receivables.manage",
		"payment-gateways.read",
		"payment-gateways.manage",
		"wallet-payments.read",
		"wallet-payments.manage",
		"bank-qr-payments.read",
		"bank-qr-payments.manage",
		"commerce-orders.read",
		"commerce-transactions.read",
		"commerce-transactions.manage",
	],
	// Marketplace seller: seller-center only. Every seller-center
	// route resolves the shop from the authenticated account, so
	// this permission never reaches another seller's data, and it
	// carries no multivendor.manage (no self-approval of KYC or
	// listings, no payout approval).
	seller: ["multivendor.seller", "catalog.product.read"],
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
	// Read-only demo is fail-safe: holding the demo role caps the
	// effective set at the demo read catalog, whatever other platform
	// or job roles the account also holds. A mis-assigned second role
	// can therefore never turn the public demo account into a writer.
	if (roles.includes("demo")) return [...DEMO_ROLE_PERMISSIONS].sort();
	// Platform operator is likewise fail-safe capped: holding the
	// role resolves to exactly the two platform permissions, so a
	// mis-assigned second role or job role can never widen the
	// operator account into tenant data (or vice versa).
	if (roles.includes("platform-operator"))
		return [...PLATFORM_OPERATOR_PERMISSIONS].sort();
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
	/** SHA-256 of the TOTP secret. */
	secretHash?: string;
	/**
	 * AES-256-GCM ciphertext of the TOTP secret (domain/totp.ts),
	 * persisted with the account so enrolment survives API restarts.
	 * Absent on accounts enrolled before this field existed — their
	 * secret is lost and MFA must be operator-reset (docs/runbooks/
	 * mfa-recovery.md). Never exposed in AccountView.
	 */
	secretCiphertext?: string;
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
	/** Always false: MFA enrolment is voluntary, never role-mandated. */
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
	/**
	 * True only for the intentionally public demo account (seeded by
	 * the demo bootstrap, credentials published on the demo page).
	 * Its password is public by design, so the account is exempt from
	 * login lockout (a stranger must not be able to lock the demo for
	 * everyone), password-reset mail and MFA enrolment, and its roles
	 * cannot be changed through the API. Read-only enforcement itself
	 * comes from the demo role + session guard, not from this flag.
	 */
	publicDemo?: boolean;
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
		mfaRequired: false,
		mfaEnabled: account.mfa.enabled,
		profile: copyProfile(account.profile),
		emailVerifiedAt: account.emailVerifiedAt,
		mergedIntoId: account.mergedIntoId,
		createdAt: account.createdAt,
		updatedAt: account.updatedAt,
	};
}
