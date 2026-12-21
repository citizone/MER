import type { Site } from "../domain/site-builder";

/**
 * Storage contract for site-builder (SITE-01/07). Sites are keyed by
 * tenant for isolation, with a platform-wide domain index because a
 * hostname can belong to exactly one site across all tenants. The
 * in-memory store is registered through registerPersistentStore so
 * sites survive API restarts.
 */
export interface SiteBuilderStore {
	insert(site: Site): void;
	update(site: Site): void;
	getById(tenantId: string, siteId: string): Site | undefined;
	listByTenant(tenantId: string): Site[];
	/** Platform-wide lookup by normalized domain (SITE-07). */
	findByDomain(domain: string): Site | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory SiteBuilderStore with tenant isolation + domain index. */
export class InMemorySiteBuilderStore implements SiteBuilderStore {
	private readonly byTenant = new Map<string, Map<string, Site>>();
	private readonly domainIndex = new Map<string, string>(); // domain -> siteId
	private readonly byId = new Map<string, Site>();

	insert(site: Site): void {
		const key = tenantKey(site.tenantId);
		const sites = this.byTenant.get(key) ?? new Map<string, Site>();
		sites.set(site.id, site);
		this.byTenant.set(key, sites);
		this.byId.set(site.id, site);
		for (const domain of site.domains) {
			this.domainIndex.set(domain, site.id);
		}
	}

	update(site: Site): void {
		const previous = this.byId.get(site.id);
		if (previous) {
			for (const domain of previous.domains) {
				if (!site.domains.includes(domain)) {
					this.domainIndex.delete(domain);
				}
			}
		}
		this.insert(site);
	}

	getById(tenantId: string, siteId: string): Site | undefined {
		return this.byTenant.get(tenantKey(tenantId))?.get(siteId);
	}

	listByTenant(tenantId: string): Site[] {
		return [...(this.byTenant.get(tenantKey(tenantId))?.values() ?? [])];
	}

	findByDomain(domain: string): Site | undefined {
		const siteId = this.domainIndex.get(domain.trim().toLowerCase());
		return siteId ? this.byId.get(siteId) : undefined;
	}
}
