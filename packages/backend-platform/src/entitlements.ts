/**
 * Shared package-entitlement registry (Platform P0).
 *
 * The platform-core module owns the entitlement records (package tier
 * per tenant + per-module overrides) and registers a checker here at
 * composition time; the API session guard consults it according to
 * MER_ENTITLEMENT_ENFORCEMENT, so a module outside the tenant's
 * package answers 403 before any handler runs.
 *
 * Safe opt-in migration path (CONT-BE-2112):
 *   (unset / "off")  no gating — legacy behaviour, existing tenants
 *                    keep every module they can reach today.
 *   "report"         dry-run: the guard evaluates the decision and
 *                    stamps it on the response headers
 *                    (x-mer-entitlement-*) but never refuses, so ops
 *                    can assign tiers / overrides and watch which
 *                    tenants WOULD be refused before flipping on.
 *   "on"             enforce: a module outside the package (or an
 *                    org-scoped base segment no module claims) is
 *                    refused 403 before the handler.
 * Enforcement stays opt-in by environment because turning it on
 * changes what existing tenants can reach. With no checker registered
 * (unit tests, worker), every module is allowed in report mode; in
 * "on" mode the guard fails closed on unknown bases only (a known
 * module with no checker is a composition bug the checker owner must
 * fix, not a tenant fault — see session.guard).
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

export type EntitlementEnforcementMode = "off" | "report" | "on";

/** Enforcement mode, read per request so ops can flip without code. */
export function entitlementEnforcementMode(
	env: NodeJS.ProcessEnv = process.env,
): EntitlementEnforcementMode {
	const value = env.MER_ENTITLEMENT_ENFORCEMENT?.trim().toLowerCase();
	if (value === "on") return "on";
	if (value === "report" || value === "dry-run") return "report";
	return "off";
}

/** True only in enforcing mode (report mode never refuses). */
export function entitlementEnforcementEnabled(
	env: NodeJS.ProcessEnv = process.env,
): boolean {
	return entitlementEnforcementMode(env) === "on";
}

/**
 * Module slug for an org-scoped API path: /api/v1/orgs/:orgId/<base>/…
 * Most modules mount under their own slug, but 37 bases differ (the
 * catalog mounts at /products, audit at /audit-logs, …). Before
 * CONT-BE-2112 only `products` was aliased, so every other aliased
 * module resolved to "unknown-module" and enforcement silently let
 * it through — a tenant on starter could reach automation-api,
 * fnb-kitchen, pos-sales etc. even with enforcement on. This table
 * is the complete base -> module map; a contract test derives every
 * org-scoped base from the route registry and asserts each one maps
 * to a real catalog module, so a new aliased controller fails the
 * test instead of reopening the bypass.
 */
export const PATH_MODULE_ALIASES: Readonly<Record<string, string>> = {
	ai: "ai-copilot",
	assets: "assets-maintenance",
	"audit-logs": "audit-activity",
	automation: "automation-api",
	b2b: "b2b-sales",
	bi: "bi-budgeting",
	branding: "platform-admin",
	companies: "multi-company",
	customers: "customer-crm",
	delivery: "delivery-cod",
	documents: "documents-approvals",
	executive: "executive-workspace",
	finance: "finance-receivables",
	fnb: "fnb-kitchen",
	hrm: "hrm-payroll",
	integrations: "integrations-invoicing",
	inventory: "catalog-inventory",
	logistics: "logistics-fulfilment",
	manufacturing: "manufacturing-quality",
	marketing: "marketing-automation",
	okr: "strategy-okr",
	onboarding: "user-accounts",
	operations: "architecture-operations",
	pim: "product-pim",
	pos: "pos-sales",
	products: "catalog",
	projects: "projects-tasks",
	release: "release-progress",
	reporting: "reporting-alerts",
	"self-service": "customer-self-service",
	seo: "platform-seo",
	services: "services-booking",
	social: "social-live-commerce",
	support: "support-warranty",
	"support-sessions": "platform-admin",
	traces: "architecture-operations",
	warehouse: "advanced-warehouse",
};

export function moduleSlugFromApiPath(path: string): string | null {
	const match = /^\/api\/v1\/orgs\/[^/]+\/([a-z0-9-]+)(?:\/|$)/.exec(
		path.split("?")[0] ?? "",
	);
	if (!match) return null;
	return PATH_MODULE_ALIASES[match[1]!] ?? match[1]!;
}
