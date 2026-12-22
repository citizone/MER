import { createHash } from "node:crypto";
import {
	Inject,
	Injectable,
	Logger,
	OnApplicationBootstrap,
} from "@nestjs/common";
import {
	InMemoryPlatformTenantStore,
	ManageProducts,
	MerPlatformService,
} from "@mer/backend-modules";

/**
 * MER Platform public-site bootstrap.
 *
 * The public website (mercms.shop) posts booking / contact /
 * estimate forms to the published site key "mercms" and reads
 * published articles/settings from it. That key must belong to the
 * organisation the super admin signs in to — never the reserved
 * demo org or another tenant — or customer submissions land in an
 * inbox the owner never opens while the form reports success
 * (2026-12-13 incident: submit succeeded, admin inbox empty).
 *
 * Owner resolution, in order:
 *   1. MER_PLATFORM_OWNER_ORG_ID / NEXT_PUBLIC_MER_ORG_ID — the org
 *      id baked into the admin bundle, passed through to the API.
 *   2. The first-run bootstrap org: deterministic id from
 *      BOOTSTRAP_ORG_SLUG / BOOTSTRAP_ORG_NAME (same derivation as
 *      FirstRunBootstrapService).
 *   3. The sole non-demo organisation, when there is exactly one.
 *
 * On API start this verifies the claim and repairs it:
 *   - key unclaimed → seed defaults + publish for the owner org
 *     (unless the owner deliberately unpublished it);
 *   - key claimed by a different org → transfer settings, items,
 *     media and the whole submissions inbox to the owner org;
 *   - key already with the owner → log the verified owner and the
 *     inbox size so operators can confirm from the API log.
 *
 * ensurePublicSite() is idempotent and is also called from main.ts
 * after snapshot hydration, so the claim is verified against
 * durable state regardless of Nest hook ordering.
 *
 * MER_PLATFORM_AUTOSEED=0/false/off disables.
 */

const SITE_KEY = "mercms";
const SITE_DOMAIN = "mercms.shop";

/** Same slug folding as FirstRunBootstrapService. */
function slugify(value: string): string {
	return value
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 64);
}

/** Same deterministic tenant id as FirstRunBootstrapService. */
function deterministicTenantId(slug: string): string {
	const hash = createHash("sha256")
		.update(`mer:first-run-bootstrap:${slug}`)
		.digest("hex");
	const variant = ((parseInt(hash.charAt(16), 16) & 0x3) | 0x8).toString(16);
	return [
		hash.slice(0, 8),
		hash.slice(8, 12),
		`5${hash.slice(13, 16)}`,
		`${variant}${hash.slice(17, 20)}`,
		hash.slice(20, 32),
	].join("-");
}

@Injectable()
export class MerPlatformBootstrapService implements OnApplicationBootstrap {
	private readonly logger = new Logger(MerPlatformBootstrapService.name);
	/** Catalog bootstrap/migration/reconcile runs in the background. */
	private catalogBootstrapInFlight: Promise<void> | null = null;

	constructor(
		@Inject(MerPlatformService)
		private readonly platform: MerPlatformService,
		@Inject(InMemoryPlatformTenantStore)
		private readonly tenants: InMemoryPlatformTenantStore,
		@Inject(ManageProducts)
		private readonly catalog: ManageProducts,
	) {}

	onApplicationBootstrap(): void {
		this.ensurePublicSite();
	}

