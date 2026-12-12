import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	isValidEmail,
	matchesSearch,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import {
	MER_PLATFORM_COLOR_PATTERN,
	MER_PLATFORM_ITEM_DATA_FIELDS,
	MER_PLATFORM_ITEM_KINDS,
	MER_PLATFORM_ITEM_STATUSES,
	MER_PLATFORM_ITEM_TRANSITIONS,
	MER_PLATFORM_LOCALES,
	MER_PLATFORM_SITE_KEY_PATTERN,
	MER_PLATFORM_SLUG_PATTERN,
	defaultMerPlatformSettings,
	type MerPlatformHistoryEntry,
	type MerPlatformItem,
	type MerPlatformItemKind,
	type MerPlatformItemStatus,
	type MerPlatformLocale,
	type MerPlatformSettings,
	type MerPlatformSettingsDocument,
} from "../domain/mer-platform";
import type { MerPlatformStore } from "./mer-platform-store";

export interface MerPlatformServiceDeps {
	audit?: AuditStore;
}

export interface MerPlatformCallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface MerPlatformItemInput {
	kind?: unknown;
	slug?: unknown;
	locale?: unknown;
	title?: unknown;
	summary?: unknown;
	body?: unknown;
	data?: unknown;
	sortOrder?: unknown;
	status?: unknown;
}

export interface ListMerPlatformItemsQuery {
	kind?: string;
	status?: string;
	locale?: string;
	/** Free-text search over title/slug/summary (accent-insensitive). */
	search?: string;
	page?: unknown;
	pageSize?: unknown;
}

export interface MerPlatformDashboard {
	siteKey: string;
	domain: string;
	publishedVersion: number;
	publishedAt?: number;
	settingsPublished: boolean;
	hasUnpublishedChanges: boolean;
	itemCounts: Record<string, number>;
	statusCounts: Record<string, number>;
	recentHistory: MerPlatformHistoryEntry[];
}

export interface MerPlatformPublicContent {
	siteKey: string;
	domain: string;
	siteName: string;
	version: number;
	publishedAt?: number;
	settings: MerPlatformSettingsDocument;
	items: Record<MerPlatformItemKind, MerPlatformItem[]>;
}

