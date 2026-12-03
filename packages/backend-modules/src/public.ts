/**
 * Public surface of @mer/backend-modules.
 *
 * Modules live in group folders under src/groups/<group>/modules and are
 * re-exported through the group barrels, so consumers keep importing the
 * same names from the package root regardless of the folder layout
 * (ARCH-18). The module classification catalog (CORE-11) sits beside the
 * groups at src/module-catalog.ts.
 */
export * from "./groups/system";
export * from "./groups/ecommerce";
export * from "./groups/sales";
export * from "./groups/supply";
export * from "./groups/finance";
export * from "./groups/people";
export * from "./groups/operations";
export * from "./groups/industry";
export {
    MODULE_CATALOG,
    GROUP_FOLDERS,
    getModuleClassification,
    isModuleEnabledForPackage,
    listModulesByFolder,
    listModulesByGroup,
    listModulesByTier,
    validateModuleCatalog,
} from "./module-catalog";
export type {
    ModuleClassification,
    ModuleFolder,
    ModuleGroup,
    ModuleTier,
    PackageTier,
} from "./module-catalog";
