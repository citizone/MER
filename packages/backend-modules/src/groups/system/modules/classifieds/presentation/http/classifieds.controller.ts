import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ClassifiedsService } from "../../application/classifieds.service";
import type {
	CreateCategoryInput,
	CreateListingInput,
	CreateReportInput,
	UpdateListingInput,
} from "../../application/classifieds.service";
import { CLASSIFIEDS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Classifieds API (CLS-01/02/03/05). Org-scoped: the org is the
 * site whose board is managed. Reads need classifieds.read,
 * mutations classifieds.manage. All payload validation happens in
 * the service so every field error is reported together.
 */
@Controller({ path: "orgs/:orgId/classifieds", version: "1" })
export class ClassifiedsController {
	constructor(
		@Inject(ClassifiedsService)
		private readonly classifieds: ClassifiedsService,
	) {}

	@Post("categories")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async createCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateCategoryInput & ActorBody,
	) {
		return {
			data: this.classifieds.createCategory(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("categories")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async listCategories(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.classifieds.listCategories(orgId) };
	}

	@Get("categories/:code")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async getCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: this.classifieds.getCategory(orgId, code) };
	}

	@Post("listings")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async createListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateListingInput & ActorBody,
	) {
		return {
			data: this.classifieds.createListing(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("listings")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async listListings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("categoryCode") categoryCode?: string,
		@Query("status") status?: string,
		@Query("province") province?: string,
		@Query("posterId") posterId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.classifieds.listListings(orgId, {
				categoryCode,
				status,
				province,
				posterId,
				search,
				page,
				pageSize,
			}),
		};
	}

	/** MARK3 admin edit; a public listing returns to pending. */
	@Patch("listings/:listingId")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async updateListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: UpdateListingInput & ActorBody,
	) {
		return {
			data: this.classifieds.updateListing(orgId, listingId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("listings/:listingId")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async getListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
	) {
		return { data: this.classifieds.getListing(orgId, listingId) };
	}

	@Post("listings/:listingId/approve")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async approveListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.classifieds.approveListing(orgId, listingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:listingId/reject")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async rejectListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: { reason?: unknown } & ActorBody,
	) {
		return {
			data: this.classifieds.rejectListing(orgId, listingId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:listingId/renew")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async renewListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.classifieds.renewListing(orgId, listingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:listingId/refresh")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async refreshListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.classifieds.refreshListing(orgId, listingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:listingId/hide")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async hideListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.classifieds.hideListing(orgId, listingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:listingId/show")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async showListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listingId") listingId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.classifieds.showListing(orgId, listingId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("reports")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async createReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateReportInput & ActorBody,
	) {
		return {
			data: this.classifieds.createReport(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("reports")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async listReports(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("listingId") listingId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.classifieds.listReports(orgId, {
				status,
				listingId,
				search,
				page,
				pageSize,
			}),
		};
	}

	@Post("reports/:reportId/resolve")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async resolveReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reportId") reportId: string,
		@Body() body: { status?: unknown; note?: unknown } & ActorBody,
	) {
		return {
			data: this.classifieds.resolveReport(orgId, reportId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	/** MARK3 seller list derived from real listings + block state. */
	@Get("posters")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async listPosters(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
		@Query("blocked") blocked?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.classifieds.listPosters(orgId, {
				search,
				blocked,
				page,
				pageSize,
			}),
		};
	}

	@Post("posters/:posterId/block")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async blockPoster(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("posterId") posterId: string,
		@Body() body: { reason?: unknown } & ActorBody,
	) {
		return {
			data: this.classifieds.blockPoster(orgId, posterId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("posters/:posterId/unblock")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.manage")
	async unblockPoster(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("posterId") posterId: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.classifieds.unblockPoster(orgId, posterId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("posters/:posterId/block")
	@SetMetadata(CLASSIFIEDS_PERMISSION, "classifieds.read")
	async getPosterBlock(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("posterId") posterId: string,
	) {
		return { data: this.classifieds.getPosterBlock(orgId, posterId) };
	}
}
