/**
 * Package entitlements + solution composer domain (Platform P0,
 * 2026-12-21; Notion group I: package-entitlements, solution-composer).
 *
 * A package tier (starter/growth/business/enterprise) entitles a tenant
 * to the catalog modules whose `packageTiers` include the tier, plus
 * usage quotas. The tenant's tier itself lives on the platform-admin
 * tenant registry (single source of truth, changed by the platform
 * operator only); this module stores only per-tenant overrides —
 * module grants/revocations and quota overrides an admin sets — and
 * resolves the effective entitlement. CORE modules are always entitled
 * and can never be revoked by override. A module whose dependency is
 * not entitled is reported blocked, never silently half-on.
 *
 * The solution composer turns (industry pack, business scale, extra
 * modules, branches/users) into a concrete configuration: the resolved
 * module set with dependencies, the smallest package tier that covers
 * it, the quotas that tier carries, and a reference estimate expressed
 * as complexity points + rollout waves. It deliberately does NOT invent
 * a price: money only ever comes from the tenant's real pricing plans,
 * which the sales conversation quotes separately.
 */
import {
	ALL_PACKAGE_TIERS,
	MODULE_CATALOG,
	getModuleClassification,
	type PackageTier,
} from "../../../../../module-catalog";
import { CORE_MODULE_SLUGS, isCoreModule } from "./platform-core";

export { ALL_PACKAGE_TIERS, type PackageTier };

/**
 * Usage quotas per package tier. Mirrors platform-admin
 * TIER_USAGE_LIMITS (the health/usage surface); a contract test asserts
 * the two tables stay identical so quotas have one meaning everywhere.
 * null = unlimited.
 */
export interface PackageQuotas {
	activeUsers: number | null;
	orders30d: number | null;
	products: number | null;
	storageMb: number | null;
}

export const PACKAGE_QUOTAS: Record<PackageTier, PackageQuotas> = {
	starter: {
		activeUsers: 5,
		orders30d: 1_000,
		products: 500,
		storageMb: 1_024,
	},
	growth: {
		activeUsers: 20,
		orders30d: 10_000,
		products: 5_000,
		storageMb: 10_240,
	},
	business: {
		activeUsers: 100,
		orders30d: 100_000,
		products: 50_000,
		storageMb: 102_400,
	},
	enterprise: {
		activeUsers: null,
		orders30d: null,
		products: null,
		storageMb: null,
	},
};

export const QUOTA_KEYS = [
	"activeUsers",
	"orders30d",
	"products",
	"storageMb",
] as const;
export type QuotaKey = (typeof QUOTA_KEYS)[number];

/** Catalog modules a package tier includes, catalog order. */
export function packageModules(tier: PackageTier): string[] {
	return MODULE_CATALOG.filter((entry) =>
		entry.packageTiers.includes(tier),
	).map((entry) => entry.slug);
}

export interface PackageDefinition {
	tier: PackageTier;
	modules: string[];
	moduleCount: number;
	quotas: PackageQuotas;
}

export function packageDefinitions(): PackageDefinition[] {
	return ALL_PACKAGE_TIERS.map((tier) => {
		const modules = packageModules(tier);
		return {
			tier,
			modules,
			moduleCount: modules.length,
			quotas: { ...PACKAGE_QUOTAS[tier] },
		};
	});
}

/** Per-tenant entitlement overrides (the tier lives in platform-admin). */
export interface TenantEntitlementRecord {
	tenantId: string;
	/** slug -> true grants beyond the package, false revokes from it. */
	moduleOverrides: Record<string, boolean>;
	/** Quota overrides; null means unlimited for that quota. */
	quotaOverrides: Partial<Record<QuotaKey, number | null>>;
	updatedBy?: string;
	updatedAt: number;
	version: number;
}

export type EntitlementReason =
	| "core"
	| "package"
	| "override"
	| "not-in-package"
	| "disabled-by-override"
	| "dependency-missing"
	| "unknown-module";

export interface ModuleEntitlement {
	slug: string;
	name: string;
	group: string;
	tier: string;
	core: boolean;
	entitled: boolean;
	reason: EntitlementReason;
	/** Dependencies that are not entitled (when reason blocks on them). */
	missingDependencies: string[];
}

