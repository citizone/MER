import {
	Body,
	Controller,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	SetMetadata,
} from "@nestjs/common";
import { PLATFORM_PERMISSIONS } from "../../domain/platform-admin";
import { PlatformAdminService } from "../../application/platform-admin.service";
import { PLATFORM_ADMIN_PERMISSION } from "./permission";

/**
 * PADM-UP26 tenant side of support consent: the customer (org-scoped)
 * grants, declines or revokes consent for a platform support
 * screen-view session. The org in the route is the scope — a tenant
 * only ever consents for its own sessions, and without this consent
 * the platform side cannot start any screen view.
 */
@Controller({ path: "orgs/:orgId/support-sessions", version: "1" })
export class TenantSupportController {
	constructor(
		@Inject(PlatformAdminService)
		private readonly platform: PlatformAdminService,
	) {}

	@Post(":sessionId/consent")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.supportConsent)
	async grantConsent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { note?: string },
	) {
		// Consent attribution comes from the session, never the body.
		return {
			data: this.platform.grantSupportConsent(orgId, sessionId, {
				grantedBy: actorHeader?.trim() ?? "",
				note: body?.note,
			}),
		};
	}

	@Post(":sessionId/decline")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.supportConsent)
	async declineConsent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { note?: string },
	) {
		// Consent attribution comes from the session, never the body.
		return {
			data: this.platform.declineSupportConsent(orgId, sessionId, {
				declinedBy: actorHeader?.trim() ?? "",
				note: body?.note,
			}),
		};
	}

	@Post(":sessionId/revoke")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.supportConsent)
	async revokeConsent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { note?: string },
	) {
		// Consent attribution comes from the session, never the body.
		return {
			data: this.platform.revokeSupportConsent(orgId, sessionId, {
				revokedBy: actorHeader?.trim() ?? "",
				note: body?.note,
			}),
		};
	}
}
