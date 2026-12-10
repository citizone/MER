import {
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { HeadlessApiService } from "../../application/headless-api.service";
import { HEADLESS_API_PERMISSION } from "./permission";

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
