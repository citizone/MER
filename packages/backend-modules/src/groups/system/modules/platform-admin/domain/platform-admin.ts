import type { PackageTier } from "../../../../../module-catalog";

/**
 * Platform administration domain (CORE-01 + CORE-06). This module is
 * the platform operator's surface: it lives OUTSIDE any tenant scope —
 * tenants are its objects, not its caller context. A tenant record is
 * the registry entry every org-scoped route resolves to: the tenant id
 * is the orgId of the `/orgs/:orgId/...` surface, the slug is the
 * human-facing unique handle the CORE-01 card asks for.
 */

/** Permission strings of the platform surface, distinct from tenant roles. */
export const PLATFORM_PERMISSIONS = {
	/** Read tenants and their branding from the platform console. */
	tenantsRead: "platform.tenants.read",
	/** Provision, suspend, activate tenants; change branding. */
	tenantsManage: "platform.tenants.manage",
	/** Tenant-side read of the tenant's own branding (theming). */
	brandingRead: "platform.branding.read",
} as const;

export type PlatformTenantStatus = "active" | "suspended";

export interface PlatformTenant {
	/** Org id used by every org-scoped route (UUID). */
	id: string;
	/** Unique human-facing handle, e.g. "cua-hang-abc". */
	slug: string;
	name: string;
	status: PlatformTenantStatus;
	packageTier: PackageTier;
	/** First owner account (user-accounts id) created at provisioning. */
	ownerAccountId: string;
	ownerEmail: string;
	/** Idempotency key of the provisioning call that created the tenant. */
	provisioningKey: string;
	createdAt: number;
	updatedAt: number;
}

/**
 * Per-tenant branding (CORE-06): the limited token set a tenant may
 * theme with — logo, display name and two colours — plus the locale
 * basics (timezone, language) and an optional industry template
 * reference. Branding is data only: it never forks code per tenant.
 * `version` starts at 1 and increases on every accepted change.
 */
export interface TenantBranding {
	tenantId: string;
	appName: string;
	logoUrl?: string;
	/** Normalized #RRGGBB, uppercase. */
	primaryColor: string;
	/** Normalized #RRGGBB, uppercase. */
	accentColor: string;
	timezone: string;
	locale: string;
	/** Industry template the tenant was provisioned with (ID reference). */
	industryTemplateId?: string;
	version: number;
	updatedAt: number;
}

/** MER defaults a tenant starts with before anyone themes it. */
export const DEFAULT_BRANDING = {
	primaryColor: "#6F4E37",
	accentColor: "#E4572E",
	timezone: "Asia/Ho_Chi_Minh",
	locale: "vi-VN",
} as const;

/** Same shape the platform TenantContext accepts for tenant ids/slugs. */
export const TENANT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isHexColor(value: unknown): value is string {
	return typeof value === "string" && HEX_COLOR_PATTERN.test(value.trim());
}

/** Expands #RGB to #RRGGBB and uppercases; input must satisfy isHexColor. */
export function normalizeHexColor(value: string): string {
	const hex = value.trim().slice(1).toUpperCase();
	if (hex.length === 3)
		return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
	return `#${hex}`;
}

/** A logo must be an absolute http(s) URL — never a relative path or data URI. */
export function isValidLogoUrl(value: unknown): value is string {
	if (typeof value !== "string" || value.trim().length === 0) return false;
	try {
		const url = new URL(value.trim());
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

const LOCALE_PATTERN = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;

export function isValidLocale(value: unknown): value is string {
	return typeof value === "string" && LOCALE_PATTERN.test(value.trim());
}

export function isValidTimezone(value: unknown): value is string {
	if (typeof value !== "string" || value.trim().length === 0) return false;
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: value.trim() });
		return true;
	} catch {
		return false;
	}
}
