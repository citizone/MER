import {
	Body,
	Controller,
	Inject,
	Param,
	Post,
	Put,
	SetMetadata,
} from "@nestjs/common";
import { PLATFORM_TENANT_ID } from "@mer/backend-platform";
import { PlatformCoreService } from "../../application/platform-core.service";
import { PLATFORM_CORE_PERMISSION } from "./permission";

interface FlagBody {
	key?: unknown;
	description?: unknown;
	defaultEnabled?: unknown;
	rolloutPercent?: unknown;
	tenantOverrides?: unknown;
	actorId?: string;
}

/**
 * Platform-scope feature-flag administration (PLAT-07). Flag
 * definitions and rollout are global, so they live outside the
 * org-scoped surface: only a platform session carrying
 * platform.feature-flags.manage may create or change them. A tenant
 * reads flags and sets only its own override through
 * PUT /orgs/:orgId/platform-core/flags/:key.
 */
@Controller({ path: "platform/feature-flags", version: "1" })
export class PlatformFeatureFlagsController {
	constructor(
		@Inject(PlatformCoreService)
		private readonly core: PlatformCoreService,
	) {}

	@Post()
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform.feature-flags.manage")
	async createFlag(@Body() body: FlagBody) {
		return {
			data: this.core.createFlag(body as never, {
				actorId: body?.actorId,
				callerTenantId: PLATFORM_TENANT_ID,
			}),
		};
	}

	@Put(":key")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform.feature-flags.manage")
	async updateFlag(@Param("key") key: string, @Body() body: FlagBody) {
		return {
			data: this.core.updateFlag(key, body as never, {
				actorId: body?.actorId,
				callerTenantId: PLATFORM_TENANT_ID,
			}),
		};
	}
}
