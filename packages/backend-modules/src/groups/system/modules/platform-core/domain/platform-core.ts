/**
 * MER Platform Core domain (PLAT-01..07).
 *
 * MER is not only the ERP running in production: it is the owner's
 * platform/framework for building customer websites of any trade
 * (news, ecommerce, real estate, classifieds, cosmetics, ...). The
 * formula is CORE (mandatory) + industry pack/blueprint + a per-
 * customer frontend built from Figma. This module is the kernel of
 * that framework: the module manifest standard, the registry every
 * module is declared in, dependency resolution with version
 * compatibility, and per-site enable/disable that never deletes data.
 *
 * Customisation rule of the framework: customer-specific behaviour is
 * configuration (customization-engine) or an extension
 * (extension-sdk), never a fork of the core. Upgrading CORE or a pack
 * must not overwrite a site's customisation.
 *
 * See docs/platform-framework.md for the full architecture.
 */
import {
	MODULE_CATALOG,
	type ModuleClassification,
	type PackageTier,
} from "../../../../../module-catalog";

/** A dependency declared by a module manifest. */
export interface ModuleDependency {
	slug: string;
	/** Semver range: exact "1.2.3", caret "^1.2.0" or floor ">=1.2.0". */
	versionRange: string;
}

/**
 * The manifest every MER module declares (PLAT-02). Built-in modules
 * derive theirs from the module catalog; future platform modules
 * (site-builder, content-cms, headless-api, packs, extensions)
 * register the same shape through the registry.
 */
export interface ModuleManifest {
	slug: string;
	name: string;
	/** Semver of the module itself. */
	version: string;
	group: string;
	tier: "core" | "extended" | "industry";
	/** Mandatory CORE module: always on, cannot be disabled per site. */
	core: boolean;
	packageTiers: readonly PackageTier[];
	dependencies: ModuleDependency[];
	/** Permission keys the module declares (e.g. "platform-core.read"). */
	permissions: string[];
	/** Route prefixes the module serves, for menu/admin derivation. */
	routePrefixes: string[];
	/** Migration identifiers shipped with the module, in order. */
	migrations: string[];
	/** Seeder identifiers shipped with the module. */
	seeders: string[];
	/** Domain events the module emits. */
	events: string[];
	/** Config keys the module accepts (schema: PLAT-06 below). */
	configKeys: string[];
}

/**
 * CORE modules every MER site runs (PLAT-01): the kernel, identity,
 * audit, operations, platform administration and the website floor
 * (site-builder, content-cms, headless-api).
 */
export const CORE_MODULE_SLUGS: readonly string[] = [
	"platform-core",
	"architecture-operations",
	"audit-activity",
	"user-accounts",
	"platform-admin",
	"site-builder",
	"content-cms",
	"headless-api",
];

export function isCoreModule(slug: string): boolean {
	return CORE_MODULE_SLUGS.includes(slug);
}

const SLUG_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const RANGE_PATTERN = /^(?:\^|>=)?\d+\.\d+\.\d+$/;
const PERMISSION_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/;

function parseSemver(version: string): [number, number, number] {
	const [major, minor, patch] = version.split(".").map(Number);
	return [major ?? 0, minor ?? 0, patch ?? 0];
}

export function isValidSemver(version: unknown): version is string {
	return typeof version === "string" && SEMVER_PATTERN.test(version);
}

/** Negative when a < b, zero when equal, positive when a > b. */
export function compareSemver(a: string, b: string): number {
	const pa = parseSemver(a);
	const pb = parseSemver(b);
	for (let i = 0; i < 3; i += 1) {
		if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0);
	}
	return 0;
}

/** True when `version` satisfies an exact, caret or floor range. */
export function satisfiesVersionRange(version: string, range: string): boolean {
	if (!SEMVER_PATTERN.test(version) || !RANGE_PATTERN.test(range)) {
		return false;
	}
	if (range.startsWith(">=")) {
		return compareSemver(version, range.slice(2)) >= 0;
	}
	if (range.startsWith("^")) {
		const base = range.slice(1);
		if (compareSemver(version, base) < 0) return false;
		// Caret keeps the left-most non-zero component fixed.
		const [vMajor, vMinor] = parseSemver(version);
		const [bMajor, bMinor] = parseSemver(base);
		return bMajor > 0
			? vMajor === bMajor
			: vMajor === 0 && vMinor === bMinor;
	}
	return compareSemver(version, range) === 0;
}

