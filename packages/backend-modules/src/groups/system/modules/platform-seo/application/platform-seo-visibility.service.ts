import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	type AuditStore,
	type OutboxStore,
	matchesSearch,
} from "@mer/backend-platform";
import type { EntitySeoData } from "../domain/platform-seo";
import { isValidPublicPath } from "../domain/platform-seo";
import {
	DEFAULT_NEAR_DUPLICATE_THRESHOLD,
	GBP_FIELD_MAPPING,
	SERP_FEATURES,
	branchProfileHash,
	branchToGbpShape,
	buildBranchJsonLd,
	buildSearchActionJsonLd,
	clusterConflicts,
	contentSimilarity,
	defaultSearchActionConfig,
	evaluateSitelinksReadiness,
	isSerpFeature,
	napMismatches,
	regionContentHash,
	regionWordCount,
	type BranchProfile,
	type GbpSyncRecord,
	type RegionPage,
	type SearchActionConfig,
	type SerpFeature,
	type SerpFeatureAlert,
	type SerpFeatureRecord,
	type TopicCluster,
	type TopicClusterMember,
} from "../domain/visibility";
import type { PlatformSeoService } from "./platform-seo.service";
import type { PlatformSeoVisibilityStore } from "./platform-seo-visibility-store";
import {
	MockGbpProvider,
	gbpRemoteLocationId,
	type GbpProvider,
} from "./gbp-provider";
import { MockSerpProvider, type SerpProvider } from "./serp-provider";

function notFound(message: string): ApiError {
	return new ApiError("NOT_FOUND", message, 404);
}

// Domain filters stay exact identifiers; only DNS-insignificant
// variation (case, surrounding whitespace, trailing root dot) folds.
function canonicalDomain(value: string): string {
	return value.trim().toLowerCase().replace(/\.$/, "");
}

function validation(message: string): ApiError {
	return new ApiError("VALIDATION_FAILED", message, 422);
}

const MAX_PAGE_SIZE = 200;

function clampPageSize(value: number | undefined): number {
	if (value === undefined || Number.isNaN(value)) return 50;
	return Math.max(1, Math.min(MAX_PAGE_SIZE, Math.trunc(value)));
}

function clampPage(value: number | undefined): number {
	if (value === undefined || Number.isNaN(value)) return 1;
	return Math.max(1, Math.trunc(value));
}

function paginate<T>(items: readonly T[], page?: number, pageSize?: number) {
	const size = clampPageSize(pageSize);
	const current = clampPage(page);
	const offset = (current - 1) * size;
	return {
		items: items.slice(offset, offset + size),
		total: items.length,
		page: current,
		pageSize: size,
	};
}

function optionalString(value: unknown): string | undefined {
	return typeof value === "string" && value.trim().length > 0
		? value.trim()
		: undefined;
}

function assertRecord(value: unknown, field = "body"): Record<string, unknown> {
	if (!value || typeof value !== "object" || Array.isArray(value))
		throw validation(`${field} must be an object`);
	return value as Record<string, unknown>;
}

function strictStringArray(
	value: unknown,
	field: string,
	maxItems = 500,
	maxLength = 2048,
): string[] {
	if (value === undefined) return [];
	if (
		!Array.isArray(value) ||
		value.length > maxItems ||
		value.some(
			(entry) => typeof entry !== "string" || entry.trim().length > maxLength,
		)
	)
		throw validation(`${field} must be an array of strings`);
	return value.map((entry) => entry.trim()).filter(Boolean);
}

function boundedOptional(
	value: unknown,
	field: string,
	maxLength: number,
): string | undefined {
	if (value === undefined) return undefined;
	if (typeof value !== "string" || value.trim().length > maxLength)
		throw validation(`${field} must be a string up to ${maxLength} characters`);
	return optionalString(value);
}

function assertIsoDate(value: unknown, field: string): string {
	const text = assertNonEmptyString(value, field);
	if (
		!/^\d{4}-\d{2}-\d{2}$/.test(text) ||
		Number.isNaN(Date.parse(`${text}T00:00:00Z`))
	)
		throw validation(`${field} must be an ISO date (yyyy-mm-dd)`);
	return text;
}

function assertPath(value: unknown, field = "path"): string {
	if (!isValidPublicPath(value))
		throw validation(
			`${field} must be a public path starting with "/" and without spaces or a query string`,
		);
	return value;
}

const SEARCH_TERM_PLACEHOLDER = "{search_term_string}";

/**
 * Search-visibility service (PSEO-16..22). It extends the platform
 * SEO foundation (PSEO-01..15) without duplicating it: entity,
 * sitemap, schema, robots and Search Console data are read through
 * PlatformSeoService's public surface; this service owns only the
 * new registries (searchbox config, branch profiles + GBP sync
 * state, region pages, topic clusters, SERP appearance rows). Real
 * GBP / Search Console traffic stays behind provider seams — the
 * bundled providers are deterministic mocks and every response
 * says so; the pilot (PSEO-NC05) swaps the implementations.
 */
