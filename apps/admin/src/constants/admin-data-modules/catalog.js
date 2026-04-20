import { CATALOG_CORE_MODULES } from "./catalog-core.js";
import { CATALOG_LOG_MODULES } from "./catalog-logs.js";

export const CATALOG_DATA_MODULES = [
  ...CATALOG_CORE_MODULES,
  ...CATALOG_LOG_MODULES,
];
