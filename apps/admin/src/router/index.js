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
  const isRoleAdmin = rawRole.includes("admin") || rawRole.includes("super");
  const isSuperUser = user.super_user === true || user.superUser === true;
  const roleList = Array.isArray(user.roles) ? user.roles : [];
  const hasAdminRoleInList = roleList.some((roleItem) => {
    const roleName = String(
      roleItem?.name || roleItem?.slug || roleItem?.title || roleItem || ""
    ).toLowerCase();

    return roleName.includes("admin") || roleName.includes("super");
  });

  return isRoleAdmin || isSuperUser || hasAdminRoleInList;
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
  // Use the HTML5 history API (i.e. normal-looking routes)
  // instead of routes with hashes (e.g. example.com/#/about).
  // This may require some server configuration in production:
  // https://router.vuejs.org/en/essentials/history-mode.html#example-server-configurations
  mode: "history",
  // Simulate native-like scroll behavior when navigating to a new
  // route and using back/forward buttons.
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    } else {
      return { top: 0, left: 0 };
    }
  },
});

// API based Authentication
// Before each route evaluates...
router.beforeEach(async (routeTo, routeFrom, next) => {
  if (TEMP_DISABLE_AUTH) {
    return next();
  }

  const authRequired = routeTo.matched.some((route) => route.meta.authRequired);

  if (!authRequired) return next();

  const jwt = localStorage.getItem("jwt");
  const user = parseStoredUser(localStorage.getItem("user"));

  if (!jwt || !user) {
    return next({ name: "login", query: { redirectFrom: routeTo.fullPath } });
  }

  if (!isAdminUser(user)) {
    clearAuthStorage();
    return next({ name: "login", query: { redirectFrom: routeTo.fullPath, denied: "role" } });
  }

  // User is authenticated, set mock data for now
  localStorage.setItem("userdata", JSON.stringify(user));
  localStorage.setItem("userid", user.id);

  next();
});

router.beforeEach((routeTo, routeFrom, next) => {
  if (TEMP_DISABLE_AUTH) {
    return next();
  }

  if (import.meta.env.VITE_APP_DEFAULT_AUTH === "firebase") {
    // Check if auth is required on this route
    // (including nested routes).
    const authRequired = routeTo.matched.some((route) => route.meta.authRequired);

    // If auth isn't required for the route, just continue.
    if (!authRequired) return next();

    // If auth is required and the user is logged in...
    if (store.getters["auth/loggedIn"]) {
      // Validate the local user token...
      return store.dispatch("auth/validate").then((validUser) => {
        // Then continue if the token still represents a valid user,
        // otherwise redirect to login.
        validUser ? next() : redirectToLogin();
      });
    }

    // If auth is required and the user is NOT currently logged in,
    // redirect to login.
    redirectToLogin();

    // eslint-disable-next-line no-unused-vars
    // eslint-disable-next-line no-inner-declarations
    function redirectToLogin() {
      // Pass the original route to the login component
      next({ name: "login", query: { redirectFrom: routeTo.fullPath } });
    }
  } else {
    const publicPages = ["/login", "/register", "/forgot-password"];
    const authpage = !publicPages.includes(routeTo.path);
    const loggeduser = parseStoredUser(localStorage.getItem("user"));
    const jwt = localStorage.getItem("jwt");

    if (authpage && (!loggeduser || !jwt)) {
      return next("/login");
    }

    if (authpage && !isAdminUser(loggeduser)) {
      clearAuthStorage();
      return next("/login");
    }

    next();
  }
});

router.beforeResolve(async (routeTo, routeFrom, next) => {
  // Create a `beforeResolve` hook, which fires whenever
  // `beforeRouteEnter` and `beforeRouteUpdate` would. This
  // allows us to ensure data is fetched even when params change,
  // but the resolved route does not. We put it in `meta` to
  // indicate that it's a hook we created, rather than part of
  // Vue Router (yet?).
  try {
    // For each matched route...
    for (const route of routeTo.matched) {
      await new Promise((resolve, reject) => {
        // If a `beforeResolve` hook is defined, call it with
        // the same arguments as the `beforeEnter` hook.
        if (route.meta && route.meta.beforeResolve) {
          route.meta.beforeResolve(routeTo, routeFrom, (...args) => {
            // If the user chose to redirect...
            if (args.length) {
              // If redirecting to the same route we're coming from...
              // Complete the redirect.
              next(...args);
              reject(new Error("Redirected"));
            } else {
              resolve();
            }
          });
        } else {
          // Otherwise, continue resolving the route.
          resolve();
        }
      });
    }
    // If a `beforeResolve` hook chose to redirect, just return.
  } catch (error) {
    return;
  }
  document.title = routeTo.meta.title + " | " + appConfig.title;
  // If we reach this point, continue resolving the route.
  next();
});

export default router;