const MAX_TEXT = 20_000;
const MAX_TITLE = 300;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SCRIPT_PATTERN = /<\s*script|javascript\s*:|on\w+\s*=/i;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeUrl(value: string): boolean {
	if (value.startsWith("/") && !value.startsWith("//")) {
		return !SCRIPT_PATTERN.test(value);
	}
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/**
 * MER Platform site administration service. Settings are edited as a
 * draft and only reach the public frontend on publish; items follow
 * draft -> published -> archived. Every write is validated as a whole
 * (all field errors together), script-bearing text and dangerous keys
 * are refused, site keys are unique across tenants, and every change
 * lands in the module history plus the shared audit store.
 */
export class MerPlatformService {
	constructor(
		private readonly store: MerPlatformStore,
		private readonly deps: MerPlatformServiceDeps = {},
	) {}

	// ── Dashboard / settings ───────────────────────────────────────

	dashboard(tenantId: string): MerPlatformDashboard {
		const tenant = this.tenant(tenantId);
		const settings = this.ensureSettings(tenant);
		const items = this.store.listItems(tenant);
		const itemCounts: Record<string, number> = {};
		const statusCounts: Record<string, number> = {};
		for (const kind of MER_PLATFORM_ITEM_KINDS) itemCounts[kind] = 0;
		for (const status of MER_PLATFORM_ITEM_STATUSES) statusCounts[status] = 0;
		for (const item of items) {
			itemCounts[item.kind] = (itemCounts[item.kind] ?? 0) + 1;
			statusCounts[item.status] = (statusCounts[item.status] ?? 0) + 1;
		}
		return {
			siteKey: settings.draft.siteKey,
			domain: settings.draft.domain,
			publishedVersion: settings.publishedVersion,
			publishedAt: settings.publishedAt,
			settingsPublished: settings.published !== undefined,
			hasUnpublishedChanges:
				JSON.stringify(settings.draft) !==
				JSON.stringify(settings.published ?? null),
			itemCounts,
			statusCounts,
			recentHistory: this.listHistory(tenant).slice(0, 10),
		};
	}

	getSettings(tenantId: string): MerPlatformSettings {
		return this.ensureSettings(this.tenant(tenantId));
	}

	/** Replace the draft settings document (partial sections merge). */
	updateSettings(
		tenantId: string,
		input: unknown,
		options: MerPlatformCallOptions = {},
	): MerPlatformSettings {
		const tenant = this.tenant(tenantId);
		const current = this.ensureSettings(tenant);
		const validator = new FieldValidator();
		if (!isRecord(input)) {
			validator.add("settings", "INVALID_TYPE", "settings must be an object");
			validator.throwIfInvalid();
		}
		const merged = this.mergeSettings(current.draft, input as Record<string, unknown>, validator);
		validator.throwIfInvalid();
		this.assertSiteKeyAvailable(tenant, merged.siteKey);
		const now = Date.now();
		const next: MerPlatformSettings = {
			...current,
			draft: merged,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.saveSettings(next);
		this.record(tenant, options, "settings.updated", "settings", tenant, `Updated draft settings for ${merged.siteKey}`);
		return next;
	}

	publishSettings(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): MerPlatformSettings {
		const tenant = this.tenant(tenantId);
		const current = this.ensureSettings(tenant);
		this.assertSiteKeyAvailable(tenant, current.draft.siteKey);
		const now = Date.now();
		const next: MerPlatformSettings = {
			...current,
			published: JSON.parse(JSON.stringify(current.draft)) as MerPlatformSettingsDocument,
			publishedVersion: current.publishedVersion + 1,
			publishedAt: now,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.saveSettings(next);
		this.record(tenant, options, "settings.published", "settings", tenant, `Published settings version ${next.publishedVersion} for ${next.draft.siteKey}`);
		return next;
	}

	unpublishSettings(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): MerPlatformSettings {
		const tenant = this.tenant(tenantId);
		const current = this.ensureSettings(tenant);
		const next: MerPlatformSettings = {
			...current,
			published: undefined,
			publishedAt: undefined,
			updatedBy: options.actorId,
			updatedAt: Date.now(),
		};
		this.store.saveSettings(next);
		this.record(tenant, options, "settings.unpublished", "settings", tenant, `Unpublished settings for ${next.draft.siteKey}`);
		return next;
	}

	// ── Items ──────────────────────────────────────────────────────

	createItem(
		tenantId: string,
		input: MerPlatformItemInput,
		options: MerPlatformCallOptions = {},
	): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		this.ensureSettings(tenant);
		const validator = new FieldValidator();
		const parsed = this.parseItem(input, validator, true);
		validator.throwIfInvalid();
		this.assertSlugAvailable(tenant, parsed.kind, parsed.locale, parsed.slug);
		const now = Date.now();
		const item: MerPlatformItem = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			status: "draft",
			version: 1,
			createdBy: options.actorId,
			updatedBy: options.actorId,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertItem(item);
		this.record(tenant, options, "item.created", "item", item.id, `Created ${item.kind} ${item.slug} (${item.locale})`);
		return item;
	}

	listItems(
		tenantId: string,
		query: ListMerPlatformItemsQuery = {},
	): PaginatedResult<MerPlatformItem> {
		const tenant = this.tenant(tenantId);
		const validator = new FieldValidator();
		if (query.kind && !MER_PLATFORM_ITEM_KINDS.includes(query.kind as MerPlatformItemKind)) {
			validator.add("kind", "INVALID_ENUM", `kind must be one of: ${MER_PLATFORM_ITEM_KINDS.join(", ")}`);
		}
		if (query.status && !MER_PLATFORM_ITEM_STATUSES.includes(query.status as MerPlatformItemStatus)) {
			validator.add("status", "INVALID_ENUM", `status must be one of: ${MER_PLATFORM_ITEM_STATUSES.join(", ")}`);
		}
		if (query.locale && !MER_PLATFORM_LOCALES.includes(query.locale as MerPlatformLocale)) {
			validator.add("locale", "INVALID_ENUM", "locale must be vi or en");
		}
		validator.throwIfInvalid();
		const rows = this.store
			.listItems(tenant)
			.filter((item) => !query.kind || item.kind === query.kind)
			.filter((item) => !query.status || item.status === query.status)
			.filter((item) => !query.locale || item.locale === query.locale)
			.filter((item) => matchesSearch(query.search, item.title, item.slug, item.summary, item.kind))
			.sort((a, b) => b.updatedAt - a.updatedAt || a.sortOrder - b.sortOrder);
		const pageQuery = parsePageQuery({ page: query.page, pageSize: query.pageSize });
		return paginate(rows.slice((pageQuery.page - 1) * pageQuery.pageSize, pageQuery.page * pageQuery.pageSize), rows.length, pageQuery);
	}

	getItem(tenantId: string, itemId: string): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		const item = this.store.getItem(tenant, assertNonEmptyString(itemId, "itemId"));
		if (!item) {
			throw new ApiError("MER_PLATFORM_ITEM_NOT_FOUND", "Content item does not exist in this site", 404, { itemId });
		}
		return item;
	}

	updateItem(
		tenantId: string,
		itemId: string,
		input: MerPlatformItemInput,
		options: MerPlatformCallOptions = {},
	): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		const existing = this.getItem(tenant, itemId);
		const validator = new FieldValidator();
		const parsed = this.parseItem(
			{
				kind: existing.kind,
				slug: input?.slug ?? existing.slug,
				locale: input?.locale ?? existing.locale,
				title: input?.title ?? existing.title,
				summary: input?.summary ?? existing.summary,
				body: input?.body ?? existing.body,
				data: input?.data ?? existing.data,
				sortOrder: input?.sortOrder ?? existing.sortOrder,
			},
			validator,
			true,
		);
		validator.throwIfInvalid();
		this.assertSlugAvailable(tenant, parsed.kind, parsed.locale, parsed.slug, existing.id);
		const next: MerPlatformItem = {
			...existing,
			...parsed,
			version: existing.version + 1,
			updatedBy: options.actorId,
			updatedAt: Date.now(),
		};
		this.store.updateItem(next);
		this.record(tenant, options, "item.updated", "item", next.id, `Updated ${next.kind} ${next.slug} (${next.locale})`);
		return next;
	}

	deleteItem(
		tenantId: string,
		itemId: string,
		options: MerPlatformCallOptions = {},
	): { deleted: true; id: string } {
		const tenant = this.tenant(tenantId);
		const existing = this.getItem(tenant, itemId);
		this.store.deleteItem(tenant, existing.id);
		this.record(tenant, options, "item.deleted", "item", existing.id, `Deleted ${existing.kind} ${existing.slug} (${existing.locale})`);
		return { deleted: true, id: existing.id };
	}

	transitionItem(
		tenantId: string,
		itemId: string,
		to: unknown,
		options: MerPlatformCallOptions = {},
	): MerPlatformItem {
		const tenant = this.tenant(tenantId);
		const existing = this.getItem(tenant, itemId);
		const validator = new FieldValidator();
		if (!MER_PLATFORM_ITEM_STATUSES.includes(to as MerPlatformItemStatus)) {
			validator.add("to", "INVALID_ENUM", `to must be one of: ${MER_PLATFORM_ITEM_STATUSES.join(", ")}`);
		}
		validator.throwIfInvalid();
		const target = to as MerPlatformItemStatus;
		if (!MER_PLATFORM_ITEM_TRANSITIONS[existing.status].includes(target)) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot move a ${existing.status} item to ${target}`,
				409,
				{ from: existing.status, to: target },
			);
		}
		const now = Date.now();
		const next: MerPlatformItem = {
			...existing,
			status: target,
			publishedAt: target === "published" ? now : existing.publishedAt,
			version: existing.version + 1,
			updatedBy: options.actorId,
			updatedAt: now,
		};
		this.store.updateItem(next);
		this.record(tenant, options, "item.transitioned", "item", next.id, `Moved ${next.kind} ${next.slug} to ${target}`);
		return next;
	}

	listHistory(tenantId: string): MerPlatformHistoryEntry[] {
		const tenant = this.tenant(tenantId);
		return this.store
			.listHistory(tenant)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/**
	 * Idempotent seed of the shipped MER site content (settings + home
	 * FAQ/pricing/menu/SEO items, vi + en) so an admin starts from what
	 * the public site already shows. Existing slugs are left untouched.
	 */
	seedDefaults(
		tenantId: string,
		options: MerPlatformCallOptions = {},
	): { created: number; skipped: number; publishedVersion: number } {
		const tenant = this.tenant(tenantId);
		const settings = this.ensureSettings(tenant);
		if (!settings.published) this.publishSettings(tenant, options);
		let created = 0;
		let skipped = 0;
		for (const seed of seedItems()) {
			const exists = this.store
				.listItems(tenant)
				.some((item) => item.kind === seed.kind && item.locale === seed.locale && item.slug === seed.slug);
			if (exists) {
				skipped += 1;
				continue;
			}
			const item = this.createItem(tenant, seed, options);
			this.transitionItem(tenant, item.id, "published", options);
			created += 1;
		}
		this.record(tenant, options, "seed.defaults", "settings", tenant, `Seeded ${created} default items (${skipped} already present)`);
		return {
			created,
			skipped,
			publishedVersion: this.getSettings(tenant).publishedVersion,
		};
	}

	// ── Public read API (published only, no session) ───────────────

	publicContent(siteKey: string, locale?: string): MerPlatformPublicContent {
		const tenant = this.resolvePublishedTenant(siteKey);
		const settings = this.store.getSettings(tenant)!;
		const published = settings.published!;
		const wantedLocale = this.publicLocale(locale);
		const items = {} as Record<MerPlatformItemKind, MerPlatformItem[]>;
		for (const kind of MER_PLATFORM_ITEM_KINDS) items[kind] = [];
		for (const item of this.store.listItems(tenant)) {
			if (item.status !== "published") continue;
			if (wantedLocale && item.locale !== wantedLocale) continue;
			items[item.kind].push(this.publicItem(item));
		}
		for (const kind of MER_PLATFORM_ITEM_KINDS) {
			items[kind].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
		}
		return {
			siteKey: published.siteKey,
			domain: published.domain,
			siteName: published.siteName,
			version: settings.publishedVersion,
			publishedAt: settings.publishedAt,
			settings: published,
			items,
		};
	}

	publicItems(siteKey: string, kind: string, locale?: string): MerPlatformItem[] {
		if (!MER_PLATFORM_ITEM_KINDS.includes(kind as MerPlatformItemKind)) {
			throw new ApiError("MER_PLATFORM_KIND_NOT_FOUND", `Unknown content kind: ${kind}`, 404, { kind });
		}
		return this.publicContent(siteKey, locale).items[kind as MerPlatformItemKind];
	}

	publicSeo(siteKey: string, path?: string, locale?: string): Record<string, unknown> {
		const content = this.publicContent(siteKey, locale);
		const wanted = (path ?? "/").trim() || "/";
		const seoItem = content.items.seo.find(
			(item) => String(item.data.path ?? "") === wanted,
		);
		const vi = (locale ?? "vi") !== "en";
		return {
			siteKey: content.siteKey,
			path: wanted,
			title: seoItem?.title ?? (vi ? content.settings.seo.titleVi : content.settings.seo.titleEn),
			description:
				seoItem?.summary ??
				(vi ? content.settings.seo.descriptionVi : content.settings.seo.descriptionEn),
			ogImageUrl:
				(typeof seoItem?.data.ogImageUrl === "string" && seoItem.data.ogImageUrl) ||
				content.settings.seo.ogImageUrl,
			canonicalUrl:
				typeof seoItem?.data.canonicalUrl === "string" ? seoItem.data.canonicalUrl : "",
			noIndex: seoItem?.data.noIndex === true,
		};
	}

	// ── Internals ──────────────────────────────────────────────────

	private tenant(tenantId: string): string {
		return assertNonEmptyString(tenantId, "orgId").toLowerCase();
	}

	private ensureSettings(tenant: string): MerPlatformSettings {
		const existing = this.store.getSettings(tenant);
		if (existing) return existing;
		const now = Date.now();
		const created: MerPlatformSettings = {
			tenantId: tenant,
			draft: defaultMerPlatformSettings(),
			publishedVersion: 0,
			createdAt: now,
			updatedAt: now,
		};
		// A fresh tenant must not silently claim a site key another
		// tenant already owns; suffix it until an admin renames it.
		if (this.store.findTenantBySiteKey(created.draft.siteKey)) {
			created.draft = {
				...created.draft,
				siteKey: `site-${tenant.replace(/[^a-z0-9-]/g, "").slice(0, 40) || "new"}`,
			};
		}
		this.store.saveSettings(created);
		return created;
	}

	private assertSiteKeyAvailable(tenant: string, siteKey: string): void {
		const owner = this.store.findTenantBySiteKey(siteKey);
		if (owner && owner !== tenant) {
			throw new ApiError(
				"SITE_KEY_TAKEN",
				`Site key ${siteKey} is already claimed by another organisation`,
				409,
				{ siteKey },
			);
		}
	}

	private assertSlugAvailable(
		tenant: string,
		kind: MerPlatformItemKind,
		locale: MerPlatformLocale,
		slug: string,
		exceptId?: string,
	): void {
		const clash = this.store
			.listItems(tenant)
			.some(
				(item) =>
					item.id !== exceptId &&
					item.kind === kind &&
					item.locale === locale &&
					item.slug === slug,
			);
		if (clash) {
			throw new ApiError(
				"MER_PLATFORM_SLUG_EXISTS",
				`A ${kind} with slug ${slug} (${locale}) already exists in this site`,
				409,
				{ kind, locale, slug },
			);
		}
	}

	private resolvePublishedTenant(siteKey: string): string {
		const key = typeof siteKey === "string" ? siteKey.trim().toLowerCase() : "";
		if (!MER_PLATFORM_SITE_KEY_PATTERN.test(key)) {
			throw new ApiError("MER_PLATFORM_SITE_NOT_FOUND", "Published site not found", 404, { siteKey: key });
		}
		const tenant = this.store.findTenantBySiteKey(key);
		const settings = tenant ? this.store.getSettings(tenant) : undefined;
		if (!tenant || !settings?.published || settings.published.siteKey !== key) {
			throw new ApiError("MER_PLATFORM_SITE_NOT_FOUND", "Published site not found", 404, { siteKey: key });
		}
		return tenant;
	}

	private publicLocale(locale?: string): MerPlatformLocale | undefined {
		if (locale === undefined || locale === "") return undefined;
		if (!MER_PLATFORM_LOCALES.includes(locale as MerPlatformLocale)) {
			throw new ApiError("VALIDATION_FAILED", "locale must be vi or en", 400, {
				fields: [{ field: "locale", code: "INVALID_ENUM", message: "locale must be vi or en" }],
			});
		}
		return locale as MerPlatformLocale;
	}

	private publicItem(item: MerPlatformItem): MerPlatformItem {
		const { tenantId: _tenantId, createdBy: _createdBy, updatedBy: _updatedBy, ...rest } = item;
		return { ...rest, tenantId: "" };
	}

	private text(
		validator: FieldValidator,
		field: string,
		value: unknown,
		max: number,
		required = false,
	): string {
		if (value === undefined || value === null) {
			if (required) validator.add(field, "REQUIRED", `${field} is required`);
			return "";
		}
		if (typeof value !== "string") {
			validator.add(field, "INVALID_TYPE", `${field} must be text`);
			return "";
		}
		const trimmed = value.trim();
		if (required && !trimmed) validator.add(field, "REQUIRED", `${field} is required`);
		if (trimmed.length > max) {
			validator.add(field, "TOO_LONG", `${field} must be at most ${max} characters`);
		}
		if (SCRIPT_PATTERN.test(trimmed)) {
			validator.add(field, "UNSAFE_TEXT", `${field} must not contain script or event-handler markup`);
		}
		return trimmed;
	}

	private url(
		validator: FieldValidator,
		field: string,
		value: unknown,
	): string {
		const text = this.text(validator, field, value, 2_000);
		if (text && !isSafeUrl(text)) {
			validator.add(field, "INVALID_URL", `${field} must be an http/https URL or a site-relative path`);
		}
		return text;
	}

	private mergeSettings(
		current: MerPlatformSettingsDocument,
		input: Record<string, unknown>,
		validator: FieldValidator,
	): MerPlatformSettingsDocument {
		// actorId is stamped into bodies by the identity interceptor; it is
		// ignored here (the session header is the only trusted actor).
		const allowedTop = ["siteKey", "domain", "siteName", "theme", "contact", "home", "footer", "operations", "seo", "actorId"];
		for (const key of Object.keys(input)) {
			if (DANGEROUS_KEYS.has(key) || !allowedTop.includes(key)) {
				validator.add(key, "UNKNOWN_FIELD", `${key} is not a MER Platform setting`);
			}
		}
		const section = <T extends Record<string, unknown>>(
			name: string,
			base: T,
			parse: (field: string, value: unknown) => unknown,
		): T => {
			const raw = input[name];
			if (raw === undefined) return { ...base };
			if (!isRecord(raw)) {
				validator.add(name, "INVALID_TYPE", `${name} must be an object`);
				return { ...base };
			}
			const out: Record<string, unknown> = { ...base };
			for (const [key, value] of Object.entries(raw)) {
				if (DANGEROUS_KEYS.has(key) || !(key in base)) {
					validator.add(`${name}.${key}`, "UNKNOWN_FIELD", `${name}.${key} is not a MER Platform setting`);
					continue;
				}
				out[key] = parse(`${name}.${key}`, value);
			}
			return out as T;
		};
		const bool = (field: string, value: unknown): boolean => {
			if (typeof value !== "boolean") {
				validator.add(field, "INVALID_TYPE", `${field} must be true or false`);
				return false;
			}
			return value;
		};
		const color = (field: string, value: unknown): string => {
			const text = this.text(validator, field, value, 7, true);
			if (text && !MER_PLATFORM_COLOR_PATTERN.test(text)) {
				validator.add(field, "INVALID_COLOR", `${field} must be a hex colour like #d6b36a`);
			}
			return text.toLowerCase();
		};

		const siteKeyRaw = input.siteKey === undefined ? current.siteKey : this.text(validator, "siteKey", input.siteKey, 63, true).toLowerCase();
		if (siteKeyRaw && !MER_PLATFORM_SITE_KEY_PATTERN.test(siteKeyRaw)) {
			validator.add("siteKey", "INVALID_SLUG", "siteKey must be lowercase letters, digits and dashes");
		}
		const domain = input.domain === undefined ? current.domain : this.text(validator, "domain", input.domain, 253, true).toLowerCase();
		if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
			validator.add("domain", "INVALID_DOMAIN", "domain must look like mercms.shop");
		}
		const theme = section("theme", current.theme as unknown as Record<string, unknown>, (field, value) =>
			field.endsWith("Color") ? color(field, value) : this.url(validator, field, value),
		) as unknown as MerPlatformSettingsDocument["theme"];
		const contact = section("contact", current.contact as unknown as Record<string, unknown>, (field, value) => {
			if (field.endsWith("Url")) return this.url(validator, field, value);
			if (field === "contact.email") {
				const email = this.text(validator, field, value, 254);
				if (email && !isValidEmail(email)) validator.add(field, "INVALID_EMAIL", "contact.email is not a valid email");
				return email.toLowerCase();
			}
			if (field === "contact.zaloPhone") {
				const phone = this.text(validator, field, value, 32).replace(/[\s.-]/g, "");
				if (phone && !/^(0[35789]\d{8}|\+84[35789]\d{8})$/.test(phone)) {
					validator.add(field, "INVALID_PHONE", "contact.zaloPhone must be a Vietnamese mobile number");
				}
				return phone;
			}
			return this.text(validator, field, value, 500);
		}) as unknown as MerPlatformSettingsDocument["contact"];
		const home = section("home", current.home as unknown as Record<string, unknown>, (field, value) =>
			field === "home.ctaHref" ? this.url(validator, field, value) : this.text(validator, field, value, 2_000),
		) as unknown as MerPlatformSettingsDocument["home"];
		const footer = section("footer", current.footer as unknown as Record<string, unknown>, (field, value) =>
			this.text(validator, field, value, 1_000),
		) as unknown as MerPlatformSettingsDocument["footer"];
		const operations = section("operations", current.operations as unknown as Record<string, unknown>, (field, value) => {
			if (field.endsWith("Enabled")) return bool(field, value);
			if (field === "operations.announcementHref") return this.url(validator, field, value);
			return this.text(validator, field, value, 1_000);
		}) as unknown as MerPlatformSettingsDocument["operations"];
		if (operations.announcementEnabled && !operations.announcementVi && !operations.announcementEn) {
			validator.add("operations.announcementVi", "REQUIRED", "announcement text is required while the banner is enabled");
		}
		if (operations.maintenanceEnabled && !operations.maintenanceVi && !operations.maintenanceEn) {
			validator.add("operations.maintenanceVi", "REQUIRED", "maintenance text is required while maintenance mode is enabled");
		}
		const seo = section("seo", current.seo as unknown as Record<string, unknown>, (field, value) =>
			field === "seo.ogImageUrl" ? this.url(validator, field, value) : this.text(validator, field, value, field.startsWith("seo.title") ? 200 : 500),
		) as unknown as MerPlatformSettingsDocument["seo"];

		return {
			siteKey: siteKeyRaw,
			domain,
			siteName: input.siteName === undefined ? current.siteName : this.text(validator, "siteName", input.siteName, 120, true),
			theme,
			contact,
			home,
			footer,
			operations,
			seo,
		};
	}

	private parseItem(
		input: MerPlatformItemInput,
		validator: FieldValidator,
		requireKind: boolean,
	): Omit<MerPlatformItem, "id" | "tenantId" | "status" | "version" | "createdAt" | "updatedAt" | "publishedAt" | "createdBy" | "updatedBy"> {
		const kind = input?.kind as MerPlatformItemKind;
		if (!MER_PLATFORM_ITEM_KINDS.includes(kind)) {
			validator.add("kind", "INVALID_ENUM", `kind must be one of: ${MER_PLATFORM_ITEM_KINDS.join(", ")}`);
		}
		const slug = this.text(validator, "slug", input?.slug, 160, true).toLowerCase();
		if (slug && !MER_PLATFORM_SLUG_PATTERN.test(slug)) {
			validator.add("slug", "INVALID_SLUG", "slug must be lowercase letters, digits and dashes (e.g. cau-hoi-thuong-gap)");
		}
		const locale = (input?.locale ?? "vi") as MerPlatformLocale;
		if (!MER_PLATFORM_LOCALES.includes(locale)) {
			validator.add("locale", "INVALID_ENUM", "locale must be vi or en");
		}
		const title = this.text(validator, "title", input?.title, MAX_TITLE, true);
		const summary = this.text(validator, "summary", input?.summary, 2_000);
		const body = this.text(validator, "body", input?.body, MAX_TEXT);
		if ((kind === "faq" || kind === "article" || kind === "page") && !body) {
			validator.add("body", "REQUIRED", `body is required for ${kind} items`);
		}
		let sortOrder = 0;
		if (input?.sortOrder !== undefined) {
			if (typeof input.sortOrder !== "number" || !Number.isInteger(input.sortOrder) || input.sortOrder < -10_000 || input.sortOrder > 10_000) {
				validator.add("sortOrder", "INVALID_NUMBER", "sortOrder must be an integer between -10000 and 10000");
			} else {
				sortOrder = input.sortOrder;
			}
		}
		const data = this.parseItemData(kind, input?.data, validator);
		void requireKind;
		return {
			kind: MER_PLATFORM_ITEM_KINDS.includes(kind) ? kind : "page",
			slug,
			locale: MER_PLATFORM_LOCALES.includes(locale) ? locale : "vi",
			title,
			summary,
			body,
			data,
			sortOrder,
		};
	}

	private parseItemData(
		kind: MerPlatformItemKind,
		raw: unknown,
		validator: FieldValidator,
	): Record<string, unknown> {
		if (raw === undefined || raw === null) return {};
		if (!isRecord(raw)) {
			validator.add("data", "INVALID_TYPE", "data must be an object");
			return {};
		}
		const allowed = MER_PLATFORM_ITEM_DATA_FIELDS[kind] ?? [];
		const out: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(raw)) {
			const field = `data.${key}`;
			if (DANGEROUS_KEYS.has(key) || !allowed.includes(key)) {
				validator.add(field, "UNKNOWN_FIELD", `${field} is not a ${kind} field`);
				continue;
			}
			if (key === "features" || key === "tags") {
				if (!Array.isArray(value) || value.length > 50 || value.some((v) => typeof v !== "string" || !v.trim() || v.length > 300 || SCRIPT_PATTERN.test(v))) {
					validator.add(field, "INVALID_TYPE", `${field} must be a list of up to 50 short text lines`);
				} else {
					out[key] = value.map((v) => (v as string).trim());
				}
				continue;
			}
			if (key === "popular" || key === "noIndex") {
				if (typeof value !== "boolean") validator.add(field, "INVALID_TYPE", `${field} must be true or false`);
				else out[key] = value;
				continue;
			}
			if (key.startsWith("budget") || key.startsWith("weeks") || key === "year") {
				if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100_000) {
					validator.add(field, "INVALID_NUMBER", `${field} must be a non-negative number`);
				} else {
					out[key] = value;
				}
				continue;
			}
			if (key.endsWith("Url") || key === "href" || key === "ctaHref" || key === "canonicalUrl") {
				out[key] = this.url(validator, field, value);
				continue;
			}
			if (key === "path") {
				const path = this.text(validator, field, value, 500, true);
				if (path && (!path.startsWith("/") || path.includes("..") || SCRIPT_PATTERN.test(path))) {
					validator.add(field, "INVALID_PATH", "data.path must be a site path like /bang-gia");
				}
				out[key] = path;
				continue;
			}
			if (key === "location") {
				const location = this.text(validator, field, value, 40, true);
				if (location && !["header", "footer", "both"].includes(location)) {
					validator.add(field, "INVALID_ENUM", "data.location must be header, footer or both");
				}
				out[key] = location;
				continue;
			}
			out[key] = this.text(validator, field, value, 1_000);
		}
		if (kind === "menu-item" && !out.href) {
			validator.add("data.href", "REQUIRED", "data.href is required for menu-item items");
		}
		if (kind === "seo" && !out.path) {
			validator.add("data.path", "REQUIRED", "data.path is required for seo items");
		}
		const min = out.budgetMinMillionVnd as number | undefined;
		const max = out.budgetMaxMillionVnd as number | undefined;
		if (min !== undefined && max !== undefined && min > max) {
			validator.add("data.budgetMaxMillionVnd", "INVALID_RANGE", "budget max must be at least budget min");
		}
		return out;
	}

	private record(
		tenant: string,
		options: MerPlatformCallOptions,
		action: string,
		objectType: "settings" | "item",
		objectId: string,
		summary: string,
	): void {
		if (options.emitSideEffects === false) return;
		this.store.appendHistory({
			id: randomUUID(),
			tenantId: tenant,
			action,
			objectType,
			objectId,
			summary,
			actorId: options.actorId,
			createdAt: Date.now(),
		});
		this.deps.audit?.append({
			tenantId: tenant,
			actorId: options.actorId ?? "system",
			action: `mer-platform.${action}`,
			objectType: "mer-platform",
			objectId,
			correlationId: options.correlationId,
			after: { summary },
		});
	}
}

