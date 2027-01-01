import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	CONTENT_FIELD_TYPES,
	FIELD_KEY_PATTERN,
	SLUG_PATTERN,
	type ContentFieldDefinition,
	type ContentFieldType,
} from "../../content-cms/domain/content-cms";
import type { ContentCmsService } from "../../content-cms/application/content-cms.service";
import type { PlatformCoreService } from "../../platform-core/application/platform-core.service";
import {
	DEFAULT_THEME,
	type Site,
	type ThemeTokens,
} from "../../site-builder/domain/site-builder";
import type { SiteBuilderService } from "../../site-builder/application/site-builder.service";
import { BLUEPRINT_LIBRARY } from "../domain/blueprint-library";
import {
	BUILT_IN_BLUEPRINTS,
	type BlueprintContentType,
	type BlueprintMenuItem,
	type BlueprintRole,
	type BlueprintSampleEntry,
	type WebsiteBlueprint,
} from "../domain/website-packs";

export interface WebsitePacksServiceDeps {
	audit?: AuditStore;
	/** PlatformCoreService: manifest registry + per-site enablement. */
	platformCore?: PlatformCoreService;
	/** Fallback known module slugs when no registry is injected (tests). */
	manifestSlugs?: readonly string[];
	/** SiteBuilderService used by provision to create the site. */
	sites?: SiteBuilderService;
	/** ContentCmsService used by provision for types + sample entries. */
	cms?: ContentCmsService;
	/** Extra blueprints registered (and validated) at construction. */
	blueprints?: readonly WebsiteBlueprint[];
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface ProvisionInput {
	blueprintCode?: unknown;
	siteCode?: unknown;
	siteName?: unknown;
	domains?: unknown;
	primaryDomain?: unknown;
	locale?: unknown;
	timezone?: unknown;
	branding?: unknown;
	/** Defaults to true; false skips sample entries. */
	withSampleData?: unknown;
}

export interface ProvisionEntryRef {
	typeCode: string;
	slug: string;
	id?: string;
}

/** PACK-06: what one-touch provisioning actually did, step by step. */
export interface ProvisionReport {
	site: Site;
	blueprint: { code: string; version: string };
	/** Blueprint modules enabled for the tenant after provisioning. */
	enabledModules: string[];
	createdContentTypes: string[];
	/** Already present in the tenant, left untouched. */
	skippedContentTypes: string[];
	createdEntries: ProvisionEntryRef[];
	/** Sample slug already present, left untouched. */
	skippedEntries: ProvisionEntryRef[];
}

const CODE_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const PERMISSION_PATTERN =
	/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;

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
	return (
		/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) &&
		!Number.isNaN(Date.parse(value))
	);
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
 * Website Packs service (PACK-01/02/03/06).
 *
 * Holds the blueprint registry (built-in news + ecommerce, plus custom
 * blueprints registered through registerBlueprint) and provisions a
 * customer site in one touch: create the site with the blueprint's
 * module set and theme, enable those modules for the tenant, create
 * the CMS content types and seed sample entries. Existing content
 * types / sample slugs are skipped and reported, never overwritten;
 * a failure mid-provisioning rethrows the original error annotated
 * with the step that failed, so nothing is silently swallowed.
 *
 * Blueprint validation reports EVERY field error together
 * (VALIDATION_FAILED with details.fields), matching the repo standard:
 * module slugs must exist in the platform-core registry (or the
 * fallback slug list), content-type fields follow the CMS schema
 * rules, and sample entries must match a declared content type.
 */
export class WebsitePacksService {
	private readonly blueprints = new Map<string, WebsiteBlueprint>();

	constructor(private readonly deps: WebsitePacksServiceDeps = {}) {
		for (const blueprint of BUILT_IN_BLUEPRINTS) {
			this.registerBlueprint(blueprint);
		}
		// Market package library (corporate, restaurant, clinic…):
		// every package is validated exactly like a custom blueprint.
		for (const blueprint of BLUEPRINT_LIBRARY) {
			this.registerBlueprint(blueprint);
		}
		for (const blueprint of deps.blueprints ?? []) {
			this.registerBlueprint(blueprint);
		}
	}

