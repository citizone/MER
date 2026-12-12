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
import { MerPlatformService } from "../../application/mer-platform.service";
import type { MerPlatformItemInput } from "../../application/mer-platform.service";
import { MER_PLATFORM_PERMISSION } from "./permission";

/**
 * MER Platform site administration API. Org-scoped: the org is the site
 * being managed. Reads need mer-platform.read, mutations
 * mer-platform.manage. The actor always comes from the session header
 * stamped by the guard, never from the request body.
 */
@Controller({ path: "orgs/:orgId/mer-platform", version: "1" })
export class MerPlatformController {
	constructor(
		@Inject(MerPlatformService)
		private readonly platform: MerPlatformService,
	) {}

	@Get("dashboard")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.platform.dashboard(orgId) };
	}

	@Get("settings")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async getSettings(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.platform.getSettings(orgId) };
	}

	@Put("settings")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async updateSettings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: unknown,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.updateSettings(orgId, body ?? {}, { actorId }) };
	}

	@Post("settings/publish")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async publishSettings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.publishSettings(orgId, { actorId }) };
	}

	@Post("settings/unpublish")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async unpublishSettings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.unpublishSettings(orgId, { actorId }) };
	}

	@Post("items")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async createItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: MerPlatformItemInput,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.createItem(orgId, body ?? {}, { actorId }) };
	}

	@Get("items")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async listItems(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kind") kind?: string,
		@Query("status") status?: string,
		@Query("locale") locale?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.platform.listItems(orgId, {
				kind,
				status,
				locale,
				search,
				page,
				pageSize,
			}),
		};
	}

	@Get("items/:itemId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async getItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId") itemId: string,
	) {
		return { data: this.platform.getItem(orgId, itemId) };
	}

	@Patch("items/:itemId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async updateItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId") itemId: string,
		@Body() body: MerPlatformItemInput,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.platform.updateItem(orgId, itemId, body ?? {}, { actorId }),
		};
	}

	@Delete("items/:itemId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async deleteItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId") itemId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.deleteItem(orgId, itemId, { actorId }) };
	}

	@Post("items/:itemId/transition")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async transitionItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId") itemId: string,
		@Body() body: { to?: unknown },
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.platform.transitionItem(orgId, itemId, body?.to, { actorId }),
		};
	}

	@Get("history")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async history(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.platform.listHistory(orgId) };
	}

	@Post("seed-defaults")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async seedDefaults(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.seedDefaults(orgId, { actorId }) };
	}
}
