import type { EntitySeoData, LocalBusinessConfig } from "./platform-seo";
import { stableHash } from "./platform-seo";
import { buildLinkGraph } from "./linking";
import { wordCountOf } from "./audit";
import {
	buildLocalBusinessJsonLd,
	toGoogleBusinessProfile,
	type JsonLdObject,
} from "./json-ld";

/**
 * Search-visibility extension (PSEO-16..22): the structures that make
 * a storefront eligible for Google's brand-result enhancements —
 * sitelinks, the sitelinks searchbox, the local pack, geo landing
 * pages, grouped (indented) results and SERP-feature tracking. MER
 * cannot decide any of these for Google; this layer guarantees and
 * continuously re-verifies the published preconditions (site
 * architecture, per-branch local data, geo consistency, topic
 * clusters without cannibalization) and tracks the outcomes through
 * the Search Console seam (PSEO-14). Everything is deterministic:
 * the same registry snapshot always yields the same report.
 */

/** Page types whose pages can realistically become sitelinks. */
export const SITELINK_PAGE_TYPES: ReadonlySet<string> = new Set([
	"home",
	"category",
	"landing",
	"service",
	"store-location",
	"page",
	"faq",
	"event",
	"job",
	"article",
]);

/** Google decides sitelinks; key pages must sit within 2 clicks of home. */
export const SITELINK_MAX_DEPTH = 2;

export interface SitelinkCheck {
	key: string;
	passed: boolean;
	detail: string;
}

export interface SitelinkCandidateReport {
	path: string;
	pageType: string;
	/** Click depth from the home page; undefined when unreachable. */
	depth?: number;
	score: number;
	checks: SitelinkCheck[];
}

export interface SitelinksReadinessReport {
	/** Mean of the candidate page scores, 0 when there are none. */
	score: number;
	candidates: SitelinkCandidateReport[];
	summary: {
		candidateCount: number;
		/** Indexable public pages with no inbound internal link. */
		orphanCount: number;
		/** Candidate pages deeper than SITELINK_MAX_DEPTH clicks. */
		beyondMaxDepth: number;
		/** Titles shared by more than one candidate page. */
		duplicateTitles: string[];
	};
	notes: string[];
}

function titleOf(entity: EntitySeoData): string {
	return (entity.title ?? entity.vars.name ?? "").trim();
}

/**
 * Click depth of every registered page from the home page (path "/"),
 * following the outbound internal links pages declare (PSEO-12 data).
 * Pages absent from the result are unreachable from home.
 */
export function clickDepths(
	entities: readonly EntitySeoData[],
): Map<string, number> {
	const depths = new Map<string, number>();
	const byPath = new Map(entities.map((entity) => [entity.path, entity]));
	if (!byPath.has("/")) return depths;
	depths.set("/", 0);
	const queue: string[] = ["/"];
	while (queue.length > 0) {
		const path = queue.shift()!;
		const entity = byPath.get(path)!;
		for (const target of entity.linksTo) {
			if (!byPath.has(target) || depths.has(target)) continue;
			depths.set(target, depths.get(path)! + 1);
			queue.push(target);
		}
	}
	return depths;
}

/**
 * Sitelinks readiness (PSEO-16): for every sitelink-candidate page,
 * six preconditions Google documents are checked — reachable within
 * two clicks of home, not an orphan, indexable, complete metadata
 * (title + description), present in a sitemap provider, and a unique
 * canonical title (the navigation renders anchors from these titles,
 * so a shared title means inconsistent anchor text for one target).
 * A candidate's score is its passed share; the site score is the
 * mean. The report states plainly that Google alone picks sitelinks.
 */
