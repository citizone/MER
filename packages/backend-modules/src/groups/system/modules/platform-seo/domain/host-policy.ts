import { normalizeDomain, type RobotsValue } from "./platform-seo";

/**
 * Domain-architecture host policy (PSEO-23, on top of ARCH-18..23).
 *
 * MER runs on TWO platform domains split by role into subdomains:
 * mercms.com is the primary international face (Peter, 2027-01-02)
 * and mercms.shop is kept alive, never abandoned. This module is
 * the single source of truth the SEO foundation enforces from:
 *
 *   mercms.com         storefront / main site   indexable, canonical
 *   www.mercms.com     301 redirect to apex     never indexed itself
 *   docs.mercms.com    public documentation     indexable, in sitemaps
 *   admin/api/dev.*    internal, BOTH domains   forced noindex, robots
 *                                               disallow-all, never in
 *                                               any sitemap
 *   mercms.shop        301 redirect to .com     never canonical
 *   www.mercms.shop    301 redirect to .com     never indexed itself
 *   docs.mercms.shop   documentation, canonical docs.mercms.com
 *
 * Any OTHER subdomain of either domain fails closed (noindex,
 * disallow, no sitemap) until it is given an explicit role here.
 * Hosts outside both domains are tenant custom domains.
 *
 * Org context (011 work 004): deliberately NOT threaded here.
 * Platform hosts are system architecture, not tenant property —
 * an org override of the canonical host would let one tenant
 * canonicalize platform pages (or un-noindex admin/api), so the
 * policy is pure host -> decision with no tenant input. Tenant
 * custom domains return undefined and their own per-org SEO
 * settings (platform-seo.service, tenantId-scoped) decide.
 *
 * Search Console: one Domain Property per domain (mercms.com +
 * mercms.shop) so neither is abandoned; per-host rules below are
 * what the code enforces regardless of the properties' state.
 */

export type HostRole =
	"storefront" | "docs" | "admin" | "api" | "redirect" | "tenant";

export interface HostIndexationPolicy {
	/** Host only, lowercase. */
	host: string;
	role: HostRole;
	/** Whether search engines may index pages served on this host. */
	indexable: boolean;
	/**
	 * Robots value forced on EVERY page of this host, overriding page
	 * templates and entity flags. Undefined = no override.
	 */
	forcedRobots?: RobotsValue;
	/** Whether URLs on this host may appear in any sitemap file. */
	sitemapEligible: boolean;
	/** Whether this host's robots.txt must disallow every path. */
	robotsDisallowAll: boolean;
	/** The host canonical URLs on this host must point at. */
	canonicalHost: string;
}

export const PLATFORM_DOMAIN = "mercms.shop";

/** Primary public/international domain (Peter, 2027-01-02): canonical
 * URLs, sitemaps and IndexNow live here; mercms.shop is kept alive
 * (301 apex, working subdomains), never abandoned. */
export const PRIMARY_DOMAIN = "mercms.com";

/** The one canonical host of the platform (www + .shop apex redirect here). */
export const CANONICAL_HOST = PRIMARY_DOMAIN;

const NOINDEX_NOFOLLOW: RobotsValue = "noindex,nofollow";

function policy(
	host: string,
	role: HostRole,
	canonicalHost: string,
): HostIndexationPolicy {
	const indexable = role === "storefront" || role === "docs";
	const internal = role === "admin" || role === "api";
	return {
		host,
		role,
		indexable,
		...(indexable ? {} : { forcedRobots: NOINDEX_NOFOLLOW }),
		sitemapEligible: indexable,
		robotsDisallowAll: internal,
		canonicalHost,
	};
}