/** Structural problems of a manifest; empty when it is registrable. */
export function validateManifest(manifest: ModuleManifest): string[] {
	const problems: string[] = [];
	if (!SLUG_PATTERN.test(manifest.slug)) {
		problems.push(`slug is invalid: ${manifest.slug}`);
	}
	if (!manifest.name?.trim()) problems.push("name is required");
	if (!SEMVER_PATTERN.test(manifest.version)) {
		problems.push(`version must be a semver version x.y.z: ${manifest.version}`);
	}
	if (manifest.packageTiers.length === 0) {
		problems.push("packageTiers must not be empty");
	}
	const seenDeps = new Set<string>();
	for (const dep of manifest.dependencies) {
		if (dep.slug === manifest.slug) {
			problems.push(`a module must not depend on itself: ${dep.slug}`);
		}
		if (seenDeps.has(dep.slug)) {
			problems.push(`duplicate dependency: ${dep.slug}`);
		}
		seenDeps.add(dep.slug);
		if (!RANGE_PATTERN.test(dep.versionRange)) {
			problems.push(
				`invalid versionRange for ${dep.slug}: ${dep.versionRange}`,
			);
		}
	}
	for (const permission of manifest.permissions) {
		if (!PERMISSION_PATTERN.test(permission)) {
			problems.push(`permission is invalid: ${permission}`);
		}
	}
	return problems;
}

/** Manifest derived from a catalog entry for a built-in module. */
export function manifestFromCatalog(
	entry: ModuleClassification,
): ModuleManifest {
	return {
		slug: entry.slug,
		name: entry.name,
		version: "1.0.0",
		group: entry.group,
		tier: entry.tier,
		core: isCoreModule(entry.slug),
		packageTiers: entry.packageTiers,
		dependencies: entry.dependencies.map((slug) => ({
			slug,
			versionRange: "^1.0.0",
		})),
		permissions: [`${entry.slug}.read`, `${entry.slug}.manage`],
		routePrefixes: [`/orgs/:orgId/${entry.slug}`],
		migrations: [],
		seeders: [],
		events: [],
		configKeys: [],
	};
}

/** Manifests of every built-in module, derived from the catalog. */
export function builtInManifests(): ModuleManifest[] {
	return MODULE_CATALOG.map(manifestFromCatalog);
}

export interface ResolutionProblem {
	code:
		| "UNKNOWN_MODULE"
		| "UNKNOWN_DEPENDENCY"
		| "VERSION_INCOMPATIBLE"
		| "PACKAGE_TIER_EXCLUDED"
		| "DEPENDENCY_CYCLE";
	slug: string;
	message: string;
	dependency?: string;
}

export interface EnablementPlan {
	/** Slugs to enable, dependencies first (topological order). */
	order: string[];
	/** Requested slugs that pulled dependencies in with them. */
	requested: string[];
	problems: ResolutionProblem[];
}

/**
 * Dependency resolution (PLAT-03): the transitive closure of the
 * requested modules in enable order, with every problem reported at
 * once — unknown modules/dependencies, version incompatibility,
 * package-tier exclusion and dependency cycles. Pure: the caller
 * decides whether a plan with problems may proceed (it may not).
 */
export function resolveEnablement(
	manifests: readonly ModuleManifest[],
	requested: readonly string[],
	options: { packageTier?: PackageTier } = {},
): EnablementPlan {
	const bySlug = new Map(manifests.map((m) => [m.slug, m]));
	const problems: ResolutionProblem[] = [];
	const order: string[] = [];
	const state = new Map<string, "visiting" | "done">();
	const stack: string[] = [];

	const visit = (slug: string, requiredBy?: string): void => {
		const manifest = bySlug.get(slug);
		if (!manifest) {
			problems.push({
				code: requiredBy ? "UNKNOWN_DEPENDENCY" : "UNKNOWN_MODULE",
				slug,
				dependency: requiredBy,
				message: requiredBy
					? `Module ${requiredBy} depends on a non-existent module: ${slug}`
					: `Non-existent module: ${slug}`,
			});
			return;
		}
		if (state.get(slug) === "done") return;
		if (state.get(slug) === "visiting") {
			const cycle = [...stack.slice(stack.indexOf(slug)), slug];
			problems.push({
				code: "DEPENDENCY_CYCLE",
				slug,
				message: `Dependency cycle: ${cycle.join(" → ")}`,
			});
			return;
		}
		if (
			options.packageTier &&
			!manifest.packageTiers.includes(options.packageTier)
		) {
			problems.push({
				code: "PACKAGE_TIER_EXCLUDED",
				slug,
				message: `Module ${slug} is not included in package ${options.packageTier}`,
			});
		}
		state.set(slug, "visiting");
		stack.push(slug);
		for (const dep of manifest.dependencies) {
			const depManifest = bySlug.get(dep.slug);
			if (
				depManifest &&
				!satisfiesVersionRange(depManifest.version, dep.versionRange)
			) {
				problems.push({
					code: "VERSION_INCOMPATIBLE",
					slug,
					dependency: dep.slug,
					message:
						`Module ${slug} needs ${dep.slug} ${dep.versionRange} ` +
						`but the registry has ${depManifest.version}`,
				});
			}
			visit(dep.slug, slug);
		}
		stack.pop();
		state.set(slug, "done");
		order.push(slug);
	};

	for (const slug of requested) visit(slug);
	return { order, requested: [...requested], problems };
}

