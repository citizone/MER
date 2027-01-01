import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PLATFORM_PERMISSIONS } from "../../domain/platform-admin";
import { PlatformAdminService } from "../../application/platform-admin.service";
import type {
	PlatformActor,
	ProvisionFromTemplateInput,
	ProvisionTenantInput,
	RecordUsageSnapshotInput,
	RequestSupportSessionInput,
	UpdateBrandingInput,
} from "../../application/platform-admin.service";
import { PLATFORM_ADMIN_PERMISSION } from "./permission";

interface ProvisionBody extends Omit<ProvisionTenantInput, "requestKey"> {
	requestKey?: string;
}

/**
 * Builds the platform actor from the platform session bridge headers.
 * The platform console's session (reserved tenant scope `platform`)
 * is resolved by the API gateway into `x-actor-id` /
 * `x-actor-permissions`; the service re-checks the permission on
 * every call, so a caller without the platform permission is refused
 * with 403 even if a header is forged at this layer.
 */
function platformActor(
	actorId: string | undefined,
	permissionsHeader: string | undefined,
): PlatformActor {
	return {
		actorId: actorId?.trim() || "platform-console",
		permissions: (permissionsHeader ?? "")
			.split(",")
			.map((entry) => entry.trim())
			.filter((entry) => entry.length > 0),
	};
}

/**
 * Platform administration API (CORE-01 + CORE-06). Deliberately NOT
 * org-scoped: tenants are the resources here. Every handler declares
 * its platform permission; reads use platform.tenants.read, mutations
 * platform.tenants.manage — a tenant role never carries these.
 */
@Controller({ path: "platform/tenants", version: "1" })
export class PlatformAdminController {
	constructor(
		@Inject(PlatformAdminService)
		private readonly platform: PlatformAdminService,
	) {}

	@Post()
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async provision(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Headers("idempotency-key") idempotencyKey: string | undefined,
		@Body() body: ProvisionBody,
	) {
		return {
			data: this.platform.provisionTenant(
				platformActor(actorId, permissions),
				{
					...body,
					requestKey: body?.requestKey ?? idempotencyKey ?? "",
				},
			),
		};
	}

	// PADM-UP26: industry sample-store templates (static, before :tenantId).
	@Get("industry-templates")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async listIndustryTemplates(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
	) {
		return {
			data: this.platform.listIndustryTemplates(
				platformActor(actorId, permissions),
			),
		};
	}

	// PADM-UP26: provision a sample store from an industry template.
	@Post("from-template")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async provisionFromTemplate(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Headers("idempotency-key") idempotencyKey: string | undefined,
		@Body() body: ProvisionFromTemplateInput & { requestKey?: string },
	) {
		return {
			data: this.platform.provisionFromTemplate(
				platformActor(actorId, permissions),
				{
					...body,
					requestKey: body?.requestKey ?? idempotencyKey ?? "",
				},
			),
		};
	}

	// PADM-UP26: health/usage overview of every tenant, worst first.
	@Get("health")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async listTenantHealth(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Query("healthStatus") healthStatus?: string,
	) {
		return {
			data: this.platform.listTenantHealth(
				platformActor(actorId, permissions),
				{
					healthStatus:
						healthStatus === "healthy" ||
						healthStatus === "attention" ||
						healthStatus === "critical" ||
						healthStatus === "unknown"
							? healthStatus
							: undefined,
				},
			),
		};
	}

	@Get()
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async list(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Query()
		query: { status?: string; page?: string; pageSize?: string },
	) {
		return {
			data: this.platform.listTenants(
				platformActor(actorId, permissions),
				{
					status:
						query.status === "active" ||
						query.status === "suspended"
							? query.status
							: undefined,
				},
				{ page: query.page, pageSize: query.pageSize },
			),
		};
	}

	@Get(":tenantId")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async get(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.getTenant(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	@Post(":tenantId/suspend")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async suspend(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.suspendTenant(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	@Post(":tenantId/activate")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async activate(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.activateTenant(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	@Patch(":tenantId")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async update(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Body() body: { name?: unknown; packageTier?: unknown },
	) {
		return {
			data: this.platform.updateTenant(
				platformActor(actorId, permissions),
				tenantId,
				body ?? {},
			),
		};
	}

	@Delete(":tenantId")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async delete(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.deleteTenant(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	@Patch(":tenantId/package-tier")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async setPackageTier(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Body() body: { packageTier?: unknown },
	) {
		return {
			data: this.platform.setTenantPackageTier(
				platformActor(actorId, permissions),
				tenantId,
				body?.packageTier,
			),
		};
	}

	@Get(":tenantId/branding")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async getBranding(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.getBranding(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	@Put(":tenantId/branding")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async updateBranding(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Body() body: UpdateBrandingInput,
	) {
		return {
			data: this.platform.updateBranding(
				platformActor(actorId, permissions),
				tenantId,
				body,
			),
		};
	}

	// PADM-UP26: health of one tenant from latest usage vs tier limits.
	@Get(":tenantId/health")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async getTenantHealth(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.getTenantHealth(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	// PADM-UP26: ingest a usage snapshot from a platform collector.
	@Post(":tenantId/usage-snapshots")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async recordUsageSnapshot(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Body() body: RecordUsageSnapshotInput,
	) {
		return {
			data: this.platform.recordUsageSnapshot(
				platformActor(actorId, permissions),
				tenantId,
				body,
			),
		};
	}

	@Get(":tenantId/usage-snapshots")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async listUsageSnapshots(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: this.platform.listUsageSnapshots(
				platformActor(actorId, permissions),
				tenantId,
				limit === undefined ? undefined : Number(limit),
			),
		};
	}

	// PADM-UP26: request a support screen-view session (needs consent).
	@Post(":tenantId/support-sessions")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.supportManage)
	async requestSupportSession(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Body() body: RequestSupportSessionInput,
	) {
		return {
			data: this.platform.requestSupportSession(
				platformActor(actorId, permissions),
				tenantId,
				body,
			),
		};
	}

	@Get(":tenantId/support-sessions")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async listSupportSessions(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
	) {
		return {
			data: this.platform.listSupportSessions(
				platformActor(actorId, permissions),
				tenantId,
			),
		};
	}

	@Get(":tenantId/support-sessions/:sessionId")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async getSupportSession(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
	) {
		return {
			data: this.platform.getSupportSession(
				platformActor(actorId, permissions),
				tenantId,
				sessionId,
			),
		};
	}

	// PADM-UP26: start only works after tenant consent; provider is a seam.
	@Post(":tenantId/support-sessions/:sessionId/start")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.supportManage)
	async startSupportSession(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
	) {
		return {
			data: this.platform.startSupportSession(
				platformActor(actorId, permissions),
				tenantId,
				sessionId,
			),
		};
	}

	@Post(":tenantId/support-sessions/:sessionId/end")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.supportManage)
	async endSupportSession(
		@Headers("x-actor-id") actorId: string | undefined,
		@Headers("x-actor-permissions") permissions: string | undefined,
		@Param("tenantId", new ParseUUIDPipe()) tenantId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Body() body: { note?: string },
	) {
		return {
			data: this.platform.endSupportSession(
				platformActor(actorId, permissions),
				tenantId,
				sessionId,
				{ note: body?.note },
			),
		};
	}
}
