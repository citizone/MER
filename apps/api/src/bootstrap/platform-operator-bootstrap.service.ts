import {
	Inject,
	Injectable,
	Logger,
	OnApplicationBootstrap,
} from "@nestjs/common";
import { UserAccountsService } from "@mer/backend-modules";

/**
 * Platform operator bootstrap: the sign-in path for the platform
 * surfaces (Dev Console, platform-admin console), which only accept
 * a session in the reserved `platform` tenant scope carrying
 * platform.tenants.read / platform.tenants.manage.
 *
 * On every API start, when — and only when — the operator supplies
 * PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD, the platform
 * operator account is ensured (created, or re-asserted to the exact
 * operator state) through user-accounts. Sign in with it at
 * /login?org=platform on the admin origin.
 *
 * Why separate PLATFORM_ADMIN_* variables instead of reusing
 * BOOTSTRAP_ADMIN_*: the first-run bootstrap account is a tenant
 * owner, created once while the registry is empty and removable
 * afterwards. The platform operator is a cross-tenant credential
 * that must be re-asserted on every start (drift repair, password
 * rotation, lockout recovery) and must never silently become the
 * tenant owner's credential — separate variables keep the two
 * duties, and their blast radii, apart.
 *
 * Safety: both variables absent = no-op (no operator account is
 * created and the platform surfaces stay unreachable); only one set
 * = error log and no-op. The password is never logged — output is
 * the account email and whether anything changed. Keep the
 * variables set: removing them stops the re-assert, and changing
 * the password rotates the credential on the next API start.
 * PLATFORM_ADMIN_NAME optionally sets the display name.
 */
@Injectable()
export class PlatformOperatorBootstrapService
	implements OnApplicationBootstrap
{
	private readonly logger = new Logger(
		PlatformOperatorBootstrapService.name,
	);

	constructor(
		@Inject(UserAccountsService)
		private readonly accounts: UserAccountsService,
	) {}

	onApplicationBootstrap(): void {
		const email = process.env.PLATFORM_ADMIN_EMAIL?.trim() ?? "";
		const password = process.env.PLATFORM_ADMIN_PASSWORD ?? "";
		if (!email && !password) return;
		if (!email || !password) {
			this.logger.error(
				"[platform] PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD must both be set together — platform operator bootstrap skipped.",
			);
			return;
		}
		try {
			const result = this.accounts.ensurePlatformOperatorAccount({
				email,
				displayName:
					process.env.PLATFORM_ADMIN_NAME?.trim() || "Platform Operator",
				password,
			});
			this.logger.log(
				`[platform] Platform operator account: ${email} (${result.created ? "created" : result.changed ? "re-asserted" : "unchanged"}) — sign in at /login?org=platform.`,
			);
		} catch (error) {
			this.logger.error(
				`[platform] Platform operator bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}
}
