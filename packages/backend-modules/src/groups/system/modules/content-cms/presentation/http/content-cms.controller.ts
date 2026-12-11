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
import { ContentCmsService } from "../../application/content-cms.service";
import type {
	CreateContentTypeInput,
	CreateEntryInput,
	UpdateEntryInput,
} from "../../application/content-cms.service";
import { CONTENT_CMS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Headless CMS API (CMS-01 + CMS-04). Org-scoped: the org is the
 * site whose content is managed. Reads need content-cms.read,
 * mutations content-cms.manage. All payload validation happens in
 * the service so every field error is reported together.
 */
@Controller({ path: "orgs/:orgId/content-cms", version: "1" })
export class ContentCmsController {
	constructor(
		@Inject(ContentCmsService)
		private readonly cms: ContentCmsService,
	) {}

	@Post("types")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async createType(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateContentTypeInput & ActorBody,
	) {
		return {
			data: this.cms.createContentType(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("types")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.read")
	async listTypes(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.cms.listContentTypes(orgId) };
	}

	@Get("types/:code")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.read")
	async getType(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: this.cms.getContentType(orgId, code) };
	}

	@Post("entries")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async createEntry(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateEntryInput & ActorBody,
	) {
		return {
			data: this.cms.createEntry(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("entries")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.read")
	async listEntries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("typeCode") typeCode?: string,
		@Query("status") status?: string,
		@Query("locale") locale?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.cms.listEntries(orgId, {
				typeCode,
				status,
				locale,
				search,
				page,
				pageSize,
			}),
		};
	}

	@Get("entries/:entryId")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.read")
	async getEntry(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("entryId") entryId: string,
	) {
		return { data: this.cms.getEntry(orgId, entryId) };
	}

	@Patch("entries/:entryId")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async updateEntry(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("entryId") entryId: string,
		@Body() body: UpdateEntryInput & ActorBody,
	) {
		return {
			data: this.cms.updateEntry(orgId, entryId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("entries/:entryId/transition")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async transitionEntry(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("entryId") entryId: string,
		@Body() body: { to?: unknown } & ActorBody,
	) {
		return {
			data: this.cms.transitionEntry(orgId, entryId, body?.to, {
				actorId: body?.actorId,
			}),
		};
	}
}
