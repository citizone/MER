/**
 * Shared package-entitlement registry (Platform P0).
 *
 * The platform-core module owns the entitlement records (package tier
 * per tenant + per-module overrides) and registers a checker here at
 * composition time; the API session guard consults it when
 * MER_ENTITLEMENT_ENFORCEMENT=on, so a module outside the tenant's
 * package answers 403 MODULE_NOT_ENTITLED before any handler runs.
 * Enforcement is opt-in by environment because turning it on changes
 * what existing tenants can reach — the operator flips it after
 * assigning tiers. With no checker registered (unit tests, worker),
 * every module is allowed: entitlement state lives in platform-core,
 * never duplicated here.
 */

export interface EntitlementDecision {
	allowed: boolean;
	/** Machine-readable reason: core | package | override | not-in-package | dependency-missing | unknown-module | disabled-by-override */
	reason: string;
	module: string;
	packageTier?: string;
}

export type EntitlementChecker = (
	tenantId: string,
	moduleSlug: string,
) => EntitlementDecision;

let checker: EntitlementChecker | null = null;

export function registerEntitlementChecker(
	next: EntitlementChecker | null,
): void {
	checker = next;
}

export function checkModuleEntitlement(
	tenantId: string,
	moduleSlug: string,
): EntitlementDecision {
	if (!checker)
		return { allowed: true, reason: "no-checker", module: moduleSlug };
	return checker(tenantId, moduleSlug);
}

/** Enforcement switch, read per request so ops can flip without code. */
export function entitlementEnforcementEnabled(
	env: NodeJS.ProcessEnv = process.env,
): boolean {
	return env.MER_ENTITLEMENT_ENFORCEMENT?.trim().toLowerCase() === "on";
}

/**
 * Module slug for an org-scoped API path: /api/v1/orgs/:orgId/<module>/…
 * The first segment after the org id is the module base in this
 * codebase (catalog is the one exception: /products). Returns null for
 * non-org paths (platform/public/health), which entitlements never gate.
 */
const PATH_MODULE_ALIASES: Record<string, string> = {
	products: "catalog",
};

export function moduleSlugFromApiPath(path: string): string | null {
	const match = /^\/api\/v1\/orgs\/[^/]+\/([a-z0-9-]+)(?:\/|$)/.exec(
		path.split("?")[0] ?? "",
	);
	if (!match) return null;
	return PATH_MODULE_ALIASES[match[1]!] ?? match[1]!;
}
