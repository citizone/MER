import { randomBytes, randomUUID } from "node:crypto";
import {
	ApiError,
	TenantStatusRegistry,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	requireIdempotencyKey,
	sharedTenantStatusRegistry,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { ALL_PACKAGE_TIERS } from "../../../../../module-catalog";
import type { PackageTier } from "../../../../../module-catalog";
import { UserAccountsService } from "../../user-accounts/application/user-accounts.service";
import type { AccountView } from "../../user-accounts/domain/account";
import { validatePassword } from "../../user-accounts/domain/password-policy";
import {
	DEFAULT_BRANDING,
	PLATFORM_PERMISSIONS,
	TENANT_SLUG_PATTERN,
	isHexColor,
	isValidLocale,
	isValidLogoUrl,
	isValidTimezone,
	normalizeHexColor,
} from "../domain/platform-admin";
import type { PlatformTenant, TenantBranding } from "../domain/platform-admin";
import type { PlatformTenantStore } from "./platform-tenant-store";

/**
 * The platform operator calling the platform surface. Platform
 * permissions are NOT tenant roles: they are carried by the platform
 * session (reserved tenant scope `platform`, see backend-platform
 * tenant.ts) and are enforced here, in the service, on every method —
 * the platform surface has no tenant session to lean on, so the check
 * cannot be delegated to the org session guard alone.
 */
export interface PlatformActor {
	actorId: string;
	permissions: readonly string[];
}

export interface PlatformAdminServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Lifecycle registry the session guard enforces; shared by default. */
	statusRegistry?: TenantStatusRegistry;
}

export interface ProvisionTenantInput {
	name: string;
	slug: string;
	ownerEmail: string;
	ownerName: string;
	packageTier?: PackageTier;
	timezone?: string;
	locale?: string;
	industryTemplateId?: string;
	/**
	 * Optional caller-chosen tenant id (UUID). Provisioning normally
	 * mints a random UUID; the first-run bootstrap passes a
	 * deterministic one so the deployment's default org id stays
	 * stable across API restarts while the tenant store is in-memory.
	 */
	tenantId?: string;
	/** Idempotency-Key of the provisioning call (safe to retry). */
	requestKey: string;
}

export interface ProvisionTenantResult {
	tenant: PlatformTenant;
	adminAccount: AccountView;
	/**
	 * The generated owner credentials, returned exactly once — on the
	 * provisioning call that created the tenant. Only the scrypt hash
	 * is stored (by user-accounts); a replayed call cannot and does
	 * not return the password again.
	 */
	initialCredentials?: { email: string; password: string };
	/** True when the request key was already provisioned before. */
	replayed: boolean;
}

export interface UpdateBrandingInput {
	appName?: string;
	logoUrl?: string | null;
	primaryColor?: string;
	accentColor?: string;
	timezone?: string;
	locale?: string;
	industryTemplateId?: string | null;
}

export interface CallOptions {
	correlationId?: string;
}

const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PASSWORD_SETS = [
	"abcdefghijkmnopqrstuvwxyz",
	"ABCDEFGHJKLMNPQRSTUVWXYZ",
	"23456789",
	"!@#$%^&*()-_=+",
] as const;

/**
 * Generates the first owner's password: 18 characters across all four
 * character classes, regenerated until the user-accounts password
 * policy (USR-04) accepts it for the owner's email.
 */
/** One cryptographically random byte (a one-byte buffer always has one). */
function randomByte(): number {
	return randomBytes(1)[0] ?? 0;
}

function generateInitialPassword(email: string): string {
	for (let attempt = 0; attempt < 64; attempt++) {
		const chars: string[] = [];
		for (const set of PASSWORD_SETS) {
			for (let i = 0; i < 4; i++)
				chars.push(set.charAt(randomByte() % set.length));
		}
		while (chars.length < 18) {
			const set =
				PASSWORD_SETS[randomByte() % PASSWORD_SETS.length] ??
				PASSWORD_SETS[0];
			chars.push(set.charAt(randomByte() % set.length));
		}
		// Fisher-Yates shuffle driven by random bytes.
		for (let i = chars.length - 1; i > 0; i--) {
			const j = randomByte() % (i + 1);
			const current = chars[i];
			const target = chars[j];
			if (current === undefined || target === undefined) continue;
			chars[i] = target;
			chars[j] = current;
		}
		const candidate = chars.join("");
		if (validatePassword(candidate, { email }).valid) return candidate;
	}
	throw new ApiError(
		"PASSWORD_GENERATION_FAILED",
		"Could not generate a policy-compliant initial password",
		500,
	);
}

