import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	DEFAULT_THEME,
	FIGMA_ACCEPTANCE_CHECKLIST,
	FIGMA_BREAKPOINTS,
	FIGMA_COMPONENT_MAP,
	themeCssVariables,
	type Site,
	type SiteBranding,
	type SiteStatus,
	type ThemeTokens,
} from "../domain/site-builder";
import type { SiteBuilderStore } from "./site-builder-store";

/** Minimal registry surface used to validate a site's module set. */
export interface ManifestRegistry {
	listManifests(): { slug: string }[];
}

export interface SiteBuilderServiceDeps {
	audit?: AuditStore;
	/** PlatformCoreService (or any manifest registry) when wired. */
	platformCore?: ManifestRegistry;
	/** Fallback known module slugs when no registry is injected. */
	manifestSlugs?: readonly string[];
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface CreateSiteInput {
	code?: unknown;
	name?: unknown;
	domains?: unknown;
	primaryDomain?: unknown;
	locale?: unknown;
	timezone?: unknown;
	branding?: unknown;
	modules?: unknown;
	theme?: unknown;
}

export interface UpdateSiteInput {
	/** Rename the tenant-unique slug (seed migration off legacy codes). */
	code?: unknown;
	name?: unknown;
	domains?: unknown;
	primaryDomain?: unknown;
	locale?: unknown;
	timezone?: unknown;
	branding?: unknown;
	modules?: unknown;
}

export interface ThemeView {
	siteId: string;
	theme: ThemeTokens;
	cssVariables: Record<string, string>;
}

export interface ResolvedSite {
	site: Site;
	tenantId: string;
	theme: ThemeTokens;
	cssVariables: Record<string, string>;
	/** Explicit status so frontends can render suspended/draft states. */
	status: SiteStatus;
}

const CODE_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const HOSTNAME_PATTERN =
	/^(?=.{4,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const LOCALE_PATTERN = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDomain(value: string): string {
	return value.trim().toLowerCase().replace(/\.$/, "");
}

function isValidTimezone(value: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: value });
		return true;
	} catch {
		return false;
	}
}

/**
 * Site & Theme Engine service (SITE-01/02/05/07).
 *
 * Sites are tenant-isolated for management, but domains are unique
 * across the whole platform so public resolution by hostname is
 * unambiguous. Every input is validated at the boundary and ALL
 * field errors are reported together (VALIDATION_FAILED with
 * details.fields), matching the repo validation standard.
 */
export class SiteBuilderService {
	constructor(
		private readonly store: SiteBuilderStore,
		private readonly deps: SiteBuilderServiceDeps = {},
	) {}

