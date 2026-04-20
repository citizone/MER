import { createWebHistory, createRouter } from "vue-router";
import routes from "./routes/index.js";
import appConfig from "../../app.config";
import store from "@/state/store";
import { TEMP_DISABLE_AUTH } from "../config/temp-auth.js";

function parseStoredUser(rawValue) {
  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    return null;
  }
}

function isAdminUser(user) {
  if (!user || typeof user !== "object") {
    return false;
  }

  const authSource = String(user._authSource || "").toLowerCase();
  if (authSource === "management" || authSource === "dev") {
    return true;
  }
  if (authSource) {
    return false;
  }

  const rawRole = String(user.role || user.user_role || "").toLowerCase();
  const roleList = Array.isArray(user.roles) ? user.roles : [];
  const hasAdminRoleInList = roleList.some((roleItem) => {
    const roleName = String(
      roleItem?.name || roleItem?.slug || roleItem?.title || roleItem || ""
    ).toLowerCase();

    return roleName.includes("admin") || roleName.includes("super");
  });

  return rawRole.includes("admin") || rawRole.includes("super") || hasAdminRoleInList;
}

function clearAuthStorage() {
  localStorage.removeItem("jwt");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  localStorage.removeItem("userdata");
  localStorage.removeItem("userid");
  sessionStorage.removeItem("authUser");
  store.commit("auth/SET_CURRENT_USER", null);
}

const router = createRouter({
  history: createWebHistory(),
  routes,
  mode: "history",
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }

    return { top: 0, left: 0 };
  },
});

router.beforeEach((routeTo, routeFrom, next) => {
  if (TEMP_DISABLE_AUTH) {
    return next();
  }

  const authRequired = routeTo.matched.some((route) => route.meta.authRequired);
  if (!authRequired) {
    return next();
  }

  const jwt = localStorage.getItem("jwt");
  const user = parseStoredUser(localStorage.getItem("user"));

  if (!jwt || !user) {
    return next({ name: "login", query: { redirectFrom: routeTo.fullPath } });
  }

  if (!isAdminUser(user)) {
    clearAuthStorage();
    return next({ name: "login", query: { redirectFrom: routeTo.fullPath, denied: "role" } });
  }

  localStorage.setItem("userdata", JSON.stringify(user));
  localStorage.setItem("userid", String(user.id || ""));

  return next();
});

router.beforeResolve(async (routeTo, routeFrom, next) => {
  try {
    for (const route of routeTo.matched) {
      await new Promise((resolve, reject) => {
        if (route.meta && route.meta.beforeResolve) {
          route.meta.beforeResolve(routeTo, routeFrom, (...args) => {
            if (args.length) {
              next(...args);
              reject(new Error("Redirected"));
            } else {
              resolve();
            }
          });
        } else {
          resolve();
        }
      });
    }
  } catch {
    return;
  }

  document.title = `${routeTo.meta.title} | ${appConfig.title}`;
  next();
});

export default router;