function assertPlatformPermission(
	actor: PlatformActor,
	permission: string,
): void {
	if (!actor.permissions.includes(permission)) {
		throw new ApiError(
			"PERMISSION_DENIED",
			`Missing platform permission: ${permission}`,
			403,
		);
	}
}

/**
 * Platform administration use cases (CORE-01 + CORE-06): tenant
 * provisioning with a first owner, tenant lifecycle (suspend /
 * activate, enforced by the tenancy layer), and per-tenant branding.
 * Every mutation is audit-logged; provisioning and branding changes
 * also travel the shared outbox backbone.
 */
export class PlatformAdminService {
	private readonly statusRegistry: TenantStatusRegistry;

	constructor(
		private readonly store: PlatformTenantStore,
		private readonly accounts: UserAccountsService,
		private readonly deps: PlatformAdminServiceDeps = {},
	) {
		this.statusRegistry = deps.statusRegistry ?? sharedTenantStatusRegistry;
	}

	private audit(
		tenantId: string,
		actorId: string,
		action: string,
		objectId: string,
		after?: Record<string, unknown>,
		correlationId?: string,
	): void {
		this.deps.audit?.append({
			tenantId,
			actorId,
			action,
			objectType: "platform-tenant",
			objectId,
			after,
			correlationId,
		});
	}

	private requireTenant(tenantId: string): PlatformTenant {
		const tenant = this.store.findTenantById(tenantId);
		if (!tenant)
			throw new ApiError("TENANT_NOT_FOUND", "Tenant not found", 404);
		return tenant;
	}

