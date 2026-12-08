import { normalizeDomain, type RobotsValue } from "./platform-seo";

/**
 * Domain-architecture host policy (PSEO-23, on top of ARCH-18..23).
 *
 * MER runs on ONE platform domain, mercms.shop, split by role into
 * subdomains (William's decision, 2026-12-08). This module is the
 * single source of truth the SEO foundation enforces from:
 *
 *   mercms.shop        storefront / main site   indexable, in sitemaps
 *   www.mercms.shop    301 redirect to apex     never indexed itself
 *   docs.mercms.shop   public documentation     indexable, in sitemaps
 *   admin.mercms.shop  admin console            forced noindex, robots
 *                                               disallow-all, never in
 *                                               any sitemap
 *   api.mercms.shop    REST API                 forced noindex, robots
 *                                               disallow-all, never in
 *                                               any sitemap
 *
 * Any OTHER subdomain of mercms.shop fails closed (noindex, disallow,
 * no sitemap) until it is given an explicit role here — a new public
 * surface must opt IN to indexing, never inherit it by accident.
 * Hosts outside mercms.shop are tenant custom domains: this policy
 * does not apply and their indexation follows the tenant's own SEO
 * settings (the "tenant" role).
 *
 * Search Console coverage for the whole architecture is ONE Domain
 * Property for mercms.shop (created operator-side in the pilot —
 * PSEO-NC05); the per-host rules below are what the code enforces
 * regardless of the property's state.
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

/** The one canonical host of the platform (www redirects here). */
export const CANONICAL_HOST = PLATFORM_DOMAIN;

const NOINDEX_NOFOLLOW: RobotsValue = "noindex,nofollow";

export const PLATFORM_HOST_POLICIES: readonly HostIndexationPolicy[] = [
	{
		host: "mercms.shop",
		role: "storefront",
		indexable: true,
		sitemapEligible: true,
		robotsDisallowAll: false,
		canonicalHost: CANONICAL_HOST,
	},
	{
		host: "www.mercms.shop",
		role: "redirect",
		indexable: false,
		forcedRobots: NOINDEX_NOFOLLOW,
		sitemapEligible: false,
		robotsDisallowAll: false,
		canonicalHost: CANONICAL_HOST,
	},
	{
		host: "docs.mercms.shop",
		role: "docs",
		indexable: true,
		sitemapEligible: true,
		robotsDisallowAll: false,
		canonicalHost: "docs.mercms.shop",
	},
	{
		host: "admin.mercms.shop",
		role: "admin",
		indexable: false,
		forcedRobots: NOINDEX_NOFOLLOW,
		sitemapEligible: false,
		robotsDisallowAll: true,
		canonicalHost: "admin.mercms.shop",
	},
	{
		host: "api.mercms.shop",
		role: "api",
		indexable: false,
		forcedRobots: NOINDEX_NOFOLLOW,
		sitemapEligible: false,
		robotsDisallowAll: true,
		canonicalHost: "api.mercms.shop",
	},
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
	if (normalized.endsWith(`.${PLATFORM_DOMAIN}`)) {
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
		normalized.endsWith(`.${PLATFORM_DOMAIN}`)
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
