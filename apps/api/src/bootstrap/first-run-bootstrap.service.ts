import { createHash } from "node:crypto";
import {
	Inject,
	Injectable,
	Logger,
	OnApplicationBootstrap,
} from "@nestjs/common";
import {
	InMemoryPlatformTenantStore,
	PLATFORM_PERMISSIONS,
	PlatformAdminService,
	UserAccountsService,
} from "@mer/backend-modules";
import type { PackageTier } from "@mer/backend-modules";

/**
 * Name-based UUID (SHA-256 in the v5 layout) for the bootstrap
 * tenant: stable for a given slug, so an API restart re-provisions
 * the SAME org id and the frontend's baked NEXT_PUBLIC_MER_ORG_ID
 * stays valid while the tenant store is in-memory.
 */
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

/**
 * Lowercase ASCII slug matching TENANT_SLUG_PATTERN (platform-admin
 * domain); Vietnamese diacritics are folded (đ → d, tones stripped).
 * Returns "" when nothing usable remains.
 */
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

/**
 * First-run bootstrap: provisions the deployment's FIRST
 * organisation and its owner account when — and only when — the
 * operator supplies BOOTSTRAP_ORG_NAME, BOOTSTRAP_ADMIN_EMAIL and
 * BOOTSTRAP_ADMIN_PASSWORD in the API's environment AND the tenant
 * registry is still empty. See docs/runbooks/first-run-bootstrap.md.
 *
 * Why in-process: the tenant registry and the account store are
 * in-memory (platform-tenant-store.ts, account-store.ts), so a
 * separate CLI process could never create state the running API
 * can see; running at application bootstrap, inside the API
 * process, is the only vehicle that works until persistent stores
 * land. The provisioning itself goes through the platform-admin
 * service layer (tenant + branding + first owner via user-
 * accounts invite/accept), then the owner's password is replaced
 * with the operator-chosen one through user-accounts (scrypt-
 * hashed there, policy-checked there). The password is never
 * logged: the only output is the org id and the admin email.
 *
 * Safety: with the env vars absent the bootstrap is a no-op; with
 * only some of them set it logs an error and does nothing; when
 * any tenant already exists in this process it refuses to run.
 */
@Injectable()
export class FirstRunBootstrapService implements OnApplicationBootstrap {
	private readonly logger = new Logger(FirstRunBootstrapService.name);

	constructor(
		@Inject(PlatformAdminService)
		private readonly platform: PlatformAdminService,
		@Inject(UserAccountsService)
		private readonly accounts: UserAccountsService,
		@Inject(InMemoryPlatformTenantStore)
		private readonly tenants: InMemoryPlatformTenantStore,
	) {}

	onApplicationBootstrap(): void {
		const orgName = process.env.BOOTSTRAP_ORG_NAME?.trim() ?? "";
		const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim() ?? "";
		const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
		const present = [orgName, adminEmail, adminPassword].filter(
			(value) => value.length > 0,
		).length;
		if (present === 0) return;
		if (present < 3) {
			this.logger.error(
				"[bootstrap] BOOTSTRAP_ORG_NAME, BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must all be set together — first-run bootstrap skipped.",
			);
			return;
		}
		try {
			this.provision(orgName, adminEmail, adminPassword);
		} catch (error) {
			this.logger.error(
				`[bootstrap] First-run bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private provision(
		orgName: string,
		adminEmail: string,
		adminPassword: string,
	): void {
		if (this.tenants.listTenants().length > 0) {
			this.logger.log(
				"[bootstrap] Skipped — an organisation already exists in this API process.",
			);
			return;
		}
		const slug =
			slugify(process.env.BOOTSTRAP_ORG_SLUG ?? "") ||
			slugify(orgName) ||
			"mer";
		const ownerName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Admin";
		const tierRaw = process.env.BOOTSTRAP_PACKAGE_TIER?.trim();
		const result = this.platform.provisionTenant(
			{
				actorId: "first-run-bootstrap",
				permissions: [
					PLATFORM_PERMISSIONS.tenantsManage,
					PLATFORM_PERMISSIONS.tenantsRead,
				],
			},
			{
				name: orgName,
				slug,
				tenantId: deterministicTenantId(slug),
				ownerEmail: adminEmail,
				ownerName,
				packageTier: tierRaw ? (tierRaw as PackageTier) : undefined,
				requestKey: "first-run-bootstrap",
			},
		);
		// Replace the generated one-time password with the operator's
		// chosen one (user-accounts policy + scrypt hashing apply). The
		// generated credentials in the provisioning result are dropped
		// here on purpose — they are never printed anywhere.
		this.accounts.changePassword(
			result.tenant.id,
			result.adminAccount.id,
			adminPassword,
		);
		this.logger.log(
			`[bootstrap] Organisation created: ${result.tenant.id} (slug: ${result.tenant.slug})`,
		);
		this.logger.log(`[bootstrap] Admin account: ${adminEmail}`);
		this.logger.log(
			"[bootstrap] Keep the BOOTSTRAP_* variables set: while the tenant store is in-memory, the organisation is re-created with this same id on every API start.",
		);
	}
}
