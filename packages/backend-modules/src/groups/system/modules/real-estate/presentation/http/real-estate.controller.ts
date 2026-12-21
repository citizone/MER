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
import { RealEstateService } from "../../application/real-estate.service";
import type {
	CreateLeadInput,
	CreateListingInput,
	CreateProjectInput,
	CreatePropertyInput,
	RejectListingInput,
	RenewListingInput,
	SetFeaturedInput,
	UpdateLeadInput,
} from "../../application/real-estate.service";
import { REAL_ESTATE_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Real estate API (RE-01/02/03/05/07). Org-scoped: the org is the
 * site whose projects/properties/listings/leads are managed. Reads
 * need real-estate.read, mutations real-estate.manage. Listing search
 * is an org-scoped read route (no public surface in this slice). All
 * payload validation happens in the service so every field error is
 * reported together.
 */
@Controller({ path: "orgs/:orgId/real-estate", version: "1" })
export class RealEstateController {
	constructor(
		@Inject(RealEstateService)
		private readonly realEstate: RealEstateService,
	) {}

	// ── RE-07: blueprint ─────────────────────────────────────────

	@Get("blueprint")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async getBlueprint(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.realEstate.getBlueprint() };
	}

	// ── RE-01: projects ──────────────────────────────────────────

	@Post("projects")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async createProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateProjectInput & ActorBody,
	) {
		return {
			data: this.realEstate.createProject(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("projects")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async listProjects(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.realEstate.listProjects(orgId) };
	}

	@Get("projects/:code")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async getProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: this.realEstate.getProject(orgId, code) };
	}

	// ── RE-01: properties ────────────────────────────────────────

	@Post("properties")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async createProperty(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreatePropertyInput & ActorBody,
	) {
		return {
			data: this.realEstate.createProperty(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("properties")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async listProperties(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("province") province?: string,
		@Query("district") district?: string,
		@Query("type") type?: string,
		@Query("projectCode") projectCode?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.realEstate.listProperties(orgId, {
				province,
				district,
				type,
				projectCode,
				page,
				pageSize,
			}),
		};
	}

	@Get("properties/:code")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async getProperty(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: this.realEstate.getProperty(orgId, code) };
	}

	// ── RE-02/03: listings + search ──────────────────────────────

	@Post("listings")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async createListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateListingInput & ActorBody,
	) {
		return {
			data: this.realEstate.createListing(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("listings")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async listListings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("kind") kind?: string,
		@Query("propertyCode") propertyCode?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.realEstate.listListings(orgId, {
				status,
				kind,
				propertyCode,
				page,
				pageSize,
			}),
		};
	}

	/** Declared before listings/:id so "search" is not read as an id. */
	@Get("listings/search")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async searchListings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("province") province?: string,
		@Query("district") district?: string,
		@Query("type") type?: string,
		@Query("kind") kind?: string,
		@Query("priceMin") priceMin?: string,
		@Query("priceMax") priceMax?: string,
		@Query("areaMin") areaMin?: string,
		@Query("areaMax") areaMax?: string,
		@Query("bedrooms") bedrooms?: string,
		@Query("bedroomsMin") bedroomsMin?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.realEstate.searchListings(orgId, {
				province,
				district,
				type,
				kind,
				priceMin,
				priceMax,
				areaMin,
				areaMax,
				bedrooms,
				bedroomsMin,
				page,
				pageSize,
			}),
		};
	}

	@Get("listings/:id")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async getListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.realEstate.getListing(orgId, id) };
	}

	@Post("listings/:id/submit")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async submitListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.realEstate.submitListing(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:id/approve")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async approveListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.realEstate.approveListing(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:id/reject")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async rejectListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: RejectListingInput & ActorBody,
	) {
		return {
			data: this.realEstate.rejectListing(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:id/hide")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async hideListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.realEstate.hideListing(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:id/unhide")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async unhideListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.realEstate.unhideListing(orgId, id, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:id/renew")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async renewListing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: RenewListingInput & ActorBody,
	) {
		return {
			data: this.realEstate.renewListing(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("listings/:id/featured")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async setFeatured(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: SetFeaturedInput & ActorBody,
	) {
		return {
			data: this.realEstate.setFeatured(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── RE-05: leads ─────────────────────────────────────────────

	@Post("leads")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async createLead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateLeadInput & ActorBody,
	) {
		return {
			data: this.realEstate.createLead(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("leads")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async listLeads(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("listingId") listingId?: string,
		@Query("propertyCode") propertyCode?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.realEstate.listLeads(orgId, {
				status,
				listingId,
				propertyCode,
				page,
				pageSize,
			}),
		};
	}

	@Get("leads/:id")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.read")
	async getLead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.realEstate.getLead(orgId, id) };
	}

	@Post("leads/:id/transition")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async transitionLead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: { to?: unknown; status?: unknown } & ActorBody,
	) {
		return {
			data: this.realEstate.transitionLead(
				orgId,
				id,
				body?.to ?? body?.status,
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Patch("leads/:id")
	@SetMetadata(REAL_ESTATE_PERMISSION, "real-estate.manage")
	async updateLead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: UpdateLeadInput & ActorBody,
	) {
		return {
			data: this.realEstate.updateLead(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}
}