export function evaluateSitelinksReadiness(input: {
	entities: readonly EntitySeoData[];
	sitemapPaths: ReadonlySet<string>;
}): SitelinksReadinessReport {
	const graph = buildLinkGraph(input.entities);
	const inboundOf = new Map(
		graph.nodes.map((node) => [node.path, node.inbound] as const),
	);
	const depths = clickDepths(input.entities);
	const candidates = input.entities.filter((entity) =>
		SITELINK_PAGE_TYPES.has(entity.pageType),
	);
	const titleOwners = new Map<string, string[]>();
	for (const candidate of candidates) {
		const title = titleOf(candidate).toLowerCase();
		if (title.length === 0) continue;
		const owners = titleOwners.get(title) ?? [];
		owners.push(candidate.path);
		titleOwners.set(title, owners);
	}
	const duplicateTitles = [...titleOwners.entries()]
		.filter(([, owners]) => owners.length > 1)
		.map(([title]) => title)
		.sort();
	const reports: SitelinkCandidateReport[] = candidates.map((entity) => {
		const checks: SitelinkCheck[] = [];
		const depth = depths.get(entity.path);
		checks.push({
			key: "depth",
			passed: depth !== undefined && depth <= SITELINK_MAX_DEPTH,
			detail:
				depth === undefined
					? "unreachable from the home page"
					: `${depth} click(s) from home (max ${SITELINK_MAX_DEPTH})`,
		});
		const inbound = inboundOf.get(entity.path) ?? 0;
		checks.push({
			key: "orphan",
			passed: entity.path === "/" || inbound > 0,
			detail:
				entity.path === "/"
					? "home page"
					: `${inbound} inbound internal link(s)`,
		});
		checks.push({
			key: "indexable",
			passed: entity.indexable,
			detail: entity.indexable ? "indexable" : "marked noindex",
		});
		const title = titleOf(entity);
		const hasDescription = (entity.description ?? "").trim().length > 0;
		checks.push({
			key: "metadata",
			passed: title.length > 0 && hasDescription,
			detail:
				title.length === 0
					? "no title"
					: hasDescription
						? "title + description present"
						: "no description",
		});
		checks.push({
			key: "sitemap",
			passed: input.sitemapPaths.has(entity.path),
			detail: input.sitemapPaths.has(entity.path)
				? "present in a sitemap provider"
				: "absent from every sitemap provider",
		});
		const shared =
			title.length > 0 &&
			(titleOwners.get(title.toLowerCase()) ?? []).length > 1;
		checks.push({
			key: "anchor-consistency",
			passed: title.length > 0 && !shared,
			detail:
				title.length === 0
					? "no canonical title to anchor with"
					: shared
						? `title "${title}" is shared with another candidate page`
						: "unique canonical title (anchor text source)",
		});
		const passed = checks.filter((check) => check.passed).length;
		return {
			path: entity.path,
			pageType: entity.pageType,
			...(depth !== undefined ? { depth } : {}),
			score: Math.round((passed / checks.length) * 100),
			checks,
		};
	});
	reports.sort((a, b) => a.path.localeCompare(b.path));
	const orphanCount = input.entities.filter(
		(entity) =>
			entity.indexable &&
			entity.path !== "/" &&
			(inboundOf.get(entity.path) ?? 0) === 0,
	).length;
	const score =
		reports.length === 0
			? 0
			: Math.round(
					reports.reduce((sum, report) => sum + report.score, 0) /
						reports.length,
				);
	return {
		score,
		candidates: reports,
		summary: {
			candidateCount: reports.length,
			orphanCount,
			beyondMaxDepth: reports.filter(
				(report) =>
					report.depth === undefined ||
					report.depth > SITELINK_MAX_DEPTH,
			).length,
			duplicateTitles,
		},
		notes: [
			"Google alone decides whether sitelinks are shown and which pages they point at; this report verifies the preconditions MER controls.",
		],
	};
}

// ---------------------------------------------------------------
// Sitelink searchbox (PSEO-17)
// ---------------------------------------------------------------

/** Per-tenant WebSite SearchAction configuration (PSEO-17). */
export interface SearchActionConfig {
	tenantId: string;
	/** Storefront search path, e.g. "/search". */
	searchPath: string;
	/** Query parameter carrying the search term, e.g. "q". */
	queryParam: string;
	/**
	 * Path-relative target template; must contain the query parameter
	 * and the "{search_term_string}" placeholder exactly once.
	 */
	targetTemplate: string;
	enabled: boolean;
	updatedAt: number;
}

export function defaultSearchActionConfig(
	tenantId: string,
): SearchActionConfig {
	return {
		tenantId,
		searchPath: "/search",
		queryParam: "q",
		targetTemplate: "/search?q={search_term_string}",
		enabled: true,
		updatedAt: 0,
	};
}

/** WebSite + SearchAction JSON-LD built from the tenant's config. */
export function buildSearchActionJsonLd(input: {
	siteName: string;
	domain: string;
	config: SearchActionConfig;
}): JsonLdObject {
	const base = `https://${input.domain}`;
	return {
		"@context": "https://schema.org",
		"@type": "WebSite",
		name: input.siteName,
		url: base,
		potentialAction: {
			"@type": "SearchAction",
			target: {
				"@type": "EntryPoint",
				urlTemplate: `${base}${input.config.targetTemplate}`,
			},
			"query-input": "required name=search_term_string",
		},
	};
}

