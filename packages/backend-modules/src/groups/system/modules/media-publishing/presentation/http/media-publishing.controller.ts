import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { NEWS_BLUEPRINT } from "../../domain/media-publishing";
import { MediaPublishingService } from "../../application/media-publishing.service";
import type {
	CreateAssignmentInput,
	CreateCategoryInput,
	MarkBreakingInput,
	TransitionAssignmentInput,
	UpdateCategoryInput,
} from "../../application/media-publishing.service";
import { MEDIA_PUBLISHING_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Media publishing API (NEWS-01/02/07). Org-scoped: the org is the
 * news site whose newsroom is managed. Reads need
 * media-publishing.read, mutations media-publishing.manage. All
 * payload validation happens in the service so every field error is
 * reported together.
 */
@Controller({ path: "orgs/:orgId/media-publishing", version: "1" })
export class MediaPublishingController {
	constructor(
		@Inject(MediaPublishingService)
		private readonly news: MediaPublishingService,
	) {}

	// ── Categories (NEWS-01) ───────────────────────────────────────

	@Post("categories")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async createCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateCategoryInput & ActorBody,
	) {
		return {
			data: this.news.createCategory(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("categories")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async listCategories(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("includeInactive") includeInactive?: string,
	) {
		return {
			data: this.news.listCategories(orgId, {
				includeInactive: includeInactive === "true",
			}),
		};
	}

	@Get("categories/:code")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async getCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: this.news.getCategory(orgId, code) };
	}

	@Patch("categories/:code")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async updateCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: UpdateCategoryInput & ActorBody,
	) {
		return {
			data: this.news.updateCategory(orgId, code, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── Breaking news (NEWS-01) ────────────────────────────────────

	@Post("breaking")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async markBreaking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: MarkBreakingInput & ActorBody,
	) {
		return {
			data: this.news.markBreaking(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("breaking")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async listBreaking(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.news.listBreaking(orgId) };
	}

	@Delete("breaking/:articleRef")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async removeBreaking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("articleRef") articleRef: string,
	) {
		return { data: this.news.removeBreaking(orgId, articleRef) };
	}

	// ── Homepage slots (NEWS-01) ───────────────────────────────────

	@Get("homepage")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async homepage(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.news.getHomepageLayout(orgId) };
	}

	@Put("homepage/slots/:slot")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async setSlotItems(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slot") slot: string,
		@Body() body: { items?: unknown } & ActorBody,
	) {
		return {
			data: this.news.setSlotItems(orgId, slot, body?.items, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("homepage/slots/:slot/items")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async placeInSlot(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slot") slot: string,
		@Body() body: { articleRef?: unknown; position?: unknown } & ActorBody,
	) {
		return {
			data: this.news.placeInSlot(orgId, slot, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("homepage/slots/:slot/items/:articleRef")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async removeFromSlot(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slot") slot: string,
		@Param("articleRef") articleRef: string,
	) {
		return { data: this.news.removeFromSlot(orgId, slot, articleRef) };
	}

	@Post("homepage/slots/:slot/move")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async moveInSlot(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slot") slot: string,
		@Body() body: { articleRef?: unknown; toIndex?: unknown } & ActorBody,
	) {
		return {
			data: this.news.moveInSlot(orgId, slot, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── Editorial assignments (NEWS-02) ────────────────────────────

	@Post("assignments")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async createAssignment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateAssignmentInput & ActorBody,
	) {
		return {
			data: this.news.createAssignment(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("assignments")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async listAssignments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("authorId") authorId?: string,
		@Query("editorId") editorId?: string,
	) {
		return {
			data: this.news.listAssignments(orgId, { status, authorId, editorId }),
		};
	}

	@Post("assignments/publish-due")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async publishDue(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { now?: unknown } & ActorBody,
	) {
		const now =
			typeof body?.now === "number" && Number.isFinite(body.now)
				? body.now
				: undefined;
		return {
			data: this.news.publishDue(orgId, now, { actorId: body?.actorId }),
		};
	}

	@Get("assignments/:assignmentId")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async getAssignment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assignmentId") assignmentId: string,
	) {
		return { data: this.news.getAssignment(orgId, assignmentId) };
	}

	@Post("assignments/:assignmentId/transition")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async transitionAssignment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("assignmentId") assignmentId: string,
		@Body() body: TransitionAssignmentInput & ActorBody,
	) {
		return {
			data: this.news.transitionAssignment(orgId, assignmentId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── Blueprint (NEWS-07) ────────────────────────────────────────

	@Get("blueprint")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.read")
	async blueprint() {
		return { data: structuredClone(NEWS_BLUEPRINT) };
	}

	@Post("blueprint/register")
	@SetMetadata(MEDIA_PUBLISHING_PERMISSION, "media-publishing.manage")
	async registerBlueprint() {
		return { data: this.news.registerBlueprint() };
	}
}
