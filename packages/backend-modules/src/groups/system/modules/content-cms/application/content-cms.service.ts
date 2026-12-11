import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	matchesSearch,
	paginate,
	parsePageQuery,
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
	type ContentEntry,
	type ContentFieldDefinition,
	type ContentFieldType,
	type ContentType,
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

export interface CreateEntryInput {
	typeCode?: unknown;
	slug?: unknown;
	title?: unknown;
	locale?: unknown;
	fields?: unknown;
}

export interface UpdateEntryInput {
	title?: unknown;
	slug?: unknown;
	locale?: unknown;
	fields?: unknown;
	typeCode?: unknown;
}

export interface ListEntriesQuery {
	typeCode?: string;
	status?: string;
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
			status: "draft",
			createdBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertEntry(entry);
		this.audit(tenant, options, "cms.entry-created", entry.id, {
			typeCode,
			slug,
			locale,
			status: entry.status,
		});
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
					matchesSearch(query.search, entry.title, entry.slug),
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
		this.assertSlugFree(tenant, entry.typeCode, slug, locale, entry.id);

		const updated: ContentEntry = {
			...entry,
			title,
			slug,
			locale,
			fields,
			updatedAt: Date.now(),
		};
		this.store.updateEntry(updated);
		this.audit(tenant, options, "cms.entry-updated", entry.id, {
			typeCode: entry.typeCode,
			slug,
			locale,
			status: entry.status,
		});
		return updated;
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
		this.audit(tenant, options, "cms.entry-transitioned", entry.id, {
			typeCode: entry.typeCode,
			slug: entry.slug,
			from: entry.status,
			to: target,
		});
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

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "content-cms",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
