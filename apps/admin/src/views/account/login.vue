<script>
import axios from "axios";
import { toast } from "vue-sonner";
import { TEMP_DISABLE_AUTH, TEMP_DEV_USER } from "@/config/temp-auth.js";
import { resolveApiBaseUrl } from "@/composables/useAdminDataApi.js";

const DEFAULT_X_API_KEY = "xe5gtdPR8VvnEho1cxodziBmACQtxsJV";

function resolveApiKey() {
  try {
    return (
      localStorage.getItem("x_api_key") ||
      localStorage.getItem("x-api-key") ||
      import.meta.env.VITE_APP_APIKEY ||
      import.meta.env.VITE_X_API_KEY ||
      import.meta.env.VITE_API_KEY ||
      DEFAULT_X_API_KEY
    );
  } catch {
    return (
      import.meta.env.VITE_APP_APIKEY ||
      import.meta.env.VITE_X_API_KEY ||
      import.meta.env.VITE_API_KEY ||
      DEFAULT_X_API_KEY
    );
  }
}

function buildAuthHeaders() {
  const apiKey = resolveApiKey();

  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(apiKey ? { "X-API-KEY": apiKey } : {}),
  };
}

function resolveValidationErrorMessage(error) {
  const validationErrors = error?.response?.data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    for (const fieldErrors of Object.values(validationErrors)) {
      if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
        return String(fieldErrors[0]);
      }
    }
  }

  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Đăng nhập thất bại. Vui lòng kiểm tra lại tài khoản."
  );
}

function isAdminLike(user) {
  if (!user || typeof user !== "object") {
    return false;
  }

  if (String(user._authSource || "").toLowerCase() === "management") {
    return true;
  }

  const role = String(user.role || user.user_role || "").toLowerCase();
  const isSuperUser = user.super_user === true || user.superUser === true;
  const roleList = Array.isArray(user.roles) ? user.roles : [];
  const hasAdminRoleInList = roleList.some((roleItem) => {
    const roleName = String(roleItem?.name || roleItem?.slug || roleItem || "").toLowerCase();
    return roleName.includes("admin") || roleName.includes("super");
  });

  return role.includes("admin") || role.includes("super") || isSuperUser || hasAdminRoleInList;
}

export default {
  data() {
    return {
      loginValue: "",
      password: "",
      remember: true,
      showPassword: false,
      processing: false,
      authError: "",
      projectName: import.meta.env.VITE_APP_NAME_PROJECT || "Senci Admin",
    };
  },

  methods: {
    resolvePostLoginRedirect() {
      const fallbackPath = "/admin/dashboard";
      const redirectFrom = typeof this.$route?.query?.redirectFrom === "string"
        ? this.$route.query.redirectFrom.trim()
        : "";

      if (!redirectFrom || !redirectFrom.startsWith("/") || redirectFrom.startsWith("//")) {
        return fallbackPath;
      }

      const blockedPrefixes = ["/auth/", "/login", "/register", "/forgot-password"];
      const shouldBlock = blockedPrefixes.some(
        (prefix) => redirectFrom === prefix || redirectFrom.startsWith(prefix)
      );

      return shouldBlock ? fallbackPath : redirectFrom;
    },

    clearAuthStorage() {
      localStorage.removeItem("jwt");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
      localStorage.removeItem("userdata");
      localStorage.removeItem("userid");
      sessionStorage.removeItem("authUser");
      this.$store.commit("auth/SET_CURRENT_USER", null);
    },

    persistLogin(user, token) {
      const normalizedUser = {
        ...user,
        role: user.role || user.user_role || (user.super_user ? "super_admin" : "admin"),
        _authSource: user._authSource || "senci_customer",
        token,
      };

      localStorage.setItem("jwt", token);
      localStorage.setItem("refreshToken", token);
      localStorage.setItem("user", JSON.stringify(normalizedUser));
      localStorage.setItem("userdata", JSON.stringify(normalizedUser));
      localStorage.setItem("userid", String(normalizedUser.id || ""));
      sessionStorage.setItem("authUser", JSON.stringify(normalizedUser));
      this.$store.commit("auth/SET_CURRENT_USER", normalizedUser);

      if (this.remember) {
        localStorage.setItem("remember_admin_login", "1");
      } else {
        localStorage.removeItem("remember_admin_login");
      }
    },

    async loginViaManagementApi(credential) {
      // Backend MER yêu cầu field "email" (nhưng chấp nhận chuỗi login dạng email/username/phone).
      const payload = { email: credential, password: this.password };
      const apiBaseUrl = String(resolveApiBaseUrl() || "").replace(/\/+$/, "");
      const loginUrl = /\/mer$/i.test(apiBaseUrl)
        ? `${apiBaseUrl}/admin/auth/login`
        : `${apiBaseUrl}/mer/admin/auth/login`;

      const response = await axios.post(loginUrl, payload, {
        headers: buildAuthHeaders(),
      });

      const payloadData = response?.data?.data || {};
      const token = payloadData?.token || payloadData?.access_token || "";
      const user = payloadData?.admin || payloadData?.user || null;

      if (!response?.data?.success || !token || !user) {
        throw new Error(response?.data?.message || "Đăng nhập thất bại.");
      }

      const normalizedUser = {
        ...user,
        _authSource: "management",
      };

      if (!isAdminLike(normalizedUser)) {
        throw new Error("Tài khoản không có quyền truy cập khu vực Admin.");
      }

      return {
        user: normalizedUser,
        token,
        message: response?.data?.message || "Đăng nhập thành công.",
      };
    },

    async tryToLogIn() {
      const credential = String(this.loginValue || "").trim();

      if (!credential || !this.password) {
        this.authError = "Vui lòng nhập tài khoản và mật khẩu.";
        toast.error(this.authError);
        return;
      }

      this.processing = true;
      this.authError = "";

      try {
        if (TEMP_DISABLE_AUTH) {
          const mockToken = "temp-dev-admin-token";
          const devUser = {
            ...TEMP_DEV_USER,
            role: "admin",
            username: TEMP_DEV_USER.email,
            _authSource: "dev",
          };

          this.persistLogin(devUser, mockToken);
          toast.success("Đăng nhập admin (chế độ dev) thành công.");
          const redirectTarget = this.resolvePostLoginRedirect();
          this.$router.replace(redirectTarget);
          return;
        }

        // Admin-main chỉ dùng token quản trị (management).
        const loginResult = await this.loginViaManagementApi(credential);

        this.persistLogin(loginResult.user, loginResult.token);
        toast.success(loginResult.message || "Đăng nhập thành công.");

        const redirectTarget = this.resolvePostLoginRedirect();
        this.$router.replace(redirectTarget);
      } catch (error) {
        this.clearAuthStorage();
        this.authError = resolveValidationErrorMessage(error);
        toast.error(this.authError);
      } finally {
        this.processing = false;
      }
    },
  },
};
</script>