	/** Verify/repair the public site claim. Safe to call repeatedly. */
	async ensurePublicSite(): Promise<void> {
		const raw = process.env.MER_PLATFORM_AUTOSEED?.trim().toLowerCase();
		if (["0", "false", "off", "no"].includes(raw ?? "")) return;
		try {
			await this.ensure();
		} catch (error) {
			this.logger.error(
				`[mer-platform] Public-site bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private resolveOwnerOrg(): { id: string; slug: string } | undefined {
		const demoSlug =
			process.env.MER_DEMO_ORG_SLUG?.trim().toLowerCase() || "mer-demo";
		const tenants = this.tenants.listTenants();
		const byId = (id: string) =>
			tenants.find(
				(tenant) =>
					tenant.id.toLowerCase() === id.toLowerCase() &&
					tenant.slug !== demoSlug,
			);
		const envOrgId =
			process.env.MER_PLATFORM_OWNER_ORG_ID?.trim() ||
			process.env.NEXT_PUBLIC_MER_ORG_ID?.trim() ||
			"";
		if (envOrgId) {
			const found = byId(envOrgId);
			if (found) return found;
			this.logger.warn(
				`[mer-platform] MER_PLATFORM_OWNER_ORG_ID/NEXT_PUBLIC_MER_ORG_ID ${envOrgId} is not a known non-demo organisation; falling back to bootstrap/sole-org resolution.`,
			);
		}
		const bootstrapSlug =
			slugify(process.env.BOOTSTRAP_ORG_SLUG ?? "") ||
			slugify(process.env.BOOTSTRAP_ORG_NAME ?? "");
		if (bootstrapSlug) {
			const found = byId(deterministicTenantId(bootstrapSlug));
			if (found) return found;
		}
		const real = tenants.filter((tenant) => tenant.slug !== demoSlug);
		if (real.length === 1) return real[0];
		if (real.length > 1) {
			this.logger.warn(
				"[mer-platform] Several organisations exist and no owner org is configured (MER_PLATFORM_OWNER_ORG_ID); claim the public site key from Admin → MER Platform instead of auto-seeding.",
			);
		}
		return undefined;
	}

	/**
	 * DEPLOY-FIX-2212: catalog taxonomy bootstrap + legacy migration +
	 * SEO-projection reconcile scan the whole catalog over Postgres.
	 * Awaiting them in ensurePublicSite() put them on the API listen
	 * path: on 22/12 the container sat unhealthy for minutes after the
	 * "verified" log with no listening line. The site claim/seed above
	 * stays synchronous (forms must land in the right inbox), but this
	 * idempotent repair work is background-only, coalesced, and logs
	 * start/finish/duration so a slow run is never silent again.
	 */
	private scheduleCatalogBootstrap(org: { id: string; slug: string }): void {
		if (this.catalogBootstrapInFlight) return;
		const startedAt = Date.now();
		this.logger.log(
			`[catalog] Owner catalog bootstrap/migration scheduled in background for org ${org.slug} (API listen is not blocked).`,
		);
		this.catalogBootstrapInFlight = new Promise<void>((resolve) => {
			setImmediate(() => {
				void this.ensureCatalog(org)
					.catch((error) => {
						this.logger.error(
							`[catalog] Background catalog bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
						);
					})
					.finally(() => {
						this.logger.log(
							`[catalog] Background catalog bootstrap finished for org ${org.slug} in ${Date.now() - startedAt}ms.`,
						);
						this.catalogBootstrapInFlight = null;
						resolve();
					});
			});
		});
	}

	/** Test/operator hook: resolves when background catalog work ends. */
	whenCatalogBootstrapDone(): Promise<void> {
		return this.catalogBootstrapInFlight ?? Promise.resolve();
	}

	private async ensureCatalog(org: { id: string; slug: string }): Promise<void> {
		// CATALOG-FIX-2012: owner catalog foundation on every start —
		// taxonomy tree (MER Tech six slugs + Market/Platform) and the
		// legacy tech-product CMS -> catalog migration. Idempotent,
		// taxonomy only: no fake products/prices for the owner org.
		try {
			const bootstrap = this.catalog.ensureCatalogBootstrap(org.id);
			const migration = (await this.platform.migrateTechProductsToCatalog(
				org.id,
				{ actorId: "mer-platform-bootstrap" },
			)) as {
				legacyCount?: number;
				created?: string[];
				updated?: string[];
				conflicts?: unknown[];
			};
			// Public-gate reconciliation: unpublish any product-seo
			// projection that does not pass the explicit-publish +
			// not-seed/demo gate (seeder-published demo rows, legacy
			// absent-means-published projections). Catalog/admin data
			// is untouched; only the public projection is withdrawn.
			const reconciled =
				await this.catalog.reconcileSeoProjections(org.id);
			this.logger.log(
				`[catalog] Owner org ${org.slug} taxonomy bootstrap: ${bootstrap.created} created, ${bootstrap.existing} existing; tech-product migration: ${migration.legacyCount ?? 0} legacy, ${migration.created?.length ?? 0} created, ${migration.updated?.length ?? 0} updated, ${migration.conflicts?.length ?? 0} conflicts; SEO projections reconciled over ${reconciled.scanned} products.`,
			);
		} catch (error) {
			this.logger.error(
				`[catalog] Owner catalog bootstrap/migration failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private async ensure(): Promise<void> {
		const org = this.resolveOwnerOrg();
		if (!org) {
			// Fail closed: if the reserved demo org holds the public
			// site key and no owner org can be resolved, unpublish it
			// rather than serving demo catalogue/content publicly.
			const demoSlug =
				process.env.MER_DEMO_ORG_SLUG?.trim().toLowerCase() || "mer-demo";
			const demo = this.tenants
				.listTenants()
				.find((tenant) => tenant.slug === demoSlug);
			const holder = this.platform.siteKeyOwner(SITE_KEY);
			if (demo && holder?.toLowerCase() === demo.id.toLowerCase()) {
				this.platform.unpublishSettings(demo.id, {
					actorId: "mer-platform-bootstrap",
				});
				this.logger.error(
					`[mer-platform] Public site "${SITE_KEY}" was claimed by the demo org and no owner org is configured; unpublished it instead of serving demo data. Set MER_PLATFORM_OWNER_ORG_ID and restart.`,
				);
			}
			return;
		}
		const owner = this.platform.siteKeyOwner(SITE_KEY);
		if (owner && owner.toLowerCase() !== org.id.toLowerCase()) {
			const moved = this.platform.transferSiteKey(SITE_KEY, org.id, {
				actorId: "mer-platform-bootstrap",
			});
			this.logger.warn(
				`[mer-platform] Public site "${SITE_KEY}" was claimed by org ${moved.from}; transferred to owner org ${org.slug} (${moved.submissions} submissions, ${moved.items} items moved). Customer submissions now land in the super admin inbox.`,
			);
		}
		const dashboard = this.platform.dashboard(org.id);
		if (dashboard.settingsPublished && dashboard.siteKey === SITE_KEY) {
			// Still run the idempotent seed: it creates any newly shipped
			// defaults and repairs legacy article covers in place, so a
			// plain deploy (no manual seed) refreshes the public site.
			// Admin-edited records are never overwritten.
			const seeded = this.platform.seedDefaults(org.id, {
				actorId: "mer-platform-bootstrap",
			});
			if (seeded.created > 0 || seeded.repaired > 0) {
				this.logger.log(
					`[mer-platform] Default content refreshed for org ${org.slug}: ${seeded.created} created, ${seeded.repaired} legacy covers repaired.`,
				);
			}
			this.logger.log(
				`[mer-platform] Public site "${SITE_KEY}" verified for org ${org.slug}: published v${dashboard.publishedVersion}, inbox ${dashboard.submissionCounts.total} submissions (${dashboard.submissionCounts.byStatus.new ?? 0} new).`,
			);
			this.scheduleCatalogBootstrap(org);
			return;
		}
		if (dashboard.publishedVersion > 0 && dashboard.siteKey === SITE_KEY) {
			// Deliberately unpublished by an admin: respect it, but say
			// loudly that website forms will fail until re-published.
			this.logger.warn(
				`[mer-platform] Public site "${SITE_KEY}" for org ${org.slug} is unpublished (v${dashboard.publishedVersion}); website forms cannot be received until it is re-published from Admin → MER Platform.`,
			);
			this.scheduleCatalogBootstrap(org);
			return;
		}
		if (dashboard.siteKey !== SITE_KEY) {
			this.platform.updateSettings(
				org.id,
				{ siteKey: SITE_KEY, domain: SITE_DOMAIN },
				{ actorId: "mer-platform-bootstrap" },
			);
		}
		const result = this.platform.seedDefaults(org.id, {
			actorId: "mer-platform-bootstrap",
		});
		this.logger.log(
			`[mer-platform] Public site "${SITE_KEY}" claimed for org ${org.slug}: seeded ${result.created} default items, published version ${result.publishedVersion}. Customer booking/contact/estimate submissions now land in the MER Platform customer inbox.`,
		);
		this.scheduleCatalogBootstrap(org);
	}
}