// ---------------------------------------------------------------------------
// PLAT-05: module lifecycle (install / upgrade / uninstall / rollback)
// ---------------------------------------------------------------------------

export type ModuleLifecycleStatus = "installed" | "upgraded" | "uninstalled";

export type LifecycleAction = "install" | "upgrade" | "uninstall" | "rollback";

/** One migrate/seed (or rollback) step executed for a lifecycle action. */
export interface LifecycleStep {
	kind: "migration" | "seeder" | "rollback";
	name: string;
	status: "completed" | "failed";
	at: number;
	error?: string;
}

/** One lifecycle action in a module's per-tenant history. */
export interface LifecycleHistoryEntry {
	id: string;
	action: LifecycleAction;
	/** Version before the action; null on first install. */
	fromVersion: string | null;
	/**
	 * Version the action targeted. On a failed action the record keeps
	 * fromVersion — toVersion is only what was attempted.
	 */
	toVersion: string;
	status: "completed" | "failed";
	steps: LifecycleStep[];
	actorId?: string;
	reason?: string;
	createdAt: number;
}

/**
 * Per-tenant lifecycle record of one module (PLAT-05). Uninstall only
 * flips status — module data is retained, mirroring enable/disable.
 * `version` is null only when the first install failed before any
 * version landed.
 */
export interface ModuleLifecycleRecord {
	tenantId: string;
	slug: string;
	version: string | null;
	status: ModuleLifecycleStatus;
	history: LifecycleHistoryEntry[];
	installedAt?: number;
	updatedBy?: string;
	updatedAt: number;
}

// ---------------------------------------------------------------------------
// PLAT-06: per-module config schema
// ---------------------------------------------------------------------------

export type ConfigFieldType = "text" | "number" | "boolean" | "select";

export interface ModuleConfigField {
	key: string;
	label: string;
	type: ConfigFieldType;
	required?: boolean;
	/** Allowed values; mandatory (and only meaningful) for select. */
	options?: string[];
	defaultValue?: string | number | boolean;
	/** Per-package-tier defaults, layered over defaultValue. */
	packageDefaults?: Partial<Record<PackageTier, string | number | boolean>>;
}

export interface ModuleConfigSchema {
	moduleSlug: string;
	fields: ModuleConfigField[];
}

/** Tenant-level config overrides for one module. */
export interface TenantConfigRecord {
	tenantId: string;
	moduleSlug: string;
	values: Record<string, string | number | boolean>;
	updatedBy?: string;
	updatedAt: number;
}

export type ConfigValueSource = "default" | "package" | "tenant";

export interface EffectiveConfigEntry {
	key: string;
	label: string;
	type: ConfigFieldType;
	value: string | number | boolean | null;
	source: ConfigValueSource;
}

// ---------------------------------------------------------------------------
// PLAT-07: feature flags with staged rollout
// ---------------------------------------------------------------------------

export interface FeatureFlag {
	/** Slug key, e.g. "new-checkout". */
	key: string;
	description: string;
	defaultEnabled: boolean;
	/** 0..100 — share of tenants the flag is rolled out to. */
	rolloutPercent: number;
	/** Per-tenant override; always wins over rollout and default. */
	tenantOverrides: Record<string, boolean>;
	createdAt: number;
	updatedAt: number;
}

export type FeatureFlagSource = "override" | "rollout" | "default";

export interface FeatureFlagEvaluation {
	key: string;
	tenantId: string;
	enabled: boolean;
	source: FeatureFlagSource;
	/** Stable 0..99 bucket of tenant+key used for rollout. */
	bucket: number;
	rolloutPercent: number;
}

/**
 * Stable rollout bucket (0..99) for a tenant+flag pair (PLAT-07).
 * FNV-1a over "tenant\0key": the same tenant always lands in the same
 * bucket, and because a tenant is enabled while bucket < percent,
 * raising rolloutPercent can only enable more tenants — never switch
 * off one that was already on.
 */
export function featureFlagBucket(tenantId: string, key: string): number {
	const input = `${tenantId.trim().toLowerCase()}\0${key}`;
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i += 1) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % 100;
}
