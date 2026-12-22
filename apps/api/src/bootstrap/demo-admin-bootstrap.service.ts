import { createHash, randomBytes } from "node:crypto";
import {
	Inject,
	Injectable,
	Logger,
	OnApplicationBootstrap,
} from "@nestjs/common";
import { ModuleRef } from "@nestjs/core";
import { DATABASE } from "@mer/backend-platform";
import {
	InMemoryPlatformTenantStore,
	ManageProducts,
	PLATFORM_PERMISSIONS,
	PlatformAdminService,
	PosSalesService,
	UserAccountsService,
} from "@mer/backend-modules";

/**
 * Public read-only admin demo (mercms.shop/demo-admin).
 *
 * On every API start this ensures:
 *   1. the reserved demo organisation (slug `mer-demo`, deterministic
 *      id — the same org the demo seeder fills with seeded data), and
 *   2. the demo account inside it, re-asserted to the exact
 *      read-only state (sole `demo` role, active, MFA off, no
 *      lockout) via ensurePublicDemoAccount.
 *
 * Entry is one-touch and credential-free: the site mints a
 * single-use 90-second ticket (auth/demo-ticket) and the admin
 * exchanges it for a read-only session (auth/demo-session). The
 * account password is therefore NOT published anywhere — by default
 * a fresh random one is generated on every API start and dropped,
 * so nobody can sign in as the demo account with a password at
 * all. Safety additionally rests on:
 *   - the account lives in its own tenant with only seeded demo data
 *     (never a real customer's organisation);
 *   - the demo role holds only `.read` permissions, and the API
 *     session guard refuses every non-GET request from a demo
 *     session (or any session in the demo tenant) at the backend;
 *   - the provisioned demo owner keeps a generated, unknown password;
 *   - per-IP rate limiting (dedicated demo-auth scope, default
 *     20/min/IP) and the login lockout exemption (so a stranger
 *     cannot lock the demo for everyone) are handled in
 *     http-hardening / user-accounts.
 *
 * Environment:
 *   MER_DEMO_ADMIN_ENABLED   default on; "0"/"false"/"off" disables
 *                            (existing demo data/account are left as
 *                            they are, just no longer re-asserted;
 *                            auto-login then answers 404)
 *   MER_DEMO_ADMIN_EMAIL     default demo@mercms.shop
 *   MER_DEMO_ADMIN_PASSWORD  optional operator-set password; unset
 *                            (recommended) = random per start, unknown
 *   MER_DEMO_ORG_SLUG        default mer-demo
 *   MER_DEMO_ORG_NAME        default "MER Demo"
 *   MER_DEMO_TENANT_ID       guard-side override, see session.guard
 *   API_DEMO_RATE_LIMIT_MAX  demo auto-login requests/min/IP (20)
 *   MER_DEMO_AUTOSEED        default on; "0"/"false"/"off" disables
 *                            the background demo-data seed below
 *   MER_DEMO_AUTOSEED_PROFILE small (default) | large
 *
 * Changing the email/org here must be mirrored in the frontends
 * (NEXT_PUBLIC_MER_DEMO_EMAIL / _ORG_ID) or one-touch entry will
 * target the wrong organisation.
 *
 * Demo DATA: after ensuring the org/account, if the demo org has
 * no orders — or its newest order is over 7 days old, so the
 * dashboard's 7/30/90-day windows would show zeros — the rich
 * demo seeder is kicked off in the BACKGROUND (never blocking API
 * start or demo login) into this same demo org. The seeder is
 * idempotent (natural-key existence checks) and re-dates seeded
 * orders across the trailing 90 days on every run, so a refresh
 * run creates nothing twice. Operators can still seed explicitly
 * any time: `bash manage.sh seed-demo` (large profile). See
 * docs/runbooks/public-demo-admin.md.
 */

export const DEMO_ADMIN_DEFAULT_EMAIL = "demo@mercms.shop";
export const DEMO_ORG_DEFAULT_SLUG = "mer-demo";
export const DEMO_ORG_DEFAULT_NAME = "MER Demo";
/** Same idempotency key the demo seeder provisions with. */
export const DEMO_SEED_REQUEST_KEY = "mer-demo-seed-v1";

export interface DemoAdminConfig {
	enabled: boolean;
	email: string;
	password: string;
	orgSlug: string;
	orgName: string;
}

/**
 * Fresh unknown demo password. Must pass the account password
 * policy for the demo email: in particular it must NOT contain the
 * email local part ("demo") — an earlier "Demo-..." prefix failed
 * that rule on every start, so the bootstrap could never ensure
 * the account and one-touch entry would have found no demo tenant.
 */