export const PLATFORM_HOST_POLICIES: readonly HostIndexationPolicy[] = [
	// Primary domain — the canonical public face.
	policy(PRIMARY_DOMAIN, "storefront", CANONICAL_HOST),
	policy(`www.${PRIMARY_DOMAIN}`, "redirect", CANONICAL_HOST),
	policy(`docs.${PRIMARY_DOMAIN}`, "docs", `docs.${PRIMARY_DOMAIN}`),
	policy(`admin.${PRIMARY_DOMAIN}`, "admin", `admin.${PRIMARY_DOMAIN}`),
	policy(`api.${PRIMARY_DOMAIN}`, "api", `api.${PRIMARY_DOMAIN}`),
	policy(`dev.${PRIMARY_DOMAIN}`, "admin", `dev.${PRIMARY_DOMAIN}`),
	// Legacy domain — kept alive, never canonical for public pages:
	// apex/www 301 to mercms.com, docs canonicalizes to docs.mercms.com,
	// admin/api/dev keep working identically (no redirect breaking
	// sessions or integrations), all internal hosts forced noindex.
	policy(PLATFORM_DOMAIN, "redirect", CANONICAL_HOST),
	policy(`www.${PLATFORM_DOMAIN}`, "redirect", CANONICAL_HOST),
	policy(`docs.${PLATFORM_DOMAIN}`, "docs", `docs.${PRIMARY_DOMAIN}`),
	policy(`admin.${PLATFORM_DOMAIN}`, "admin", `admin.${PLATFORM_DOMAIN}`),
	policy(`api.${PLATFORM_DOMAIN}`, "api", `api.${PLATFORM_DOMAIN}`),
	policy(`dev.${PLATFORM_DOMAIN}`, "admin", `dev.${PLATFORM_DOMAIN}`),
];

const POLICY_BY_HOST = new Map(
	PLATFORM_HOST_POLICIES.map((policy) => [policy.host, policy]),
);

/**
 * The indexation policy for one host, or undefined when the host is
 * not part of the platform domain architecture (a tenant custom
 * domain — its own settings decide). Unlisted mercms.shop subdomains
 * get the fail-closed policy, never an indexable default.
 */
export function platformHostPolicy(
	host: string,
): HostIndexationPolicy | undefined {
	const normalized = normalizeDomain(host);
	const exact = POLICY_BY_HOST.get(normalized);
	if (exact) return exact;
	if (
		normalized.endsWith(`.${PLATFORM_DOMAIN}`) ||
		normalized.endsWith(`.${PRIMARY_DOMAIN}`)
	) {
		return {
			host: normalized,
			role: "redirect",
			indexable: false,
			forcedRobots: NOINDEX_NOFOLLOW,
			sitemapEligible: false,
			robotsDisallowAll: true,
			canonicalHost: CANONICAL_HOST,
		};
	}
	return undefined;
}

/** True when the host belongs to the mercms.shop architecture. */
export function isPlatformHost(host: string): boolean {
	const normalized = normalizeDomain(host);
	return (
		normalized === PLATFORM_DOMAIN ||
		normalized.endsWith(`.${PLATFORM_DOMAIN}`) ||
		normalized === PRIMARY_DOMAIN ||
		normalized.endsWith(`.${PRIMARY_DOMAIN}`)
	);
}

/**
 * The host canonical URLs must point at for a page served on `host`:
 * www (and unlisted platform subdomains) canonicalize to the apex;
 * every other host canonicalizes to itself.
 */
export function canonicalHostFor(host: string): string {
	const policy = platformHostPolicy(host);
	return policy ? policy.canonicalHost : normalizeDomain(host);
}

/** Robots value the domain architecture forces on this host, if any. */
export function forcedRobotsForHost(host: string): RobotsValue | undefined {
	return platformHostPolicy(host)?.forcedRobots;
}

/** Whether sitemap files may be generated for (or contain) this host. */
export function isSitemapEligibleHost(host: string): boolean {
	const policy = platformHostPolicy(host);
	return policy ? policy.sitemapEligible : true;
}

/** Whether this host's robots.txt must disallow every path. */
export function isRobotsDisallowAllHost(host: string): boolean {
	const policy = platformHostPolicy(host);
	return policy ? policy.robotsDisallowAll : false;
}

/**
 * The effective policy for any host: the platform policy for
 * mercms.shop hosts, a permissive "tenant" policy for custom domains
 * (their indexation is governed by tenant settings, not this table).
 */
export function effectiveHostPolicy(host: string): HostIndexationPolicy {
	const platform = platformHostPolicy(host);
	if (platform) return platform;
	const normalized = normalizeDomain(host);
	return {
		host: normalized,
		role: "tenant",
		indexable: true,
		sitemapEligible: true,
		robotsDisallowAll: false,
		canonicalHost: normalized,
	};
}