	/**
	 * CORE-01: provision a tenant — registry record with slug and
	 * package tier, seeded default branding/settings, and the first
	 * owner account created through user-accounts (invite + accept
	 * with a generated password, so the credential exists only as a
	 * scrypt hash). Idempotent by request key: a replay returns the
	 * original tenant and never creates a second tenant or owner.
	 */
	provisionTenant(
		actor: PlatformActor,
		input: ProvisionTenantInput,
		options: CallOptions = {},
	): ProvisionTenantResult {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		const requestKey = requireIdempotencyKey(input.requestKey);
		const existing = this.store.findTenantByProvisioningKey(requestKey);
		if (existing) {
			return {
				tenant: existing,
				adminAccount: this.accounts.getAccount(
					existing.id,
					existing.ownerAccountId,
				),
				replayed: true,
			};
		}
		const name = assertNonEmptyString(input.name, "name");
		const slug = assertNonEmptyString(input.slug, "slug")
			.trim()
			.toLowerCase();
		if (!TENANT_SLUG_PATTERN.test(slug)) {
			throw new ApiError(
				"INVALID_TENANT_SLUG",
				"slug must be 1-64 chars of lowercase letters, digits and hyphens, starting with a letter or digit",
				400,
			);
		}
		if (this.store.findTenantBySlug(slug)) {
			throw new ApiError(
				"TENANT_SLUG_TAKEN",
				`A tenant with slug "${slug}" already exists`,
				409,
			);
		}
		const ownerEmail = assertNonEmptyString(input.ownerEmail, "ownerEmail");
		if (!ownerEmail.includes("@")) {
			throw new ApiError(
				"INVALID_OWNER_EMAIL",
				"ownerEmail must be an email address",
				400,
			);
		}
		const ownerName = assertNonEmptyString(input.ownerName, "ownerName");
		const packageTier = input.packageTier ?? "starter";
		if (!ALL_PACKAGE_TIERS.includes(packageTier)) {
			throw new ApiError(
				"INVALID_PACKAGE_TIER",
				`packageTier must be one of: ${ALL_PACKAGE_TIERS.join(", ")}`,
				400,
			);
		}
		const timezone = input.timezone ?? DEFAULT_BRANDING.timezone;
		if (!isValidTimezone(timezone)) {
			throw new ApiError(
				"INVALID_TIMEZONE",
				`Unknown timezone: ${timezone}`,
				400,
			);
		}
		const locale = input.locale ?? DEFAULT_BRANDING.locale;
		if (!isValidLocale(locale)) {
			throw new ApiError(
				"INVALID_LOCALE",
				`locale must look like "vi" or "vi-VN"`,
				400,
			);
		}
		const tenantId = input.tenantId ?? randomUUID();
		if (!UUID_PATTERN.test(tenantId)) {
			throw new ApiError(
				"INVALID_TENANT_ID",
				"tenantId must be a UUID",
				400,
			);
		}
		if (this.store.findTenantById(tenantId)) {
			throw new ApiError(
				"TENANT_ID_TAKEN",
				`A tenant with id "${tenantId}" already exists`,
				409,
			);
		}
		const actorId = actor.actorId?.trim() || "platform-console";
		// The owner is created entirely through the user-accounts
		// public surface: invite (token shown once, kept internal to
		// this flow) then accept with the generated password, which
		// activates the account. Only the hash is ever stored.
		const invited = this.accounts.inviteStaff(tenantId, {
			email: ownerEmail,
			displayName: ownerName,
			role: "owner",
			invitedBy: actorId,
		});
		const password = generateInitialPassword(ownerEmail);
		const adminAccount = this.accounts.acceptInvite(
			tenantId,
			invited.inviteToken,
			password,
		);
		const now = Date.now();
		const tenant: PlatformTenant = {
			id: tenantId,
			slug,
			name,
			status: "active",
			packageTier,
			ownerAccountId: adminAccount.id,
			ownerEmail: adminAccount.email,
			provisioningKey: requestKey,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTenant(tenant);
		this.store.saveBranding({
			tenantId,
			appName: name,
			primaryColor: DEFAULT_BRANDING.primaryColor,
			accentColor: DEFAULT_BRANDING.accentColor,
			timezone,
			locale,
			industryTemplateId: input.industryTemplateId,
			version: 1,
			updatedAt: now,
		});
		this.statusRegistry.setStatus(tenantId, "active");
		this.audit(
			tenantId,
			actorId,
			"platform.tenant-provisioned",
			tenantId,
			{
				slug,
				name,
				packageTier,
				ownerEmail: adminAccount.email,
				ownerAccountId: adminAccount.id,
			},
			options.correlationId,
		);
		this.deps.outbox?.append({
			eventId: `platform.tenant-provisioned:${tenantId}`,
			type: "platform.tenant-provisioned",
			tenantId,
			correlationId: options.correlationId ?? createCorrelationId(),
			actorId,
			payload: {
				tenantId,
				slug,
				ownerAccountId: adminAccount.id,
				packageTier,
			},
		});
		return {
			tenant,
			adminAccount,
			initialCredentials: { email: adminAccount.email, password },
			replayed: false,
		};
	}

	listTenants(
		actor: PlatformActor,
		filter: { status?: PlatformTenant["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PlatformTenant> {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listTenants()
			.filter(
				(tenant) =>
					filter.status === undefined ||
					tenant.status === filter.status,
			);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getTenant(actor: PlatformActor, tenantId: string): PlatformTenant {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		return this.requireTenant(tenantId);
	}

	/**
	 * CORE-01 lifecycle: a suspended tenant's org-scoped APIs reject
	 * with 403 TENANT_SUSPENDED — the flip lands in the shared tenant
	 * status registry the session guard consults (backend-platform
	 * tenant.ts), so no org module needs to know about suspension.
	 * Repeating the current status is a no-op.
	 */
	suspendTenant(actor: PlatformActor, tenantId: string): PlatformTenant {
		return this.setTenantStatus(actor, tenantId, "suspended");
	}

	activateTenant(actor: PlatformActor, tenantId: string): PlatformTenant {
		return this.setTenantStatus(actor, tenantId, "active");
	}

	private setTenantStatus(
		actor: PlatformActor,
		tenantId: string,
		status: PlatformTenant["status"],
	): PlatformTenant {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		const tenant = this.requireTenant(tenantId);
		if (tenant.status === status) return tenant;
		const updated: PlatformTenant = {
			...tenant,
			status,
			updatedAt: Date.now(),
		};
		this.store.updateTenant(updated);
		this.statusRegistry.setStatus(tenantId, status);
		this.audit(
			tenantId,
			actor.actorId?.trim() || "platform-console",
			status === "suspended"
				? "platform.tenant-suspended"
				: "platform.tenant-activated",
			tenantId,
			{ slug: tenant.slug, status },
		);
		return updated;
	}

	/** CORE-06: platform-side read of a tenant's branding. */
	getBranding(actor: PlatformActor, tenantId: string): TenantBranding {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		this.requireTenant(tenantId);
		return this.requireBranding(tenantId);
	}

	/**
	 * CORE-06: replace fields of a tenant's branding. Colours must be
	 * hex (#RGB or #RRGGBB, stored normalized to #RRGGBB), the logo an
	 * absolute http(s) URL. A change bumps the version, is audited
	 * with the field-level diff and emits
	 * `platform.tenant-branding-changed`; a PUT that changes nothing
	 * is accepted as a no-op (no version bump, no event).
	 */
	updateBranding(
		actor: PlatformActor,
		tenantId: string,
		input: UpdateBrandingInput,
		options: CallOptions = {},
	): TenantBranding {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		this.requireTenant(tenantId);
		const current = this.requireBranding(tenantId);
		const next: TenantBranding = { ...current };
		if (input.appName !== undefined) {
			const appName = assertNonEmptyString(input.appName, "appName");
			if (appName.length > 80) {
				throw new ApiError(
					"INVALID_APP_NAME",
					"appName must be at most 80 characters",
					400,
				);
			}
			next.appName = appName;
		}
		if (input.logoUrl !== undefined) {
			if (input.logoUrl === null) {
				next.logoUrl = undefined;
			} else {
				if (!isValidLogoUrl(input.logoUrl)) {
					throw new ApiError(
						"INVALID_LOGO_URL",
						"logoUrl must be an absolute http(s) URL",
						400,
					);
				}
				next.logoUrl = input.logoUrl.trim();
			}
		}
		for (const field of ["primaryColor", "accentColor"] as const) {
			const value = input[field];
			if (value !== undefined) {
				if (!isHexColor(value)) {
					throw new ApiError(
						"INVALID_COLOR",
						`${field} must be a hex colour such as #6F4E37`,
						400,
					);
				}
				next[field] = normalizeHexColor(value);
			}
		}
		if (input.timezone !== undefined) {
			if (!isValidTimezone(input.timezone)) {
				throw new ApiError(
					"INVALID_TIMEZONE",
					`Unknown timezone: ${input.timezone}`,
					400,
				);
			}
			next.timezone = input.timezone.trim();
		}
		if (input.locale !== undefined) {
			if (!isValidLocale(input.locale)) {
				throw new ApiError(
					"INVALID_LOCALE",
					`locale must look like "vi" or "vi-VN"`,
					400,
				);
			}
			next.locale = input.locale.trim();
		}
		if (input.industryTemplateId !== undefined) {
			next.industryTemplateId =
				input.industryTemplateId === null
					? undefined
					: assertNonEmptyString(
							input.industryTemplateId,
							"industryTemplateId",
						);
		}
		const changedFields = (
			[
				"appName",
				"logoUrl",
				"primaryColor",
				"accentColor",
				"timezone",
				"locale",
				"industryTemplateId",
			] as const
		).filter((field) => next[field] !== current[field]);
		if (changedFields.length === 0) return current;
		next.version = current.version + 1;
		next.updatedAt = Date.now();
		this.store.saveBranding(next);
		const actorId = actor.actorId?.trim() || "platform-console";
		this.deps.audit?.append({
			tenantId,
			actorId,
			action: "platform.branding-updated",
			objectType: "platform-tenant",
			objectId: tenantId,
			before: { ...current },
			after: { ...next },
			correlationId: options.correlationId,
		});
		this.deps.outbox?.append({
			eventId: `platform.tenant-branding-changed:${tenantId}:${next.version}`,
			type: "platform.tenant-branding-changed",
			tenantId,
			correlationId: options.correlationId ?? createCorrelationId(),
			actorId,
			payload: {
				tenantId,
				version: next.version,
				changedFields: [...changedFields],
			},
		});
		return next;
	}

	/**
	 * CORE-06: the tenant-facing branding read the admin frontend
	 * themes itself with. Scoped to the tenant in the route — a tenant
	 * only ever reads its own branding.
	 */
	getTenantBranding(orgId: string): TenantBranding {
		const tenant = this.store.findTenantById(orgId);
		if (!tenant)
			throw new ApiError("TENANT_NOT_FOUND", "Tenant not found", 404);
		return this.requireBranding(tenant.id);
	}

	private requireBranding(tenantId: string): TenantBranding {
		const branding = this.store.findBranding(tenantId);
		if (!branding) {
			throw new ApiError(
				"BRANDING_NOT_FOUND",
				"Tenant has no branding record",
				404,
			);
		}
		return branding;
	}
}
