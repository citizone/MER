import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ApiError } from "@mer/backend-platform";
import type { PackageTier } from "../../../../../../module-catalog";
import { PlatformCoreService } from "../../application/platform-core.service";
import { PLATFORM_CORE_PERMISSION } from "./permission";

interface ResolveBody {
	modules?: unknown;
	packageTier?: unknown;
}

interface EnableBody extends ResolveBody {
	actorId?: string;
	reason?: string;
}

interface LifecycleBody {
	slug?: unknown;
	version?: unknown;
	migrations?: unknown;
	seeders?: unknown;
	actorId?: string;
	reason?: string;
}

interface ConfigBody {
	values?: unknown;
	actorId?: string;
}

interface FlagBody {
	key?: unknown;
	description?: unknown;
	defaultEnabled?: unknown;
	rolloutPercent?: unknown;
	tenantOverrides?: unknown;
	/** Tenant convenience: set this org's own override (true/false/null). */
	enabledForTenant?: unknown;
	actorId?: string;
}

const PACKAGE_TIERS: readonly string[] = [
	"starter",
	"growth",
	"business",
	"enterprise",
];

/** Validates the modules array, reporting every bad entry at once. */
function parseModules(body: ResolveBody | undefined): string[] {
	const raw = body?.modules;
	if (!Array.isArray(raw) || raw.length === 0) {
		throw new ApiError(
			"VALIDATION_FAILED",
			"modules is required and must be a non-empty array",
			400,
			{
				fields: [
					{
						field: "modules",
						code: "REQUIRED",
						message:
							"modules is required and must be a non-empty array",
					},
				],
			},
		);
	}
	const fields = raw.flatMap((entry, index) =>
		typeof entry === "string" && entry.trim().length > 0
			? []
			: [
					{
						field: `modules[${index}]`,
						code: "INVALID_TYPE",
						message: `modules[${index}] must be a module code string`,
					},
				],
	);
	if (fields.length > 0) {
		throw new ApiError(
			"VALIDATION_FAILED",
			"The input data is invalid",
			400,
			{ fields },
		);
	}
	return (raw as string[]).map((slug) => slug.trim());
}

function parsePackageTier(
	body: ResolveBody | undefined,
): PackageTier | undefined {
	if (body?.packageTier === undefined) return undefined;
	if (
		typeof body.packageTier !== "string" ||
		!PACKAGE_TIERS.includes(body.packageTier)
	) {
		throw new ApiError(
			"VALIDATION_FAILED",
			`packageTier must be one of: ${PACKAGE_TIERS.join(", ")}`,
			400,
			{
				fields: [
					{
						field: "packageTier",
						code: "INVALID_ENUM",
						message: `packageTier must be one of: ${PACKAGE_TIERS.join(", ")}`,
					},
				],
			},
		);
	}
	return body.packageTier as PackageTier;
}

function parseStepNames(
	body: LifecycleBody | undefined,
	field: "migrations" | "seeders",
): string[] | undefined {
	const raw = body?.[field];
	if (raw === undefined) return undefined;
	if (
		!Array.isArray(raw) ||
		raw.some((entry) => typeof entry !== "string" || !entry.trim())
	) {
		throw new ApiError(
			"VALIDATION_FAILED",
			`${field} must be a non-empty array of step names`,
			400,
			{
				fields: [
					{
						field,
						code: "INVALID_TYPE",
						message: `${field} must be a non-empty array of step names`,
					},
				],
			},
		);
	}
	return (raw as string[]).map((name) => name.trim());
}

function lifecycleOptions(body: LifecycleBody | undefined) {
	return {
		version: typeof body?.version === "string" ? body.version : undefined,
		migrations: parseStepNames(body, "migrations"),
		seeders: parseStepNames(body, "seeders"),
		actorId: body?.actorId,
		reason: body?.reason,
	};
}

/**
 * MER Platform Core API (PLAT-02..07): the module registry, dry-run
 * dependency resolution, per-site enable/disable, module lifecycle,
 * config schema values and feature flags. Org-scoped: the org is the
 * site whose module set is being managed.
 */
@Controller({ path: "orgs/:orgId/platform-core", version: "1" })
export class PlatformCoreController {
	constructor(
		@Inject(PlatformCoreService)
		private readonly core: PlatformCoreService,
	) {}

