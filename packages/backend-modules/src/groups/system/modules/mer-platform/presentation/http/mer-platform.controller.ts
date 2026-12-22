import {
	Body,
	Controller,
	Delete,
	Get,
	Header,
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
import type {
	MerPlatformItemInput,
	MerPlatformMediaUploadInput,
} from "../../application/mer-platform.service";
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
		return { data: await this.platform.dashboardAggregate(orgId) };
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

	/**
	 * CATALOG-FIX-2012: migrate legacy CMS tech-products into the
	 * catalog (idempotent) + ensure taxonomy bootstrap. The catalog
	 * is the one source of truth for MER Tech products.
	 */
	@Post("tech-products/migrate")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async migrateTechProducts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: await this.platform.migrateTechProductsToCatalog(orgId, {
				actorId,
			}),
		};
	}

	@Get("submissions")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async listSubmissions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kind") kind?: string,
		@Query("status") status?: string,
		@Query("pillar") pillar?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.platform.listSubmissions(orgId, {
				kind,
				status,
				pillar,
				search,
				page,
				pageSize,
			}),
		};
	}

	// Declared before submissions/:submissionId so "export.csv" is
	// never captured as an id.
	@Get("submissions/export.csv")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	@Header("Content-Type", "text/csv; charset=utf-8")
	@Header(
		"Content-Disposition",
		'attachment; filename="mer-platform-submissions.csv"',
	)
	async exportSubmissions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kind") kind?: string,
		@Query("status") status?: string,
		@Query("pillar") pillar?: string,
		@Query("search") search?: string,
	) {
		return this.platform.exportSubmissionsCsv(orgId, {
			kind,
			status,
			pillar,
			search,
		});
	}

	@Get("submissions/:submissionId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async getSubmission(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("submissionId") submissionId: string,
	) {
		return { data: this.platform.getSubmission(orgId, submissionId) };
	}

	@Patch("submissions/:submissionId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async updateSubmission(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("submissionId") submissionId: string,
		@Body() body: { status?: unknown; note?: unknown },
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.platform.updateSubmission(orgId, submissionId, body ?? {}, {
				actorId,
			}),
		};
	}

	@Post("media")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async uploadMedia(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: MerPlatformMediaUploadInput,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.uploadMedia(orgId, body ?? {}, { actorId }) };
	}

	@Get("media")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async listMedia(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.platform.listMedia(orgId) };
	}

	@Get("media/:mediaId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async getMedia(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("mediaId") mediaId: string,
	) {
		return { data: this.platform.getMedia(orgId, mediaId) };
	}

	@Delete("media/:mediaId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async deleteMedia(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("mediaId") mediaId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.deleteMedia(orgId, mediaId, { actorId }) };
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

	// ── MARK3: MER Ăn Vặt kitchen board + delivery zones ───────────

	@Get("food-orders")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async listFoodOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.platform.listFoodOrders(orgId, { status, search, page, pageSize }),
		};
	}

	@Get("food-orders/:orderId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async getFoodOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId") orderId: string,
	) {
		return { data: this.platform.getFoodOrder(orgId, orderId) };
	}

	@Post("food-orders/:orderId/transition")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async transitionFoodOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId") orderId: string,
		@Body() body: unknown,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.platform.transitionFoodOrder(orgId, orderId, body ?? {}, { actorId }),
		};
	}

	@Get("delivery-zones")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.read")
	async listDeliveryZones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
		@Query("active") active?: string,
	) {
		return { data: this.platform.listDeliveryZones(orgId, { search, active }) };
	}

	@Post("delivery-zones")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async createDeliveryZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: unknown,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.createDeliveryZone(orgId, body ?? {}, { actorId }) };
	}

	@Patch("delivery-zones/:zoneId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async updateDeliveryZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("zoneId") zoneId: string,
		@Body() body: unknown,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.platform.updateDeliveryZone(orgId, zoneId, body ?? {}, { actorId }),
		};
	}

	@Delete("delivery-zones/:zoneId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "mer-platform.manage")
	async deleteDeliveryZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("zoneId") zoneId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: this.platform.deleteDeliveryZone(orgId, zoneId, { actorId }) };
	}
}
