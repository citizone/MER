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
import { SiteOperationsService } from "../../application/site-operations.service";
import type {
	CreateUpgradeWaveInput,
	ProvisionSiteInput,
} from "../../application/site-operations.service";
import { SITE_OPERATIONS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Site Operations API (SOPS-01 + SOPS-05). Org-scoped: provision a
 * customer site from a blueprint with its handover checklist, drive
 * it to go-live, suspend/resume it, and roll CORE/pack upgrade waves
 * out across sites. Reads need site-operations.read, mutations
 * site-operations.manage. All payload validation happens in the
 * service so every field error is reported together.
 */
@Controller({ path: "orgs/:orgId/site-operations", version: "1" })
export class SiteOperationsController {
	constructor(
		@Inject(SiteOperationsService)
		private readonly operations: SiteOperationsService,
	) {}

	@Post("provision")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async provisionSite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ProvisionSiteInput & ActorBody,
	) {
		return {
			data: this.operations.provisionSite(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("operations")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.read")
	async listOperations(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.operations.listOperations(orgId) };
	}

	@Get("operations/:id")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.read")
	async getOperation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.operations.getOperation(orgId, id) };
	}

	@Post("operations/:id/checklist/:key/complete")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async completeChecklistItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Param("key") key: string,
		@Body() body: { note?: unknown } & ActorBody,
	) {
		return {
			data: this.operations.completeChecklistItem(orgId, id, key, body?.note, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("operations/:id/go-live")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async goLive(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.operations.goLive(orgId, id, { actorId: body?.actorId }),
		};
	}

	@Post("operations/:id/suspend")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async suspendOperation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.operations.suspendOperation(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("operations/:id/resume")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async resumeOperation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.operations.resumeOperation(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("upgrade-waves")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async createUpgradeWave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateUpgradeWaveInput & ActorBody,
	) {
		return {
			data: this.operations.createUpgradeWave(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("upgrade-waves")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.read")
	async listUpgradeWaves(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.operations.listUpgradeWaves(orgId) };
	}

	@Get("upgrade-waves/:id")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.read")
	async getUpgradeWave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.operations.getUpgradeWave(orgId, id) };
	}

	@Post("upgrade-waves/:id/run")
	@SetMetadata(SITE_OPERATIONS_PERMISSION, "site-operations.manage")
	async runUpgradeWave(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.operations.runUpgradeWave(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}
}