	@Get("modules")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listModules() {
		return { data: this.core.listManifests() };
	}

	@Get("modules/:slug")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async getModule(@Param("slug") slug: string) {
		return { data: this.core.getManifest(slug) };
	}

	@Post("resolve")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async resolve(@Body() body: ResolveBody) {
		return {
			data: this.core.resolve(parseModules(body), {
				packageTier: parsePackageTier(body),
			}),
		};
	}

	@Get("site-modules")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listSiteModules(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.core.listSiteModules(orgId) };
	}

	@Get("history")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listHistory(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.core.listHistory(orgId) };
	}

	@Post("enable")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async enable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: EnableBody,
	) {
		return {
			data: this.core.enableModules(orgId, parseModules(body), {
				packageTier: parsePackageTier(body),
				actorId: body?.actorId,
				reason: body?.reason,
			}),
		};
	}

	@Post("modules/:slug/disable")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async disable(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slug") slug: string,
		@Body() body: { actorId?: string; reason?: string },
	) {
		return {
			data: this.core.disableModule(orgId, slug, {
				actorId: body?.actorId,
				reason: body?.reason,
			}),
		};
	}

	@Get("lifecycle")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listLifecycle(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.core.listLifecycle(orgId) };
	}

	@Post("lifecycle/install")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async installModule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: LifecycleBody,
	) {
		return {
			data: this.core.installModule(
				orgId,
				typeof body?.slug === "string" ? body.slug : "",
				lifecycleOptions(body),
			),
		};
	}

	@Post("lifecycle/upgrade")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async upgradeModule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: LifecycleBody,
	) {
		return {
			data: this.core.upgradeModule(
				orgId,
				typeof body?.slug === "string" ? body.slug : "",
				lifecycleOptions(body),
			),
		};
	}

	@Post("lifecycle/uninstall")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async uninstallModule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: LifecycleBody,
	) {
		return {
			data: this.core.uninstallModule(
				orgId,
				typeof body?.slug === "string" ? body.slug : "",
				{ actorId: body?.actorId, reason: body?.reason },
			),
		};
	}

	@Post("lifecycle/rollback")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async rollbackModule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: LifecycleBody,
	) {
		return {
			data: this.core.rollbackModule(
				orgId,
				typeof body?.slug === "string" ? body.slug : "",
				{ actorId: body?.actorId, reason: body?.reason },
			),
		};
	}

	@Get("config/:slug")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async getConfig(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slug") slug: string,
		@Query("packageTier") packageTier?: string,
	) {
		return {
			data: this.core.getConfig(
				orgId,
				slug,
				parsePackageTier({ packageTier }),
			),
		};
	}

	@Put("config/:slug")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async setConfig(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slug") slug: string,
		@Body() body: ConfigBody,
	) {
		return {
			data: this.core.setConfig(
				orgId,
				slug,
				(body?.values ??
					Object.fromEntries(
						Object.entries(body ?? {}).filter(
							([key]) => key !== "actorId",
						),
					)) as Record<string, unknown>,
				{ actorId: body?.actorId },
			),
		};
	}

	@Get("flags")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listFlags(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.core.listFlags(orgId) };
	}

	@Put("flags/:key")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async updateFlag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Body() body: FlagBody,
	) {
		const { enabledForTenant, ...patch } = body ?? {};
		if (
			enabledForTenant !== undefined &&
			enabledForTenant !== null &&
			typeof enabledForTenant !== "boolean"
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"enabledForTenant must be true/false",
				400,
				{
					fields: [
						{
							field: "enabledForTenant",
							code: "INVALID_TYPE",
							message: "enabledForTenant must be true/false",
						},
					],
				},
			);
		}
		return {
			data: this.core.updateFlag(
				key,
				{
					...patch,
					...(enabledForTenant === undefined
						? {}
						: {
								tenantOverrides: {
									...((patch.tenantOverrides as Record<
										string,
										boolean | null
									>) ?? {}),
									[orgId]: enabledForTenant as boolean | null,
								},
							}),
				} as never,
				{
					actorId: body?.actorId,
					callerTenantId: orgId,
				},
			),
		};
	}

	@Get("flags/:key/evaluate")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async evaluateFlag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
	) {
		return { data: this.core.evaluateFlag(orgId, key) };
	}
}
