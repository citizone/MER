import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { CustomizationEngineService } from "../../application/customization-engine.service";
import type { CreateCustomFieldInput } from "../../application/customization-engine.service";
import { CUSTOMIZATION_ENGINE_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Customization Engine API (CUST-01 + CUST-07). Org-scoped: the org
 * is the customer site whose customizations are managed. Reads need
 * customization-engine.read, mutations customization-engine.manage.
 * All payload validation happens in the service so every field
 * error is reported together.
 */
@Controller({ path: "orgs/:orgId/customization-engine", version: "1" })
export class CustomizationEngineController {
	constructor(
		@Inject(CustomizationEngineService)
		private readonly customization: CustomizationEngineService,
	) {}

	@Post("fields")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async createField(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateCustomFieldInput & ActorBody,
	) {
		return {
			data: this.customization.createField(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("fields")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async listFields(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("objectType") objectType?: string,
	) {
		return { data: this.customization.listFields(orgId, objectType) };
	}

	@Delete("fields/:fieldId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async deleteField(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("fieldId") fieldId: string,
	) {
		return { data: this.customization.deleteField(orgId, fieldId) };
	}

	@Put("values/:objectType/:objectId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async setValues(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectType") objectType: string,
		@Param("objectId") objectId: string,
		@Body() body: { values?: unknown } & ActorBody,
	) {
		const { actorId, values, ...rest } = body ?? {};
		return {
			data: this.customization.setValues(
				orgId,
				objectType,
				objectId,
				values ?? rest,
				{ actorId },
			),
		};
	}

	@Get("values/:objectType/:objectId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async getValues(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectType") objectType: string,
		@Param("objectId") objectId: string,
	) {
		return {
			data: this.customization.getValues(orgId, objectType, objectId),
		};
	}

	@Get("admin-schema/:objectType")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async getAdminSchema(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectType") objectType: string,
	) {
		return { data: this.customization.getAdminSchema(orgId, objectType) };
	}

	@Get("export")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async exportCustomizations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.customization.exportCustomizations(orgId) };
	}

	@Post("merge-defaults")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async mergeDefaults(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { defaults?: unknown; fields?: unknown } & ActorBody,
	) {
		return {
			data: this.customization.mergeCoreDefaults(
				orgId,
				body?.defaults ?? body?.fields,
				{ actorId: body?.actorId },
			),
		};
	}
}
