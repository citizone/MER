import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	REDACTED,
	assertNonEmptyString,
	isSensitiveKey,
	matchesSearch,
	paginate,
	parsePageQuery,
	redactValue,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	CONTENT_FIELD_TYPES,
	DEFAULT_LOCALE,
	ENTRY_STATUSES,
	ENTRY_TRANSITIONS,
	FIELD_KEY_PATTERN,
	LOCALE_PATTERN,
	SLUG_PATTERN,
	type BlogCategory,
	type BlogTag,
	type ContentEntry,
	type ContentFieldDefinition,
	type ContentFieldType,
	type ContentType,
	type EntrySeo,
	type EntryStatus,
} from "../domain/content-cms";
import type { ContentCmsStore } from "./content-cms-store";

export interface ContentCmsServiceDeps {
	audit?: AuditStore;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface CreateContentTypeInput {
	code?: unknown;
	name?: unknown;
	fields?: unknown;
}

/** BLOG-01 presentation fields shared by entry create/update. */
export interface BlogPresentationInput {
	categoryIds?: unknown;
	tagIds?: unknown;
	relatedProductIds?: unknown;
	isFeatured?: unknown;
	featuredImage?: unknown;
	excerpt?: unknown;
	seo?: unknown;
}

export interface CreateEntryInput extends BlogPresentationInput {
	typeCode?: unknown;
	slug?: unknown;
	title?: unknown;
	locale?: unknown;
	fields?: unknown;
}

export interface UpdateEntryInput extends BlogPresentationInput {
	title?: unknown;
	slug?: unknown;
	locale?: unknown;
	fields?: unknown;
	typeCode?: unknown;
}

export interface BlogCategoryInput {
	name?: unknown;
	slug?: unknown;
	parentId?: unknown;
	description?: unknown;
	image?: unknown;
	seo?: unknown;
}

export interface BlogTagInput {
	name?: unknown;
	slug?: unknown;
	description?: unknown;
	image?: unknown;
	seo?: unknown;
}

export interface ListEntriesQuery {
	typeCode?: string;
	status?: string;
	/** BLOG-01 filters: entries assigned to this category/tag, or featured. */
	categoryId?: string;
	tagId?: string;
	featured?: boolean;
	/** Free-text search over title/slug (accent/whitespace/case-insensitive). */
	search?: string;
	locale?: string;
	page?: unknown;
	pageSize?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDateValue(value: string): boolean {
	const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (dateOnly) {
		const y = Number(dateOnly[1]);
		const m = Number(dateOnly[2]);
		const d = Number(dateOnly[3]);
		const date = new Date(Date.UTC(y, m - 1, d));
		return (
			date.getUTCFullYear() === y &&
			date.getUTCMonth() === m - 1 &&
			date.getUTCDate() === d
		);
	}
	// ISO datetime with an explicit time part.
	return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) &&
		!Number.isNaN(Date.parse(value));
}

function isValidMediaUrl(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/** Permalink derivation: strip Vietnamese diacritics, dash-join words. */
function slugifyBlogName(name: string): string {
	return name
		.replace(/[đĐ]/g, "d")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 200)
		.replace(/-+$/g, "");
}

/**
 * Headless CMS service (CMS-01 + CMS-04).
 *
 * Content types are defined per tenant with a field schema; every
 * definition error (duplicate key, select without options, unknown
 * field type, bad slug) is reported together in one
 * VALIDATION_FAILED. Entries are validated against their type's
 * schema the same way: missing required fields, wrong types, select
 * values outside options, media that is not a URL and unknown fields
 * all come back in a single details.fields list.
 *
 * Editorial rule: an entry is editable only in draft/in_review. A
 * published entry must be unpublished (published -> draft) before
 * editing, so live content never changes silently.
 */
export class ContentCmsService {
	constructor(
		private readonly store: ContentCmsStore,
		private readonly deps: ContentCmsServiceDeps = {},
	) {}

	// ── Content types (CMS-01) ─────────────────────────────────────