export interface EffectiveEntitlements {
	tenantId: string;
	packageTier: PackageTier;
	/** Where the tier came from: platform registry or the default. */
	packageTierSource: "platform-registry" | "default";
	modules: ModuleEntitlement[];
	entitledCount: number;
	totalModules: number;
	quotas: PackageQuotas;
	quotaSources: Record<QuotaKey, "package" | "override">;
	moduleOverrides: Record<string, boolean>;
	quotaOverrides: Partial<Record<QuotaKey, number | null>>;
	version: number;
	updatedAt: number | null;
	updatedBy: string | null;
}

/**
 * Resolve the effective entitlement of every catalog module for a
 * tenant. Pure: tier + overrides in, decision table out.
 */
export function resolveEntitlements(input: {
	tenantId: string;
	packageTier: PackageTier;
	packageTierSource: "platform-registry" | "default";
	record?: TenantEntitlementRecord;
}): EffectiveEntitlements {
	const overrides = input.record?.moduleOverrides ?? {};
	const base = new Map<
		string,
		{ entitled: boolean; reason: EntitlementReason }
	>();
	for (const entry of MODULE_CATALOG) {
		if (isCoreModule(entry.slug)) {
			base.set(entry.slug, { entitled: true, reason: "core" });
		} else if (overrides[entry.slug] === true) {
			base.set(entry.slug, { entitled: true, reason: "override" });
		} else if (overrides[entry.slug] === false) {
			base.set(entry.slug, {
				entitled: false,
				reason: "disabled-by-override",
			});
		} else if (entry.packageTiers.includes(input.packageTier)) {
			base.set(entry.slug, { entitled: true, reason: "package" });
		} else {
			base.set(entry.slug, { entitled: false, reason: "not-in-package" });
		}
	}
	const modules: ModuleEntitlement[] = MODULE_CATALOG.map((entry) => {
		const decision = base.get(entry.slug)!;
		const missingDependencies = entry.dependencies.filter(
			(dep) => base.get(dep)?.entitled !== true,
		);
		const blocked = decision.entitled && missingDependencies.length > 0;
		return {
			slug: entry.slug,
			name: entry.name,
			group: entry.group,
			tier: entry.tier,
			core: isCoreModule(entry.slug),
			entitled: decision.entitled && !blocked,
			reason: blocked ? "dependency-missing" : decision.reason,
			missingDependencies: blocked ? missingDependencies : [],
		};
	});
	const quotas = { ...PACKAGE_QUOTAS[input.packageTier] };
	const quotaSources = {} as Record<QuotaKey, "package" | "override">;
	for (const key of QUOTA_KEYS) {
		if (
			input.record &&
			Object.prototype.hasOwnProperty.call(
				input.record.quotaOverrides,
				key,
			)
		) {
			quotas[key] = input.record.quotaOverrides[key] ?? null;
			quotaSources[key] = "override";
		} else {
			quotaSources[key] = "package";
		}
	}
	return {
		tenantId: input.tenantId,
		packageTier: input.packageTier,
		packageTierSource: input.packageTierSource,
		modules,
		entitledCount: modules.filter((m) => m.entitled).length,
		totalModules: modules.length,
		quotas,
		quotaSources,
		moduleOverrides: { ...overrides },
		quotaOverrides: { ...(input.record?.quotaOverrides ?? {}) },
		version: input.record?.version ?? 0,
		updatedAt: input.record?.updatedAt ?? null,
		updatedBy: input.record?.updatedBy ?? null,
	};
}

/** Single-module decision (guard + check endpoint share this). */
export function checkEntitlement(
	effective: EffectiveEntitlements,
	slug: string,
): {
	allowed: boolean;
	reason: EntitlementReason;
	module: string;
	packageTier: PackageTier;
} {
	const entry = getModuleClassification(slug);
	if (!entry)
		return {
			// Unknown base segment (not a catalog module): entitlements
			// never gate what they do not know — permission/tenant
			// checks already ran in the guard.
			allowed: true,
			reason: "unknown-module",
			module: slug,
			packageTier: effective.packageTier,
		};
	const found = effective.modules.find((m) => m.slug === slug)!;
	return {
		allowed: found.entitled,
		reason: found.reason,
		module: slug,
		packageTier: effective.packageTier,
	};
}

