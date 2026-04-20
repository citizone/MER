import { ORDER_DATA_MODULES } from "./admin-data-modules/orders.js";
import { CATALOG_DATA_MODULES } from "./admin-data-modules/catalog.js";
import { USER_DATA_MODULES } from "./admin-data-modules/users.js";
import { CONTENT_DATA_MODULES } from "./admin-data-modules/content.js";
import { PAYMENT_DATA_MODULES } from "./admin-data-modules/payments.js";
import { AFFILIATE_DATA_MODULES } from "./admin-data-modules/affiliate.js";
import { SETTINGS_DATA_MODULES } from "./admin-data-modules/settings.js";

const RAW_ADMIN_DATA_MODULES = [
  ...ORDER_DATA_MODULES,
  ...CATALOG_DATA_MODULES,
  ...USER_DATA_MODULES,
  ...CONTENT_DATA_MODULES,
  ...PAYMENT_DATA_MODULES,
  ...AFFILIATE_DATA_MODULES,
  ...SETTINGS_DATA_MODULES,
];

export const ADMIN_DATA_MODULES = RAW_ADMIN_DATA_MODULES.filter(
  (moduleItem) => moduleItem && typeof moduleItem === "object" && moduleItem.key
);

export const ADMIN_DATA_MODULE_MAP = ADMIN_DATA_MODULES.reduce((accumulator, moduleItem) => {
  accumulator[moduleItem.key] = moduleItem;
  return accumulator;
}, {});

export function getAdminDataModule(moduleKey) {
  return ADMIN_DATA_MODULE_MAP[moduleKey] || null;
}

export function getAdminDataModules() {
  return ADMIN_DATA_MODULES;
}

export function getAdminDataModuleKeys() {
  return ADMIN_DATA_MODULES.map((moduleItem) => moduleItem.key);
}