function generateDemoPassword(email: string): string {
	const localPart = email.split("@")[0]?.toLowerCase() ?? "";
	for (;;) {
		const candidate = `Mer-${randomBytes(18).toString("base64url")}!9a`;
		if (!localPart || !candidate.toLowerCase().includes(localPart)) {
			return candidate;
		}
	}
}

export function resolveDemoAdminConfig(
	env: NodeJS.ProcessEnv = process.env,
): DemoAdminConfig {
	const enabledRaw = env.MER_DEMO_ADMIN_ENABLED?.trim().toLowerCase();
	const email =
		env.MER_DEMO_ADMIN_EMAIL?.trim().toLowerCase() ||
		DEMO_ADMIN_DEFAULT_EMAIL;
	return {
		enabled: !["0", "false", "off", "no"].includes(enabledRaw ?? ""),
		email,
		// No published demo password: unset means a fresh random one
		// per resolve, generated here and dropped by the caller after
		// ensure — password sign-in as the demo account is impossible.
		password: env.MER_DEMO_ADMIN_PASSWORD || generateDemoPassword(email),
		orgSlug:
			env.MER_DEMO_ORG_SLUG?.trim().toLowerCase() || DEMO_ORG_DEFAULT_SLUG,
		orgName: env.MER_DEMO_ORG_NAME?.trim() || DEMO_ORG_DEFAULT_NAME,
	};
}

/**
 * Stable name-based UUID for the demo org — identical scheme to
 * deterministicSeedOrgId in the seeder, so bootstrap-first and
 * seed-first orderings converge on the same organisation id (which
 * is also the admin frontend's default NEXT_PUBLIC_MER_DEMO_ORG_ID).
 */