export class PlatformSeoVisibilityService {
	constructor(
		private readonly platformSeo: PlatformSeoService,
		private readonly store: PlatformSeoVisibilityStore,
		private readonly audit: AuditStore,
		private readonly outbox: OutboxStore,
		private readonly gbpProvider: GbpProvider = new MockGbpProvider(),
		private readonly serpProvider: SerpProvider = new MockSerpProvider(),
		private readonly now: () => number = Date.now,
		private readonly nearDuplicateThreshold: number = DEFAULT_NEAR_DUPLICATE_THRESHOLD,
	) {}

	private recordAudit(
		actorId: string | undefined,
		tenantId: string,
		action: string,
		metadata: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		this.audit.append({
			tenantId,
			actorId: actorId ?? "system",
			action,
			module: "platform-seo",
			result: "allowed",
			objectType: "platform-seo",
			objectId: tenantId,
			correlationId: createCorrelationId(),
			before,
			after: metadata,
			metadata,
			timestamp: Date.now(),
		});
	}

	private allEntities(tenantId: string): EntitySeoData[] {
		const items: EntitySeoData[] = [];
		let page = 1;
		for (;;) {
			const result = this.platformSeo.listEntities(tenantId, {
				page,
				pageSize: MAX_PAGE_SIZE,
			});
			items.push(...result.items);
			if (items.length >= result.total || result.items.length === 0)
				return items;
			page += 1;
		}
	}

	private sitemapPaths(tenantId: string): Set<string> {
		const paths = new Set<string>();
		for (const provider of this.platformSeo.listSitemapProviders(tenantId)
			.providers) {
			for (const url of provider.urls) paths.add(url.path);
		}
		return paths;
	}

	// -----------------------------------------------------------
	// Sitelinks readiness (PSEO-16)
	// -----------------------------------------------------------

	sitelinksReadiness(tenantId: string) {
		const report = evaluateSitelinksReadiness({
			entities: this.allEntities(tenantId),
			sitemapPaths: this.sitemapPaths(tenantId),
		});
		return { domain: this.platformSeo.primaryDomain(tenantId), ...report };
	}

	// -----------------------------------------------------------
	// Sitelink searchbox (PSEO-17)
	// -----------------------------------------------------------

	getSearchboxConfig(tenantId: string): SearchActionConfig {
		this.platformSeo.primaryDomain(tenantId);
		return (
			this.store.getSearchActionConfig(tenantId) ??
			defaultSearchActionConfig(tenantId)
		);
	}

