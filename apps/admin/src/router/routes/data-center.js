import { getAdminDataModules } from "@/constants/admin-data.modules.js";

const AdminDataListPage = () => import("@/views/admin-data/AdminDataListPage.vue");
const AdminDataFormPage = () => import("@/views/admin-data/AdminDataFormPage.vue");
const AdminDataDetailPage = () => import("@/views/admin-data/AdminDataDetailPage.vue");

function normalizeBasePath(pathValue = "") {
  const normalized = String(pathValue || "").replace(/^\/+|\/+$/g, "");
  return normalized ? `/${normalized}` : "";
}

function resolveLegacyBasePaths(moduleConfig) {
  const configured = [
    moduleConfig?.legacyBasePath,
    ...(Array.isArray(moduleConfig?.legacyBasePaths) ? moduleConfig.legacyBasePaths : []),
  ]
    .map((pathValue) => normalizeBasePath(pathValue))
    .filter(Boolean);

  return [...new Set(configured)];
}

function buildLegacyAliases(moduleConfig, suffixes = []) {
  const legacyBases = resolveLegacyBasePaths(moduleConfig);
  const aliases = legacyBases.flatMap((basePath) => suffixes.map((suffix) => `${basePath}${suffix}`));
  return [...new Set(aliases)].filter(Boolean);
}

function mergeAliases(canonicalPath, aliases = []) {
  return [...new Set(aliases.filter((aliasPath) => aliasPath && aliasPath !== canonicalPath))];
}

function buildModuleRoutes(moduleConfig) {
  const routeNamePrefix = `AdminData${moduleConfig.key}`;
  const basePath = normalizeBasePath(moduleConfig.basePath);
  const listPath = basePath;
  const addPath = `${basePath}/add`;
  const editPath = `${basePath}/edit/:id`;
  const viewPath = `${basePath}/view/:id`;

  return [
    {
      path: listPath,
      alias: mergeAliases(listPath, [`${listPath}/list`, ...buildLegacyAliases(moduleConfig, ["", "/list"])]),
      name: `${routeNamePrefix}List`,
      meta: {
        title: `${moduleConfig.title} - Data Table`,
        authRequired: true,
      },
      component: AdminDataListPage,
      props: {
        moduleKey: moduleConfig.key,
      },
    },
    {
      path: addPath,
      alias: mergeAliases(addPath, [`${basePath}/create`, ...buildLegacyAliases(moduleConfig, ["/add", "/create"])]),
      name: `${routeNamePrefix}Create`,
      meta: {
        title: `${moduleConfig.title} - Create`,
        authRequired: true,
      },
      component: AdminDataFormPage,
      props: {
        moduleKey: moduleConfig.key,
        editMode: false,
      },
    },
    {
      path: editPath,
      alias: mergeAliases(editPath, buildLegacyAliases(moduleConfig, ["/edit/:id"])),
      name: `${routeNamePrefix}Edit`,
      meta: {
        title: `${moduleConfig.title} - Edit`,
        authRequired: true,
      },
      component: AdminDataFormPage,
      props: (route) => ({
        moduleKey: moduleConfig.key,
        id: route.params.id,
        editMode: true,
      }),
    },
    {
      path: viewPath,
      alias: mergeAliases(viewPath, [`${basePath}/detail/:id`, ...buildLegacyAliases(moduleConfig, ["/view/:id", "/detail/:id"])]),
      name: `${routeNamePrefix}Detail`,
      meta: {
        title: `${moduleConfig.title} - Detail`,
        authRequired: true,
      },
      component: AdminDataDetailPage,
      props: (route) => ({
        moduleKey: moduleConfig.key,
        id: route.params.id,
      }),
    },
  ];
}

const dataCenterRoutes = getAdminDataModules().flatMap((moduleConfig) => buildModuleRoutes(moduleConfig));

export default [
  {
    path: "/admin/data",
    redirect: "/orders",
  },
  {
    path: "/product-categories/:pathMatch(.*)*",
    redirect: "/categories",
  },
  {
    path: "/admin/data/product-categories/:pathMatch(.*)*",
    redirect: "/categories",
  },
  {
    path: "/admin/core",
    redirect: "/users",
  },
  ...dataCenterRoutes,
];