/** Shipped-site seed items (vi + en): FAQ, pricing, menu, SEO, pages. */
function seedItems(): MerPlatformItemInput[] {
	const faq: [string, string, string, string, string][] = [
		["mer-platform-la-gi", "MER Platform là gì?", "MER Platform là nền tảng dựng mọi loại website cho khách trên cùng một lõi CORE: pack ngành, module chọn thêm và frontend riêng theo Figma, không xây lại admin cho từng dự án.", "What is MER Platform?", "MER Platform builds every kind of customer website on one CORE: industry packs, optional modules and a bespoke Figma frontend, without rebuilding the admin for each project."],
		["co-dung-wordpress", "MER có dùng WordPress không?", "Không. MER code tay 100% với Frontend và Backend riêng rõ ràng qua REST API, không WordPress.", "Does MER use WordPress?", "No. MER is 100% hand-coded with a clear Frontend/Backend split over a REST API, no WordPress."],
		["bao-tri-dai-han", "Sau khi ra mắt, MER có bảo trì dài hạn không?", "Có. Team hỗ trợ bảo trì dài hạn: theo dõi vận hành, sửa lỗi, sao lưu và bổ sung tính năng theo đợt.", "Is there long-term maintenance after launch?", "Yes. The team provides long-term maintenance: operations monitoring, fixes, backups and feature waves."],
		["quy-mo-nao", "MER phù hợp với quy mô nào?", "Từ website giới thiệu nhỏ đến ERP và nền tảng nhiều website: chọn gói theo quy mô, thêm module khi dự án lớn lên.", "What scale does MER fit?", "From a small brochure site to ERP and multi-site platforms: pick a package by scale and add modules as the project grows."],
	];
	const plans: [string, string, string, number, number, boolean, string[]][] = [
		["starter", "Starter", "Website giới thiệu / cửa hàng nhỏ, làm đúng ngay từ đầu", 3, 45, false, ["Frontend code tay theo Figma riêng, không WordPress", "Admin quản trị nội dung trên nền CORE của MER", "SEO chuẩn Google, kiểm tra tốc độ và mobile"]],
		["business", "Business", "Thương mại điện tử / chuỗi cửa hàng / vận hành thật", 30, 150, true, ["Mọi thứ của Starter, cộng nền bán hàng hoàn chỉnh", "Thanh toán cổng/ví/QR ngân hàng và đối soát", "CRM, khuyến mãi, kho, POS và bán đa kênh"]],
		["platform", "Platform", "Nền tảng nhiều website / ERP theo yêu cầu riêng", 180, 700, false, ["Module chọn theo nhu cầu trên lõi CORE", "API riêng, phân quyền sâu", "Đồng hành vận hành dài hạn"]],
	];
	const menu: [string, string, string, string][] = [
		["nen-tang", "Nền tảng", "Platform", "/#platform"],
		["giai-phap", "Giải pháp", "Solutions", "/giai-phap"],
		["du-an", "Dự án", "Projects", "/du-an"],
		["bang-gia", "Bảng giá", "Pricing", "/bang-gia"],
		["bai-viet", "Bài viết", "Articles", "/bai-viet"],
		["lien-he", "Liên hệ", "Contact", "/lien-he"],
	];
	const items: MerPlatformItemInput[] = [];
	faq.forEach(([slug, qVi, aVi, qEn, aEn], index) => {
		items.push({ kind: "faq", slug, locale: "vi", title: qVi, body: aVi, sortOrder: index + 1, data: { group: "home" } });
		items.push({ kind: "faq", slug, locale: "en", title: qEn, body: aEn, sortOrder: index + 1, data: { group: "home" } });
	});
	plans.forEach(([slug, name, tagline, min, max, popular, features], index) => {
		items.push({
			kind: "pricing-plan", slug, locale: "vi", title: name, summary: tagline, sortOrder: index + 1,
			data: { budgetMinMillionVnd: min, budgetMaxMillionVnd: max, popular, features, ctaHref: `/lien-he?goi=${name}` },
		});
		items.push({
			kind: "pricing-plan", slug, locale: "en", title: name, summary: tagline, sortOrder: index + 1,
			data: { budgetMinMillionVnd: min, budgetMaxMillionVnd: max, popular, features, ctaHref: `/lien-he?goi=${name}` },
		});
	});
	menu.forEach(([slug, vi, en, href], index) => {
		items.push({ kind: "menu-item", slug, locale: "vi", title: vi, sortOrder: index + 1, data: { href, location: "both" } });
		items.push({ kind: "menu-item", slug, locale: "en", title: en, sortOrder: index + 1, data: { href, location: "both" } });
	});
	// Per-industry hub pages (/giai-phap/[slug]): each industry keeps its
	// own layout variant, tool and side-article cluster, editable here.
	const industries: [string, string, string, string, string][] = [
		["ban-le-erp", "Bán lẻ & ERP", "Retail & ERP", "platform", "stock"],
		["thuong-mai-dien-tu", "Thương mại điện tử", "E-commerce", "catalog", "margin"],
		["tin-tuc-noi-dung", "Tin tức & Nội dung", "News & Content", "newsroom", "margin"],
		["bat-dong-san", "Bất động sản", "Real Estate", "listing", "loan-tax"],
		["dang-tin-rao-vat", "Đăng tin & Rao vặt", "Classifieds", "listing", "margin"],
		["my-pham-lam-dep", "Mỹ phẩm & Làm đẹp", "Cosmetics & Beauty", "lookbook", "booking"],
		["fnb-dich-vu", "F&B & Dịch vụ", "F&B & Services", "menu", "booking"],
		["nen-tang-tuy-bien", "Nền tảng tùy biến", "Custom Platform", "platform", "quote"],
		["thoi-trang", "Thời trang", "Fashion", "lookbook", "stock"],
		["tap-hoa-sieu-thi-mini", "Tạp hóa & Siêu thị mini", "Grocery & Mini Supermarket", "catalog", "stock"],
		["nha-thuoc", "Nhà thuốc", "Pharmacy", "care", "stock"],
		["dien-thoai-dien-may", "Điện thoại & Điện máy", "Phones & Electronics", "catalog", "margin"],
		["vat-lieu-xay-dung", "Vật liệu xây dựng", "Building Materials", "catalog", "quote"],
		["noi-that-gia-dung", "Nội thất & Gia dụng", "Furniture & Home", "lookbook", "quote"],
		["salon-spa", "Salon & Spa", "Salon & Spa", "booking", "booking"],
		["gara-o-to-xe-may", "Gara ô tô & xe máy", "Auto & Motorbike Garage", "booking", "booking"],
		["me-va-be", "Mẹ và bé", "Mother & Baby", "catalog", "stock"],
		["sach-van-phong-pham", "Sách & Văn phòng phẩm", "Books & Stationery", "catalog", "margin"],
	];
	industries.forEach(([slug, vi, en, variant, tool], index) => {
		items.push({ kind: "industry", slug, locale: "vi", title: vi, summary: `Trang giải pháp ngành ${vi}: bố cục, công cụ và bài bên lề riêng cho khách ngành này.`, sortOrder: index + 1, data: { variant, tool } });
		items.push({ kind: "industry", slug, locale: "en", title: en, summary: `${en} solution page: its own layout, tool and side-article cluster for this industry's customers.`, sortOrder: index + 1, data: { variant, tool } });
	});
	const defaults = defaultMerPlatformSettings();
	items.push(
		{ kind: "seo", slug: "home", locale: "vi", title: defaults.seo.titleVi, summary: defaults.seo.descriptionVi, data: { path: "/", ogImageUrl: defaults.seo.ogImageUrl, canonicalUrl: "https://mercms.shop/" } },
		{ kind: "seo", slug: "home", locale: "en", title: defaults.seo.titleEn, summary: defaults.seo.descriptionEn, data: { path: "/", ogImageUrl: defaults.seo.ogImageUrl, canonicalUrl: "https://mercms.shop/" } },
		{ kind: "page", slug: "home", locale: "vi", title: defaults.home.heroTitleVi, summary: defaults.home.heroLeadVi, body: defaults.home.heroLeadVi, data: { ctaLabel: defaults.home.ctaLabelVi, ctaHref: defaults.home.ctaHref } },
		{ kind: "page", slug: "home", locale: "en", title: defaults.home.heroTitleEn, summary: defaults.home.heroLeadEn, body: defaults.home.heroLeadEn, data: { ctaLabel: defaults.home.ctaLabelEn, ctaHref: defaults.home.ctaHref } },
	);
	return items;
}