	updateSearchboxConfig(
		actorId: string | undefined,
		tenantId: string,
		input: {
			searchPath?: string;
			queryParam?: string;
			targetTemplate?: string;
			enabled?: boolean;
		},
	): SearchActionConfig {
		assertRecord(input);
		if (input.enabled !== undefined && typeof input.enabled !== "boolean")
			throw validation("enabled must be a boolean");
		const current = this.getSearchboxConfig(tenantId);
		const searchPath = input.searchPath
			? assertPath(input.searchPath, "searchPath")
			: current.searchPath;
		const queryParam = input.queryParam
			? assertNonEmptyString(input.queryParam, "queryParam").slice(0, 50)
			: current.queryParam;
		if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(queryParam))
			throw validation("queryParam is invalid");
		const targetTemplate = input.targetTemplate
			? assertNonEmptyString(input.targetTemplate, "targetTemplate")
			: current.targetTemplate;
		this.assertSearchboxTemplate(targetTemplate, queryParam);
		const config: SearchActionConfig = {
			tenantId,
			searchPath,
			queryParam,
			targetTemplate,
			enabled: input.enabled ?? current.enabled,
			updatedAt: this.now(),
		};
		this.store.saveSearchActionConfig(config);
		this.recordAudit(actorId, tenantId, "platform-seo.searchbox-updated", {
			searchPath,
			targetTemplate,
		});
		return config;
	}

	private assertSearchboxTemplate(
		template: string,
		queryParam: string,
	): void {
		if (!template.startsWith("/"))
			throw validation("targetTemplate must start with /");
		const occurrences = template.split(SEARCH_TERM_PLACEHOLDER).length - 1;
		if (occurrences !== 1)
			throw validation(
				`targetTemplate must contain ${SEARCH_TERM_PLACEHOLDER} exactly once`,
			);
		if (!template.includes(`${queryParam}=`))
			throw validation(
				`targetTemplate must carry the query parameter "${queryParam}="`,
			);
	}

	/** The WebSite + SearchAction JSON-LD rendered for the storefront. */
	searchboxSchema(tenantId: string) {
		const config = this.getSearchboxConfig(tenantId);
		const domain = this.platformSeo.verifiedSeoDomain(tenantId);
		const settings = this.platformSeo.getSettings(tenantId);
		const jsonLd = buildSearchActionJsonLd({
			siteName: settings.siteName,
			domain,
			config,
		});
		return { config, domain, jsonLd };
	}

	/**
	 * Searchbox readiness (PSEO-17 acceptance): the JSON-LD must pass
	 * the PSEO-06 registry validation for the WebSite type, Googlebot
	 * must be able to reach the search page (PSEO-03 rendering
	 * decision 200) and robots.txt must not disallow it.
	 */
	validateSearchbox(tenantId: string) {
		const config = this.getSearchboxConfig(tenantId);
		const { jsonLd } = this.searchboxSchema(tenantId);
		const validationResult = this.platformSeo.validateSchema(
			tenantId,
			"website",
			jsonLd,
		);
		const rendering = this.platformSeo.evaluateRendering(tenantId, {
			path: config.searchPath,
			userAgent: "Googlebot",
		});
		const robotsTxt = this.platformSeo.robotsTxt(tenantId);
		const disallowed = robotsTxt
			.split("\n")
			.map((line: string) => line.trim())
			.filter((line: string) =>
				line.toLowerCase().startsWith("disallow:"),
			)
			.map((line: string) => line.slice("disallow:".length).trim())
			.filter(
				(rule: string) =>
					rule === "/" ||
					(rule.length > 0 && config.searchPath.startsWith(rule)),
			);
		const checks = [
			{
				key: "enabled",
				passed: config.enabled,
				detail: config.enabled
					? "searchbox enabled"
					: "searchbox disabled in configuration",
			},
			{
				key: "schema-valid",
				passed: validationResult.valid,
				detail: validationResult.valid
					? "WebSite + SearchAction JSON-LD passes registry validation"
					: validationResult.errors
							.map((error) => `${error.field}: ${error.message}`)
							.join("; "),
			},
			{
				key: "googlebot-reachable",
				passed: rendering.statusCode === 200,
				detail: `Googlebot rendering decision for ${config.searchPath}: HTTP ${rendering.statusCode} (${rendering.action})`,
			},
			{
				key: "robots-allowed",
				passed: disallowed.length === 0,
				detail:
					disallowed.length === 0
						? "robots.txt does not disallow the search path"
						: `robots.txt disallows: ${disallowed.join(", ")}`,
			},
		];
		return {
			config,
			valid: checks.every((check) => check.passed),
			checks,
		};
	}

	// -----------------------------------------------------------
	// Branches: local pack + GBP sync (PSEO-18/19)
	// -----------------------------------------------------------

	upsertBranch(
		actorId: string | undefined,
		tenantId: string,
		input: {
			branchEntityId: string;
			name: string;
			category?: string;
			address: BranchProfile["address"];
			geo?: { latitude: number; longitude: number };
			phone?: string;
			openingHours?: string[];
			sameAs?: string[];
			path: string;
			regionCode: string;
			status?: "active" | "inactive";
		},
	): BranchProfile {
		assertRecord(input);
		assertRecord(input.address, "address");
		if (input.status !== undefined && !["active", "inactive"].includes(input.status))
			throw validation("status is invalid");
		if (input.geo !== undefined) {
			assertRecord(input.geo, "geo");
			if (
				typeof input.geo.latitude !== "number" ||
				typeof input.geo.longitude !== "number" ||
				!Number.isFinite(input.geo.latitude) ||
				!Number.isFinite(input.geo.longitude) ||
				input.geo.latitude < -90 ||
				input.geo.latitude > 90 ||
				input.geo.longitude < -180 ||
				input.geo.longitude > 180
			)
				throw validation("geo coordinates are invalid");
		}
		const openingHours =
			input.openingHours === undefined
				? undefined
				: strictStringArray(input.openingHours, "openingHours", 100, 100);
		const sameAs =
			input.sameAs === undefined
				? undefined
				: strictStringArray(input.sameAs, "sameAs", 100, 2048);
		const phone = boundedOptional(input.phone, "phone", 50);
		const category = boundedOptional(input.category, "category", 200);
		const branchEntityId = assertNonEmptyString(
			input.branchEntityId,
			"branchEntityId",
		);
		const existing = this.store.findBranchByEntityId(
			tenantId,
			branchEntityId,
		);
		const branch: BranchProfile = {
			id: existing?.id ?? `branch-${branchEntityId}`,
			tenantId,
			branchEntityId,
			name: assertNonEmptyString(input.name, "name").slice(0, 200),
			address: {
				street: assertNonEmptyString(
					input.address?.street,
					"address.street",
				),
				locality: assertNonEmptyString(
					input.address?.locality,
					"address.locality",
				),
				country: assertNonEmptyString(
					input.address?.country,
					"address.country",
				),
				...(optionalString(input.address?.region)
					? { region: input.address.region }
					: {}),
				...(optionalString(input.address?.postalCode)
					? { postalCode: input.address.postalCode }
					: {}),
			},
			openingHours: openingHours ?? existing?.openingHours ?? [],
			sameAs: sameAs ?? existing?.sameAs ?? [],
			path: assertPath(input.path),
			regionCode: assertNonEmptyString(input.regionCode, "regionCode").slice(0, 100),
			status: input.status ?? existing?.status ?? "active",
			createdAt: existing?.createdAt ?? this.now(),
			updatedAt: this.now(),
			...(category
				? { category }
				: existing?.category
					? { category: existing.category }
					: {}),
			...((input.geo ?? existing?.geo)
				? { geo: input.geo ?? existing?.geo }
				: {}),
			...(phone
				? { phone }
				: existing?.phone
					? { phone: existing.phone }
					: {}),
		};
		this.store.saveBranch(branch);
		this.registerBranchProjection(actorId, tenantId, branch);
		this.recordAudit(actorId, tenantId, "platform-seo.branch-updated", {
			branchEntityId,
			path: branch.path,
		});
		return branch;
	}

	/**
	 * Keeps the branch's public page inside the PSEO-04 registry and
	 * the locations sitemap (PSEO-18 acceptance): the entity links
	 * home (depth 1) and its region page, and the sitemap provider
	 * carries every active branch path.
	 */
	private registerBranchProjection(
		actorId: string | undefined,
		tenantId: string,
		branch: BranchProfile,
	): void {
		const region = this.store.findRegionPage(tenantId, branch.regionCode);
		const linksTo = region ? ["/", region.path] : ["/"];
		this.platformSeo.registerEntity(actorId, tenantId, {
			entityType: "store",
			entityId: branch.branchEntityId,
			module: "platform-seo",
			pageType: "store-location",
			path: branch.path,
			title: branch.name,
			description: `${branch.name} — ${branch.address.street}, ${branch.address.locality}`,
			indexable: branch.status === "active",
			linksTo,
			vars: {
				name: branch.name,
				storefront: this.platformSeo.primaryDomain(tenantId),
				...(branch.category ? { category: branch.category } : {}),
			},
		});
		const paths = this.store
			.listBranches(tenantId)
			.filter((entry) => entry.status === "active")
			.map((entry) => entry.path);
		if (branch.status === "active" && !paths.includes(branch.path))
			paths.push(branch.path);
		this.platformSeo.registerSitemapProvider(actorId, tenantId, {
			module: "platform-seo",
			type: "locations",
			urls: [...new Set(paths)].sort().map((path) => ({ path })),
		});
	}

	listBranches(
		tenantId: string,
		query: { page?: number; pageSize?: number; q?: string },
	) {
		if (query.q !== undefined && query.q.trim().length > 200)
			throw validation("q must be at most 200 characters");
		const filtered = this.store
			.listBranches(tenantId)
			.filter((branch) =>
				matchesSearch(
					query.q,
					branch.name,
					branch.path,
					branch.regionCode,
					branch.category,
				),
			)
			.sort((a, b) => b.updatedAt - a.updatedAt);
		return paginate(filtered, query.page, query.pageSize);
	}

	getBranch(tenantId: string, branchId: string): BranchProfile {
		const branch = this.store.findBranch(tenantId, branchId);
		if (!branch) throw notFound(`Branch ${branchId} was not found`);
		return branch;
	}

	/** Per-branch LocalBusiness JSON-LD, registry-validated. */
	branchSchema(tenantId: string, branchId: string) {
		const branch = this.getBranch(tenantId, branchId);
		const domain = this.platformSeo.verifiedSeoDomain(tenantId);
		const jsonLd = buildBranchJsonLd(branch, domain);
		const validationResult = this.platformSeo.validateSchema(
			tenantId,
			"store",
			jsonLd,
		);
		return {
			branch,
			domain,
			jsonLd,
			valid: validationResult.valid,
			validation: validationResult,
		};
	}

	/**
	 * Pushes one branch to Google Business Profile through the
	 * provider seam (PSEO-19). Idempotent: exactly one sync record
	 * per branch, keyed by the branch, with a stable remote location
	 * id — re-syncing updates the same record instead of duplicating.
	 */
	syncBranchToGbp(
		actorId: string | undefined,
		tenantId: string,
		branchId: string,
	): GbpSyncRecord {
		const branch = this.getBranch(tenantId, branchId);
		const previous = this.store.findGbpRecord(tenantId, branch.id);
		const result = this.gbpProvider.pushLocation({ branch });
		const record: GbpSyncRecord = {
			id: `gbp-${tenantId}-${branch.id}`,
			tenantId,
			branchId: branch.id,
			provider: this.gbpProvider.id,
			remoteLocationId:
				result.remoteLocationId ??
				gbpRemoteLocationId(tenantId, branch.branchEntityId),
			status: result.errors.length === 0 ? "synced" : "error",
			fieldMapping: [...GBP_FIELD_MAPPING],
			errors: result.errors,
			profileHash: branchProfileHash(branch),
			lastSyncedAt: this.now(),
			...(previous?.reviewResponseHandledAt !== undefined
				? { reviewResponseHandledAt: previous.reviewResponseHandledAt }
				: {}),
		};
		this.store.saveGbpRecord(record);
		this.recordAudit(actorId, tenantId, "platform-seo.gbp-synced", {
			branchEntityId: branch.branchEntityId,
			provider: record.provider,
			status: record.status,
			errors: record.errors.length,
		});
		return record;
	}

	getBranchGbp(tenantId: string, branchId: string) {
		const branch = this.getBranch(tenantId, branchId);
		const record = this.store.findGbpRecord(tenantId, branch.id);
		if (!record)
			throw notFound(
				`Branch ${branchId} has no GBP sync record yet; run the GBP sync first`,
			);
		const currentHash = branchProfileHash(branch);
		return {
			record,
			profileHash: currentHash,
			drifted: record.profileHash !== currentHash,
			reviewResponseDue:
				record.reviewResponseHandledAt === undefined ||
				this.now() - record.reviewResponseHandledAt > 7 * 86_400_000,
		};
	}

	/** Marks the GBP review-response reminder for a branch handled. */
	handleGbpReviewResponse(
		actorId: string | undefined,
		tenantId: string,
		branchId: string,
	): GbpSyncRecord {
		const branch = this.getBranch(tenantId, branchId);
		const record = this.store.findGbpRecord(tenantId, branch.id);
		if (!record)
			throw notFound(
				`Branch ${branchId} has no GBP sync record yet; run the GBP sync first`,
			);
		const updated: GbpSyncRecord = {
			...record,
			reviewResponseHandledAt: this.now(),
		};
		this.store.saveGbpRecord(updated);
		this.recordAudit(
			actorId,
			tenantId,
			"platform-seo.gbp-review-response-handled",
			{ branchEntityId: branch.branchEntityId },
		);
		return updated;
	}

	/**
	 * Website ↔ GBP consistency report (PSEO-19 acceptance): for
	 * every synced branch, the NAP fields Google currently holds are
	 * compared with MER's canonical profile; unsynced branches are
	 * listed so the operator can close the gap.
	 */
	gbpConsistency(tenantId: string) {
		const branches = this.store.listBranches(tenantId);
		const entries = branches.map((branch) => {
			const record = this.store.findGbpRecord(tenantId, branch.id);
			if (!record)
				return {
					branchId: branch.id,
					branchEntityId: branch.branchEntityId,
					name: branch.name,
					synced: false,
					mismatches: [] as ReturnType<typeof napMismatches>,
				};
			const remote = this.gbpProvider.fetchLocation(
				record.remoteLocationId,
			);
			return {
				branchId: branch.id,
				branchEntityId: branch.branchEntityId,
				name: branch.name,
				synced: true,
				mismatches: remote
					? napMismatches(branch, remote)
					: [{ field: "location", local: branch.name, remote: "" }],
			};
		});
		return {
			provider: this.gbpProvider.id,
			mockData: this.gbpProvider.id.startsWith("mock"),
			branches: entries,
			consistent: entries.every(
				(entry) => entry.synced && entry.mismatches.length === 0,
			),
		};
	}

	/** The canonical branch dataset as exported for GBP (PSEO-19). */
	gbpExport(tenantId: string) {
		return {
			provider: this.gbpProvider.id,
			mockData: this.gbpProvider.id.startsWith("mock"),
			fieldMapping: [...GBP_FIELD_MAPPING],
			locations: this.store
				.listBranches(tenantId)
				.filter((branch) => branch.status === "active")
				.map((branch) => ({
					branchEntityId: branch.branchEntityId,
					...branchToGbpShape(branch),
				})),
		};
	}

	// -----------------------------------------------------------
	// Geo / region landing pages (PSEO-20)
	// -----------------------------------------------------------

	upsertRegionPage(
		actorId: string | undefined,
		tenantId: string,
		input: {
			regionCode: string;
			name: string;
			path: string;
			locale?: string;
			title: string;
			description: string;
			sections?: string[];
			branchIds?: string[];
			featuredPaths?: string[];
			status?: "active" | "inactive";
		},
	) {
		assertRecord(input);
		if (input.status !== undefined && !["active", "inactive"].includes(input.status))
			throw validation("status is invalid");
		if (
			input.locale !== undefined &&
			(typeof input.locale !== "string" ||
				!/^[a-z]{2}(-[A-Z]{2})?$/.test(input.locale))
		)
			throw validation("locale is invalid");
		const branchIdInputs = strictStringArray(input.branchIds, "branchIds", 500, 200);
		const sectionInputs =
			input.sections === undefined
				? undefined
				: strictStringArray(input.sections, "sections", 100, 10000);
		const featuredPathInputs =
			input.featuredPaths === undefined
				? undefined
				: strictStringArray(input.featuredPaths, "featuredPaths", 500, 2048).map(
						(path) => assertPath(path, "featuredPaths"),
					);
		const regionCode = assertNonEmptyString(input.regionCode, "regionCode").slice(0, 100);
		const settings = this.platformSeo.getSettings(tenantId);
		const branches = branchIdInputs.map((branchId) => {
			const branch = this.store.findBranch(tenantId, branchId);
			if (!branch)
				throw validation(
					`branchIds references unknown branch ${branchId}`,
				);
			return branch;
		});
		const existing = this.store.findRegionPage(tenantId, regionCode);
		const sections = sectionInputs ?? existing?.sections ?? [];
		const page: RegionPage = {
			id: existing?.id ?? `region-${regionCode}`,
			tenantId,
			regionCode,
			name: assertNonEmptyString(input.name, "name").slice(0, 200),
			path: assertPath(input.path),
			locale: input.locale ?? existing?.locale ?? settings.defaultLocale,
			title: assertNonEmptyString(input.title, "title").slice(0, 500),
			description: assertNonEmptyString(input.description, "description").slice(0, 2000),
			sections,
			contentHash: regionContentHash(sections),
			branchIds: branches.map((branch) => branch.id),
			featuredPaths: featuredPathInputs ?? existing?.featuredPaths ?? [],
			status: input.status ?? existing?.status ?? "active",
			createdAt: existing?.createdAt ?? this.now(),
			updatedAt: this.now(),
		};
		this.store.saveRegionPage(page);
		this.registerRegionProjection(actorId, tenantId, page);
		this.recordAudit(actorId, tenantId, "platform-seo.region-updated", {
			regionCode,
			path: page.path,
		});
		return { page, ...this.regionDiagnostics(tenantId, page) };
	}

	private registerRegionProjection(
		actorId: string | undefined,
		tenantId: string,
		page: RegionPage,
	): void {
		const branchPaths = page.branchIds
			.map((branchId) => this.store.findBranch(tenantId, branchId))
			.filter((branch) => branch !== undefined)
			.map((branch) => branch.path);
		this.platformSeo.registerEntity(actorId, tenantId, {
			entityType: "landing",
			entityId: page.regionCode,
			module: "platform-seo",
			pageType: "landing",
			path: page.path,
			title: page.title,
			description: page.description,
			indexable: page.status === "active",
			linksTo: [...branchPaths, ...page.featuredPaths],
			vars: {
				name: page.name,
				storefront: this.platformSeo.primaryDomain(tenantId),
			},
		});
		const paths = this.store
			.listRegionPages(tenantId)
			.filter((entry) => entry.status === "active")
			.map((entry) => entry.path);
		if (page.status === "active" && !paths.includes(page.path))
			paths.push(page.path);
		this.platformSeo.registerSitemapProvider(actorId, tenantId, {
			module: "platform-seo",
			type: "regions",
			urls: [...new Set(paths)].sort().map((path) => ({ path })),
		});
	}

	/**
	 * Near-duplicate guard (PSEO-20 acceptance): a region page whose
	 * section text is too similar to another region page (Jaccard
	 * token similarity ≥ the configured threshold) is flagged with a
	 * warning instead of silently publishing thin geo content.
	 */
	private regionDiagnostics(tenantId: string, page: RegionPage) {
		const threshold = this.nearDuplicateThreshold;
		const text = page.sections.join("\n");
		const warnings: {
			kind: "near-duplicate";
			regionCode: string;
			similarity: number;
			threshold: number;
		}[] = [];
		for (const other of this.store.listRegionPages(tenantId)) {
			if (other.regionCode === page.regionCode) continue;
			const similarity = contentSimilarity(
				text,
				other.sections.join("\n"),
			);
			if (similarity >= threshold)
				warnings.push({
					kind: "near-duplicate",
					regionCode: other.regionCode,
					similarity: Math.round(similarity * 1000) / 1000,
					threshold,
				});
		}
		return {
			wordCount: regionWordCount(page),
			duplicateThreshold: threshold,
			warnings,
		};
	}

	listRegionPages(tenantId: string) {
		return [...this.store.listRegionPages(tenantId)]
			.sort((a, b) => b.updatedAt - a.updatedAt)
			.map((page) => ({
				page,
				...this.regionDiagnostics(tenantId, page),
			}));
	}

	getRegionPage(tenantId: string, regionCode: string) {
		const page = this.store.findRegionPage(tenantId, regionCode);
		if (!page) throw notFound(`Region ${regionCode} was not found`);
		const branches = page.branchIds
			.map((branchId) => this.store.findBranch(tenantId, branchId))
			.filter((branch) => branch !== undefined)
			.map((branch) => ({
				...branch,
				gbp: this.store.findGbpRecord(tenantId, branch.id) ?? null,
			}));
		return {
			page,
			branches,
			...this.regionDiagnostics(tenantId, page),
		};
	}

	/** Remembers a visitor's region choice (PSEO-20). */
	selectRegion(
		tenantId: string,
		input: { visitorId: string; regionCode: string },
	) {
		assertRecord(input);
		const visitorId = assertNonEmptyString(input.visitorId, "visitorId").slice(0, 200);
		const regionCode = assertNonEmptyString(input.regionCode, "regionCode").slice(0, 100);
		const page = this.store.findRegionPage(tenantId, regionCode);
		if (!page || page.status !== "active")
			throw notFound(`Region ${regionCode} was not found`);
		const selection = {
			tenantId,
			visitorId,
			regionCode,
			updatedAt: this.now(),
		};
		this.store.saveRegionSelection(selection);
		return selection;
	}

	getRegionSelection(tenantId: string, visitorId: string) {
		const selection = this.store.findRegionSelection(tenantId, visitorId);
		if (!selection)
			throw notFound(`Visitor ${visitorId} has no region selection`);
		return selection;
	}

	// -----------------------------------------------------------
	// Topic clusters / grouped results (PSEO-21)
	// -----------------------------------------------------------

	upsertCluster(
		actorId: string | undefined,
		tenantId: string,
		input: {
			name: string;
			pillarPath: string;
			members: TopicClusterMember[];
		},
	): TopicCluster {
		assertRecord(input);
		const name = assertNonEmptyString(input.name, "name").slice(0, 200);
		const pillarPath = assertPath(input.pillarPath, "pillarPath");
		if (!Array.isArray(input.members) || input.members.length === 0 || input.members.length > 500)
			throw validation("members must list at least the pillar page");
		const members = input.members.map((member) => {
			assertRecord(member, "members[]");
			if (!["pillar", "satellite"].includes(member.role))
				throw validation("members[].role is invalid");
			return {
				path: assertPath(member.path, "members[].path"),
				role: member.role,
				intent: assertNonEmptyString(member.intent, "members[].intent").slice(0, 500),
			};
		});
		const id = `cluster-${name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "")}`;
		if (id === "cluster-") throw validation("name must contain letters or numbers");
		const existing = this.store.findCluster(tenantId, id);
		const cluster: TopicCluster = {
			id,
			tenantId,
			name,
			pillarPath,
			members,
			createdAt: existing?.createdAt ?? this.now(),
			updatedAt: this.now(),
		};
		this.store.saveCluster(cluster);
		this.recordAudit(actorId, tenantId, "platform-seo.cluster-updated", {
			clusterId: id,
			members: members.length,
		});
		return cluster;
	}

	listClusters(tenantId: string) {
		return [...this.store.listClusters(tenantId)].sort(
			(a, b) => b.updatedAt - a.updatedAt,
		);
	}

	/**
	 * Cluster evaluation (PSEO-21): cannibalization conflicts plus
	 * the in-cluster link suggestions produced by the PSEO-12 engine
	 * restricted to cluster members — the pillar links to every
	 * satellite and every satellite links back to the pillar.
	 */
	evaluateCluster(tenantId: string, clusterId: string) {
		const cluster = this.store.findCluster(tenantId, clusterId);
		if (!cluster) throw notFound(`Cluster ${clusterId} was not found`);
		const entities = this.allEntities(tenantId);
		const conflicts = clusterConflicts(cluster, entities);
		const memberPaths = new Set(cluster.members.map((m) => m.path));
		const suggestions: {
			fromPath: string;
			toPath: string;
			score: number;
			reasons: string[];
		}[] = [];
		for (const member of cluster.members) {
			let result: ReturnType<PlatformSeoService["linkSuggestions"]>;
			try {
				result = this.platformSeo.linkSuggestions(
					tenantId,
					member.path,
					MAX_PAGE_SIZE,
				);
			} catch {
				continue;
			}
			for (const suggestion of result.suggestions) {
				if (memberPaths.has(suggestion.fromPath))
					suggestions.push(suggestion);
			}
		}
		return { cluster, conflicts, suggestions };
	}

	// -----------------------------------------------------------
	// SERP features (PSEO-22)
	// -----------------------------------------------------------

	/**
	 * Syncs SERP appearance rows for one verified domain through the
	 * SerpProvider seam (PSEO-22). Unverified domains are refused,
	 * exactly like the PSEO-14 metrics sync; rows carry the provider
	 * id and are labelled mock until the pilot provider lands.
	 */
	syncSerpFeatures(
		actorId: string | undefined,
		tenantId: string,
		input: { domain?: string; fromDate: string; toDate: string },
	) {
		assertRecord(input);
		const fromDate = assertIsoDate(input.fromDate, "fromDate");
		const toDate = assertIsoDate(input.toDate, "toDate");
		if (fromDate > toDate) throw validation("fromDate must be on or before toDate");
		if (input.domain !== undefined && typeof input.domain !== "string")
			throw validation("domain must be a string");
		const domain = this.platformSeo.domainConfig(tenantId, input.domain);
		const status = this.platformSeo
			.searchConsoleStatus(tenantId)
			.domains.find((entry) => entry.domain === domain.domain);
		if (!status?.verified)
			throw validation(
				`Domain ${domain.domain} is not verified in Search Console; verify it before syncing SERP features`,
			);
		const entities = this.allEntities(tenantId);
		const pages = entities
			.filter((entity) => entity.indexable)
			.map((entity) => entity.path);
		const rows = this.serpProvider.fetchAppearance({
			property: status.property,
			domain: domain.domain,
			fromDate,
			toDate,
			pages,
		});
		const correlationId = createCorrelationId();
		const records: SerpFeatureRecord[] = rows.map((row) => ({
			id: `serp-${tenantId}-${domain.domain}-${row.date}-${row.page}-${row.feature}`,
			tenantId,
			domain: domain.domain,
			date: row.date,
			page: row.page,
			query: row.query,
			feature: row.feature,
			present: row.present,
			clicks: row.clicks,
			impressions: row.impressions,
			position: row.position,
		}));
		this.store.saveSerpRecords(records);
		this.outbox.append({
			type: "platform-seo.serp-features-synced",
			tenantId,
			correlationId,
			payload: {
				domain: domain.domain,
				provider: this.serpProvider.id,
				records: records.length,
				fromDate: input.fromDate,
				toDate: input.toDate,
			},
		});
		this.recordAudit(actorId, tenantId, "platform-seo.serp-synced", {
			domain: domain.domain,
			provider: this.serpProvider.id,
			records: records.length,
		});
		return {
			domain: domain.domain,
			provider: this.serpProvider.id,
			mockData: this.serpProvider.id.startsWith("mock"),
			records: records.length,
			fromDate,
			toDate,
		};
	}

	listSerpFeatures(
		tenantId: string,
		query: {
			domain?: string;
			feature?: string;
			page?: number;
			pageSize?: number;
		},
	) {
		let records = this.store.listSerpRecords(tenantId);
		if (query.domain)
			records = records.filter(
				(record) =>
					canonicalDomain(record.domain) ===
					canonicalDomain(query.domain!),
			);
		if (query.feature) {
			if (!isSerpFeature(query.feature))
				throw validation(
					`feature must be one of ${SERP_FEATURES.join(", ")}`,
				);
			records = records.filter(
				(record) => record.feature === query.feature,
			);
		}
		records = [...records].sort(
			(a, b) =>
				b.date.localeCompare(a.date) ||
				a.page.localeCompare(b.page) ||
				a.feature.localeCompare(b.feature),
		);
		return {
			provider: this.serpProvider.id,
			mockData: this.serpProvider.id.startsWith("mock"),
			...paginate(records, query.page, query.pageSize),
		};
	}

	/** Trend view: per feature × date presence and engagement totals. */
	serpTrends(tenantId: string, query: { domain?: string }) {
		let records = this.store.listSerpRecords(tenantId);
		if (query.domain)
			records = records.filter(
				(record) =>
					canonicalDomain(record.domain) ===
					canonicalDomain(query.domain!),
			);
		const byKey = new Map<
			string,
			{
				feature: SerpFeature;
				date: string;
				pagesPresent: number;
				clicks: number;
				impressions: number;
			}
		>();
		for (const record of records) {
			const key = `${record.feature}:${record.date}`;
			const entry = byKey.get(key) ?? {
				feature: record.feature,
				date: record.date,
				pagesPresent: 0,
				clicks: 0,
				impressions: 0,
			};
			if (record.present) entry.pagesPresent += 1;
			entry.clicks += record.clicks;
			entry.impressions += record.impressions;
			byKey.set(key, entry);
		}
		return {
			provider: this.serpProvider.id,
			mockData: this.serpProvider.id.startsWith("mock"),
			series: [...byKey.values()].sort(
				(a, b) =>
					a.feature.localeCompare(b.feature) ||
					a.date.localeCompare(b.date),
			),
		};
	}

	/**
	 * Feature-loss alerts (PSEO-22 acceptance): for every key page
	 * (sitelink candidates + branch pages) and every feature, if the
	 * feature was present in the baseline window (dates before
	 * splitDate) and the page still appears in the current window
	 * without it, the page lost the feature — an alert is raised,
	 * audited and emitted on the outbox backbone.
	 */
	evaluateSerpAlerts(
		actorId: string | undefined,
		tenantId: string,
		input: { splitDate: string },
	) {
		assertRecord(input);
		const splitDate = assertIsoDate(input.splitDate, "splitDate");
		const entities = this.allEntities(tenantId);
		const readiness = evaluateSitelinksReadiness({
			entities,
			sitemapPaths: this.sitemapPaths(tenantId),
		});
		const keyPages = new Set<string>([
			...readiness.candidates.map((candidate) => candidate.path),
			...this.store
				.listBranches(tenantId)
				.filter((branch) => branch.status === "active")
				.map((branch) => branch.path),
		]);
		const records = this.store.listSerpRecords(tenantId);
		const alerts: SerpFeatureAlert[] = [];
		for (const page of [...keyPages].sort()) {
			for (const feature of SERP_FEATURES) {
				const rows = records.filter(
					(record) =>
						record.page === page && record.feature === feature,
				);
				const baseline = rows.filter(
					(record) => record.date < splitDate && record.present,
				);
				const current = rows.filter(
					(record) => record.date >= splitDate,
				);
				if (baseline.length === 0 || current.length === 0) continue;
				if (current.some((record) => record.present)) continue;
				const lastPresentDate = baseline
					.map((record) => record.date)
					.sort()
					.pop()!;
				const domain = rows[0]!.domain;
				alerts.push({
					page,
					feature,
					domain,
					lastPresentDate,
					detail: `${page} held "${feature}" until ${lastPresentDate} and no longer appears with it`,
				});
			}
		}
		const correlationId = createCorrelationId();
		for (const alert of alerts) {
			this.outbox.append({
				type: "platform-seo.serp-feature-lost",
				tenantId,
				correlationId,
				payload: {
					domain: alert.domain,
					page: alert.page,
					feature: alert.feature,
					lastPresentDate: alert.lastPresentDate,
				},
			});
		}
		this.recordAudit(
			actorId,
			tenantId,
			"platform-seo.serp-alerts-evaluated",
			{
				splitDate,
				alerts: alerts.length,
			},
		);
		return { splitDate, alerts };
	}
}
