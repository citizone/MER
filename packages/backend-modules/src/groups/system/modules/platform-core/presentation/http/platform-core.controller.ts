import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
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
			"modules là bắt buộc và phải là mảng không rỗng",
			400,
			{
				fields: [
					{
						field: "modules",
						code: "REQUIRED",
						message: "modules là bắt buộc và phải là mảng không rỗng",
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
						message: `modules[${index}] phải là chuỗi mã module`,
					},
				],
	);
	if (fields.length > 0) {
		throw new ApiError(
			"VALIDATION_FAILED",
			"Dữ liệu nhập không hợp lệ",
			400,
			{ fields },
		);
	}
	return (raw as string[]).map((slug) => slug.trim());
}

function parsePackageTier(body: ResolveBody | undefined): PackageTier | undefined {
	if (body?.packageTier === undefined) return undefined;
	if (
		typeof body.packageTier !== "string" ||
		!PACKAGE_TIERS.includes(body.packageTier)
	) {
		throw new ApiError(
			"VALIDATION_FAILED",
			`packageTier phải là một trong: ${PACKAGE_TIERS.join(", ")}`,
			400,
			{
				fields: [
					{
						field: "packageTier",
						code: "INVALID_ENUM",
						message: `packageTier phải là một trong: ${PACKAGE_TIERS.join(", ")}`,
					},
				],
			},
		);
	}
	return body.packageTier as PackageTier;
}

/**
 * MER Platform Core API (PLAT-02..04): the module registry, dry-run
 * dependency resolution, and per-site enable/disable. Org-scoped:
 * the org is the site whose module set is being managed.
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
	async listSiteModules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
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
}