<template>
  <div class="auth-page-wrapper pt-5">
    <div class="auth-one-bg-position auth-one-bg" id="auth-particles">
      <div class="bg-overlay"></div>
      <div class="shape">
        <svg xmlns="http://www.w3.org/2000/svg" version="1.1" xmlns:xlink="http://www.w3.org/1999/xlink"
          viewBox="0 0 1440 120">
          <path d="M 0,36 C 144,53.6 432,123.2 720,124 C 1008,124.8 1296,56.8 1440,40L1440 140L0 140z"></path>
        </svg>
      </div>
    </div>

    <div class="auth-page-content">
      <BContainer>
        <BRow>
          <BCol lg="12">
            <div class="text-center mt-sm-5 mb-4 text-white-50">
              <div>
                <router-link to="/" class="d-inline-block auth-logo">
                  <img src="@senci/ui-admin-main/assets/images/logo-light.png" alt="" height="20" />
                </router-link>
              </div>
              <p class="mt-3 fs-15 fw-medium">Đăng nhập quản trị {{ projectName }}</p>
            </div>
          </BCol>
        </BRow>

        <BRow class="justify-content-center">
          <BCol md="8" lg="6" xl="5">
            <BCard no-body class="mt-4">
              <BCardBody class="p-4">
                <div class="text-center mt-2">
                  <h5 class="text-primary mb-1">Đăng nhập Admin</h5>
                  <p class="text-muted mb-0">Chỉ tài khoản có quyền quản trị mới được truy cập.</p>
                </div>

                <div class="p-2 mt-4">
                  <BAlert v-if="authError" show variant="danger" dismissible @dismissed="authError = ''">
                    {{ authError }}
                  </BAlert>

                  <form @submit.prevent="tryToLogIn" class="d-flex flex-column gap-3">
                    <div>
                      <label for="login-input" class="form-label">Tài khoản</label>
                      <input
                        id="login-input"
                        v-model="loginValue"
                        type="text"
                        class="form-control"
                        placeholder="Tên tài khoản hoặc địa chỉ email *"
                        autocomplete="username"
                      >
                    </div>

                    <div>
                      <div class="d-flex justify-content-between align-items-center mb-1">
                        <label for="password-input" class="form-label mb-0">Mật khẩu</label>
                        <router-link to="/forgot-password" class="text-muted small">Quên mật khẩu?</router-link>
                      </div>
                      <div class="position-relative auth-pass-inputgroup">
                        <input
                          id="password-input"
                          v-model="password"
                          :type="showPassword ? 'text' : 'password'"
                          class="form-control pe-5"
                          placeholder="Mật khẩu"
                          autocomplete="current-password"
                        >
                        <button
                          type="button"
                          class="btn btn-link position-absolute end-0 top-0 text-decoration-none text-muted"
                          @click="showPassword = !showPassword"
                        >
                          <i :class="showPassword ? 'ri-eye-off-line' : 'ri-eye-line'"></i>
                        </button>
                      </div>
                    </div>

                    <div class="form-check">
                      <input id="auth-remember-check" v-model="remember" class="form-check-input" type="checkbox">
                      <label class="form-check-label" for="auth-remember-check">Ghi nhớ đăng nhập</label>
                    </div>

                    <BButton variant="success" class="w-100" type="submit" :disabled="processing">
                      {{ processing ? "Đang đăng nhập..." : "Đăng nhập" }}
                    </BButton>
                  </form>
                </div>
              </BCardBody>
            </BCard>
          </BCol>
        </BRow>
      </BContainer>
    </div>

    <footer class="footer">
      <BContainer>
        <BRow>
          <BCol lg="12">
            <div class="text-center">
              <p class="mb-0 text-muted">
                &copy; {{ new Date().getFullYear() }} Senci Admin.
              </p>
            </div>
          </BCol>
        </BRow>
      </BContainer>
    </footer>
  </div>
</template>