	// ── Blueprint registry (PACK-01) ───────────────────────────────

	listBlueprints(): WebsiteBlueprint[] {
		return [...this.blueprints.values()]
			.sort((a, b) => a.code.localeCompare(b.code))
			.map((blueprint) => structuredClone(blueprint));
	}

	getBlueprint(code: string): WebsiteBlueprint {
		const blueprint = this.blueprints.get(
			assertNonEmptyString(code, "code").trim(),
		);
		if (!blueprint) {
			throw new ApiError(
				"BLUEPRINT_NOT_FOUND",
				`Blueprint ${code} does not exist`,
				404,
				{ code },
			);
		}
		return structuredClone(blueprint);
	}

	/**
	 * Registers a custom blueprint after full validation. Invalid
	 * blueprints are refused with every field error at once; a code
	 * that is already registered is a 409, never a silent overwrite.
	 */
	registerBlueprint(input: unknown): WebsiteBlueprint {
		const blueprint = this.validateBlueprint(input);
		if (this.blueprints.has(blueprint.code)) {
			throw new ApiError(
				"BLUEPRINT_EXISTS",
				`Blueprint ${blueprint.code} already exists in the registry`,
				409,
				{ code: blueprint.code },
			);
		}
		this.blueprints.set(blueprint.code, blueprint);
		return structuredClone(blueprint);
	}

	// ── One-touch provisioning (PACK-06) ───────────────────────────

