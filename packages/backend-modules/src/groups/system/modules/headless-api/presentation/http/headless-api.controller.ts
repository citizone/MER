import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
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

/**
 * Public headless delivery (HEAD-01): published content and site
 * theme for customer frontends, authenticated by the x-api-key
 * header instead of a session. Permission metadata is "public"; the
 * service enforces key, site, scope and rate limit on every call.
 */
@Controller({ path: "public/sites/:siteId", version: "1" })
export class HeadlessPublicController {
	constructor(
		@Inject(HeadlessApiService)
		private readonly headless: HeadlessApiService,
	) {}

	@Get("content/:typeCode")
	@SetMetadata(HEADLESS_API_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async listContent(
		@Param("siteId") siteId: string,
		@Param("typeCode") typeCode: string,
		@Headers("x-api-key") apiKey: string | undefined,
	) {
		return { data: this.headless.listContent(siteId, typeCode, apiKey) };
	}

	@Get("content/:typeCode/:slug")
	@SetMetadata(HEADLESS_API_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async getContent(
		@Param("siteId") siteId: string,
		@Param("typeCode") typeCode: string,
		@Param("slug") slug: string,
		@Headers("x-api-key") apiKey: string | undefined,
	) {
		return {
			data: this.headless.getContent(siteId, typeCode, slug, apiKey),
		};
	}

	@Get("theme")
	@SetMetadata(HEADLESS_API_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async getTheme(
		@Param("siteId") siteId: string,
		@Headers("x-api-key") apiKey: string | undefined,
	) {
		return { data: this.headless.getTheme(siteId, apiKey) };
	}
}
