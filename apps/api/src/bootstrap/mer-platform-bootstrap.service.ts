import {
	Inject,
	Injectable,
	Logger,
	OnApplicationBootstrap,
} from "@nestjs/common";
import {
	InMemoryPlatformTenantStore,
	MerPlatformService,
} from "@mer/backend-modules";

/**
 * MER Platform public-site bootstrap.
 *
 * The public website (mercms.shop) posts booking / contact /
 * estimate forms to the published site key "mercms" and reads
 * published articles/settings from it. That key must belong to the
 * deployment's real organisation — never the reserved demo org —
 * or customer submissions would 404 (unpublished key) or land in
 * the demo inbox.
 *
 * On API start, when exactly one non-demo organisation exists and
 * its MER Platform settings have never been published
 * (publishedVersion 0) with no items/submissions yet, this seeds
 * the shipped defaults and publishes them, claiming "mercms" for
 * the real org so the inbox works immediately after deploy with
 * no manual admin step. It never re-publishes after an admin
 * unpublishes (publishedVersion > 0), never touches an org that
 * already has content, and skips when several real orgs exist
 * (ambiguous owner — claim the key from admin instead).
 *
 * MER_PLATFORM_AUTOSEED=0/false/off disables.
 */
@Injectable()
export class MerPlatformBootstrapService implements OnApplicationBootstrap {
	private readonly logger = new Logger(MerPlatformBootstrapService.name);

	constructor(
		@Inject(MerPlatformService)
		private readonly platform: MerPlatformService,
		@Inject(InMemoryPlatformTenantStore)
		private readonly tenants: InMemoryPlatformTenantStore,
	) {}

	onApplicationBootstrap(): void {
		const raw = process.env.MER_PLATFORM_AUTOSEED?.trim().toLowerCase();
		if (["0", "false", "off", "no"].includes(raw ?? "")) return;
		try {
			this.ensure();
		} catch (error) {
			this.logger.error(
				`[mer-platform] Public-site bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private ensure(): void {
		const demoSlug =
			process.env.MER_DEMO_ORG_SLUG?.trim().toLowerCase() || "mer-demo";
		const real = this.tenants
			.listTenants()
			.filter((tenant) => tenant.slug !== demoSlug);
		if (real.length !== 1) {
			if (real.length > 1) {
				this.logger.log(
					"[mer-platform] Several organisations exist; claim the public site key from Admin → MER Platform instead of auto-seeding.",
				);
			}
			return;
		}
		const org = real[0]!;
		const dashboard = this.platform.dashboard(org.id);
		const itemTotal = Object.values(dashboard.itemCounts).reduce(
			(sum, count) => sum + count,
			0,
		);
		if (
			dashboard.settingsPublished ||
			dashboard.publishedVersion > 0 ||
			itemTotal > 0 ||
			dashboard.submissionCounts.total > 0
		) {
			return;
		}
		// A demo seed run against the real org may have parked the
		// draft under an org-scoped demo key; reclaim the public key.
		if (dashboard.siteKey !== "mercms") {
			this.platform.updateSettings(
				org.id,
				{ siteKey: "mercms", domain: "mercms.shop" },
				{ actorId: "mer-platform-bootstrap" },
			);
		}
		const result = this.platform.seedDefaults(org.id, {
			actorId: "mer-platform-bootstrap",
		});
		this.logger.log(
			`[mer-platform] Public site "mercms" claimed for org ${org.slug}: seeded ${result.created} default items, published version ${result.publishedVersion}. Customer booking/contact/estimate submissions now land in the MER Platform customer inbox.`,
		);
	}
}