// ---------------------------------------------------------------
// Branches, local pack and Google Business Profile (PSEO-18/19)
// ---------------------------------------------------------------

export interface BranchAddress {
	street: string;
	locality: string;
	region?: string;
	postalCode?: string;
	country: string;
}

/**
 * One branch's local profile (PSEO-18). The branch itself is master
 * data of the owning module (multi-company / platform branches);
 * this profile references it by `branchEntityId` only and carries
 * the public local-SEO projection: NAP, geo, hours, category and
 * the branch's own indexable page path.
 */
export interface BranchProfile {
	id: string;
	tenantId: string;
	/** Owning module's branch/company id (multi-company by ID). */
	branchEntityId: string;
	name: string;
	/** GBP primary category, e.g. "Electronics store". */
	category?: string;
	address: BranchAddress;
	geo?: { latitude: number; longitude: number };
	phone?: string;
	openingHours: string[];
	sameAs: string[];
	/** Public branch page path, e.g. "/stores/mer-hcm-q1". */
	path: string;
	/** Province/city code the branch belongs to (PSEO-20), e.g. "hcm". */
	regionCode: string;
	status: "active" | "inactive";
	createdAt: number;
	updatedAt: number;
}

/** LocalBusiness JSON-LD for one branch page (PSEO-18). */
export function buildBranchJsonLd(
	branch: BranchProfile,
	domain: string,
): JsonLdObject {
	const config: LocalBusinessConfig = {
		tenantId: branch.tenantId,
		name: branch.name,
		branchEntityId: branch.branchEntityId,
		address: branch.address,
		openingHours: branch.openingHours,
		sameAs: branch.sameAs,
		updatedAt: branch.updatedAt,
	};
	if (branch.geo) config.geo = branch.geo;
	if (branch.phone) config.phone = branch.phone;
	const jsonLd = buildLocalBusinessJsonLd(config);
	jsonLd.url = `https://${domain}${branch.path}`;
	if (branch.geo) {
		jsonLd.hasMap = `https://www.google.com/maps/search/?api=1&query=${branch.geo.latitude},${branch.geo.longitude}`;
	}
	return jsonLd;
}

/** Local field → Google Business Profile field (PSEO-19 mapping). */
export const GBP_FIELD_MAPPING: readonly { local: string; gbp: string }[] = [
	{ local: "name", gbp: "locationName" },
	{ local: "branchEntityId", gbp: "storeCode" },
	{ local: "address.street", gbp: "addressLines" },
	{ local: "address.locality", gbp: "locality" },
	{ local: "address.region", gbp: "administrativeArea" },
	{ local: "address.postalCode", gbp: "postalCode" },
	{ local: "address.country", gbp: "countryCode" },
	{ local: "phone", gbp: "primaryPhone" },
	{ local: "openingHours", gbp: "openingHours" },
	{ local: "sameAs", gbp: "websiteUrl" },
];

/** One branch's Google Business Profile sync state (PSEO-19). */
export interface GbpSyncRecord {
	id: string;
	tenantId: string;
	branchId: string;
	/** Provider seam implementation id; the bundled one is a mock. */
	provider: string;
	remoteLocationId: string;
	status: "synced" | "error";
	fieldMapping: { local: string; gbp: string }[];
	errors: { field: string; message: string }[];
	/** Hash of the branch profile as last pushed to GBP. */
	profileHash: string;
	lastSyncedAt: number;
	/** When the operator last handled the review-response reminder. */
	reviewResponseHandledAt?: number;
}

/** Deterministic fingerprint of a branch profile for sync drift. */
export function branchProfileHash(branch: BranchProfile): string {
	const basis = JSON.stringify({
		name: branch.name,
		category: branch.category ?? "",
		address: branch.address,
		geo: branch.geo ?? null,
		phone: branch.phone ?? "",
		openingHours: [...branch.openingHours].sort(),
		sameAs: [...branch.sameAs].sort(),
	});
	return stableHash(basis).toString(16);
}

