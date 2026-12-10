export { PlatformCoreModule } from "./platform-core.module";
export { PlatformCoreService } from "./application/platform-core.service";
export type {
	CallOptions,
	EnablementResult,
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
	isCoreModule,
	manifestFromCatalog,
	resolveEnablement,
	satisfiesVersionRange,
	validateManifest,
} from "./domain/platform-core";
export type {
	EnablementPlan,
	ModuleDependency,
	ModuleManifest,
	ResolutionProblem,
} from "./domain/platform-core";
export { PLATFORM_CORE_PERMISSION } from "./presentation/http/permission";