	createSite(
		tenantId: string,
		input: CreateSiteInput,
		options: CallOptions = {},
	): Site {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const v = new FieldValidator();
		const code = this.parseCode(input.code, v);
		const name = this.parseName(input.name, v);
		const domains = this.parseDomains(input.domains, v);
		const primaryDomain = this.parsePrimaryDomain(
			input.primaryDomain,
			domains,
			v,
		);
		const locale = this.parseLocale(input.locale, v);
		const timezone = this.parseTimezone(input.timezone, v);
		const branding = this.parseBranding(input.branding, v);
		const modules = this.parseModules(input.modules, v);
		const theme =
			input.theme === undefined
				? structuredClone(DEFAULT_THEME)
				: this.mergeTheme(
						structuredClone(DEFAULT_THEME),
						input.theme,
						v,
					);
		v.throwIfInvalid();

		const duplicateSite = this.store
			.listByTenant(tenant)
			.find((site) => site.code === code);
		if (duplicateSite) {
			this.audit(
				tenant,
				options,
				"site.created",
				duplicateSite,
				duplicateSite,
				"denied",
				"SITE_CODE_DUPLICATE",
			);
			throw new ApiError(
				"SITE_CODE_DUPLICATE",
				`Site code ${code} already exists in this tenant`,
				409,
				{ code },
			);
		}
		this.assertDomainsFree(domains);

		const now = Date.now();
		const site: Site = {
			id: randomUUID(),
			tenantId: tenant,
			code: code!,
			name: name!,
			domains,
			primaryDomain: primaryDomain!,
			locale,
			timezone,
			branding,
			status: "draft",
			modules,
			theme,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insert(site);
		this.audit(tenant, options, "site.created", site);
		return site;
	}

	listSites(tenantId: string): Site[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listByTenant(tenant)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	getSite(tenantId: string, siteId: string): Site {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const site = this.store.getById(
			tenant,
			assertNonEmptyString(siteId, "siteId"),
		);
		if (!site) {
			// Tenant isolation: another tenant's site is simply absent.
			throw new ApiError("SITE_NOT_FOUND", "Site does not exist", 404, {
				siteId,
			});
		}
		return site;
	}

	updateSite(
		tenantId: string,
		siteId: string,
		input: UpdateSiteInput,
		options: CallOptions = {},
	): Site {
		const site = this.getSite(tenantId, siteId);
		const v = new FieldValidator();
		const next: Site = { ...site, updatedAt: Date.now() };
		if (input.code !== undefined) {
			const code = this.parseCode(input.code, v);
			if (code) next.code = code;
		}
		if (input.name !== undefined) {
			const name = this.parseName(input.name, v);
			if (name) next.name = name;
		}
		if (input.domains !== undefined) {
			next.domains = this.parseDomains(input.domains, v);
		}
		if (input.primaryDomain !== undefined || input.domains !== undefined) {
			const primary = this.parsePrimaryDomain(
				input.primaryDomain ?? next.primaryDomain,
				next.domains,
				v,
			);
			if (primary) next.primaryDomain = primary;
		}
		if (input.locale !== undefined) {
			next.locale = this.parseLocale(input.locale, v);
		}
		if (input.timezone !== undefined) {
			next.timezone = this.parseTimezone(input.timezone, v);
		}
		if (input.branding !== undefined) {
			next.branding = {
				...site.branding,
				...this.parseBranding(input.branding, v),
			};
		}
		if (input.modules !== undefined) {
			next.modules = this.parseModules(input.modules, v);
		}
		v.throwIfInvalid();
		if (
			next.code !== site.code &&
			this.store
				.listByTenant(site.tenantId)
				.some(
					(other) => other.id !== site.id && other.code === next.code,
				)
		) {
			this.audit(
				site.tenantId,
				options,
				"site.updated",
				next,
				site,
				"denied",
				"SITE_CODE_DUPLICATE",
			);
			throw new ApiError(
				"SITE_CODE_DUPLICATE",
				`Site code ${next.code} already exists in this tenant`,
				409,
				{ code: next.code },
			);
		}
		this.assertDomainsFree(next.domains, site.id);
		this.store.update(next);
		this.audit(site.tenantId, options, "site.updated", next, site);
		return next;
	}

	publishSite(
		tenantId: string,
		siteId: string,
		options: CallOptions = {},
	): Site {
		return this.setStatus(tenantId, siteId, "published", options);
	}

	suspendSite(
		tenantId: string,
		siteId: string,
		options: CallOptions = {},
	): Site {
		return this.setStatus(tenantId, siteId, "suspended", options);
	}

	/** SITE-02: current theme tokens + CSS variables for the frontend. */
	getTheme(tenantId: string, siteId: string): ThemeView {
		const site = this.getSite(tenantId, siteId);
		return {
			siteId: site.id,
			theme: site.theme,
			cssVariables: themeCssVariables(site.theme),
		};
	}

	/** SITE-02: merge-update theme tokens, all bad fields reported. */
	updateTheme(
		tenantId: string,
		siteId: string,
		input: unknown,
		options: CallOptions = {},
	): ThemeView {
		const site = this.getSite(tenantId, siteId);
		const v = new FieldValidator();
		const theme = this.mergeTheme(structuredClone(site.theme), input, v);
		v.throwIfInvalid();
		const next = { ...site, theme, updatedAt: Date.now() };
		this.store.update(next);
		this.audit(site.tenantId, options, "site.theme-updated", next, site);
		return {
			siteId: site.id,
			theme,
			cssVariables: themeCssVariables(theme),
		};
	}

	/** SITE-05: the Figma → frontend handover contract for one site. */
	getFigmaHandover(tenantId: string, siteId: string) {
		const site = this.getSite(tenantId, siteId);
		return {
			site: {
				id: site.id,
				code: site.code,
				name: site.name,
				primaryDomain: site.primaryDomain,
				domains: site.domains,
				locale: site.locale,
				timezone: site.timezone,
				branding: site.branding,
				status: site.status,
				modules: site.modules,
			},
			theme: site.theme,
			cssVariables: themeCssVariables(site.theme),
			breakpoints: FIGMA_BREAKPOINTS,
			componentMap: FIGMA_COMPONENT_MAP,
			acceptanceChecklist: FIGMA_ACCEPTANCE_CHECKLIST,
			sampleDataEndpoints: [
				`GET /api/v1/public/sites/resolve?domain=${site.primaryDomain}`,
				`GET /api/v1/orgs/${site.tenantId}/site-builder/sites/${site.id}/theme`,
				`GET /api/v1/orgs/${site.tenantId}/site-builder/sites/${site.id}/figma-handover`,
			],
		};
	}

	/** SITE-07: public resolution of a site by hostname. */
	resolveSiteByDomain(domain: unknown): ResolvedSite {
		const normalized =
			typeof domain === "string" ? normalizeDomain(domain) : "";
		if (!HOSTNAME_PATTERN.test(normalized)) {
			const v = new FieldValidator();
			v.add(
				"domain",
				"INVALID_HOSTNAME",
				"domain has an invalid format hostname",
			);
			v.throwIfInvalid();
		}
		const site = this.store.findByDomain(normalized);
		if (!site) {
			throw new ApiError(
				"SITE_DOMAIN_NOT_FOUND",
				`No site exists for domain ${normalized}`,
				404,
				{ domain: normalized },
			);
		}
		return {
			site,
			tenantId: site.tenantId,
			theme: site.theme,
			cssVariables: themeCssVariables(site.theme),
			status: site.status,
		};
	}

	private setStatus(
		tenantId: string,
		siteId: string,
		status: SiteStatus,
		options: CallOptions,
	): Site {
		const site = this.getSite(tenantId, siteId);
		if (site.status === status) return site;
		const next = { ...site, status, updatedAt: Date.now() };
		this.store.update(next);
		this.audit(
			site.tenantId,
			options,
			status === "published" ? "site.published" : "site.suspended",
			next,
			site,
		);
		return next;
	}

	private assertDomainsFree(domains: string[], exceptSiteId?: string): void {
		for (const domain of domains) {
			const owner = this.store.findByDomain(domain);
			if (owner && owner.id !== exceptSiteId) {
				throw new ApiError(
					"SITE_DOMAIN_DUPLICATE",
					`Domain ${domain} already belongs to another site in the system`,
					409,
					{ domain },
				);
			}
		}
	}

	private knownModuleSlugs(): Set<string> | undefined {
		if (this.deps.platformCore) {
			return new Set(
				this.deps.platformCore.listManifests().map((m) => m.slug),
			);
		}
		if (this.deps.manifestSlugs) return new Set(this.deps.manifestSlugs);
		return undefined;
	}

	private parseCode(value: unknown, v: FieldValidator): string | undefined {
		if (typeof value !== "string" || !CODE_PATTERN.test(value.trim())) {
			v.add(
				"code",
				"INVALID_SLUG",
				"code must be a slug of lowercase letters, digits and dashes",
			);
			return undefined;
		}
		return value.trim();
	}

	private parseName(value: unknown, v: FieldValidator): string | undefined {
		if (typeof value !== "string" || value.trim().length === 0) {
			v.add("name", "REQUIRED", "name is required");
			return undefined;
		}
		return value.trim();
	}

	private parseDomains(value: unknown, v: FieldValidator): string[] {
		if (!Array.isArray(value) || value.length === 0) {
			v.add("domains", "REQUIRED", "domains must be a non-empty array");
			return [];
		}
		const domains: string[] = [];
		value.forEach((entry, index) => {
			const domain =
				typeof entry === "string" ? normalizeDomain(entry) : "";
			if (!HOSTNAME_PATTERN.test(domain)) {
				v.add(
					`domains[${index}]`,
					"INVALID_HOSTNAME",
					`domains[${index}] has an invalid format hostname`,
				);
			} else if (domains.includes(domain)) {
				v.add(
					`domains[${index}]`,
					"DUPLICATE",
					`domains[${index}] duplicates an already declared domain`,
				);
			} else {
				domains.push(domain);
			}
		});
		return domains;
	}

	private parsePrimaryDomain(
		value: unknown,
		domains: string[],
		v: FieldValidator,
	): string | undefined {
		if (value === undefined) return domains[0];
		const domain = typeof value === "string" ? normalizeDomain(value) : "";
		if (!HOSTNAME_PATTERN.test(domain)) {
			v.add(
				"primaryDomain",
				"INVALID_HOSTNAME",
				"primaryDomain has an invalid format hostname",
			);
			return undefined;
		}
		if (domains.length > 0 && !domains.includes(domain)) {
			v.add(
				"primaryDomain",
				"NOT_IN_DOMAINS",
				"primaryDomain must be included in domains",
			);
			return undefined;
		}
		return domain;
	}

	private parseLocale(value: unknown, v: FieldValidator): string {
		if (value === undefined) return "vi-VN";
		if (typeof value !== "string" || !LOCALE_PATTERN.test(value.trim())) {
			v.add("locale", "INVALID_LOCALE", "locale is invalid (e.g. vi-VN)");
			return "vi-VN";
		}
		return value.trim();
	}

	private parseTimezone(value: unknown, v: FieldValidator): string {
		if (value === undefined) return "Asia/Saigon";
		if (typeof value !== "string" || !isValidTimezone(value.trim())) {
			v.add(
				"timezone",
				"INVALID_TIMEZONE",
				"timezone must be an IANA timezone (e.g. Asia/Saigon)",
			);
			return "Asia/Saigon";
		}
		return value.trim();
	}

	private parseBranding(value: unknown, v: FieldValidator): SiteBranding {
		if (value === undefined) return {};
		if (!isRecord(value)) {
			v.add("branding", "INVALID_TYPE", "branding must be an object");
			return {};
		}
		const branding: SiteBranding = {};
		for (const key of ["appName", "logoUrl"] as const) {
			const entry = value[key];
			if (entry === undefined) continue;
			if (typeof entry !== "string" || entry.trim().length === 0) {
				v.add(
					`branding.${key}`,
					"INVALID_TYPE",
					`branding.${key} must be a non-empty string`,
				);
			} else {
				branding[key] = entry.trim();
			}
		}
		return branding;
	}

	private parseModules(value: unknown, v: FieldValidator): string[] {
		if (value === undefined) return [];
		if (!Array.isArray(value)) {
			v.add(
				"modules",
				"INVALID_TYPE",
				"modules must be an array of module codes",
			);
			return [];
		}
		const known = this.knownModuleSlugs();
		const modules: string[] = [];
		value.forEach((entry, index) => {
			if (typeof entry !== "string" || entry.trim().length === 0) {
				v.add(
					`modules[${index}]`,
					"INVALID_TYPE",
					`modules[${index}] must be a module code string`,
				);
				return;
			}
			const slug = entry.trim();
			if (known && !known.has(slug)) {
				v.add(
					`modules[${index}]`,
					"UNKNOWN_MODULE",
					`Module ${slug} is not in registry`,
				);
			} else if (!modules.includes(slug)) {
				modules.push(slug);
			}
		});
		return modules;
	}

	private mergeTheme(
		base: ThemeTokens,
		input: unknown,
		v: FieldValidator,
	): ThemeTokens {
		if (!isRecord(input)) {
			v.add("theme", "INVALID_TYPE", "theme must be an object");
			return base;
		}
		const theme = structuredClone(base);
		if (input.colors !== undefined) {
			if (!isRecord(input.colors)) {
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
					const entry = input.colors[key];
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
		if (input.fontFamily !== undefined) {
			if (
				typeof input.fontFamily !== "string" ||
				input.fontFamily.trim().length === 0
			) {
				v.add(
					"theme.fontFamily",
					"REQUIRED",
					"theme.fontFamily must be a non-empty string",
				);
			} else {
				theme.fontFamily = input.fontFamily.trim();
			}
		}
		const numeric = (
			key: "fontSizeBase" | "radius" | "spacingUnit",
			min: number,
			max: number,
		) => {
			const entry = input[key];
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

	private siteSnapshot(site: Site) {
		return {
			code: site.code,
			name: site.name,
			domains: site.domains,
			primaryDomain: site.primaryDomain,
			locale: site.locale,
			timezone: site.timezone,
			branding: site.branding,
			status: site.status,
			modules: site.modules,
			theme: site.theme,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		site: Site,
		before?: Site,
		result: "allowed" | "denied" = "allowed",
		reasonCode?: string,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "site-builder",
			objectId: site.id,
			module: "site-builder",
			result,
			correlationId: options.correlationId,
			before: before ? this.siteSnapshot(before) : undefined,
			after: {
				...this.siteSnapshot(site),
				...(reasonCode ? { reasonCode } : {}),
			},
		});
	}
}