/** The GBP-side shape of a branch, via the PSEO-08 mapping. */
export function branchToGbpShape(branch: BranchProfile) {
	const config: LocalBusinessConfig = {
		tenantId: branch.tenantId,
		name: branch.name,
		branchEntityId: branch.branchEntityId,
		address: branch.address,
		openingHours: branch.openingHours,
		sameAs: branch.sameAs,
		updatedAt: branch.updatedAt,
	};
	if (branch.geo) config.geo = branch.geo;
	if (branch.phone) config.phone = branch.phone;
	return toGoogleBusinessProfile(config);
}

export interface NapMismatch {
	field: string;
	local: string;
	remote: string;
}

function asText(value: unknown): string {
	if (value === undefined || value === null) return "";
	if (Array.isArray(value)) return value.join(", ");
	return String(value);
}

/**
 * NAP consistency (PSEO-19): compares the branch profile in MER with
 * the location as Google Business Profile currently holds it and
 * lists every divergence (name, address, phone, hours). An empty
 * list means website and GBP agree field for field.
 */
export function napMismatches(
	branch: BranchProfile,
	remote: ReturnType<typeof toGoogleBusinessProfile>,
): NapMismatch[] {
	const mismatches: NapMismatch[] = [];
	const compare = (field: string, local: unknown, remoteValue: unknown) => {
		if (asText(local) !== asText(remoteValue))
			mismatches.push({
				field,
				local: asText(local),
				remote: asText(remoteValue),
			});
	};
	compare("name", branch.name, remote.locationName);
	compare("address.street", branch.address.street, remote.addressLines[0]);
	compare("address.locality", branch.address.locality, remote.locality);
	compare("address.region", branch.address.region, remote.administrativeArea);
	compare("address.postalCode", branch.address.postalCode, remote.postalCode);
	compare("address.country", branch.address.country, remote.countryCode);
	compare("phone", branch.phone, remote.primaryPhone);
	compare(
		"openingHours",
		[...branch.openingHours].sort(),
		[...remote.openingHours].sort(),
	);
	return mismatches;
}

// ---------------------------------------------------------------
// Geo / region landing pages (PSEO-20)
// ---------------------------------------------------------------

/** One province/city landing page (PSEO-20). */
export interface RegionPage {
	id: string;
	tenantId: string;
	/** Province/city code, e.g. "hcm" for Ho Chi Minh City. */
	regionCode: string;
	name: string;
	/** Public path, e.g. "/regions/hcm". */
	path: string;
	locale: string;
	title: string;
	description: string;
	/** Body sections; near-duplicate detection runs over these. */
	sections: string[];
	contentHash: string;
	/** Branch profile ids located in this region. */
	branchIds: string[];
	/** Featured category/landing paths of the region. */
	featuredPaths: string[];
	status: "active" | "inactive";
	createdAt: number;
	updatedAt: number;
}

/** A visitor's remembered region choice (PSEO-20). */
export interface RegionSelection {
	tenantId: string;
	visitorId: string;
	regionCode: string;
	updatedAt: number;
}

/**
 * Default near-duplicate threshold for region pages (PSEO-20): two
 * region pages whose section-text similarity reaches it are flagged.
 * Configurable per deployment through the visibility service.
 */
export const DEFAULT_NEAR_DUPLICATE_THRESHOLD = 0.8;

export function regionContentHash(sections: readonly string[]): string {
	const basis = sections
		.map((section) => section.trim().toLowerCase())
		.join("|");
	return stableHash(basis).toString(16);
}

function tokenSet(text: string): Set<string> {
	return new Set(
		text
			.toLowerCase()
			.split(/[^a-z0-9à-ỹ]+/i)
			.filter((token) => token.length >= 3),
	);
}

/**
 * Jaccard similarity of two texts' token sets, 0..1. Region pages
 * whose similarity reaches the tenant's threshold are flagged as
 * near-duplicates (thin geo content, PSEO-20 acceptance).
 */
export function contentSimilarity(a: string, b: string): number {
	const left = tokenSet(a);
	const right = tokenSet(b);
	if (left.size === 0 || right.size === 0) return 0;
	let shared = 0;
	for (const token of left) if (right.has(token)) shared += 1;
	return shared / (left.size + right.size - shared);
}

/** Total body word count across a region page's sections. */
export function regionWordCount(page: RegionPage): number {
	return page.sections.reduce(
		(sum, section) => sum + wordCountOf(section),
		0,
	);
}

// ---------------------------------------------------------------
// Topic clusters / grouped results (PSEO-21)
// ---------------------------------------------------------------

