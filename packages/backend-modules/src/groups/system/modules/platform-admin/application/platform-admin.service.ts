import { randomBytes, randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	TenantStatusRegistry,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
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
	INDUSTRY_TEMPLATES,
	PLATFORM_PERMISSIONS,
	TENANT_SLUG_PATTERN,
	TIER_USAGE_LIMITS,
	findIndustryTemplate,
	isHexColor,
	isValidLocale,
	isValidLogoUrl,
	isValidTimezone,
	normalizeHexColor,
} from "../domain/platform-admin";
import type {
	IndustryTemplate,
	PlatformTenant,
	SupportSession,
	TenantBranding,
	TenantHealth,
	TenantHealthSignal,
	TenantUsageSnapshot,
} from "../domain/platform-admin";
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

/** PADM-UP26: provision a sample store from an industry template. */
export interface ProvisionFromTemplateInput extends Omit<
	ProvisionTenantInput,
	"industryTemplateId"
> {
	templateId: string;
}

export interface ProvisionFromTemplateResult extends ProvisionTenantResult {
	template: IndustryTemplate;
	branding: TenantBranding;
	/** Steps already done by this call vs steps still pending (seam). */
	checklist: {
		key: string;
		label: string;
		/** Locale key (mer.system.setupChecklist.*) for `label`. */
		labelKey: string;
		status: "done" | "pending";
		moduleHint?: string;
	}[];
	/** Wall-clock duration of this provisioning call (ms). */
	elapsedMs: number;
}

/** PADM-UP26: usage metrics ingested from a platform collector. */
export interface RecordUsageSnapshotInput {
	source: string;
	capturedAt?: number;
	activeUsers?: number;
	orders30d?: number;
	revenue30dVnd?: number;
	products?: number;
	storageMb?: number;
	apiCalls30d?: number;
	lastActiveAt?: number;
}

