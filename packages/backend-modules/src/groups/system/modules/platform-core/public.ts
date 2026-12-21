export { PlatformCoreModule } from "./platform-core.module";
export { PlatformCoreService } from "./application/platform-core.service";
export type {
	CallOptions,
	EffectiveConfig,
	EnablementResult,
	FeatureFlagInput,
	FeatureFlagPatch,
	FeatureFlagState,
	LifecycleOptions,
	LifecycleStepContext,
	PlatformCoreServiceDeps,
	SiteModuleState,
} from "./application/platform-core.service";
export { InMemoryPlatformCoreStore } from "./application/platform-core-store";
export type {
	EnablementHistoryEntry,
	ModuleEnablementRecord,
	PlatformCoreStore,
} from "./application/platform-core-store";
export {
	CORE_MODULE_SLUGS,
	builtInManifests,
	compareSemver,
	featureFlagBucket,
	isCoreModule,
	isValidSemver,
	manifestFromCatalog,
	resolveEnablement,
	satisfiesVersionRange,
	validateManifest,
} from "./domain/platform-core";
export type {
	ConfigFieldType,
	ConfigValueSource,
	EffectiveConfigEntry,
	EnablementPlan,
	FeatureFlag,
	FeatureFlagEvaluation,
	FeatureFlagSource,
	LifecycleAction,
	LifecycleHistoryEntry,
	LifecycleStep,
	ModuleConfigField,
	ModuleConfigSchema,
	ModuleDependency,
	ModuleLifecycleRecord,
	ModuleLifecycleStatus,
	ModuleManifest,
	ResolutionProblem,
	TenantConfigRecord,
} from "./domain/platform-core";
export { PLATFORM_CORE_PERMISSION } from "./presentation/http/permission";
export { PackageEntitlementsService } from "./application/package-entitlements.service";
export type {
	ComposeSolutionInput,
	EntitlementsCrmPort,
	EntitlementsServiceDeps,
	EntitlementsTenantTierPort,
	SaveSolutionInput,
	UpdateEntitlementsInput,
} from "./application/package-entitlements.service";
export type { SavedSolution } from "./application/platform-core-store";
export {
	PACKAGE_QUOTAS,
	QUOTA_KEYS,
	SCALE_MINIMUM_TIER,
	SOLUTION_SCALES,
	checkEntitlement,
	estimateSolution,
	packageDefinitions,
	packageModules,
	resolveEntitlements,
	smallestCoveringTier,
} from "./domain/package-entitlements";
export type {
	ComposedSolution,
	EffectiveEntitlements,
	EntitlementReason,
	ModuleEntitlement,
	PackageDefinition,
	PackageQuotas,
	QuotaKey,
	SolutionEstimate,
	SolutionScale,
	TenantEntitlementRecord,
} from "./domain/package-entitlements";
