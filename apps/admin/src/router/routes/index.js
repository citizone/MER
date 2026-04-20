/**
 * Route set tối giản theo menu admin hiện tại:
 * - auth/account cơ bản
 * - admin dashboard/settings
 * - data-center modules (orders, products, ...)
 * - senci
 * - profile
 */
import adminRoutes from "./admin.js";
import dataCenterRoutes from "./data-center.js";
import senciRoutes from "./senci.js";
import pageRoutes from "./page.js";
import legacyAccountRoutes from "./legacy-account-routes.js";

export default [
  ...legacyAccountRoutes,
  ...adminRoutes,
  ...dataCenterRoutes,
  ...senciRoutes,
  ...pageRoutes,
];
