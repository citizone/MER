/**
 * Settings REST surface (Muse 009: hardcode -> Setting -> DB).
 *
 *   GET    /orgs/:orgId/platform-core/settings?module=&branchId=
 *   GET    /orgs/:orgId/platform-core/settings/:key?branchId=
 *   PUT    /orgs/:orgId/platform-core/settings/:key  { value, scope?, branchId? }
 *   DELETE /orgs/:orgId/platform-core/settings/:key?scope=&branchId=
 *   GET    /orgs/:orgId/platform-core/settings-history?key=&limit=
 *
 * Reads return the effective value plus its source
 * (branch/org/global/default) and the registry bounds, so the admin
 * Setting page renders a typed form per key — never a JSON box.
 * Writes are validated against the registry definition; undeclared
 * or secret-shaped keys are refused. Every change is audited with
 * before/after and mirrored to mer_settings (migration 020).
 */
import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import type { SettingScope } from "@mer/backend-platform";
import { SettingsService } from "../../application/settings.service";
import { PLATFORM_CORE_PERMISSION } from "./permission";

interface SettingBody {
	value?: unknown;
	scope?: unknown;
	branchId?: unknown;
	actorId?: string;
}

function asScope(value: unknown): SettingScope | undefined {
	return value === "global" || value === "org" || value === "branch"
		? value
		: undefined;
}

function asBranchId(value: unknown): string | undefined {
	return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

@Controller({ path: "orgs/:orgId/platform-core", version: "1" })
export class SettingsController {
	constructor(
		@Inject(SettingsService)
		private readonly settings: SettingsService,
	) {}

	@Get("settings")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listSettings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("module") module?: string,
		@Query("branchId") branchId?: string,
	) {
		return {
			data: this.settings.listEffective(orgId, {
				module: module?.trim() || undefined,
				branchId: asBranchId(branchId),
			}),
		};
	}

	@Get("settings-history")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listHistory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("key") key?: string,
		@Query("limit") limit?: string,
	) {
		const parsed = Number(limit);
		return {
			data: this.settings.listHistory(orgId, {
				key: key?.trim() || undefined,
				limit: Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
			}),
		};
	}

	@Get("settings/:key")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async getSetting(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Query("branchId") branchId?: string,
	) {
		return {
			data: this.settings.getEffective(orgId, key, asBranchId(branchId)),
		};
	}

	@Put("settings/:key")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async setSetting(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Body() body: SettingBody,
	) {
		return {
			data: this.settings.setSetting(orgId, key, body?.value, {
				scope: asScope(body?.scope),
				branchId: asBranchId(body?.branchId),
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("settings/:key")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async resetSetting(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("key") key: string,
		@Query("scope") scope?: string,
		@Query("branchId") branchId?: string,
	) {
		return {
			data: this.settings.resetSetting(orgId, key, {
				scope: asScope(scope),
				branchId: asBranchId(branchId),
			}),
		};
	}
}