/** PADM-UP26: request a consented support screen-view session. */
export interface RequestSupportSessionInput {
	reason: string;
	scope?: "screen-view";
	/** Consent window in minutes, 1..1440 (default 60). */
	expiresInMinutes?: number;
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
		const requestKey = requireIdempotencyKey(input?.requestKey);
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
		const name = assertString(input?.name, "name", { maxLength: 200 });
		const slug = assertNonEmptyString(input?.slug, "slug")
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
		const ownerEmail = assertNonEmptyString(
			input?.ownerEmail,
			"ownerEmail",
		);
		if (!ownerEmail.includes("@")) {
			throw new ApiError(
				"INVALID_OWNER_EMAIL",
				"ownerEmail must be an email address",
				400,
			);
		}
		const ownerName = assertString(input?.ownerName, "ownerName", {
			maxLength: 200,
		});
		const packageTier = input?.packageTier ?? "starter";
		if (!ALL_PACKAGE_TIERS.includes(packageTier)) {
			throw new ApiError(
				"INVALID_PACKAGE_TIER",
				`packageTier must be one of: ${ALL_PACKAGE_TIERS.join(", ")}`,
				400,
			);
		}
		const timezone = input?.timezone ?? DEFAULT_BRANDING.timezone;
		if (!isValidTimezone(timezone)) {
			throw new ApiError(
				"INVALID_TIMEZONE",
				`Unknown timezone: ${timezone}`,
				400,
			);
		}
		const locale = input?.locale ?? DEFAULT_BRANDING.locale;
		if (!isValidLocale(locale)) {
			throw new ApiError(
				"INVALID_LOCALE",
				`locale must look like "vi" or "vi-VN"`,
				400,
			);
		}
		const tenantId = input?.tenantId ?? randomUUID();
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
			industryTemplateId: input?.industryTemplateId,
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
			)
			.sort((a, b) => b.createdAt - a.createdAt);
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
	 * Internal port for package entitlements (platform-core): the tenant
	 * registry is the single source of truth for the package tier.
	 * Undefined when the org is not in the registry — the caller applies
	 * its documented default, never an invented upgrade.
	 */
	tenantPackageTier(tenantId: string): PackageTier | undefined {
		if (typeof tenantId !== "string") return undefined;
		return this.store.findTenantById(tenantId.trim().toLowerCase())
			?.packageTier;
	}

	/**
	 * Operator-only package-tier change (Platform P0). A tenant admin
	 * can never change its own tier; entitlements resolve from this
	 * record on the next read. Audited with from/to.
	 */
	setTenantPackageTier(
		actor: PlatformActor,
		tenantId: string,
		packageTier: unknown,
	): PlatformTenant {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		const validator = new FieldValidator();
		if (
			typeof packageTier !== "string" ||
			!(ALL_PACKAGE_TIERS as readonly string[]).includes(packageTier)
		)
			validator.add(
				"packageTier",
				"INVALID_ENUM",
				`packageTier must be one of: ${ALL_PACKAGE_TIERS.join(", ")}`,
			);
		validator.throwIfInvalid();
		const tenant = this.requireTenant(tenantId);
		if (tenant.packageTier === packageTier) return tenant;
		const updated: PlatformTenant = {
			...tenant,
			packageTier: packageTier as PackageTier,
			updatedAt: Date.now(),
		};
		this.store.updateTenant(updated);
		this.audit(
			tenantId,
			actor.actorId?.trim() || "platform-console",
			"platform.tenant-package-tier-changed",
			tenantId,
			{
				slug: tenant.slug,
				from: tenant.packageTier,
				to: updated.packageTier,
			},
		);
		return updated;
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

	/**
	 * PATCH /platform/tenants/:tenantId — rename and/or change the
	 * package tier in one validated update (slug/owner stay immutable:
	 * they are FK anchors for org routes and the owner account).
	 * All field errors are reported together.
	 */
	updateTenant(
		actor: PlatformActor,
		tenantId: string,
		input: { name?: unknown; packageTier?: unknown },
	): PlatformTenant {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		const validator = new FieldValidator();
		let name: string | undefined;
		let packageTier: PackageTier | undefined;
		if (input?.name !== undefined) {
			validator.check(() => {
				name = assertString(input.name, "name", { maxLength: 200 });
			});
		}
		if (input?.packageTier !== undefined) {
			if (
				typeof input.packageTier !== "string" ||
				!(ALL_PACKAGE_TIERS as readonly string[]).includes(
					input.packageTier,
				)
			) {
				validator.add(
					"packageTier",
					"INVALID_ENUM",
					`packageTier must be one of: ${ALL_PACKAGE_TIERS.join(", ")}`,
				);
			} else {
				packageTier = input.packageTier as PackageTier;
			}
		}
		validator.throwIfInvalid();
		const tenant = this.requireTenant(tenantId);
		const updated: PlatformTenant = {
			...tenant,
			name: name ?? tenant.name,
			packageTier: packageTier ?? tenant.packageTier,
			updatedAt: Date.now(),
		};
		if (
			updated.name === tenant.name &&
			updated.packageTier === tenant.packageTier
		) {
			return tenant;
		}
		this.store.updateTenant(updated);
		this.audit(
			tenantId,
			actor.actorId?.trim() || "platform-console",
			"platform.tenant-updated",
			tenantId,
			{
				slug: tenant.slug,
				from: { name: tenant.name, packageTier: tenant.packageTier },
				to: { name: updated.name, packageTier: updated.packageTier },
			},
		);
		return updated;
	}

	/**
	 * DELETE /platform/tenants/:tenantId — soft delete only: the tenant
	 * is suspended (org APIs reject with TENANT_SUSPENDED) and every
	 * record stays for audit/billing history. Reactivate to restore.
	 */
	deleteTenant(actor: PlatformActor, tenantId: string): PlatformTenant {
		return this.setTenantStatus(actor, tenantId, "suspended");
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
		input = input ?? {};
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
			const value = input?.[field];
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
		if (!tenant) {
			// BUGFIX-2112: the admin shell reads branding on every page;
			// an org that was never provisioned as a platform tenant
			// (owner/demo orgs) got a 404 each load. Branding is
			// cosmetic — answer MER defaults, leak nothing.
			return {
				tenantId: orgId,
				appName: "MER",
				primaryColor: DEFAULT_BRANDING.primaryColor,
				accentColor: DEFAULT_BRANDING.accentColor,
				timezone: DEFAULT_BRANDING.timezone,
				locale: DEFAULT_BRANDING.locale,
				version: 0,
				updatedAt: 0,
			};
		}
		return this.requireBranding(tenant.id);
	}

	// ── PADM-UP26: industry sample-store templates ─────────────────────

	/** PADM-UP26: the industry templates a sample store can start from. */
	listIndustryTemplates(actor: PlatformActor): IndustryTemplate[] {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		return [...INDUSTRY_TEMPLATES];
	}

	/**
	 * PADM-UP26: provision a sample store from an industry template in
	 * one call — tenant + first owner (CORE-01, idempotent by request
	 * key) plus the template branding and recommended package tier.
	 * Sample catalogue/orders belong to the owning modules' seeders, so
	 * those steps are returned as `pending` checklist items, never
	 * fabricated here. A replayed request key returns the original
	 * tenant untouched; replaying it against a different template is a
	 * 409 so a retry can never silently re-theme a live store.
	 */
	provisionFromTemplate(
		actor: PlatformActor,
		input: ProvisionFromTemplateInput,
		options: CallOptions = {},
	): ProvisionFromTemplateResult {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		const startedAt = Date.now();
		const templateId = assertString(input?.templateId, "templateId", {
			maxLength: 64,
		});
		const template = findIndustryTemplate(templateId);
		if (!template) {
			throw new ApiError(
				"INDUSTRY_TEMPLATE_NOT_FOUND",
				`Unknown industry template: ${templateId}. Available: ${INDUSTRY_TEMPLATES.map((entry) => entry.id).join(", ")}`,
				404,
			);
		}
		const requestKey = requireIdempotencyKey(input.requestKey);
		const existing = this.store.findTenantByProvisioningKey(requestKey);
		if (existing) {
			const branding = this.requireBranding(existing.id);
			if (branding.industryTemplateId !== template.id) {
				throw new ApiError(
					"PROVISIONING_TEMPLATE_MISMATCH",
					`Request key was already used to provision tenant "${existing.slug}" from template "${branding.industryTemplateId ?? "none"}", not "${template.id}"`,
					409,
				);
			}
		}
		const result = this.provisionTenant(
			actor,
			{
				...input,
				requestKey,
				packageTier:
					input.packageTier ?? template.recommendedPackageTier,
				industryTemplateId: template.id,
			},
			options,
		);
		const branding = result.replayed
			? this.requireBranding(result.tenant.id)
			: this.updateBranding(
					actor,
					result.tenant.id,
					{
						primaryColor: template.branding.primaryColor,
						accentColor: template.branding.accentColor,
						industryTemplateId: template.id,
					},
					options,
				);
		if (!result.replayed) {
			this.audit(
				result.tenant.id,
				actor.actorId?.trim() || "platform-console",
				"platform.sample-store-provisioned",
				result.tenant.id,
				{ templateId: template.id, slug: result.tenant.slug },
				options.correlationId,
			);
		}
		return {
			...result,
			template,
			branding,
			checklist: [
				{
					key: "tenant-created",
					label: "Create the store and owner account",
					labelKey: "mer.system.setupChecklist.tenantCreated",
					status: "done",
				},
				{
					key: "branding-applied",
					label: "Apply sample branding by industry",
					labelKey: "mer.system.setupChecklist.brandingApplied",
					status: "done",
				},
				...template.setupChecklist.map((step) => ({
					key: step.key,
					label: step.label,
					labelKey: step.labelKey,
					status: "pending" as const,
					moduleHint: step.moduleHint,
				})),
			],
			elapsedMs: Date.now() - startedAt,
		};
	}

	// ── PADM-UP26: per-tenant usage + health ───────────────────────────

	/**
	 * PADM-UP26: ingest one usage snapshot from a platform collector.
	 * This module stores and scores what collectors report; it never
	 * invents usage numbers. At least one metric is required and every
	 * metric must be a non-negative integer (storage may be fractional).
	 */
	recordUsageSnapshot(
		actor: PlatformActor,
		tenantId: string,
		input: RecordUsageSnapshotInput,
		options: CallOptions = {},
	): TenantUsageSnapshot {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsManage);
		this.requireTenant(tenantId);
		const validator = new FieldValidator();
		let source = "";
		validator.check(() => {
			source = assertString(input?.source, "source", { maxLength: 120 });
		});
		const intFields = [
			"activeUsers",
			"orders30d",
			"revenue30dVnd",
			"products",
			"apiCalls30d",
		] as const;
		const metrics: Record<string, number> = {};
		for (const field of intFields) {
			const value = input[field];
			if (value === undefined) continue;
			validator.check(() => {
				metrics[field] = assertNumber(value, field, {
					min: 0,
					integer: true,
				});
			});
		}
		if (input?.storageMb !== undefined) {
			validator.check(() => {
				metrics.storageMb = assertNumber(
					input?.storageMb,
					"storageMb",
					{
						min: 0,
					},
				);
			});
		}
		const now = Date.now();
		let capturedAt = now;
		if (input?.capturedAt !== undefined) {
			validator.check(() => {
				capturedAt = assertNumber(input?.capturedAt, "capturedAt", {
					min: 0,
					integer: true,
				});
			});
			if (capturedAt > now + 5 * 60_000) {
				validator.add(
					"capturedAt",
					"IN_FUTURE",
					"capturedAt must not be in the future",
				);
			}
		}
		if (input?.lastActiveAt !== undefined) {
			validator.check(() => {
				metrics.lastActiveAt = assertNumber(
					input?.lastActiveAt,
					"lastActiveAt",
					{ min: 0, integer: true },
				);
			});
		}
		if (
			Object.keys(metrics).filter((key) => key !== "lastActiveAt")
				.length === 0
		) {
			validator.add(
				"metrics",
				"REQUIRED",
				"At least one usage metric is required (activeUsers, orders30d, revenue30dVnd, products, storageMb, apiCalls30d)",
			);
		}
		validator.throwIfInvalid();
		const snapshot: TenantUsageSnapshot = {
			id: randomUUID(),
			tenantId,
			source,
			capturedAt,
			...metrics,
			createdAt: now,
		};
		this.store.insertUsageSnapshot(snapshot);
		this.audit(
			tenantId,
			actor.actorId?.trim() || "platform-console",
			"platform.usage-snapshot-recorded",
			snapshot.id,
			{ source, capturedAt, ...metrics },
			options.correlationId,
		);
		return snapshot;
	}

	listUsageSnapshots(
		actor: PlatformActor,
		tenantId: string,
		limit = 30,
	): TenantUsageSnapshot[] {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		this.requireTenant(tenantId);
		const capped = Math.min(Math.max(Math.trunc(limit) || 30, 1), 200);
		return this.store.listUsageSnapshots(tenantId).slice(0, capped);
	}

	/**
	 * PADM-UP26: health of one tenant from its status, branding and
	 * latest usage snapshot vs the tier limits. Score starts at 100;
	 * deductions: suspended −60, over a limit −25 each, ≥80% of a
	 * limit −10 each, usage stale >7d −10 (>30d −25), inactive >14d
	 * −10 (>30d −25), branding missing −10. No snapshot at all yields
	 * healthStatus "unknown" with a null score — never a guessed one.
	 */
	getTenantHealth(
		actor: PlatformActor,
		tenantId: string,
		now: number = Date.now(),
	): TenantHealth {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		const tenant = this.requireTenant(tenantId);
		return this.computeHealth(tenant, now);
	}

	/** PADM-UP26: health of every tenant, worst first (unknown last). */
	listTenantHealth(
		actor: PlatformActor,
		filter: { healthStatus?: TenantHealth["healthStatus"] } = {},
		now: number = Date.now(),
	): TenantHealth[] {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		return this.store
			.listTenants()
			.map((tenant) => this.computeHealth(tenant, now))
			.filter(
				(health) =>
					filter.healthStatus === undefined ||
					health.healthStatus === filter.healthStatus,
			)
			.sort((a, b) => {
				if (a.healthScore === null && b.healthScore === null) return 0;
				if (a.healthScore === null) return 1;
				if (b.healthScore === null) return -1;
				return a.healthScore - b.healthScore;
			});
	}

	private computeHealth(tenant: PlatformTenant, now: number): TenantHealth {
		const limits = TIER_USAGE_LIMITS[tenant.packageTier];
		const branding = this.store.findBranding(tenant.id);
		const latestUsage = this.store.listUsageSnapshots(tenant.id)[0] ?? null;
		const signals: TenantHealthSignal[] = [];
		let score = 100;
		if (tenant.status === "suspended") {
			score -= 60;
			signals.push({
				code: "tenant-suspended",
				severity: "critical",
				message: "The store is temporarily locked",
				messageKey: "mer.system.platformHealth.tenantSuspended",
			});
		}
		if (!branding) {
			score -= 10;
			signals.push({
				code: "branding-missing",
				severity: "warning",
				message: "The store has no branding record",
				messageKey: "mer.system.platformHealth.brandingMissing",
			});
		}
		if (!latestUsage) {
			signals.push({
				code: "no-usage-data",
				severity: "info",
				message: "No usage data from the platform collector yet",
				messageKey: "mer.system.platformHealth.noUsageData",
			});
			return {
				tenantId: tenant.id,
				slug: tenant.slug,
				name: tenant.name,
				status: tenant.status,
				packageTier: tenant.packageTier,
				industryTemplateId: branding?.industryTemplateId,
				healthStatus:
					tenant.status === "suspended" ? "critical" : "unknown",
				healthScore:
					tenant.status === "suspended" ? Math.max(score, 0) : null,
				signals,
				latestUsage: null,
				limits,
				computedAt: now,
			};
		}
		const dayMs = 24 * 60 * 60 * 1000;
		const staleDays = Math.floor((now - latestUsage.capturedAt) / dayMs);
		if (staleDays > 30) {
			score -= 25;
			signals.push({
				code: "usage-stale",
				severity: "critical",
				message: `Usage data is stale by ${staleDays} days`,
				messageKey: "mer.system.platformHealth.usageStale",
				messageParams: { v0: staleDays },
				metric: "capturedAt",
				value: latestUsage.capturedAt,
			});
		} else if (staleDays > 7) {
			score -= 10;
			signals.push({
				code: "usage-stale",
				severity: "warning",
				message: `Usage data is stale by ${staleDays} days`,
				messageKey: "mer.system.platformHealth.usageStale",
				messageParams: { v0: staleDays },
				metric: "capturedAt",
				value: latestUsage.capturedAt,
			});
		}
		if (latestUsage.lastActiveAt !== undefined) {
			const inactiveDays = Math.floor(
				(now - latestUsage.lastActiveAt) / dayMs,
			);
			if (inactiveDays > 30) {
				score -= 25;
				signals.push({
					code: "tenant-inactive",
					severity: "critical",
					message: `The store has been inactive for ${inactiveDays} days`,
					messageKey: "mer.system.platformHealth.tenantInactive",
					messageParams: { v0: inactiveDays },
					metric: "lastActiveAt",
					value: latestUsage.lastActiveAt,
				});
			} else if (inactiveDays > 14) {
				score -= 10;
				signals.push({
					code: "tenant-inactive",
					severity: "warning",
					message: `The store has been inactive for ${inactiveDays} days`,
					messageKey: "mer.system.platformHealth.tenantInactive",
					messageParams: { v0: inactiveDays },
					metric: "lastActiveAt",
					value: latestUsage.lastActiveAt,
				});
			}
		}
		const limitFields = [
			"activeUsers",
			"orders30d",
			"products",
			"storageMb",
		] as const;
		for (const field of limitFields) {
			const value = latestUsage[field];
			const limit = limits[field];
			if (value === undefined || limit === null) continue;
			const ratio = Math.round((value / limit) * 1000) / 1000;
			if (value > limit) {
				score -= 25;
				signals.push({
					code: "usage-over-limit",
					severity: "critical",
					message: `${field} exceeds the package limit for ${tenant.packageTier} (${value}/${limit})`,
					messageKey: "mer.system.platformHealth.usageOverLimit",
					messageParams: { v0: value, v1: limit },
					messageFieldKey: `mer.system.platformHealth.field.${field}`,
					messageTierKey: `mer.system.platformHealth.tier.${tenant.packageTier}`,
					metric: field,
					value,
					limit,
					ratio,
				});
			} else if (ratio >= 0.8) {
				score -= 10;
				signals.push({
					code: "usage-near-limit",
					severity: "warning",
					message: `${field} is close to the package limit for ${tenant.packageTier} (${value}/${limit})`,
					messageKey: "mer.system.platformHealth.usageNearLimit",
					messageParams: { v0: value, v1: limit },
					messageFieldKey: `mer.system.platformHealth.field.${field}`,
					messageTierKey: `mer.system.platformHealth.tier.${tenant.packageTier}`,
					metric: field,
					value,
					limit,
					ratio,
				});
			}
		}
		score = Math.max(0, Math.min(100, score));
		const healthStatus =
			score < 50 ? "critical" : score < 85 ? "attention" : "healthy";
		return {
			tenantId: tenant.id,
			slug: tenant.slug,
			name: tenant.name,
			status: tenant.status,
			packageTier: tenant.packageTier,
			industryTemplateId: branding?.industryTemplateId,
			healthStatus,
			healthScore: score,
			signals,
			latestUsage,
			limits,
			computedAt: now,
		};
	}

	// ── PADM-UP26: consented support screen-view sessions ──────────────

	/**
	 * PADM-UP26: a platform operator requests a support screen-view
	 * session. Nothing is viewable yet: the session sits at
	 * `pending-consent` until the tenant explicitly grants consent
	 * (grantSupportConsent) inside the consent window. Every step is
	 * appended to the session's event trail and the shared AuditStore.
	 */
	requestSupportSession(
		actor: PlatformActor,
		tenantId: string,
		input: RequestSupportSessionInput,
		options: CallOptions = {},
	): SupportSession {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.supportManage);
		this.requireTenant(tenantId);
		const validator = new FieldValidator();
		let reason = "";
		validator.check(() => {
			reason = assertString(input?.reason, "reason", {
				minLength: 3,
				maxLength: 500,
			});
		});
		if (input?.scope !== undefined) {
			validator.check(() => {
				assertEnum(input?.scope, "scope", ["screen-view"] as const);
			});
		}
		let expiresInMinutes = 60;
		if (input?.expiresInMinutes !== undefined) {
			validator.check(() => {
				expiresInMinutes = assertNumber(
					input?.expiresInMinutes,
					"expiresInMinutes",
					{ min: 1, max: 1440, integer: true },
				);
			});
		}
		validator.throwIfInvalid();
		const now = Date.now();
		const requestedBy = actor.actorId?.trim() || "platform-console";
		const session: SupportSession = {
			id: randomUUID(),
			tenantId,
			requestedBy,
			reason,
			scope: "screen-view",
			status: "pending-consent",
			consentExpiresAt: now + expiresInMinutes * 60_000,
			screenView: {
				status: "awaiting-consent",
				provider: null,
				joinUrl: null,
				note: "Waiting for customer consent before opening the screen-viewing session",
			},
			events: [
				{
					at: now,
					actorId: requestedBy,
					action: "support.session-requested",
					note: reason,
				},
			],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertSupportSession(session);
		this.audit(
			tenantId,
			requestedBy,
			"platform.support-session-requested",
			session.id,
			{ reason, consentExpiresAt: session.consentExpiresAt },
			options.correlationId,
		);
		return session;
	}

	listSupportSessions(
		actor: PlatformActor,
		tenantId: string,
	): SupportSession[] {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		this.requireTenant(tenantId);
		return this.store
			.listSupportSessions(tenantId)
			.map((session) => this.expireSupportSessionIfNeeded(session));
	}

	getSupportSession(
		actor: PlatformActor,
		tenantId: string,
		sessionId: string,
	): SupportSession {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.tenantsRead);
		this.requireTenant(tenantId);
		return this.expireSupportSessionIfNeeded(
			this.requireSupportSession(tenantId, sessionId),
		);
	}

	/**
	 * PADM-UP26 tenant side: the customer grants consent. Only a
	 * pending, unexpired session can be consented. Consent alone does
	 * not open a screen: with no screen-sharing provider wired, the
	 * session waits at `consented-awaiting-provider` and
	 * `screenView.joinUrl` stays null (seam, stated explicitly).
	 */
	grantSupportConsent(
		tenantId: string,
		sessionId: string,
		input: { grantedBy: string; note?: string },
		options: CallOptions = {},
	): SupportSession {
		this.requireTenant(tenantId);
		const grantedBy = assertString(input?.grantedBy, "grantedBy", {
			maxLength: 200,
		});
		const session = this.expireSupportSessionIfNeeded(
			this.requireSupportSession(tenantId, sessionId),
		);
		if (session.status !== "pending-consent") {
			throw new ApiError(
				"SUPPORT_CONSENT_NOT_PENDING",
				`Support session is "${session.status}", consent can only be granted while pending-consent`,
				409,
			);
		}
		const now = Date.now();
		const updated: SupportSession = {
			...session,
			status: "consented-awaiting-provider",
			consentedBy: grantedBy,
			consentedAt: now,
			screenView: {
				status: "provider-not-configured",
				provider: null,
				joinUrl: null,
				note: "The customer consented but no real screen-viewing provider is configured (partner seam)",
			},
			events: [
				...session.events,
				{
					at: now,
					actorId: grantedBy,
					action: "support.consent-granted",
					note: input.note,
				},
			],
			updatedAt: now,
		};
		this.store.updateSupportSession(updated);
		this.audit(
			tenantId,
			grantedBy,
			"platform.support-consent-granted",
			session.id,
			{ requestedBy: session.requestedBy },
			options.correlationId,
		);
		return updated;
	}

	/** PADM-UP26 tenant side: the customer declines the request. */
	declineSupportConsent(
		tenantId: string,
		sessionId: string,
		input: { declinedBy: string; note?: string },
		options: CallOptions = {},
	): SupportSession {
		this.requireTenant(tenantId);
		const declinedBy = assertString(input?.declinedBy, "declinedBy", {
			maxLength: 200,
		});
		const session = this.expireSupportSessionIfNeeded(
			this.requireSupportSession(tenantId, sessionId),
		);
		if (session.status !== "pending-consent") {
			throw new ApiError(
				"SUPPORT_CONSENT_NOT_PENDING",
				`Support session is "${session.status}", only a pending request can be declined`,
				409,
			);
		}
		return this.closeSupportSession(
			session,
			"declined",
			declinedBy,
			"support.consent-declined",
			input.note,
			options,
			{ declinedBy, declinedAt: Date.now() },
		);
	}

	/** PADM-UP26 tenant side: withdraw consent already granted. */
	revokeSupportConsent(
		tenantId: string,
		sessionId: string,
		input: { revokedBy: string; note?: string },
		options: CallOptions = {},
	): SupportSession {
		this.requireTenant(tenantId);
		const revokedBy = assertString(input?.revokedBy, "revokedBy", {
			maxLength: 200,
		});
		const session = this.expireSupportSessionIfNeeded(
			this.requireSupportSession(tenantId, sessionId),
		);
		if (
			session.status !== "pending-consent" &&
			session.status !== "consented-awaiting-provider"
		) {
			throw new ApiError(
				"SUPPORT_SESSION_CLOSED",
				`Support session is already "${session.status}"`,
				409,
			);
		}
		return this.closeSupportSession(
			session,
			"revoked",
			revokedBy,
			"support.consent-revoked",
			input.note,
			options,
		);
	}

	/**
	 * PADM-UP26: the operator attempts to start the screen view. Without
	 * tenant consent this is a 409 — there is no path around consent.
	 * With consent, the honest seam state is returned: no provider is
	 * configured yet, so no join URL exists.
	 */
	startSupportSession(
		actor: PlatformActor,
		tenantId: string,
		sessionId: string,
		options: CallOptions = {},
	): SupportSession {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.supportManage);
		this.requireTenant(tenantId);
		const session = this.expireSupportSessionIfNeeded(
			this.requireSupportSession(tenantId, sessionId),
		);
		if (session.status === "pending-consent") {
			throw new ApiError(
				"SUPPORT_CONSENT_REQUIRED",
				"Tenant consent is required before any screen view can start",
				409,
			);
		}
		if (session.status !== "consented-awaiting-provider") {
			throw new ApiError(
				"SUPPORT_SESSION_CLOSED",
				`Support session is "${session.status}" and cannot be started`,
				409,
			);
		}
		const now = Date.now();
		const actorId = actor.actorId?.trim() || "platform-console";
		const updated: SupportSession = {
			...session,
			events: [
				...session.events,
				{
					at: now,
					actorId,
					action: "support.start-attempted-provider-not-configured",
					note: "Customer consent obtained; waiting for a real screen-viewing provider",
				},
			],
			updatedAt: now,
		};
		this.store.updateSupportSession(updated);
		this.audit(
			tenantId,
			actorId,
			"platform.support-session-start-attempted",
			session.id,
			{ screenViewStatus: updated.screenView.status },
			options.correlationId,
		);
		return updated;
	}

	/** PADM-UP26: the operator ends the session (audit-trailed). */
	endSupportSession(
		actor: PlatformActor,
		tenantId: string,
		sessionId: string,
		input: { note?: string } = {},
		options: CallOptions = {},
	): SupportSession {
		assertPlatformPermission(actor, PLATFORM_PERMISSIONS.supportManage);
		this.requireTenant(tenantId);
		const session = this.expireSupportSessionIfNeeded(
			this.requireSupportSession(tenantId, sessionId),
		);
		if (
			session.status !== "pending-consent" &&
			session.status !== "consented-awaiting-provider"
		) {
			throw new ApiError(
				"SUPPORT_SESSION_CLOSED",
				`Support session is already "${session.status}"`,
				409,
			);
		}
		const endedBy = actor.actorId?.trim() || "platform-console";
		return this.closeSupportSession(
			session,
			"ended",
			endedBy,
			"support.session-ended",
			input.note,
			options,
			{ endedBy, endedAt: Date.now() },
		);
	}

	private requireSupportSession(
		tenantId: string,
		sessionId: string,
	): SupportSession {
		const session = this.store.findSupportSession(tenantId, sessionId);
		if (!session) {
			throw new ApiError(
				"SUPPORT_SESSION_NOT_FOUND",
				"Support session not found",
				404,
			);
		}
		return session;
	}

	private expireSupportSessionIfNeeded(
		session: SupportSession,
	): SupportSession {
		if (
			session.status !== "pending-consent" ||
			Date.now() <= session.consentExpiresAt
		) {
			return session;
		}
		const now = Date.now();
		const updated: SupportSession = {
			...session,
			status: "expired",
			screenView: {
				status: "closed",
				provider: null,
				joinUrl: null,
				note: "The support request expired while waiting for consent",
			},
			events: [
				...session.events,
				{
					at: now,
					actorId: "system",
					action: "support.consent-expired",
				},
			],
			updatedAt: now,
		};
		this.store.updateSupportSession(updated);
		this.audit(
			session.tenantId,
			"system",
			"platform.support-session-expired",
			session.id,
			{ requestedBy: session.requestedBy },
		);
		return updated;
	}

	private closeSupportSession(
		session: SupportSession,
		status: SupportSession["status"],
		actorId: string,
		eventAction: string,
		note: string | undefined,
		options: CallOptions,
		patch: Partial<SupportSession> = {},
	): SupportSession {
		const now = Date.now();
		const updated: SupportSession = {
			...session,
			...patch,
			status,
			screenView: {
				status: "closed",
				provider: null,
				joinUrl: null,
				note: "The support session is closed",
			},
			events: [
				...session.events,
				{ at: now, actorId, action: eventAction, note },
			],
			updatedAt: now,
		};
		this.store.updateSupportSession(updated);
		this.audit(
			session.tenantId,
			actorId,
			`platform.${eventAction}`,
			session.id,
			{ status },
			options.correlationId,
		);
		return updated;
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
