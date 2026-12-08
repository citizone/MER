import {
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	SetMetadata,
} from "@nestjs/common";
import { PLATFORM_PERMISSIONS } from "../../domain/platform-admin";
import { PlatformAdminService } from "../../application/platform-admin.service";
import { PLATFORM_ADMIN_PERMISSION } from "./permission";

/**
 * Tenant-facing branding read (CORE-06): the one platform-admin route
 * that IS org-scoped, so the admin frontend can theme itself with the
 * tenant's own branding. The org in the route is the scope — a tenant
 * only ever reads its own record.
 */
@Controller({ path: "orgs/:orgId/branding", version: "1" })
export class TenantBrandingController {
	constructor(
		@Inject(PlatformAdminService)
		private readonly platform: PlatformAdminService,
	) {}

	@Get()
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.brandingRead)
	async getBranding(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.platform.getTenantBranding(orgId) };
	}
}
