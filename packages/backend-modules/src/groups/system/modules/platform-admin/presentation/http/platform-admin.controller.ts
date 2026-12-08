import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PLATFORM_PERMISSIONS } from "../../domain/platform-admin";
import { PlatformAdminService } from "../../application/platform-admin.service";
import type {
	PlatformActor,
	ProvisionTenantInput,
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
					requestKey: body.requestKey ?? idempotencyKey ?? "",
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
}
