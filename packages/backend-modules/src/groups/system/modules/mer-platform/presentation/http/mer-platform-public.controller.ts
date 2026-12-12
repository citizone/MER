import {
	Controller,
	Get,
	Inject,
	Param,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { MerPlatformService } from "../../application/mer-platform.service";
import { MER_PLATFORM_PERMISSION } from "./permission";

/**
 * Public MER Platform delivery: the published settings snapshot and
 * published items for a site key, read-only and session-free so the
 * public frontend (apps/web) can render admin-managed content with a
 * static fallback when this API is unreachable. Drafts, unpublished
 * settings and tenant identity are never exposed.
 */
@Controller({ path: "public/mer-platform/:siteKey", version: "1" })
export class MerPlatformPublicController {
	constructor(
		@Inject(MerPlatformService)
		private readonly platform: MerPlatformService,
	) {}

	@Get("content")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async content(
		@Param("siteKey") siteKey: string,
		@Query("locale") locale?: string,
	) {
		return { data: this.platform.publicContent(siteKey, locale) };
	}

	@Get("items/:kind")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async items(
		@Param("siteKey") siteKey: string,
		@Param("kind") kind: string,
		@Query("locale") locale?: string,
	) {
		return { data: this.platform.publicItems(siteKey, kind, locale) };
	}

	@Get("seo")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async seo(
		@Param("siteKey") siteKey: string,
		@Query("path") path?: string,
		@Query("locale") locale?: string,
	) {
		return { data: this.platform.publicSeo(siteKey, path, locale) };
	}
}