// ── Solution composer ────────────────────────────────────────────────

export const SOLUTION_SCALES = [
	"single-store",
	"small-chain",
	"chain",
	"enterprise",
] as const;
export type SolutionScale = (typeof SOLUTION_SCALES)[number];

/** Scale -> minimum package tier the composer will recommend. */
export const SCALE_MINIMUM_TIER: Record<SolutionScale, PackageTier> = {
	"single-store": "starter",
	"small-chain": "growth",
	chain: "business",
	enterprise: "enterprise",
};

export interface SolutionEstimate {
	/** Reference complexity points (module tiers + scale), not money. */
	complexityPoints: number;
	/** Suggested rollout waves: core first, then trade, then growth. */
	rolloutWaves: { wave: number; labelKey: string; modules: string[] }[];
	/** True when branches/users exceed the recommended tier quotas. */
	quotaWarnings: { quota: QuotaKey; needed: number; limit: number }[];
	estimateNoteKey: string;
}

export interface ComposedSolution {
	industryPackCode: string | null;
	scale: SolutionScale;
	branches: number;
	users: number;
	/** Resolved modules, dependencies first, CORE included. */
	modules: string[];
	/** Modules pulled in only as dependencies. */
	dependencyModules: string[];
	recommendedTier: PackageTier;
	quotas: PackageQuotas;
	estimate: SolutionEstimate;
}

const TIER_POINTS: Record<string, number> = {
	core: 1,
	extended: 3,
	industry: 5,
};
const SCALE_POINTS: Record<SolutionScale, number> = {
	"single-store": 0,
	"small-chain": 10,
	chain: 25,
	enterprise: 50,
};

/** Smallest tier (at or above `floor`) whose package covers `modules`. */
export function smallestCoveringTier(
	modules: readonly string[],
	floor: PackageTier,
): PackageTier {
	const start = ALL_PACKAGE_TIERS.indexOf(floor);
	for (let i = start; i < ALL_PACKAGE_TIERS.length; i++) {
		const tier = ALL_PACKAGE_TIERS[i]!;
		const covered = new Set(packageModules(tier));
		if (modules.every((slug) => covered.has(slug) || isCoreModule(slug)))
			return tier;
	}
	return "enterprise";
}

export function estimateSolution(input: {
	modules: readonly string[];
	scale: SolutionScale;
	branches: number;
	users: number;
	recommendedTier: PackageTier;
}): SolutionEstimate {
	const quotas = PACKAGE_QUOTAS[input.recommendedTier];
	let points =
		SCALE_POINTS[input.scale] + Math.max(0, input.branches - 1) * 2;
	for (const slug of input.modules) {
		const entry = getModuleClassification(slug);
		points += TIER_POINTS[entry?.tier ?? "extended"] ?? 3;
	}
	const core = input.modules.filter((slug) => isCoreModule(slug));
	const trade = input.modules.filter((slug) => {
		const entry = getModuleClassification(slug);
		return !isCoreModule(slug) && entry?.tier !== "extended";
	});
	const growth = input.modules.filter((slug) => {
		const entry = getModuleClassification(slug);
		return !isCoreModule(slug) && entry?.tier === "extended";
	});
	const rolloutWaves = [
		{ wave: 1, labelKey: "mer.platform.composer.waveCore", modules: core },
		{
			wave: 2,
			labelKey: "mer.platform.composer.waveTrade",
			modules: trade,
		},
		{
			wave: 3,
			labelKey: "mer.platform.composer.waveGrowth",
			modules: growth,
		},
	].filter((wave) => wave.modules.length > 0);
	const quotaWarnings: SolutionEstimate["quotaWarnings"] = [];
	if (quotas.activeUsers !== null && input.users > quotas.activeUsers)
		quotaWarnings.push({
			quota: "activeUsers",
			needed: input.users,
			limit: quotas.activeUsers,
		});
	return {
		complexityPoints: points,
		rolloutWaves,
		quotaWarnings,
		estimateNoteKey: "mer.platform.composer.estimateNote",
	};
}

export { CORE_MODULE_SLUGS };