	provision(
		tenantId: string,
		input: ProvisionInput,
		options: CallOptions = {},
	): ProvisionReport {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const blueprintCode =
			typeof input?.blueprintCode === "string"
				? input.blueprintCode.trim()
				: "";
		if (!blueprintCode)
			v.add("blueprintCode", "REQUIRED", "blueprintCode is required");
		const siteCode =
			typeof input?.siteCode === "string" ? input.siteCode.trim() : "";
		if (!CODE_PATTERN.test(siteCode)) {
			v.add(
				"siteCode",
				"INVALID_SLUG",
				"siteCode must be a slug starting with a lowercase letter (e.g. tin-tuc-abc)",
			);
		}
		const siteName =
			typeof input?.siteName === "string" ? input.siteName.trim() : "";
		if (!siteName) v.add("siteName", "REQUIRED", "siteName is required");
		if (
			!Array.isArray(input?.domains) ||
			input.domains.length === 0 ||
			input.domains.some((d) => typeof d !== "string" || !d.trim())
		) {
			v.add(
				"domains",
				"REQUIRED",
				"domains must be a non-empty array of hostnames",
			);
		}
		if (
			input?.primaryDomain !== undefined &&
			typeof input.primaryDomain !== "string"
		) {
			v.add(
				"primaryDomain",
				"INVALID_TYPE",
				"primaryDomain must be a hostname string",
			);
		}
		if (input?.locale !== undefined && typeof input.locale !== "string") {
			v.add(
				"locale",
				"INVALID_TYPE",
				"locale must be a string (e.g. vi-VN)",
			);
		}
		if (
			input?.timezone !== undefined &&
			typeof input.timezone !== "string"
		) {
			v.add(
				"timezone",
				"INVALID_TYPE",
				"timezone must be an IANA timezone string (e.g. Asia/Saigon)",
			);
		}
		if (input?.branding !== undefined && !isRecord(input.branding)) {
			v.add(
				"branding",
				"INVALID_TYPE",
				"branding must be an object {appName, logoUrl}",
			);
		}
		if (
			input?.withSampleData !== undefined &&
			typeof input.withSampleData !== "boolean"
		) {
			v.add(
				"withSampleData",
				"INVALID_TYPE",
				"withSampleData must be true or false",
			);
		}
		v.throwIfInvalid();

		const blueprint = this.getBlueprint(blueprintCode);
		const { sites, cms, platformCore } = this.deps;
		if (!sites || !cms || !platformCore) {
			if (options.emitSideEffects !== false) {
				this.deps.audit?.append({
					tenantId: tenant,
					actorId: options.actorId ?? "system",
					action: "website-packs.provisioned",
					objectType: "website-packs",
					objectId: siteCode,
					module: "website-packs",
					result: "denied",
					correlationId: options.correlationId,
					before: {
						blueprintCode: blueprint.code,
						blueprintVersion: blueprint.version,
						modules: blueprint.modules,
					},
					after: {
						siteCode,
						siteName,
						domains: input.domains,
						reasonCode: "WEBSITE_PACKS_NOT_WIRED",
					},
				});
			}
			throw new ApiError(
				"WEBSITE_PACKS_NOT_WIRED",
				"Website packs is not connected to site-builder/content-cms/platform-core",
				503,
				{ blueprintCode },
			);
		}
		const withSampleData = input.withSampleData !== false;
		const locale =
			typeof input.locale === "string" ? input.locale : undefined;

		// Step 1: create the site carrying the blueprint modules + theme.
		const site = this.step("create-site", blueprint, () =>
			sites.createSite(
				tenant,
				{
					code: siteCode,
					name: siteName,
					domains: input.domains,
					primaryDomain: input.primaryDomain,
					locale: input.locale,
					timezone: input.timezone,
					branding: input.branding,
					modules: blueprint.modules,
					theme: blueprint.theme,
				},
				options,
			),
		);

		// Step 2: enable the blueprint modules (dependency closure) for
		// the tenant; idempotent for modules already on.
		const enablement = this.step("enable-modules", blueprint, () =>
			platformCore.enableModules(tenant, blueprint.modules, options),
		);
		const enabledModules = enablement.modules
			.filter(
				(state) =>
					state.enabled && blueprint.modules.includes(state.slug),
			)
			.map((state) => state.slug);

		// Step 3: CMS content types; existing ones are skipped, not
		// overwritten, so re-provisioning another site stays safe.
		const createdContentTypes: string[] = [];
		const skippedContentTypes: string[] = [];
		for (const type of blueprint.contentTypes) {
			try {
				cms.createContentType(
					tenant,
					{ code: type.code, name: type.name, fields: type.fields },
					options,
				);
				createdContentTypes.push(type.code);
			} catch (error) {
				if (
					error instanceof ApiError &&
					error.code === "CONTENT_TYPE_EXISTS"
				) {
					skippedContentTypes.push(type.code);
					continue;
				}
				throw this.annotateStep(
					error,
					"create-content-types",
					blueprint,
					site.id,
				);
			}
		}

		// Step 4: sample entries (seed data through the real CMS
		// service); duplicate slugs are skipped and reported.
		const createdEntries: ProvisionEntryRef[] = [];
		const skippedEntries: ProvisionEntryRef[] = [];
		if (withSampleData) {
			for (const sample of blueprint.sampleEntries) {
				try {
					const entry = cms.createEntry(
						tenant,
						{
							typeCode: sample.typeCode,
							slug: sample.slug,
							title: sample.title,
							locale: sample.locale ?? locale,
							fields: sample.fields,
						},
						options,
					);
					createdEntries.push({
						typeCode: sample.typeCode,
						slug: sample.slug,
						id: entry.id,
					});
				} catch (error) {
					if (
						error instanceof ApiError &&
						error.code === "ENTRY_SLUG_EXISTS"
					) {
						skippedEntries.push({
							typeCode: sample.typeCode,
							slug: sample.slug,
						});
						continue;
					}
					throw this.annotateStep(
						error,
						"seed-sample-entries",
						blueprint,
						site.id,
					);
				}
			}
		}

		const report: ProvisionReport = {
			site,
			blueprint: { code: blueprint.code, version: blueprint.version },
			enabledModules,
			createdContentTypes,
			skippedContentTypes,
			createdEntries,
			skippedEntries,
		};
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: tenant,
				actorId: options.actorId ?? "system",
				action: "website-packs.provisioned",
				objectType: "website-packs",
				objectId: site.id,
				module: "website-packs",
				result: "allowed",
				correlationId: options.correlationId,
				before: {
					blueprintCode: blueprint.code,
					blueprintVersion: blueprint.version,
					modules: blueprint.modules,
					contentTypes: blueprint.contentTypes.map(
						(type) => type.code,
					),
					siteCode,
					domains: input.domains,
					withSampleData,
				},
				after: {
					blueprintCode: blueprint.code,
					blueprintVersion: blueprint.version,
					siteCode: site.code,
					siteName: site.name,
					domains: site.domains,
					primaryDomain: site.primaryDomain,
					status: site.status,
					enabledModules,
					createdContentTypes,
					skippedContentTypes,
					createdEntries,
					skippedEntries,
					createdEntryCount: createdEntries.length,
					skippedEntryCount: skippedEntries.length,
				},
			});
		}
		return report;
	}

	// ── Blueprint validation (PACK-01) ─────────────────────────────

	private knownModuleSlugs(): Set<string> | null {
		if (this.deps.platformCore) {
			return new Set(
				this.deps.platformCore.listManifests().map((m) => m.slug),
			);
		}
		if (this.deps.manifestSlugs) return new Set(this.deps.manifestSlugs);
		return null;
	}

	private validateBlueprint(input: unknown): WebsiteBlueprint {
		const v = new FieldValidator();
		if (!isRecord(input)) {
			v.add("blueprint", "INVALID_TYPE", "blueprint must be an object");
			v.throwIfInvalid();
		}
		const raw = input as Record<string, unknown>;

		const code = typeof raw.code === "string" ? raw.code.trim() : "";
		if (!CODE_PATTERN.test(code)) {
			v.add(
				"code",
				"INVALID_SLUG",
				"code must be a slug starting with a lowercase letter (e.g. news)",
			);
		}
		const name = typeof raw.name === "string" ? raw.name.trim() : "";
		if (!name) v.add("name", "REQUIRED", "name is required");
		const version =
			typeof raw.version === "string" ? raw.version.trim() : "";
		if (!SEMVER_PATTERN.test(version)) {
			v.add(
				"version",
				"INVALID_SEMVER",
				"version must be a semver version (e.g. 1.0.0)",
			);
		}
		const description =
			typeof raw.description === "string" ? raw.description.trim() : "";
		if (!description)
			v.add("description", "REQUIRED", "description is required");

		const modules = this.validateModules(raw.modules, v);
		const contentTypes = this.validateContentTypes(raw.contentTypes, v);
		const theme = this.validateTheme(raw.theme, v);
		const sampleEntries = this.validateSampleEntries(
			raw.sampleEntries,
			contentTypes,
			v,
		);
		const roles = this.validateRoles(raw.roles, v);
		const menu = this.validateMenu(raw.menu, v);
		v.throwIfInvalid();

		return {
			code,
			name,
			version,
			description,
			modules,
			contentTypes,
			theme,
			sampleEntries,
			roles,
			menu,
		};
	}

	private validateModules(raw: unknown, v: FieldValidator): string[] {
		if (!Array.isArray(raw) || raw.length === 0) {
			v.add(
				"modules",
				"REQUIRED",
				"modules must be a non-empty array of module slugs",
			);
			return [];
		}
		const known = this.knownModuleSlugs();
		const modules: string[] = [];
		const seen = new Set<string>();
		raw.forEach((entry, index) => {
			const slug = typeof entry === "string" ? entry.trim() : "";
			if (!CODE_PATTERN.test(slug)) {
				v.add(
					`modules[${index}]`,
					"INVALID_SLUG",
					`modules[${index}] must be a module slug`,
				);
				return;
			}
			if (seen.has(slug)) {
				v.add(
					`modules[${index}]`,
					"DUPLICATE_MODULE",
					`Module ${slug} is declared more than once`,
				);
				return;
			}
			seen.add(slug);
			if (known && !known.has(slug)) {
				v.add(
					`modules[${index}]`,
					"UNKNOWN_MODULE",
					`Module ${slug} does not exist in the MER registry`,
				);
				return;
			}
			modules.push(slug);
		});
		return modules;
	}

	private validateContentTypes(
		raw: unknown,
		v: FieldValidator,
	): BlueprintContentType[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			v.add(
				"contentTypes",
				"INVALID_TYPE",
				"contentTypes must be an array of content type definitions",
			);
			return [];
		}
		const types: BlueprintContentType[] = [];
		const seenCodes = new Set<string>();
		raw.forEach((entry, index) => {
			const at = `contentTypes[${index}]`;
			if (!isRecord(entry)) {
				v.add(
					at,
					"INVALID_TYPE",
					`${at} must be an object {code, name, fields}`,
				);
				return;
			}
			const code =
				typeof entry.code === "string" ? entry.code.trim() : "";
			if (!SLUG_PATTERN.test(code)) {
				v.add(
					`${at}.code`,
					"INVALID_SLUG",
					`${at}.code must be a slug (e.g. bai-viet)`,
				);
			} else if (seenCodes.has(code)) {
				v.add(
					`${at}.code`,
					"DUPLICATE_CODE",
					`Content type ${code} is declared more than once`,
				);
			}
			seenCodes.add(code);
			const name =
				typeof entry.name === "string" ? entry.name.trim() : "";
			if (!name)
				v.add(`${at}.name`, "REQUIRED", `${at}.name is required`);
			const fields = this.validateFieldDefinitions(
				entry.fields,
				`${at}.fields`,
				v,
			);
			types.push({ code, name, fields });
		});
		return types;
	}

	/** Mirrors the CMS field-definition rules (CMS-01). */
	private validateFieldDefinitions(
		raw: unknown,
		at: string,
		v: FieldValidator,
	): ContentFieldDefinition[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			v.add(
				at,
				"INVALID_TYPE",
				`${at} must be an array of field definitions`,
			);
			return [];
		}
		const definitions: ContentFieldDefinition[] = [];
		const seenKeys = new Set<string>();
		raw.forEach((entry, index) => {
			const fieldAt = `${at}[${index}]`;
			if (!isRecord(entry)) {
				v.add(
					fieldAt,
					"INVALID_TYPE",
					`${fieldAt} must be a field definition object`,
				);
				return;
			}
			const key = typeof entry.key === "string" ? entry.key.trim() : "";
			if (!FIELD_KEY_PATTERN.test(key)) {
				v.add(
					`${fieldAt}.key`,
					"INVALID_SLUG",
					`${fieldAt}.key must be a slug starting with a lowercase letter (e.g. tieu-de-phu)`,
				);
			} else if (seenKeys.has(key)) {
				v.add(
					`${fieldAt}.key`,
					"DUPLICATE_KEY",
					`Field ${key} is declared more than once`,
				);
			}
			seenKeys.add(key);
			const label =
				typeof entry.label === "string" ? entry.label.trim() : "";
			if (!label)
				v.add(
					`${fieldAt}.label`,
					"REQUIRED",
					`${fieldAt}.label is required`,
				);
			const type = entry.type as ContentFieldType;
			if (!CONTENT_FIELD_TYPES.includes(type)) {
				v.add(
					`${fieldAt}.type`,
					"INVALID_ENUM",
					`${fieldAt}.type must be one of: ${CONTENT_FIELD_TYPES.join(", ")}`,
				);
			}
			if (
				entry.required !== undefined &&
				typeof entry.required !== "boolean"
			) {
				v.add(
					`${fieldAt}.required`,
					"INVALID_TYPE",
					`${fieldAt}.required must be true or false`,
				);
			}
			let options: string[] | undefined;
			if (type === "select") {
				const rawOptions = entry.options;
				if (
					!Array.isArray(rawOptions) ||
					rawOptions.length === 0 ||
					rawOptions.some((o) => typeof o !== "string" || !o.trim())
				) {
					v.add(
						`${fieldAt}.options`,
						"REQUIRED",
						`${fieldAt}.options is required for a select field and must be a non-empty array of strings`,
					);
				} else {
					options = rawOptions.map((o) => (o as string).trim());
					if (new Set(options).size !== options.length) {
						v.add(
							`${fieldAt}.options`,
							"DUPLICATE_OPTION",
							`${fieldAt}.options has duplicate values`,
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

	private validateTheme(raw: unknown, v: FieldValidator): ThemeTokens {
		const theme = structuredClone(DEFAULT_THEME);
		if (raw === undefined) return theme;
		if (!isRecord(raw)) {
			v.add(
				"theme",
				"INVALID_TYPE",
				"theme must be an object theme tokens",
			);
			return theme;
		}
		if (raw.colors !== undefined) {
			if (!isRecord(raw.colors)) {
				v.add(
					"theme.colors",
					"INVALID_TYPE",
					"theme.colors must be an object",
				);
			} else {
				for (const key of [
					"primary",
					"accent",
					"background",
					"text",
				] as const) {
					const entry = raw.colors[key];
					if (entry === undefined) continue;
					if (
						typeof entry !== "string" ||
						!HEX_PATTERN.test(entry.trim())
					) {
						v.add(
							`theme.colors.${key}`,
							"INVALID_HEX",
							`theme.colors.${key} must be a hex color (e.g. #405189)`,
						);
					} else {
						theme.colors[key] = entry.trim().toLowerCase();
					}
				}
			}
		}
		if (raw.fontFamily !== undefined) {
			if (typeof raw.fontFamily !== "string" || !raw.fontFamily.trim()) {
				v.add(
					"theme.fontFamily",
					"REQUIRED",
					"theme.fontFamily must be a non-empty string",
				);
			} else {
				theme.fontFamily = raw.fontFamily.trim();
			}
		}
		const numeric = (
			key: "fontSizeBase" | "radius" | "spacingUnit",
			min: number,
			max: number,
		) => {
			const entry = raw[key];
			if (entry === undefined) return;
			if (
				typeof entry !== "number" ||
				!Number.isFinite(entry) ||
				entry < min ||
				entry > max
			) {
				v.add(
					`theme.${key}`,
					"OUT_OF_RANGE",
					`theme.${key} must be a number from ${min} to ${max}`,
				);
			} else {
				theme[key] = entry;
			}
		};
		numeric("fontSizeBase", 12, 24);
		numeric("radius", 0, 64);
		numeric("spacingUnit", 2, 16);
		return theme;
	}

	private validateSampleEntries(
		raw: unknown,
		contentTypes: BlueprintContentType[],
		v: FieldValidator,
	): BlueprintSampleEntry[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			v.add(
				"sampleEntries",
				"INVALID_TYPE",
				"sampleEntries must be an array sample entries",
			);
			return [];
		}
		const byCode = new Map(contentTypes.map((type) => [type.code, type]));
		const entries: BlueprintSampleEntry[] = [];
		const seen = new Set<string>();
		raw.forEach((entry, index) => {
			const at = `sampleEntries[${index}]`;
			if (!isRecord(entry)) {
				v.add(
					at,
					"INVALID_TYPE",
					`${at} must be an object {typeCode, slug, title, fields}`,
				);
				return;
			}
			const typeCode =
				typeof entry.typeCode === "string" ? entry.typeCode.trim() : "";
			const type = byCode.get(typeCode);
			if (!type) {
				v.add(
					`${at}.typeCode`,
					"UNKNOWN_CONTENT_TYPE",
					`${at}.typeCode must match a contentType declared in the blueprint`,
				);
			}
			const slug =
				typeof entry.slug === "string" ? entry.slug.trim() : "";
			if (!SLUG_PATTERN.test(slug)) {
				v.add(
					`${at}.slug`,
					"INVALID_SLUG",
					`${at}.slug must be a slug (e.g. bai-viet-mau)`,
				);
			}
			const locale =
				typeof entry.locale === "string" && entry.locale.trim()
					? entry.locale.trim()
					: undefined;
			if (entry.locale !== undefined && !locale) {
				v.add(
					`${at}.locale`,
					"INVALID_TYPE",
					`${at}.locale must be a string (e.g. vi)`,
				);
			}
			const identity = `${typeCode}/${slug}/${locale ?? ""}`;
			if (seen.has(identity)) {
				v.add(
					`${at}.slug`,
					"DUPLICATE_SLUG",
					`Sample entry ${typeCode}/${slug} is declared more than once`,
				);
			}
			seen.add(identity);
			const title =
				typeof entry.title === "string" ? entry.title.trim() : "";
			if (!title)
				v.add(`${at}.title`, "REQUIRED", `${at}.title is required`);
			const fields = isRecord(entry.fields) ? { ...entry.fields } : {};
			if (entry.fields !== undefined && !isRecord(entry.fields)) {
				v.add(
					`${at}.fields`,
					"INVALID_TYPE",
					`${at}.fields must be an object`,
				);
			}
			if (type)
				this.validateSampleFields(type, fields, `${at}.fields`, v);
			entries.push({
				typeCode,
				slug,
				title,
				...(locale ? { locale } : {}),
				fields,
			});
		});
		return entries;
	}

	/** Mirrors CMS entry-value validation against the declared schema. */
	private validateSampleFields(
		type: BlueprintContentType,
		values: Record<string, unknown>,
		at: string,
		v: FieldValidator,
	): void {
		const known = new Set(type.fields.map((field) => field.key));
		for (const key of Object.keys(values)) {
			if (!known.has(key)) {
				v.add(
					`${at}.${key}`,
					"UNKNOWN_FIELD",
					`Field ${key} is not in schema of type ${type.code}`,
				);
			}
		}
		for (const field of type.fields) {
			const value = values[field.key];
			const fieldAt = `${at}.${field.key}`;
			const missing =
				value === undefined ||
				value === null ||
				(typeof value === "string" && value.trim() === "");
			if (missing) {
				if (field.required) {
					v.add(
						fieldAt,
						"REQUIRED",
						`${field.label} is required in sample entries`,
					);
				}
				continue;
			}
			switch (field.type) {
				case "text":
				case "richtext":
					if (typeof value !== "string") {
						v.add(
							fieldAt,
							"INVALID_TYPE",
							`${field.label} must be a text string`,
						);
					}
					break;
				case "number":
					if (typeof value !== "number" || !Number.isFinite(value)) {
						v.add(
							fieldAt,
							"INVALID_TYPE",
							`${field.label} must be a number`,
						);
					}
					break;
				case "boolean":
					if (typeof value !== "boolean") {
						v.add(
							fieldAt,
							"INVALID_TYPE",
							`${field.label} must be true or false`,
						);
					}
					break;
				case "date":
					if (
						typeof value !== "string" ||
						!isValidDateValue(value.trim())
					) {
						v.add(
							fieldAt,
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
						v.add(
							fieldAt,
							"INVALID_OPTION",
							`${field.label} must be one of: ${(field.options ?? []).join(", ")}`,
						);
					}
					break;
				case "media":
					if (
						typeof value !== "string" ||
						!isValidMediaUrl(value.trim())
					) {
						v.add(
							fieldAt,
							"INVALID_URL",
							`${field.label} must be an http/https media file URL`,
						);
					}
					break;
			}
		}
	}

	private validateRoles(raw: unknown, v: FieldValidator): BlueprintRole[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			v.add(
				"roles",
				"INVALID_TYPE",
				"roles must be an array sample roles",
			);
			return [];
		}
		const roles: BlueprintRole[] = [];
		const seen = new Set<string>();
		raw.forEach((entry, index) => {
			const at = `roles[${index}]`;
			if (!isRecord(entry)) {
				v.add(
					at,
					"INVALID_TYPE",
					`${at} must be an object {code, name, permissions}`,
				);
				return;
			}
			const code =
				typeof entry.code === "string" ? entry.code.trim() : "";
			if (!CODE_PATTERN.test(code)) {
				v.add(
					`${at}.code`,
					"INVALID_SLUG",
					`${at}.code must be a slug (e.g. bien-tap)`,
				);
			} else if (seen.has(code)) {
				v.add(
					`${at}.code`,
					"DUPLICATE_CODE",
					`Role ${code} is declared more than once`,
				);
			}
			seen.add(code);
			const name =
				typeof entry.name === "string" ? entry.name.trim() : "";
			if (!name)
				v.add(`${at}.name`, "REQUIRED", `${at}.name is required`);
			const permissions: string[] = [];
			if (
				!Array.isArray(entry.permissions) ||
				entry.permissions.length === 0
			) {
				v.add(
					`${at}.permissions`,
					"REQUIRED",
					`${at}.permissions must be an array non-empty permissions`,
				);
			} else {
				entry.permissions.forEach((permission, pIndex) => {
					if (
						typeof permission !== "string" ||
						!PERMISSION_PATTERN.test(permission.trim())
					) {
						v.add(
							`${at}.permissions[${pIndex}]`,
							"INVALID_PERMISSION",
							`${at}.permissions[${pIndex}] must be in the form module.hanh-dong (e.g. content-cms.read)`,
						);
					} else {
						permissions.push(permission.trim());
					}
				});
			}
			roles.push({ code, name, permissions });
		});
		return roles;
	}

	private validateMenu(raw: unknown, v: FieldValidator): BlueprintMenuItem[] {
		if (raw === undefined) return [];
		if (!Array.isArray(raw)) {
			v.add(
				"menu",
				"INVALID_TYPE",
				"menu must be an array sample menu items",
			);
			return [];
		}
		const menu: BlueprintMenuItem[] = [];
		raw.forEach((entry, index) => {
			const at = `menu[${index}]`;
			if (!isRecord(entry)) {
				v.add(
					at,
					"INVALID_TYPE",
					`${at} must be an object {label, path}`,
				);
				return;
			}
			const label =
				typeof entry.label === "string" ? entry.label.trim() : "";
			if (!label)
				v.add(`${at}.label`, "REQUIRED", `${at}.label is required`);
			const path =
				typeof entry.path === "string" ? entry.path.trim() : "";
			if (!path.startsWith("/")) {
				v.add(
					`${at}.path`,
					"INVALID_PATH",
					`${at}.path must start with /`,
				);
			}
			menu.push({ label, path });
		});
		return menu;
	}

	// ── Provision step error annotation ────────────────────────────

	private step<T>(
		step: string,
		blueprint: WebsiteBlueprint,
		run: () => T,
	): T {
		try {
			return run();
		} catch (error) {
			throw this.annotateStep(error, step, blueprint);
		}
	}

	/**
	 * Rethrows the original error (same code/status/field details) with
	 * the failing provision step named in details — never swallowed.
	 */
	private annotateStep(
		error: unknown,
		step: string,
		blueprint: WebsiteBlueprint,
		siteId?: string,
	): unknown {
		if (error instanceof ApiError) {
			const details = isRecord(error.details) ? error.details : {};
			(error as { details: unknown }).details = {
				...details,
				step,
				blueprintCode: blueprint.code,
				...(siteId ? { siteId } : {}),
			};
			return error;
		}
		return new ApiError(
			"PROVISION_STEP_FAILED",
			`Building a site from blueprint ${blueprint.code} failed at step ${step}: ${
				error instanceof Error ? error.message : String(error)
			}`,
			500,
			{
				step,
				blueprintCode: blueprint.code,
				...(siteId ? { siteId } : {}),
			},
		);
	}
}