	createContentType(
		tenantId: string,
		input: CreateContentTypeInput,
		options: CallOptions = {},
	): ContentType {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();

		const code = typeof input?.code === "string" ? input.code.trim() : "";
		if (!SLUG_PATTERN.test(code)) {
			validator.add(
				"code",
				"INVALID_SLUG",
				"code must be a slug of lowercase letters, digits and dashes (e.g. bai-viet)",
			);
		}
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");

		const fields = this.validateFieldDefinitions(input?.fields, validator);
		validator.throwIfInvalid();

		if (this.store.getType(tenant, code)) {
			throw new ApiError(
				"CONTENT_TYPE_EXISTS",
				`Content type ${code} already exists in this site`,
				409,
				{ code },
			);
		}
		const now = Date.now();
		const type: ContentType = {
			id: randomUUID(),
			tenantId: tenant,
			code,
			name,
			fields,
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertType(type);
		this.audit(tenant, options, "cms.content-type-created", code, {
			code,
			name,
			fieldCount: fields.length,
			fieldKeys: fields.map((field) => field.key),
		});
		return type;
	}

	listContentTypes(tenantId: string): ContentType[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listTypes(tenant)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	getContentType(tenantId: string, code: string): ContentType {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const type = this.store.getType(
			tenant,
			assertNonEmptyString(code, "code"),
		);
		if (!type) {
			throw new ApiError(
				"CONTENT_TYPE_NOT_FOUND",
				`Content type ${code} does not exist in this site`,
				404,
				{ code },
			);
		}
		return type;
	}

	private validateFieldDefinitions(
		raw: unknown,
		validator: FieldValidator,
	): ContentFieldDefinition[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			validator.add("fields", "INVALID_TYPE", "fields must be an array of field definitions");
			return [];
		}
		const definitions: ContentFieldDefinition[] = [];
		const seenKeys = new Set<string>();
		raw.forEach((entry, index) => {
			const at = `fields[${index}]`;
			if (!isRecord(entry)) {
				validator.add(at, "INVALID_TYPE", `${at} must be a field definition object`);
				return;
			}
			const key = typeof entry.key === "string" ? entry.key.trim() : "";
			if (!FIELD_KEY_PATTERN.test(key)) {
				validator.add(
					`${at}.key`,
					"INVALID_SLUG",
					`${at}.key must be a slug starting with a lowercase letter (e.g. tieu-de-phu)`,
				);
			} else if (seenKeys.has(key)) {
				validator.add(`${at}.key`, "DUPLICATE_KEY", `Field ${key} is declared more than once`);
			}
			seenKeys.add(key);

			const label = typeof entry.label === "string" ? entry.label.trim() : "";
			if (!label) {
				validator.add(`${at}.label`, "REQUIRED", `${at}.label is required`);
			}

			const type = entry.type as ContentFieldType;
			if (!CONTENT_FIELD_TYPES.includes(type)) {
				validator.add(
					`${at}.type`,
					"INVALID_ENUM",
					`${at}.type must be one of: ${CONTENT_FIELD_TYPES.join(", ")}`,
				);
			}

			if (entry.required !== undefined && typeof entry.required !== "boolean") {
				validator.add(
					`${at}.required`,
					"INVALID_TYPE",
					`${at}.required must be true or false`,
				);
			}

			let options: string[] | undefined;
			if (type === "select") {
				const rawOptions = entry.options;
				if (
					!Array.isArray(rawOptions) ||
					rawOptions.length === 0 ||
					rawOptions.some(
						(option) => typeof option !== "string" || !option.trim(),
					)
				) {
					validator.add(
						`${at}.options`,
						"REQUIRED",
						`${at}.options is required for a select field and must be a non-empty array of strings`,
					);
				} else {
					options = rawOptions.map((option) => (option as string).trim());
					if (new Set(options).size !== options.length) {
						validator.add(
							`${at}.options`,
							"DUPLICATE_OPTION",
							`${at}.options has duplicate values`,
						);
					}
				}
			}

			definitions.push({
				key,
				label,
				type,
				required: entry.required === true,
				...(options ? { options } : {}),
			});
		});
		return definitions;
	}

	// ── Entries (CMS-01) ───────────────────────────────────────────

	createEntry(
		tenantId: string,
		input: CreateEntryInput,
		options: CallOptions = {},
	): ContentEntry {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const typeCode =
			typeof input?.typeCode === "string" ? input.typeCode.trim() : "";
		if (!typeCode) {
			validator.add("typeCode", "REQUIRED", "typeCode is required");
		}
		const slug = typeof input?.slug === "string" ? input.slug.trim() : "";
		if (!SLUG_PATTERN.test(slug)) {
			validator.add(
				"slug",
				"INVALID_SLUG",
				"slug must contain lowercase letters, digits and dashes (e.g. bai-viet-dau-tien)",
			);
		}
		const title = typeof input?.title === "string" ? input.title.trim() : "";
		if (!title) validator.add("title", "REQUIRED", "title is required");
		const locale = this.validateLocale(input?.locale, validator);
		validator.throwIfInvalid();

		const type = this.getContentType(tenant, typeCode);
		const fields = this.validateEntryFields(type, input?.fields);
		const presentation = this.validateBlogPresentation(tenant, input ?? {});
		this.assertSlugFree(tenant, typeCode, slug, locale);

		const now = Date.now();
		const entry: ContentEntry = {
			id: randomUUID(),
			tenantId: tenant,
			typeCode,
			slug,
			title,
			locale,
			fields,
			...presentation,
			status: "draft",
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertEntry(entry);
		this.audit(
			tenant,
			options,
			"cms.entry-created",
			entry.id,
			this.entrySnapshot(entry),
		);
		return entry;
	}

	getEntry(tenantId: string, entryId: string): ContentEntry {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const entry = this.store.getEntry(
			tenant,
			assertNonEmptyString(entryId, "entryId"),
		);
		if (!entry) {
			throw new ApiError(
				"ENTRY_NOT_FOUND",
				`Content entry ${entryId} does not exist in this site`,
				404,
				{ entryId },
			);
		}
		return entry;
	}

	listEntries(
		tenantId: string,
		query: ListEntriesQuery = {},
	): PaginatedResult<ContentEntry> {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (
			query.status !== undefined &&
			!ENTRY_STATUSES.includes(query.status as EntryStatus)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`status must be one of: ${ENTRY_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "status",
							code: "INVALID_ENUM",
							message: `status must be one of: ${ENTRY_STATUSES.join(", ")}`,
						},
					],
				},
			);
		}
		const filtered = this.store
			.listEntries(tenant)
			.filter(
				(entry) =>
					(!query.typeCode || entry.typeCode === query.typeCode) &&
					(!query.status || entry.status === query.status) &&
					(!query.locale || entry.locale === query.locale) &&
					(!query.categoryId ||
						(entry.categoryIds ?? []).includes(query.categoryId)) &&
					(!query.tagId || (entry.tagIds ?? []).includes(query.tagId)) &&
					(query.featured === undefined ||
						(entry.isFeatured === true) === query.featured) &&
					matchesSearch(query.search, entry.title, entry.slug, entry.excerpt),
			)
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
		const page = parsePageQuery(query);
		const start = (page.page - 1) * page.pageSize;
		return paginate(
			filtered.slice(start, start + page.pageSize),
			filtered.length,
			page,
		);
	}

	/**
	 * Partial update, only while draft/in_review. Provided fields are
	 * merged over the current values, then the whole entry is
	 * re-validated against the type schema.
	 */
	updateEntry(
		tenantId: string,
		entryId: string,
		input: UpdateEntryInput,
		options: CallOptions = {},
	): ContentEntry {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const entry = this.getEntry(tenant, entryId);
		if (entry.status !== "draft" && entry.status !== "in_review") {
			throw new ApiError(
				"ENTRY_NOT_EDITABLE",
				entry.status === "published"
					? "Entry is published and must be moved back to draft (published -> draft) before editing"
					: "Entry is archived cannot be edited",
				409,
				{ entryId: entry.id, status: entry.status },
			);
		}
		const validator = new FieldValidator();
		if (
			input?.typeCode !== undefined &&
			input.typeCode !== entry.typeCode
		) {
			validator.add(
				"typeCode",
				"IMMUTABLE",
				"typeCode cannot be changed after the entry is created",
			);
		}
		let title = entry.title;
		if (input?.title !== undefined) {
			title = typeof input.title === "string" ? input.title.trim() : "";
			if (!title) validator.add("title", "REQUIRED", "title is required");
		}
		let slug = entry.slug;
		if (input?.slug !== undefined) {
			slug = typeof input.slug === "string" ? input.slug.trim() : "";
			if (!SLUG_PATTERN.test(slug)) {
				validator.add(
					"slug",
					"INVALID_SLUG",
					"slug must contain lowercase letters, digits and dashes",
				);
			}
		}
		const locale =
			input?.locale === undefined
				? entry.locale
				: this.validateLocale(input.locale, validator);
		validator.throwIfInvalid();

		const type = this.getContentType(tenant, entry.typeCode);
		const merged = {
			...entry.fields,
			...(isRecord(input?.fields) ? input.fields : {}),
		};
		if (input?.fields !== undefined && !isRecord(input.fields)) {
			throw new ApiError("VALIDATION_FAILED", "fields must be an object", 400, {
				fields: [
					{ field: "fields", code: "INVALID_TYPE", message: "fields must be an object" },
				],
			});
		}
		const fields = this.validateEntryFields(type, merged);
		const presentation = this.validateBlogPresentation(
			tenant,
			input ?? {},
			entry,
		);
		this.assertSlugFree(tenant, entry.typeCode, slug, locale, entry.id);

		const updated: ContentEntry = {
			...entry,
			title,
			slug,
			locale,
			fields,
			...presentation,
			updatedAt: Date.now(),
		};
		this.store.updateEntry(updated);
		this.audit(
			tenant,
			options,
			"cms.entry-updated",
			entry.id,
			this.entrySnapshot(updated),
			this.entrySnapshot(entry),
		);
		return updated;
	}

	// ── BLOG-01: categories and tags ───────────────────────────────

	listBlogCategories(tenantId: string): BlogCategory[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listCategories(tenant)
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
	}

	createBlogCategory(
		tenantId: string,
		input: BlogCategoryInput,
		options: CallOptions = {},
	): BlogCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const cleaned = this.validateBlogCategory(tenant, input ?? {});
		this.assertBlogSlugFree(tenant, "category", cleaned.slug);
		const now = Date.now();
		const category: BlogCategory = {
			id: randomUUID(),
			tenantId: tenant,
			...cleaned,
			createdAt: now,
			updatedAt: now,
		};
		this.store.upsertCategory(category);
		this.audit(
			tenant,
			options,
			"cms.blog-category-created",
			category.id,
			this.categorySnapshot(category),
		);
		return category;
	}

	updateBlogCategory(
		tenantId: string,
		categoryId: string,
		input: BlogCategoryInput,
		options: CallOptions = {},
	): BlogCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.store.getCategory(tenant, categoryId);
		if (!existing) {
			throw new ApiError(
				"BLOG_CATEGORY_NOT_FOUND",
				`Blog category ${categoryId} does not exist in this site`,
				404,
				{ categoryId },
			);
		}
		const cleaned = this.validateBlogCategory(
			tenant,
			{
				name: input?.name ?? existing.name,
				slug: input?.slug ?? existing.slug,
				parentId:
					input?.parentId === undefined
						? existing.parentId
						: input.parentId,
				description: input?.description ?? existing.description,
				image: input?.image ?? existing.image,
				seo: input?.seo ?? existing.seo,
			},
			categoryId,
		);
		this.assertBlogSlugFree(tenant, "category", cleaned.slug, categoryId);
		const updated: BlogCategory = {
			...existing,
			...cleaned,
			updatedAt: Date.now(),
		};
		this.store.upsertCategory(updated);
		this.audit(
			tenant,
			options,
			"cms.blog-category-updated",
			categoryId,
			this.categorySnapshot(updated),
			this.categorySnapshot(existing),
		);
		return updated;
	}

	deleteBlogCategory(
		tenantId: string,
		categoryId: string,
		options: CallOptions = {},
	): BlogCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.store.getCategory(tenant, categoryId);
		if (!existing) {
			throw new ApiError(
				"BLOG_CATEGORY_NOT_FOUND",
				`Blog category ${categoryId} does not exist in this site`,
				404,
				{ categoryId },
			);
		}
		const childCount = this.store
			.listCategories(tenant)
			.filter((child) => child.parentId === categoryId).length;
		const assignedEntryCount = this.store
			.listEntries(tenant)
			.filter((entry) => entry.categoryIds?.includes(categoryId)).length;
		// Children move to the root instead of dangling; entries lose
		// the assignment so no post points at a deleted category.
		for (const child of this.store.listCategories(tenant)) {
			if (child.parentId === categoryId) {
				this.store.upsertCategory({
					...child,
					parentId: undefined,
					updatedAt: Date.now(),
				});
			}
		}
		this.stripEntryAssignment(tenant, "categoryIds", categoryId);
		this.store.deleteCategory(tenant, categoryId);
		this.audit(
			tenant,
			options,
			"cms.blog-category-deleted",
			categoryId,
			{
				...this.categorySnapshot(existing),
				deleted: true,
				reparentedChildCount: childCount,
				unassignedEntryCount: assignedEntryCount,
			},
			this.categorySnapshot(existing),
		);
		return existing;
	}

	listBlogTags(tenantId: string): BlogTag[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listTags(tenant)
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
	}

	createBlogTag(
		tenantId: string,
		input: BlogTagInput,
		options: CallOptions = {},
	): BlogTag {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const cleaned = this.validateBlogTag(input ?? {});
		this.assertBlogSlugFree(tenant, "tag", cleaned.slug);
		const now = Date.now();
		const tag: BlogTag = {
			id: randomUUID(),
			tenantId: tenant,
			...cleaned,
			createdAt: now,
			updatedAt: now,
		};
		this.store.upsertTag(tag);
		this.audit(
			tenant,
			options,
			"cms.blog-tag-created",
			tag.id,
			this.tagSnapshot(tag),
		);
		return tag;
	}

	updateBlogTag(
		tenantId: string,
		tagId: string,
		input: BlogTagInput,
		options: CallOptions = {},
	): BlogTag {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.store.getTag(tenant, tagId);
		if (!existing) {
			throw new ApiError(
				"BLOG_TAG_NOT_FOUND",
				`Blog tag ${tagId} does not exist in this site`,
				404,
				{ tagId },
			);
		}
		const cleaned = this.validateBlogTag({
			name: input?.name ?? existing.name,
			slug: input?.slug ?? existing.slug,
			description: input?.description ?? existing.description,
			image: input?.image ?? existing.image,
			seo: input?.seo ?? existing.seo,
		});
		this.assertBlogSlugFree(tenant, "tag", cleaned.slug, tagId);
		const updated: BlogTag = { ...existing, ...cleaned, updatedAt: Date.now() };
		this.store.upsertTag(updated);
		this.audit(
			tenant,
			options,
			"cms.blog-tag-updated",
			tagId,
			this.tagSnapshot(updated),
			this.tagSnapshot(existing),
		);
		return updated;
	}

	deleteBlogTag(
		tenantId: string,
		tagId: string,
		options: CallOptions = {},
	): BlogTag {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.store.getTag(tenant, tagId);
		if (!existing) {
			throw new ApiError(
				"BLOG_TAG_NOT_FOUND",
				`Blog tag ${tagId} does not exist in this site`,
				404,
				{ tagId },
			);
		}
		const assignedEntryCount = this.store
			.listEntries(tenant)
			.filter((entry) => entry.tagIds?.includes(tagId)).length;
		this.stripEntryAssignment(tenant, "tagIds", tagId);
		this.store.deleteTag(tenant, tagId);
		this.audit(
			tenant,
			options,
			"cms.blog-tag-deleted",
			tagId,
			{
				...this.tagSnapshot(existing),
				deleted: true,
				unassignedEntryCount: assignedEntryCount,
			},
			this.tagSnapshot(existing),
		);
		return existing;
	}

	private validateBlogCategory(
		tenant: string,
		input: BlogCategoryInput,
		selfId?: string,
	): Omit<BlogCategory, "id" | "tenantId" | "createdAt" | "updatedAt"> {
		const validator = new FieldValidator();
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");
		const slug = this.validateBlogSlug(input?.slug, name, validator);
		let parentId: string | undefined;
		if (
			input?.parentId !== undefined &&
			input.parentId !== null &&
			input.parentId !== ""
		) {
			parentId = String(input.parentId);
			if (parentId === selfId) {
				validator.add(
					"parentId",
					"INVALID_PARENT",
					"a category cannot be its own parent",
				);
			} else if (!this.store.getCategory(tenant, parentId)) {
				validator.add(
					"parentId",
					"NOT_FOUND",
					"parentId must be an existing blog category",
				);
			} else if (selfId && this.isCategoryDescendant(tenant, parentId, selfId)) {
				validator.add(
					"parentId",
					"INVALID_PARENT",
					"a category cannot be moved under its own descendant",
				);
			}
		}
		const description = this.validateOptionalText(
			input?.description,
			"description",
			1000,
			validator,
		);
		const image = this.validateOptionalImage(input?.image, "image", validator);
		const seo = this.validateEntrySeo(input?.seo, validator);
		validator.throwIfInvalid();
		return { name, slug, parentId, description, image, seo };
	}

	private validateBlogTag(
		input: BlogTagInput,
	): Omit<BlogTag, "id" | "tenantId" | "createdAt" | "updatedAt"> {
		const validator = new FieldValidator();
		const name = typeof input?.name === "string" ? input.name.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");
		const slug = this.validateBlogSlug(input?.slug, name, validator);
		const description = this.validateOptionalText(
			input?.description,
			"description",
			1000,
			validator,
		);
		const image = this.validateOptionalImage(input?.image, "image", validator);
		const seo = this.validateEntrySeo(input?.seo, validator);
		validator.throwIfInvalid();
		return { name, slug, description, image, seo };
	}

	private isCategoryDescendant(
		tenant: string,
		candidateParentId: string,
		categoryId: string,
	): boolean {
		const visited = new Set<string>();
		let current: string | undefined = candidateParentId;
		while (current && !visited.has(current)) {
			if (current === categoryId) return true;
			visited.add(current);
			current = this.store.getCategory(tenant, current)?.parentId;
		}
		return false;
	}

	private assertBlogSlugFree(
		tenant: string,
		kind: "category" | "tag",
		slug: string,
		exceptId?: string,
	): void {
		const items =
			kind === "category"
				? this.store.listCategories(tenant)
				: this.store.listTags(tenant);
		const clash = items.find(
			(item) => item.slug === slug && item.id !== exceptId,
		);
		if (clash) {
			throw new ApiError(
				kind === "category" ? "BLOG_CATEGORY_SLUG_EXISTS" : "BLOG_TAG_SLUG_EXISTS",
				`Slug ${slug} already exists for a blog ${kind} in this site`,
				409,
				{ slug },
			);
		}
	}

	private stripEntryAssignment(
		tenant: string,
		field: "categoryIds" | "tagIds",
		id: string,
	): void {
		for (const entry of this.store.listEntries(tenant)) {
			if (entry[field]?.includes(id)) {
				this.store.updateEntry({
					...entry,
					[field]: entry[field]!.filter((entryId) => entryId !== id),
					updatedAt: Date.now(),
				});
			}
		}
	}

	/** Slug from the editor, or derived from the name when omitted. */
	private validateBlogSlug(
		raw: unknown,
		name: string,
		validator: FieldValidator,
	): string {
		const supplied = typeof raw === "string" ? raw.trim() : "";
		const slug = slugifyBlogName(supplied || name);
		if (!SLUG_PATTERN.test(slug)) {
			validator.add(
				"slug",
				"INVALID_SLUG",
				"slug must contain lowercase letters, digits and dashes",
			);
		}
		return slug;
	}

	private validateOptionalText(
		raw: unknown,
		field: string,
		maxLength: number,
		validator: FieldValidator,
	): string | undefined {
		if (raw === undefined || raw === null || raw === "") return undefined;
		if (typeof raw !== "string") {
			validator.add(field, "INVALID_TYPE", `${field} must be a string`);
			return undefined;
		}
		const trimmed = raw.trim();
		if (trimmed.length > maxLength) {
			validator.add(
				field,
				"TOO_LONG",
				`${field} must be at most ${maxLength} characters`,
			);
		}
		return trimmed.length > 0 ? trimmed : undefined;
	}

	private validateOptionalImage(
		raw: unknown,
		field: string,
		validator: FieldValidator,
	): string | undefined {
		if (raw === undefined || raw === null || raw === "") return undefined;
		if (
			typeof raw !== "string" ||
			!(isValidMediaUrl(raw.trim()) || raw.trim().startsWith("/"))
		) {
			validator.add(
				field,
				"INVALID_URL",
				`${field} must be an http/https image URL or a site path`,
			);
			return undefined;
		}
		return raw.trim();
	}

	private validateEntrySeo(
		raw: unknown,
		validator: FieldValidator,
	): EntrySeo | undefined {
		if (raw === undefined || raw === null) return undefined;
		if (!isRecord(raw)) {
			validator.add("seo", "INVALID_TYPE", "seo must be an object");
			return undefined;
		}
		if (raw.index !== undefined && typeof raw.index !== "boolean") {
			validator.add("seo.index", "INVALID_TYPE", "seo.index must be true or false");
		}
		const seo: EntrySeo = {
			title: this.validateOptionalText(raw.title, "seo.title", 255, validator),
			description: this.validateOptionalText(
				raw.description,
				"seo.description",
				500,
				validator,
			),
			image: this.validateOptionalImage(raw.image, "seo.image", validator),
			index: raw.index as boolean | undefined,
		};
		return Object.values(seo).some((value) => value !== undefined)
			? seo
			: undefined;
	}

	/**
	 * BLOG-01 presentation fields of an entry. Provided values replace
	 * the stored ones; omitted values keep the current entry's (on
	 * update) or stay absent (on create). Category/tag ids must exist.
	 */
	private validateBlogPresentation(
		tenant: string,
		input: BlogPresentationInput,
		current?: ContentEntry,
	): Pick<
		ContentEntry,
		| "categoryIds"
		| "tagIds"
		| "relatedProductIds"
		| "isFeatured"
		| "featuredImage"
		| "excerpt"
		| "seo"
	> {
		const validator = new FieldValidator();
		const idList = (
			raw: unknown,
			field: "categoryIds" | "tagIds",
		): string[] | undefined => {
			if (raw === undefined) return current?.[field];
			if (!Array.isArray(raw) || raw.some((id) => typeof id !== "string" || !id.trim())) {
				validator.add(field, "INVALID_TYPE", `${field} must be an array of ids`);
				return current?.[field];
			}
			const ids = [...new Set(raw.map((id) => (id as string).trim()))];
			for (const id of ids) {
				const exists =
					field === "categoryIds"
						? this.store.getCategory(tenant, id)
						: this.store.getTag(tenant, id);
				if (!exists) {
					validator.add(
						field,
						"NOT_FOUND",
						`${field} references unknown id ${id}`,
					);
				}
			}
			return ids;
		};
		if (
			input?.isFeatured !== undefined &&
			typeof input.isFeatured !== "boolean"
		) {
			validator.add(
				"isFeatured",
				"INVALID_TYPE",
				"isFeatured must be true or false",
			);
		}
		const relatedProductIds = ((): string[] | undefined => {
			const raw = input?.relatedProductIds;
			if (raw === undefined) return current?.relatedProductIds;
			if (
				!Array.isArray(raw) ||
				raw.some((id) => typeof id !== "string" || !id.trim() || id.length > 128)
			) {
				validator.add(
					"relatedProductIds",
					"INVALID_TYPE",
					"relatedProductIds must be an array of catalog product ids",
				);
				return current?.relatedProductIds;
			}
			const ids = [...new Set(raw.map((id) => (id as string).trim()))];
			if (ids.length > 24)
				validator.add(
					"relatedProductIds",
					"TOO_MANY",
					"relatedProductIds is at most 24 products",
				);
			return ids;
		})();
		const presentation = {
			categoryIds: idList(input?.categoryIds, "categoryIds"),
			tagIds: idList(input?.tagIds, "tagIds"),
			relatedProductIds,
			isFeatured:
				input?.isFeatured === undefined
					? current?.isFeatured
					: (input.isFeatured as boolean),
			featuredImage:
				input?.featuredImage === undefined
					? current?.featuredImage
					: this.validateOptionalImage(
							input.featuredImage,
							"featuredImage",
							validator,
						),
			excerpt:
				input?.excerpt === undefined
					? current?.excerpt
					: this.validateOptionalText(
							input.excerpt,
							"excerpt",
							1000,
							validator,
						),
			seo:
				input?.seo === undefined
					? current?.seo
					: this.validateEntrySeo(input.seo, validator),
		};
		validator.throwIfInvalid();
		return presentation;
	}

	// ── Editorial workflow (CMS-04) ────────────────────────────────

	transitionEntry(
		tenantId: string,
		entryId: string,
		to: unknown,
		options: CallOptions = {},
	): ContentEntry {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const entry = this.getEntry(tenant, entryId);
		if (!ENTRY_STATUSES.includes(to as EntryStatus)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`to must be one of: ${ENTRY_STATUSES.join(", ")}`,
				400,
				{
					fields: [
						{
							field: "to",
							code: "INVALID_ENUM",
							message: `to must be one of: ${ENTRY_STATUSES.join(", ")}`,
						},
					],
				},
			);
		}
		const target = to as EntryStatus;
		const allowed = ENTRY_TRANSITIONS[entry.status];
		if (!allowed.includes(target)) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot transition from ${entry.status} sang ${target}` +
					(allowed.length > 0
						? `; allowed transitions: ${allowed.join(", ")}`
						: "; this status is the final workflow status"),
				409,
				{ entryId: entry.id, from: entry.status, to: target, allowed },
			);
		}
		const now = Date.now();
		const updated: ContentEntry = {
			...entry,
			status: target,
			updatedAt: now,
			...(target === "published"
				? { publishedAt: now, publishedBy: options.actorId ?? "system" }
				: {}),
			// Unpublishing clears the publication stamp so a later
			// re-publish records its own time and actor.
			...(entry.status === "published" && target === "draft"
				? { publishedAt: undefined, publishedBy: undefined }
				: {}),
		};
		this.store.updateEntry(updated);
		this.audit(
			tenant,
			options,
			"cms.entry-transitioned",
			entry.id,
			{
				...this.entrySnapshot(updated),
				from: entry.status,
				to: target,
			},
			this.entrySnapshot(entry),
		);
		return updated;
	}

	// ── Helpers ────────────────────────────────────────────────────

	private validateLocale(raw: unknown, validator: FieldValidator): string {
		if (raw === undefined) return DEFAULT_LOCALE;
		const locale = typeof raw === "string" ? raw.trim() : "";
		if (!LOCALE_PATTERN.test(locale)) {
			validator.add(
				"locale",
				"INVALID_LOCALE",
				"locale must be in the form vi or vi-VN",
			);
			return DEFAULT_LOCALE;
		}
		return locale;
	}

	private assertSlugFree(
		tenantId: string,
		typeCode: string,
		slug: string,
		locale: string,
		exceptEntryId?: string,
	): void {
		const clash = this.store
			.listEntries(tenantId)
			.find(
				(entry) =>
					entry.id !== exceptEntryId &&
					entry.typeCode === typeCode &&
					entry.slug === slug &&
					entry.locale === locale,
			);
		if (clash) {
			throw new ApiError(
				"ENTRY_SLUG_EXISTS",
				`Slug ${slug} already exists in type ${typeCode} (${locale}) of this site`,
				409,
				{ typeCode, slug, locale },
			);
		}
	}

	/** Validates entry values against the schema; all errors at once. */
	private validateEntryFields(
		type: ContentType,
		raw: unknown,
	): Record<string, unknown> {
		const validator = new FieldValidator();
		if (raw !== undefined && !isRecord(raw)) {
			validator.add("fields", "INVALID_TYPE", "fields must be an object");
			validator.throwIfInvalid();
		}
		const values: Record<string, unknown> = isRecord(raw) ? { ...raw } : {};
		const known = new Set(type.fields.map((field) => field.key));
		for (const key of Object.keys(values)) {
			if (!known.has(key)) {
				validator.add(
					`fields.${key}`,
					"UNKNOWN_FIELD",
					`Field ${key} is not in schema of type ${type.code}`,
				);
			}
		}
		for (const field of type.fields) {
			const value = values[field.key];
			const at = `fields.${field.key}`;
			const missing =
				value === undefined ||
				value === null ||
				(typeof value === "string" && value.trim() === "");
			if (missing) {
				if (field.required) {
					validator.add(at, "REQUIRED", `${field.label} is required`);
				}
				delete values[field.key];
				continue;
			}
			switch (field.type) {
				case "text":
				case "richtext":
					if (typeof value !== "string") {
						validator.add(at, "INVALID_TYPE", `${field.label} must be a text string`);
					}
					break;
				case "number":
					if (typeof value !== "number" || !Number.isFinite(value)) {
						validator.add(at, "INVALID_TYPE", `${field.label} must be a number`);
					}
					break;
				case "boolean":
					if (typeof value !== "boolean") {
						validator.add(at, "INVALID_TYPE", `${field.label} must be true or false`);
					}
					break;
				case "date":
					if (typeof value !== "string" || !isValidDateValue(value.trim())) {
						validator.add(
							at,
							"INVALID_DATE",
							`${field.label} must be a valid date (YYYY-MM-DD)`,
						);
					}
					break;
				case "select":
					if (
						typeof value !== "string" ||
						!(field.options ?? []).includes(value)
					) {
						validator.add(
							at,
							"INVALID_OPTION",
							`${field.label} must be one of: ${(field.options ?? []).join(", ")}`,
						);
					}
					break;
				case "media":
					if (typeof value !== "string" || !isValidMediaUrl(value.trim())) {
						validator.add(
							at,
							"INVALID_URL",
							`${field.label} must be an http/https media file URL`,
						);
					}
					break;
			}
		}
		validator.throwIfInvalid();
		return values;
	}

	// ── Audit (before/after allowlist snapshots) ────────────────────

	/**
	 * Entry field values are editor-supplied: a field keyed like a
	 * credential (api-token, secret, …) is masked before it reaches
	 * the trail so neither snapshot nor diff can leak it, and long
	 * rich-text values are truncated to keep events bounded.
	 */
	private maskedFields(
		fields: Record<string, unknown>,
	): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(fields ?? {})) {
			if (isSensitiveKey(key) || /credential|private|auth/i.test(key)) {
				out[key] = REDACTED;
			} else if (typeof value === "string") {
				out[key] = value.length > 500 ? `${value.slice(0, 500)}…` : value;
			} else {
				out[key] = redactValue(value);
			}
		}
		return out;
	}