export function deterministicDemoOrgId(slug: string): string {
	const hash = createHash("sha256")
		.update(`mer:demo-seed:${slug}`)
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
export class DemoAdminBootstrapService implements OnApplicationBootstrap {
	private readonly logger = new Logger(DemoAdminBootstrapService.name);
	/** In-process guard so overlapping bootstraps never seed twice. */
	private static autoSeedRunning = false;

	constructor(
		@Inject(PlatformAdminService)
		private readonly platform: PlatformAdminService,
		@Inject(UserAccountsService)
		private readonly accounts: UserAccountsService,
		@Inject(InMemoryPlatformTenantStore)
		private readonly tenants: InMemoryPlatformTenantStore,
		@Inject(PosSalesService)
		private readonly pos: PosSalesService,
		@Inject(ManageProducts)
		private readonly catalog: ManageProducts,
		@Inject(ModuleRef)
		private readonly moduleRef: ModuleRef,
	) {}

	async onApplicationBootstrap(): Promise<void> {
		const config = resolveDemoAdminConfig();
		if (!config.enabled) {
			this.logger.log(
				"[demo] Public demo admin disabled (MER_DEMO_ADMIN_ENABLED).",
			);
			return;
		}
		try {
			await this.ensureDemo(config);
		} catch (error) {
			// A demo failure must never take the real API down.
			this.logger.error(
				`[demo] Public demo admin bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private async ensureDemo(config: DemoAdminConfig): Promise<void> {
		let tenant = this.tenants.findTenantBySlug(config.orgSlug);
		if (!tenant) {
			const provisioned = this.platform.provisionTenant(
				{
					actorId: "demo-bootstrap",
					permissions: [
						PLATFORM_PERMISSIONS.tenantsManage,
						PLATFORM_PERMISSIONS.tenantsRead,
					],
				},
				{
					name: config.orgName,
					slug: config.orgSlug,
					tenantId: deterministicDemoOrgId(config.orgSlug),
					// Owner password is generated inside provisioning and
					// dropped: nobody can sign in as the demo owner.
					ownerEmail: "demo-owner@mercms.shop",
					ownerName: "MER Demo Owner",
					packageTier: "enterprise",
					requestKey: DEMO_SEED_REQUEST_KEY,
				},
			);
			tenant = provisioned.tenant;
		}
		const result = this.accounts.ensurePublicDemoAccount(tenant.id, {
			email: config.email,
			displayName: "Khách xem demo (chỉ xem)",
			password: config.password,
		});
		if (result.changed) {
			// State moved (created / reset / role or password rotated):
			// kill live demo sessions so frozen permission sets from
			// before the reset cannot linger.
			await this.accounts
				.closeAllSessions(tenant.id, result.account.id)
				.catch(() => undefined);
		}
		this.logger.log(
			`[demo] Public read-only demo ready: org ${tenant.id} (slug: ${tenant.slug}), account ${config.email}${result.created ? " (created)" : result.changed ? " (reset)" : ""}.`,
		);
		// CATALOG-FIX-2012: demo admin must see the taxonomy tree next
		// to the seeded demo products (same bootstrap as the owner org).
		try {
			const bootstrap = this.catalog.ensureCatalogBootstrap(tenant.id);
			this.logger.log(
				`[demo] Catalog taxonomy bootstrap for demo org: ${bootstrap.created} created, ${bootstrap.existing} existing; SEO projection reconcile scheduled in background.`,
			);
			// DEPLOY-FIX-2212: reconcile scans every demo product over
			// Postgres; Nest awaits onApplicationBootstrap before listen,
			// so awaiting it here can keep the API unhealthy for minutes.
			// It is idempotent repair work — background only, logged.
			setImmediate(() => {
				const startedAt = Date.now();
				void this.catalog
					.reconcileSeoProjections(tenant.id)
					.then((reconciled) => {
						this.logger.log(
							`[demo] SEO projections reconciled over ${reconciled.scanned} products in ${Date.now() - startedAt}ms.`,
						);
					})
					.catch((error) => {
						this.logger.warn(
							`[demo] SEO projection reconcile failed: ${error instanceof Error ? error.message : String(error)}`,
						);
					});
			});
		} catch (error) {
			this.logger.warn(
				`[demo] Catalog taxonomy bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
		this.maybeAutoSeedDemoData(config, tenant.id);
	}

	/**
	 * Empty or stale demo org => seed/refresh demo data in the
	 * background. Fire-and-forget: API start and one-touch demo
	 * login never wait for seeding; the dashboard fills in as the
	 * idempotent seeder progresses. Cross-replica safety rests on
	 * the seeder's natural-key idempotency.
	 */
	private maybeAutoSeedDemoData(
		config: DemoAdminConfig,
		orgId: string,
	): void {
		const autoSeedRaw = process.env.MER_DEMO_AUTOSEED?.trim().toLowerCase();
		if (["0", "false", "off", "no"].includes(autoSeedRaw ?? "")) return;
		if (DemoAdminBootstrapService.autoSeedRunning) return;
		let reason: string | undefined;
		try {
			const orders = this.pos.listOrders(orgId, {}, { page: 1, pageSize: 1 });
			const newest = orders.items[0]?.createdAt ?? 0;
			if (orders.total === 0) reason = "demo org has no orders yet";
			else if (Date.now() - newest > 7 * 24 * 60 * 60 * 1000)
				reason = "newest demo order is over 7 days old (dashboard would show zeros)";
		} catch (error) {
			this.logger.warn(
				`[demo] Could not inspect demo orders for auto-seed: ${error instanceof Error ? error.message : String(error)}`,
			);
			return;
		}
		if (!reason) return;
		DemoAdminBootstrapService.autoSeedRunning = true;
		const profile =
			process.env.MER_DEMO_AUTOSEED_PROFILE?.trim().toLowerCase() === "large"
				? "large"
				: "small";
		this.logger.log(
			`[demo] Auto-seeding demo data in background (${reason}, profile=${profile}, org slug=${config.orgSlug})…`,
		);
		void (async () => {
			try {
				// Dynamic import: seed-demo-data imports AppModule for
				// its CLI main, so a static import here would cycle.
				const seed = await import("../seed/seed-demo-data.js");
				const services = await seed.buildSeedServices(
					(token: new (...args: never[]) => unknown) =>
					this.moduleRef.get(token, { strict: false }),
				);
				const summary = await seed.seedDemoData(
					services,
					await seed.loadSeedData(),
					{
						orgSlug: config.orgSlug,
						orgName: config.orgName,
						profile,
						log: (line: string) => this.logger.log(line),
						// Try mode: a manual seed-demo (or another
						// replica) already seeding this org wins;
						// auto-seed skips quietly, no ERROR.
						lockDatabase: this.moduleRef.get(DATABASE, {
							strict: false,
						}) as never,
						lockMode: "try",
					},
				);
				if (summary.lockSkipped) {
					this.logger.log(
						"[demo] Auto-seed skipped: another seed is already running for the demo org.",
					);
				} else {
					this.logger.log(
						`[demo] Auto-seed complete for org ${summary.orgId} in ${summary.runtimeMs}ms; created=${JSON.stringify(summary.created)}`,
					);
				}
			} catch (error) {
				this.logger.error(
					`[demo] Auto-seed failed (demo login still works; run "bash manage.sh seed-demo"): ${error instanceof Error ? error.message : String(error)}`,
				);
			} finally {
				DemoAdminBootstrapService.autoSeedRunning = false;
			}
		})();
	}
}
