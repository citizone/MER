import { MODULE_CATALOG } from "../../../../../module-catalog";
import type { ModuleClassification } from "../../../../../module-catalog";

/**
 * Module registry read (ARCH-18): serves the CORE-11 classification
 * catalog — slug, Notion group, tier, package tiers, dependencies and
 * code folder — so admin tooling renders the same taxonomy the API runs.
 */
export class ListModules {
    execute(): ModuleClassification[] {
        return [...MODULE_CATALOG];
    }
}
