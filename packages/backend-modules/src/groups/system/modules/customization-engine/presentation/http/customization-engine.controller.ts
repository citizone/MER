import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	Patch,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { CustomizationEngineService } from "../../application/customization-engine.service";
import type {
	CreateCustomFieldInput,
	DefineObjectInput,
	DefineRuleInput,
} from "../../application/customization-engine.service";
import { CUSTOMIZATION_ENGINE_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Customization Engine API (CUST-01..07, Rapid Custom Engine).
 * Org-scoped: the org is the customer site whose customizations are
 * managed. Reads need customization-engine.read, mutations
 * customization-engine.manage. All payload validation happens in
 * the service so every field error is reported together. Custom
 * objects defined here are served by the generic record routes —
 * full REST for a tenant's own business object, no new module.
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

	// ── Custom objects + generic records (CUST-02/03) ───────────────

	@Post("objects")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async defineObject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: DefineObjectInput & ActorBody,
	) {
		return {
			data: this.customization.defineObject(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("objects")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async listObjects(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.customization.listObjects(orgId) };
	}

	@Get("objects/:objectCode")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async getObject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
	) {
		return { data: this.customization.getObject(orgId, objectCode) };
	}

	@Get("objects/:objectCode/admin-schema")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async getObjectAdminSchema(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
	) {
		return {
			data: this.customization.getObjectAdminSchema(orgId, objectCode),
		};
	}

	@Post("objects/:objectCode/records")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async createRecord(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
		@Body() body: Record<string, unknown> & ActorBody,
	) {
		return {
			data: this.customization.createRecord(
				orgId,
				objectCode,
				body ?? {},
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("objects/:objectCode/records")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async listRecords(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
		@Query() query: Record<string, unknown>,
	) {
		return {
			data: this.customization.listRecords(
				orgId,
				objectCode,
				query ?? {},
			),
		};
	}

	@Get("objects/:objectCode/records/:recordId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async getRecord(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
		@Param("recordId") recordId: string,
	) {
		return {
			data: this.customization.getRecord(orgId, objectCode, recordId),
		};
	}

	@Patch("objects/:objectCode/records/:recordId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async updateRecord(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
		@Param("recordId") recordId: string,
		@Body() body: Record<string, unknown> & ActorBody,
	) {
		return {
			data: this.customization.updateRecord(
				orgId,
				objectCode,
				recordId,
				body ?? {},
				{ actorId: body?.actorId },
			),
		};
	}

	@Delete("objects/:objectCode/records/:recordId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async deleteRecord(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("objectCode") objectCode: string,
		@Param("recordId") recordId: string,
	) {
		return {
			data: this.customization.deleteRecord(orgId, objectCode, recordId),
		};
	}

	// ── Condition rules (CUST-04) ───────────────────────────────────

	@Post("rules")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async defineRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: DefineRuleInput & ActorBody,
	) {
		return {
			data: this.customization.defineRule(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("rules")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async listRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("objectCode") objectCode?: string,
	) {
		return { data: this.customization.listRules(orgId, objectCode) };
	}

	@Delete("rules/:ruleId")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async deleteRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("ruleId") ruleId: string,
	) {
		return { data: this.customization.deleteRule(orgId, ruleId) };
	}

	// ── Import / versions / rollback (CUST-06) ──────────────────────

	@Post("import")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async importCustomizations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown> & ActorBody,
	) {
		const { actorId, ...config } = body ?? {};
		return {
			data: this.customization.importCustomizations(orgId, config, {
				actorId,
			}),
		};
	}

	@Get("versions")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.read")
	async listVersions(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.customization.listVersions(orgId) };
	}

	@Post("rollback")
	@SetMetadata(CUSTOMIZATION_ENGINE_PERMISSION, "customization-engine.manage")
	async rollbackConfig(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { version?: unknown } & ActorBody,
	) {
		return {
			data: this.customization.rollbackConfig(orgId, body?.version, {
				actorId: body?.actorId,
			}),
		};
	}
}
