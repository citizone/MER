import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { HeadlessApiService } from "../../application/headless-api.service";
import type { CreateApiKeyInput } from "../../application/headless-api.service";
import { HEADLESS_API_PERMISSION } from "./permission";

/**
 * Headless API key administration (HEAD-02), org-scoped. Creating a
 * key returns the raw key exactly once; lists never expose it or its
 * hash.
 */
@Controller({ path: "orgs/:orgId/headless-api", version: "1" })
export class HeadlessApiController {
	constructor(
		@Inject(HeadlessApiService)
		private readonly headless: HeadlessApiService,
	) {}

	@Post("keys")
	@SetMetadata(HEADLESS_API_PERMISSION, "headless-api.manage")
	async createKey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateApiKeyInput,
	) {
		return { data: this.headless.createKey(orgId, body ?? {}) };
	}

	@Get("keys")
	@SetMetadata(HEADLESS_API_PERMISSION, "headless-api.read")
	async listKeys(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("siteId") siteId?: string,
	) {
		return { data: this.headless.listKeys(orgId, siteId) };
	}

	@Post("keys/:keyId/revoke")
	@SetMetadata(HEADLESS_API_PERMISSION, "headless-api.manage")
	async revokeKey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("keyId") keyId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.headless.revokeKey(orgId, keyId, {
				actorId: body?.actorId,
			}),
		};
	}
}
