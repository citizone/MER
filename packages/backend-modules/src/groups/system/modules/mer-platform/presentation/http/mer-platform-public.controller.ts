import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	Post,
	Query,
	Req,
	Res,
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
 * settings and tenant identity are never exposed. The two writes/
 * binaries here are the customer form intake (booking/contact/
 * estimate/order/listing, honeypot + rate limited in the service) and raw media
 * bytes for item cover/hero/og images.
 */

/** Structural subset of the Express request/response (no express types dep). */
interface PublicRequest {
	ip?: string;
	socket?: { remoteAddress?: string };
}
interface PublicResponse {
	setHeader(name: string, value: string): void;
	status(code: number): { send(body: Buffer): void };
}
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

	@Post("submissions")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async submit(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		// req.ip already honours X-Forwarded-For only when the API's
		// trust-proxy setting is on; never parse the header by hand.
		const ip = req.ip ?? req.socket?.remoteAddress ?? "unknown";
		return { data: this.platform.submitPublic(siteKey, body ?? {}, { ip }) };
	}

	@Get("media/:mediaId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async media(
		@Param("siteKey") siteKey: string,
		@Param("mediaId") mediaId: string,
		@Res() res: PublicResponse,
	) {
		const asset = this.platform.publicMedia(siteKey, mediaId);
		res.setHeader("Content-Type", asset.mime);
		res.setHeader("Content-Length", String(asset.bytes.length));
		// Asset ids are immutable UUIDs; a replaced image is a new id.
		res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader(
			"Content-Disposition",
			`inline; filename="${asset.filename}"`,
		);
		res.status(200).send(asset.bytes);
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
