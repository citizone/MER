import store from "@/state/store";
import { TEMP_DISABLE_AUTH } from "@/config/temp-auth.js";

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

function isAdminLike(user) {
  if (!user || typeof user !== "object") {
    return false;
  }

  const authSource = String(user._authSource || "").toLowerCase();
  if (authSource === "management" || authSource === "dev") {
    return true;
  }

  const role = String(user.role || "").toLowerCase();
  const isSuperUser = user.super_user === true || user.superUser === true;

  return role.includes("admin") || role.includes("super") || isSuperUser;
}

export default [
  {
    path: "/",
    name: "default",
    redirect: "/admin/dashboard",
  },
  {
    path: "/login",
    name: "login",
    component: () => import("@/views/account/login.vue"),
    meta: {
      title: "Login",
      beforeResolve(routeTo, routeFrom, next) {
        if (TEMP_DISABLE_AUTH) {
          return next();
        }

        const user = parseStoredUser(localStorage.getItem("user"));
        const jwt = localStorage.getItem("jwt");

        if (jwt && isAdminLike(user)) {
          return next({ path: "/admin/dashboard" });
        }

        next();
      },
    },
  },
  {
    path: "/register",
    name: "Register",
    component: () => import("@/views/account/register.vue"),
    meta: {
      title: "Register",
      beforeResolve(routeTo, routeFrom, next) {
        if (store.getters["auth/loggedIn"]) {
          next({ name: "default" });
        } else {
          next();
        }
      },
    },
  },
  {
    path: "/forgot-password",
    name: "Forgot password",
    component: () => import("@/views/account/forgot-password.vue"),
    meta: {
      title: "Forgot Password",
      beforeResolve(routeTo, routeFrom, next) {
        if (store.getters["auth/loggedIn"]) {
          next({ name: "default" });
        } else {
          next();
        }
      },
    },
  },
  {
    path: "/logout",
    name: "logout",
    redirect: "/login",
    meta: {
      title: "Logout",
      authRequired: true,
      beforeResolve(routeTo, routeFrom, next) {
        if (TEMP_DISABLE_AUTH) {
          return next({ name: "default" });
        }

        localStorage.clear();
        sessionStorage.clear();
        next("/login");
      },
    },
  },
];