export interface TopicClusterMember {
	path: string;
	role: "pillar" | "satellite";
	/** The single search intent this page owns inside the cluster. */
	intent: string;
}

/**
 * A topic cluster (PSEO-21): one pillar page plus satellite pages,
 * each owning exactly one intent, so several URLs of the domain can
 * rank together (grouped/indented results) without cannibalizing
 * each other.
 */
export interface TopicCluster {
	id: string;
	tenantId: string;
	name: string;
	pillarPath: string;
	members: TopicClusterMember[];
	createdAt: number;
	updatedAt: number;
}

export interface ClusterConflict {
	kind:
		| "duplicate-intent"
		| "duplicate-title"
		| "unregistered-page"
		| "pillar-missing";
	detail: string;
	paths: string[];
}

/** Cannibalization + structure conflicts inside one cluster. */
export function clusterConflicts(
	cluster: TopicCluster,
	entities: readonly EntitySeoData[],
): ClusterConflict[] {
	const conflicts: ClusterConflict[] = [];
	const byPath = new Map(entities.map((entity) => [entity.path, entity]));
	const pillar = cluster.members.find(
		(member) => member.path === cluster.pillarPath,
	);
	if (!pillar || pillar.role !== "pillar")
		conflicts.push({
			kind: "pillar-missing",
			detail: `Cluster pillar ${cluster.pillarPath} is not registered as a pillar member`,
			paths: [cluster.pillarPath],
		});
	const intentOwners = new Map<string, string[]>();
	const titleOwners = new Map<string, string[]>();
	for (const member of cluster.members) {
		const intent = member.intent.trim().toLowerCase();
		if (intent.length > 0) {
			const owners = intentOwners.get(intent) ?? [];
			owners.push(member.path);
			intentOwners.set(intent, owners);
		}
		const entity = byPath.get(member.path);
		if (!entity) {
			conflicts.push({
				kind: "unregistered-page",
				detail: `Cluster member ${member.path} is not a registered SEO page`,
				paths: [member.path],
			});
			continue;
		}
		const title = titleOf(entity).toLowerCase();
		if (title.length > 0) {
			const owners = titleOwners.get(title) ?? [];
			owners.push(member.path);
			titleOwners.set(title, owners);
		}
	}
	for (const [intent, owners] of intentOwners)
		if (owners.length > 1)
			conflicts.push({
				kind: "duplicate-intent",
				detail: `Intent "${intent}" is owned by ${owners.length} pages in the cluster`,
				paths: owners,
			});
	for (const [title, owners] of titleOwners)
		if (owners.length > 1)
			conflicts.push({
				kind: "duplicate-title",
				detail: `Title "${title}" is shared by ${owners.length} pages in the cluster`,
				paths: owners,
			});
	return conflicts.sort(
		(a, b) =>
			a.kind.localeCompare(b.kind) ||
			a.paths.join(",").localeCompare(b.paths.join(",")),
	);
}

// ---------------------------------------------------------------
// SERP features (PSEO-22)
// ---------------------------------------------------------------

export type SerpFeature =
	| "sitelinks"
	| "local-pack"
	| "rich-results"
	| "grouped-results"
	| "searchbox";

export const SERP_FEATURES: readonly SerpFeature[] = [
	"sitelinks",
	"local-pack",
	"rich-results",
	"grouped-results",
	"searchbox",
];

export function isSerpFeature(value: unknown): value is SerpFeature {
	return (
		typeof value === "string" &&
		(SERP_FEATURES as readonly string[]).includes(value)
	);
}

/**
 * One page × query × day appearance record from Search Console
 * (PSEO-22): which SERP features the page held. Rows arrive through
 * the SerpProvider seam; the bundled provider is a deterministic
 * mock and its rows are labelled as such, never as real GSC data.
 */
export interface SerpFeatureRecord {
	id: string;
	tenantId: string;
	domain: string;
	/** ISO date, yyyy-mm-dd. */
	date: string;
	/** Public path of the page that appeared. */
	page: string;
	query: string;
	feature: SerpFeature;
	present: boolean;
	clicks: number;
	impressions: number;
	position: number;
}

export interface SerpFeatureAlert {
	page: string;
	feature: SerpFeature;
	domain: string;
	/** Last date the feature was present in the baseline window. */
	lastPresentDate: string;
	detail: string;
}
