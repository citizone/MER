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
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ContentCmsService } from "../../application/content-cms.service";
import type {
	BlogCategoryInput,
	BlogTagInput,
	CreateContentTypeInput,
	CreateEntryInput,
	UpdateEntryInput,
} from "../../application/content-cms.service";
import { CONTENT_CMS_PERMISSION } from "./permission";
import { ManageProducts } from "../../../../../ecommerce/modules/catalog/application/manage-products";
import { validateCatalogRefs } from "../../../../../ecommerce/shared/catalog-ref-validation";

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
		@Inject(ManageProducts)
		private readonly catalog: ManageProducts,
	) {}

	/** Blog related products must exist in this tenant's catalog. */
	private async validateRelatedProducts(
		orgId: string,
		body: { relatedProductIds?: unknown } | undefined,
	): Promise<void> {
		if (!Array.isArray(body?.relatedProductIds)) return;
		const ids = body.relatedProductIds.filter(
			(id): id is string => typeof id === "string" && id.trim().length > 0,
		);
		if (ids.length > 0)
			await validateCatalogRefs(
				this.catalog,
				orgId,
				{ productIds: ids },
				"relatedProductIds",
			);
	}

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
		await this.validateRelatedProducts(orgId, body);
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
		@Query("categoryId") categoryId?: string,
		@Query("tagId") tagId?: string,
		@Query("featured") featured?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.cms.listEntries(orgId, {
				typeCode,
				status,
				locale,
				search,
				categoryId,
				tagId,
				featured:
					featured === "true" ? true : featured === "false" ? false : undefined,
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
		await this.validateRelatedProducts(orgId, body);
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

	// ── BLOG-01: post categories and tags ──────────────────────────

	@Get("categories")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.read")
	async listCategories(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.cms.listBlogCategories(orgId) };
	}

	@Post("categories")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async createCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BlogCategoryInput & ActorBody,
	) {
		return {
			data: this.cms.createBlogCategory(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Patch("categories/:categoryId")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async updateCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
		@Body() body: BlogCategoryInput & ActorBody,
	) {
		return {
			data: this.cms.updateBlogCategory(orgId, categoryId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("categories/:categoryId")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async deleteCategory(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("categoryId") categoryId: string,
		@Body() body?: ActorBody,
	) {
		return {
			data: this.cms.deleteBlogCategory(orgId, categoryId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("tags")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.read")
	async listTags(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.cms.listBlogTags(orgId) };
	}

	@Post("tags")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async createTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BlogTagInput & ActorBody,
	) {
		return {
			data: this.cms.createBlogTag(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Patch("tags/:tagId")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async updateTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tagId") tagId: string,
		@Body() body: BlogTagInput & ActorBody,
	) {
		return {
			data: this.cms.updateBlogTag(orgId, tagId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("tags/:tagId")
	@SetMetadata(CONTENT_CMS_PERMISSION, "content-cms.manage")
	async deleteTag(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("tagId") tagId: string,
		@Body() body?: ActorBody,
	) {
		return {
			data: this.cms.deleteBlogTag(orgId, tagId, {
				actorId: body?.actorId,
			}),
		};
	}
}