	private entrySnapshot(entry: ContentEntry): Record<string, unknown> {
		return {
			typeCode: entry.typeCode,
			slug: entry.slug,
			title: entry.title,
			locale: entry.locale,
			status: entry.status,
			fields: this.maskedFields(entry.fields),
			categoryIds: [...(entry.categoryIds ?? [])],
			tagIds: [...(entry.tagIds ?? [])],
			relatedProductIds: [...(entry.relatedProductIds ?? [])],
			isFeatured: entry.isFeatured === true,
			featuredImage: entry.featuredImage ?? null,
			excerpt: entry.excerpt ?? null,
			seoTitle: entry.seo?.title ?? null,
			seoIndex: entry.seo?.index ?? null,
			publishedBy: entry.publishedBy ?? null,
		};
	}

	private categorySnapshot(
		category: BlogCategory,
	): Record<string, unknown> {
		return {
			slug: category.slug,
			name: category.name,
			parentId: category.parentId ?? null,
			description: category.description ?? null,
			image: category.image ?? null,
			seoTitle: category.seo?.title ?? null,
		};
	}

	private tagSnapshot(tag: BlogTag): Record<string, unknown> {
		return {
			slug: tag.slug,
			name: tag.name,
			description: tag.description ?? null,
			image: tag.image ?? null,
			seoTitle: tag.seo?.title ?? null,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "content-cms",
			objectId,
			module: "content-cms",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
