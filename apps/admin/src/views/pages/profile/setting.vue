<script>
import Multiselect from "@vueform/multiselect";
import "@vueform/multiselect/themes/default.css";
import flatPickr from "vue-flatpickr-component";
import "flatpickr/dist/flatpickr.css";
import axios from "axios";
import { toast } from "vue-sonner";
import { MainLayout as Layout } from "@senci/ui-admin-main";
import defaultAvatarImage from "@senci/ui-admin-main/assets/images/users/avatar-1.jpg";
import { buildApiUrl, buildBackendUrl, getRequestHeaders } from "@/composables/useAdminDataApi.js";
const LOGIN_HISTORY_LIMIT = 5;

function readStoredUser() {
  try {
    const raw = localStorage.getItem("user") || localStorage.getItem("userdata");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readStoredUserId() {
  try {
    return localStorage.getItem("userid") || "";
  } catch {
    return "";
  }
}

function resolveUserId(source = {}) {
  const candidates = [
    source?.id,
    source?.user_id,
    source?.userId,
    source?.admin_id,
    source?.adminId,
    readStoredUserId(),
  ];

  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === "") {
      continue;
    }

    return String(candidate).trim();
  }

  return "";
}

function extractDataObject(responseBody) {
  const body = responseBody || {};

  if (
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    body.data &&
    typeof body.data === "object" &&
    !Array.isArray(body.data)
  ) {
    return body.data;
  }

  if (body && typeof body === "object" && !Array.isArray(body)) {
    return body;
  }

  return null;
}

function isAdminHubIdentity(user = {}) {
  const authSource = String(user?._authSource || "").trim().toLowerCase();
  if (authSource === "management" || authSource === "dev") {
    return true;
  }

  const hasUsername = String(user?.username || "").trim().length >= 3;
  const hasRoles = Array.isArray(user?.roles) && user.roles.length > 0;
  const isSuperUser = user?.super_user === true || user?.superUser === true;

  return hasUsername || hasRoles || isSuperUser;
}

function normalizeDesignation(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "Quản trị viên";
  }

  const key = raw.toLowerCase().replace(/\s+/g, "_");
  if (["super_admin", "superadmin", "super-user", "super_user"].includes(key)) {
    return "Quản trị cấp cao";
  }
  if (["admin", "administrator"].includes(key)) {
    return "Quản trị viên";
  }
  if (key === "customer") {
    return "Khách hàng";
  }

  return raw;
}

function resolveAvatarUrl(value = "") {
  const avatarValue = String(value || "").trim();

  if (!avatarValue) {
    return "";
  }

  if (/^https?:\/\//i.test(avatarValue) || avatarValue.startsWith("data:")) {
    return avatarValue;
  }

  return buildBackendUrl(`/${avatarValue.replace(/^\/+/, "")}`);
}

function pickAvatarSourceValue(source = {}) {
  const directCandidates = [
    source.avatar_url,
    source.avatarUrl,
    source.profile_image,
    source.avatar_path,
    source.avatarPath,
  ];

  for (const candidate of directCandidates) {
    if (candidate !== null && candidate !== undefined && String(candidate).trim() !== "") {
      return String(candidate);
    }
  }

  const avatarObject = source.avatar;
  if (avatarObject && typeof avatarObject === "object") {
    const nestedCandidates = [
      avatarObject.url,
      avatarObject.path,
      avatarObject.full_url,
      avatarObject.fullUrl,
    ];

    for (const candidate of nestedCandidates) {
      if (candidate !== null && candidate !== undefined && String(candidate).trim() !== "") {
        return String(candidate);
      }
    }
  }

  if (avatarObject && typeof avatarObject !== "object") {
    return String(avatarObject);
  }

  return "";
}

function normalizeLoginDeviceName(value = "") {
  const normalized = String(value || "").trim();
  const lowered = normalized.toLowerCase();

  if (!normalized || lowered === "auth-token" || lowered === "auth_token") {
    return "Web Browser";
  }

  return normalized;
}

export default {
  data() {
    return {
      value: ["javascript"],
      date: null,
      profileLoading: false,
      avatarUploading: false,
      passwordLoading: false,
      loginHistoryLoading: false,
      profileUserId: "",
      profileUsername: "",
      profileRoleId: null,
      profileStatus: "",
      profileAvatar: "",
      defaultAvatar: defaultAvatarImage,
      loginHistory: [],
      profileForm: {
        firstName: "",
        lastName: "",
        phoneNumber: "",
        email: "",
        joiningDate: "",
        designation: "",
        website: "",
        city: "",
        country: "",
        zipCode: "",
        description: "",
      },
      passwordForm: {
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      },
    };
  },
  computed: {
    profileDisplayName() {
      const fullName = [this.profileForm.lastName, this.profileForm.firstName].filter(Boolean).join(" ").trim();
      return fullName || this.profileForm.email || "Người dùng quản trị";
    },
    profileAvatarUrl() {
      return this.profileAvatar || this.defaultAvatar;
    },
  },
  components: {
    Layout,
    Multiselect,
    flatPickr,
  },
  async mounted() {
    await this.loadProfile();
    await this.loadLoginHistory();
  },
  methods: {
    mapProfileForm(source = {}) {
      return {
        firstName: String(source.firstName || source.first_name || "").trim(),
        lastName: String(source.lastName || source.last_name || "").trim(),
        phoneNumber: String(source.phoneNumber || source.phone_number || source.phone || "").trim(),
        email: String(source.email || "").trim(),
        joiningDate: String(
          source.joinedAt || source.joined_at || source.created_at || source.createdAt || ""
        ).trim(),
        designation: normalizeDesignation(
          source.designation ||
          source.role ||
          source.user_role ||
          (source.super_user === true || source.superUser === true ? "super_admin" : "") ||
          "Quản trị viên"
        ),
        website: String(source.website || source.site || "").trim(),
        city: String(source.city || source.address_city || "").trim(),
        country: String(source.country || "").trim(),
        zipCode: String(source.zipCode || source.zip_code || source.zipcode || "").trim(),
        description: String(source.address || source.description || source.about || "").trim(),
      };
    },

    mapProfileAvatar(source = {}) {
      return resolveAvatarUrl(pickAvatarSourceValue(source));
    },

    updateProfileIdentity(source = {}) {
      this.profileUserId = resolveUserId(source);
      this.profileUsername = String(source?.username || "").trim();
      this.profileRoleId = source?.role_id ?? source?.roleId ?? null;
      this.profileStatus = String(source?.status || "").trim();

      if (this.profileUserId) {
        localStorage.setItem("userid", String(this.profileUserId));
      }
    },

    persistLocalUser(nextUser) {
      localStorage.setItem("user", JSON.stringify(nextUser));
      localStorage.setItem("userdata", JSON.stringify(nextUser));
    },

    buildAdminEndpoint(userId) {
      return `/senci/admin-hub/users/${encodeURIComponent(String(userId))}`;
    },

    buildAdminProfileEndpoint() {
      return "/senci/admin-hub/profile";
    },

    async loadProfile() {
      this.profileLoading = true;

      const storedUser = readStoredUser();
      const userId = resolveUserId(storedUser);
      const shouldUseAdminHub = isAdminHubIdentity(storedUser);

      const endpointCandidates = shouldUseAdminHub
        ? [
            this.buildAdminProfileEndpoint(),
            userId ? this.buildAdminEndpoint(userId) : "",
            "/management/users/profile",
            "/management/profile",
          ]
        : [
            userId ? this.buildAdminEndpoint(userId) : "",
            "/management/users/profile",
            "/management/profile",
          ];

      const validEndpoints = endpointCandidates.filter(Boolean);

      try {
        for (const endpoint of validEndpoints) {
          try {
            const response = await axios.get(buildApiUrl(endpoint), {
              headers: getRequestHeaders(),
            });

            const payload = extractDataObject(response?.data);
            if (payload) {
              const payloadId = String(payload?.id || "").trim();
              const payloadEmail = String(payload?.email || "").trim().toLowerCase();
              const identityId = String(userId || "").trim();
              const identityEmail = String(storedUser?.email || "").trim().toLowerCase();
              const hasIdentityHint = Boolean(payloadId || payloadEmail);
              const isMatchById = Boolean(identityId && payloadId && identityId === payloadId);
              const isMatchByEmail = Boolean(identityEmail && payloadEmail && identityEmail === payloadEmail);
              const shouldSkipMismatchedPayload =
                hasIdentityHint &&
                !(isMatchById || isMatchByEmail) &&
                endpoint !== "/senci/customer/profile";

              if (shouldSkipMismatchedPayload) {
                continue;
              }

              const mergedProfile = {
                ...storedUser,
                ...payload,
              };

              this.profileForm = {
                ...this.profileForm,
                ...this.mapProfileForm(mergedProfile),
              };
              this.profileAvatar = this.mapProfileAvatar(mergedProfile);
              this.updateProfileIdentity(mergedProfile);
              this.date = this.profileForm.joiningDate || null;
              this.persistLocalUser(mergedProfile);
              return;
            }
          } catch {
            // Try next endpoint candidate.
          }
        }

        this.profileForm = {
          ...this.profileForm,
          ...this.mapProfileForm(storedUser),
        };
        this.profileAvatar = this.mapProfileAvatar(storedUser);
        this.updateProfileIdentity(storedUser);
        this.date = this.profileForm.joiningDate || null;
      } finally {
        this.profileLoading = false;
      }
    },

    async changepass() {
      if (this.passwordLoading) {
        return;
      }

      const oldPassword = String(this.passwordForm.oldPassword || "").trim();
      const newPassword = String(this.passwordForm.newPassword || "").trim();
      const confirmPassword = String(this.passwordForm.confirmPassword || "").trim();

      if (!oldPassword || !newPassword || !confirmPassword) {
        toast.error("Vui lòng nhập đầy đủ mật khẩu cũ, mật khẩu mới và xác nhận mật khẩu.");
        return;
      }

      if (newPassword.length < 6) {
        toast.error("Mật khẩu mới phải có tối thiểu 6 ký tự.");
        return;
      }

      if (newPassword !== confirmPassword) {
        toast.error("Xác nhận mật khẩu không khớp.");
        return;
      }

      const storedUser = readStoredUser();
      const shouldUseAdminHub = isAdminHubIdentity(storedUser);
      if (!shouldUseAdminHub) {
        toast.error("Chỉ tài khoản SenciAdmin hoặc Super Admin mới được phép thao tác.");
        return;
      }

      this.passwordLoading = true;

      try {
        await axios.put(
          buildApiUrl("/senci/admin-hub/profile/password"),
          {
            old_password: oldPassword,
            password: newPassword,
            password_confirmation: confirmPassword,
          },
          {
            headers: getRequestHeaders(),
          }
        );

        this.passwordForm = {
          oldPassword: "",
          newPassword: "",
          confirmPassword: "",
        };

        toast.success("Đổi mật khẩu thành công.");
      } catch (error) {
        const message =
          error?.response?.data?.message ||
          error?.response?.data?.error ||
          error?.message ||
          "Không thể đổi mật khẩu.";
        toast.error(message);
      } finally {
        this.passwordLoading = false;
      }
    },

    resolveLoginDeviceIcon(deviceName) {
      const normalized = String(deviceName || "").toLowerCase();

      if (normalized.includes("iphone") || normalized.includes("android")) {
        return "ri-smartphone-line";
      }

      if (normalized.includes("ipad") || normalized.includes("tablet")) {
        return "ri-tablet-line";
      }

      if (normalized.includes("mac")) {
        return "ri-macbook-line";
      }

      return "ri-computer-line";
    },

    formatLoginTime(value) {
      if (!value) {
        return "Chưa có thời gian sử dụng";
      }

      const dateObject = new Date(value);
      if (Number.isNaN(dateObject.getTime())) {
        return String(value);
      }

      return new Intl.DateTimeFormat("vi-VN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(dateObject);
    },

    async loadLoginHistory() {
      const storedUser = readStoredUser();
      const shouldUseAdminHub = isAdminHubIdentity(storedUser);

      if (!shouldUseAdminHub) {
        this.loginHistory = [];
        return;
      }

      this.loginHistoryLoading = true;

      try {
        const response = await axios.get(buildApiUrl("/senci/admin-hub/profile/login-logs"), {
          headers: getRequestHeaders(),
          params: {
            limit: LOGIN_HISTORY_LIMIT,
          },
        });

        const selectedPayload = extractDataObject(response?.data) || {};
        const items = Array.isArray(selectedPayload?.items) ? selectedPayload.items : [];

        this.loginHistory = items.slice(0, LOGIN_HISTORY_LIMIT).map((item, index) => ({
          id: item?.id || `login-log-${index + 1}`,
          device: normalizeLoginDeviceName(item?.device),
          createdAt: String(item?.created_at || ""),
          lastUsedAt: String(item?.last_used_at || ""),
          isCurrent: Boolean(item?.is_current),
        }));

        const fallbackLastLogin = selectedPayload?.last_login || selectedPayload?.last_login_at || "";

        if (!this.loginHistory.length && fallbackLastLogin) {
          this.loginHistory = [{
            id: "last-login",
            device: "Lần đăng nhập gần nhất",
            createdAt: String(fallbackLastLogin),
            lastUsedAt: String(fallbackLastLogin),
            isCurrent: true,
          }];
        }
      } catch {
        this.loginHistory = [];
      } finally {
        this.loginHistoryLoading = false;
      }
    },

    async onAvatarSelected(event) {
      const selectedFile = event?.target?.files?.[0];

      if (!selectedFile) {
        return;
      }

      const isImage = String(selectedFile.type || "").startsWith("image/");
      if (!isImage) {
        toast.error("Vui lòng chọn file ảnh hợp lệ.");
        event.target.value = "";
        return;
      }

      const storedUser = readStoredUser();
      const authSource = String(storedUser?._authSource || "").toLowerCase();
      const shouldUseAdminHub = isAdminHubIdentity(storedUser);
      if (!shouldUseAdminHub) {
        toast.error("Chỉ tài khoản SenciAdmin hoặc Super Admin mới được phép thao tác.");
        event.target.value = "";
        return;
      }

      this.avatarUploading = true;

      try {
        const headers = {
          ...getRequestHeaders(),
        };
        delete headers["Content-Type"];

        const formData = new FormData();
        formData.append("avatar_file", selectedFile);

        const response = await axios.post(buildApiUrl("/senci/admin-hub/profile/avatar-upload"), formData, { headers });
        const payload = extractDataObject(response?.data) || {};

        const nextAvatar =
          this.mapProfileAvatar(payload) ||
          this.mapProfileAvatar(payload?.profile || {}) ||
          this.mapProfileAvatar(readStoredUser());

        if (nextAvatar) {
          this.profileAvatar = nextAvatar;
        }

        const nextUser = {
          ...storedUser,
          ...payload,
          ...(payload?.profile || {}),
          avatar_url: nextAvatar || storedUser?.avatar_url || "",
          avatarUrl: nextAvatar || storedUser?.avatarUrl || "",
          _authSource: authSource || storedUser?._authSource || "",
        };

        this.persistLocalUser(nextUser);

        toast.success("Cập nhật ảnh đại diện thành công.");
        await this.loadProfile();
      } catch (error) {
        const message =
          error?.response?.data?.message ||
          error?.response?.data?.error ||
          error?.message ||
          "Không thể tải ảnh đại diện lên.";
        toast.error(message);
      } finally {
        this.avatarUploading = false;
        if (event?.target) {
          event.target.value = "";
        }
      }
    },

    async updatedata() {
      const firstName = this.profileForm.firstName.trim();
      const lastName = this.profileForm.lastName.trim();
      const phoneNumber = this.profileForm.phoneNumber.trim() || null;
      const email = this.profileForm.email.trim();
      const city = this.profileForm.city.trim() || null;
      const address = this.profileForm.description.trim() || null;
      const country = this.profileForm.country.trim() || null;
      const zipCode = this.profileForm.zipCode.trim() || null;
      const designation = this.profileForm.designation.trim() || null;

      if (!firstName || !lastName) {
        toast.error("Vui lòng nhập đầy đủ họ và tên.");
        return;
      }

      try {
        const storedUser = readStoredUser();
        const shouldUseAdminHub = isAdminHubIdentity(storedUser);
        if (!shouldUseAdminHub) {
          toast.error("Chỉ tài khoản SenciAdmin hoặc Super Admin mới được phép thao tác.");
          return;
        }

        const adminPayload = {
          first_name: firstName,
          last_name: lastName,
          phone: phoneNumber,
          email,
          designation,
          city,
          country,
          zip_code: zipCode,
        };

        const response = await axios.put(buildApiUrl(this.buildAdminProfileEndpoint()), adminPayload, {
          headers: getRequestHeaders(),
        });

        const apiPayload = extractDataObject(response?.data) || {};

        const flattenedPayload = {
          ...apiPayload,
          ...(apiPayload?.profile || {}),
        };

        const mappedAvatar =
          this.mapProfileAvatar(flattenedPayload) ||
          this.profileAvatar ||
          this.mapProfileAvatar(storedUser);

        const nextUser = {
          ...storedUser,
          ...flattenedPayload,
            firstName,
            first_name: firstName,
            lastName,
            last_name: lastName,
            phoneNumber,
            phone_number: phoneNumber || "",
            phone: phoneNumber || "",
            email,
            city,
            address,
            country,
            zipCode,
          zip_code: zipCode || "",
          designation: designation || storedUser?.designation || flattenedPayload?.designation || "",
          avatar_url: mappedAvatar || storedUser?.avatar_url || "",
          avatarUrl: mappedAvatar || storedUser?.avatarUrl || "",
        };

        this.profileAvatar = mappedAvatar || this.profileAvatar;
        this.persistLocalUser(nextUser);
        this.updateProfileIdentity(nextUser);

        toast.success("Cập nhật hồ sơ thành công.");
        await this.loadProfile();
        await this.loadLoginHistory();
      } catch (error) {
        const message =
          error?.response?.data?.message ||
          error?.response?.data?.error ||
          error?.message ||
          "Không thể cập nhật hồ sơ.";
        toast.error(message);
      }
    },
  },
};
</script>

<template>
  <Layout>
    <div class="position-relative mx-n4 mt-n4">
      <div class="profile-wid-bg profile-setting-img">
        <img src="@senci/ui-admin-main/assets/images/profile-bg.jpg" class="profile-wid-img" alt="" />
        <!-- <div class="overlay-content">
          <div class="text-end p-3">
            <div class="p-0 ms-auto rounded-circle profile-photo-edit">
              <input id="profile-foreground-img-file-input" type="file" class="profile-foreground-img-file-input" />
              <label for="profile-foreground-img-file-input" class="profile-photo-edit btn btn-light">
                <i class="ri-image-edit-line align-bottom me-1"></i> Đổi ảnh bìa
              </label>
            </div>
          </div>
        </div> -->
      </div>
    </div>

    <BRow>
      <BCol xxl="3">
        <BCard no-body class="mt-n5">
          <BCardBody class="p-4">
            <div class="text-center">
              <div class="
                  profile-user
                  position-relative
                  d-inline-block
                  mx-auto
                  mb-4
                ">
                <img src="@senci/ui-admin-main/assets/images/users/avatar-1.jpg" class="
                    rounded-circle
                    avatar-xl
                    img-thumbnail
                    user-profile-image
                  " :src="profileAvatarUrl" alt="user-profile-image" />
                <div class="avatar-xs p-0 rounded-circle profile-photo-edit">
                  <input
                    id="profile-img-file-input"
                    type="file"
                    class="profile-img-file-input"
                    accept="image/*"
                    :disabled="avatarUploading"
                    @change="onAvatarSelected"
                  />
                  <label for="profile-img-file-input" class="profile-photo-edit avatar-xs">
                    <span class="avatar-title rounded-circle bg-light text-body">
                      <i v-if="avatarUploading" class="ri-loader-4-line"></i>
                      <i v-else class="ri-camera-fill"></i>
                    </span>
                  </label>
                </div>
              </div>
              <h5 class="fs-17 mb-1">{{ profileDisplayName }}</h5>
              <p class="text-muted mb-0">{{ profileForm.designation || "Quản trị viên" }}</p>
            </div>
          </BCardBody>
        </BCard>
        <BCard no-body>
          <BCardBody>
            <div class="d-flex align-items-center mb-5">
              <div class="flex-grow-1">
                <h5 class="card-title mb-0">Hoàn thiện hồ sơ</h5>
              </div>
              <div class="flex-shrink-0">
                <BLink href="javascript:void(0);" class="badge bg-light text-primary fs-12"><i
                    class="ri-edit-box-line align-bottom me-1"></i> Chỉnh sửa</BLink>
              </div>
            </div>

            <BProgress class="animated-progress custom-progress progress-label">
              <BProgressBar :value="30" variant="danger">
                <div class="label">30%</div>
              </BProgressBar>
            </BProgress>
          </BCardBody>
        </BCard>
      </BCol>
      <BCol xxl="9">
        <BCard no-body class="mt-xxl-n5">
          <BCardBody class="p-4 pt-2">
            <BTabs nav-class="nav-tabs-custom rounded border-bottom-0">
              <BTab class="nav-item" title="Thông tin cá nhân" active>
                <form action="javascript:void(0);">
                  <BRow class="pt-4">
                    <BCol lg="6">
                      <div class="mb-3">
                        <label for="firstnameInput" class="form-label">Tên</label>
                        <input v-model="profileForm.firstName" type="text" class="form-control" id="firstnameInput"
                          placeholder="Nhập tên" />
                      </div>
                    </BCol>
                    <BCol lg="6">
                      <div class="mb-3">
                        <label for="lastnameInput" class="form-label">Họ</label>
                        <input v-model="profileForm.lastName" type="text" class="form-control" id="lastnameInput"
                          placeholder="Nhập họ" />
                      </div>
                    </BCol>
                    <BCol lg="6">
                      <div class="mb-3">
                        <label for="phonenumberInput" class="form-label">Số điện thoại</label>
                        <input v-model="profileForm.phoneNumber" type="text" class="form-control" id="phonenumberInput"
                          placeholder="Nhập số điện thoại" />
                      </div>
                    </BCol>
                    <BCol lg="6">
                      <div class="mb-3">
                        <label for="emailInput" class="form-label">Email</label>
                        <input v-model="profileForm.email" type="email" class="form-control" id="emailInput"
                          placeholder="Nhập email" readonly />
                      </div>
                    </BCol>
                    <BCol lg="12">
                      <div class="mb-3">
                        <label for="JoiningdatInput" class="form-label">Ngày tham gia</label>

                        <flat-pickr v-model="date" id="dateinput" class="form-control" :disabled="true"></flat-pickr>

                      </div>
                    </BCol>
                    <BCol lg="6">
                      <div class="mb-3">
                        <label for="designationInput" class="form-label">Chức danh</label>
                        <input v-model="profileForm.designation" type="text" class="form-control" id="designationInput"
                          placeholder="Nhập chức danh" />
                      </div>
                    </BCol>
                    <BCol lg="4">
                      <div class="mb-3">
                        <label for="cityInput" class="form-label">Thành phố</label>
                        <input v-model="profileForm.city" type="text" class="form-control" id="cityInput"
                          placeholder="Nhập thành phố" />
                      </div>
                    </BCol>
                    <BCol lg="4">
                      <div class="mb-3">
                        <label for="countryInput" class="form-label">Quốc gia</label>
                        <input v-model="profileForm.country" type="text" class="form-control" id="countryInput"
                          placeholder="Nhập quốc gia" />
                      </div>
                    </BCol>
                    <BCol lg="4">
                      <div class="mb-3">
                        <label for="zipcodeInput" class="form-label">Mã bưu chính</label>
                        <input v-model="profileForm.zipCode" type="text" class="form-control" minlength="5"
                          maxlength="10" id="zipcodeInput" placeholder="Nhập mã bưu chính" />
                      </div>
                    </BCol>
                    <BCol lg="12">
                      <div class="hstack gap-2 justify-content-end">
                        <BButton type="submit" variant="primary" :disabled="profileLoading" @click="updatedata">
                          Cập nhật
                        </BButton>
                        <BButton type="button" variant="soft-success" :disabled="profileLoading" @click="loadProfile">
                          Hủy
                        </BButton>
                      </div>
                    </BCol>
                  </BRow>
                </form>
              </BTab>
              <BTab title="Đổi mật khẩu">
                <form action="javascript:void(0);">
                  <BRow class="g-2 pt-4">
                    <BCol lg="4">
                      <div>
                        <label for="oldpasswordInput" class="form-label">Mật khẩu cũ*</label>
                        <input
                          v-model="passwordForm.oldPassword"
                          type="password"
                          class="form-control"
                          id="oldpasswordInput"
                          placeholder="Nhập mật khẩu hiện tại" />
                      </div>
                    </BCol>
                    <BCol lg="4">
                      <div>
                        <label for="newpasswordInput" class="form-label">Mật khẩu mới*</label>
                        <input
                          v-model="passwordForm.newPassword"
                          type="password"
                          class="form-control"
                          id="newpasswordInput"
                          placeholder="Nhập mật khẩu mới" />
                      </div>
                    </BCol>
                    <BCol lg="4">
                      <div>
                        <label for="confirmpasswordInput" class="form-label">Xác nhận mật khẩu*</label>
                        <input
                          v-model="passwordForm.confirmPassword"
                          type="password"
                          class="form-control"
                          id="confirmpasswordInput"
                          placeholder="Xác nhận mật khẩu" />
                      </div>
                    </BCol>
                    <BCol lg="12">
                      <div class="text-end">
                        <BButton type="submit" variant="success" :disabled="passwordLoading" @click="changepass">
                          <BSpinner v-if="passwordLoading" small class="me-2" />
                          Đổi mật khẩu
                        </BButton>
                      </div>
                    </BCol>
                  </BRow>
                </form>
                <div class="mt-4 mb-3 border-bottom pb-2">
                  <h5 class="card-title">Lịch sử đăng nhập</h5>
                </div>
                <div v-if="loginHistoryLoading" class="text-center py-3 text-muted">
                  <BSpinner small class="me-2" />
                  Đang tải lịch sử đăng nhập...
                </div>
                <div v-else-if="!loginHistory.length" class="text-muted py-2">
                  Chưa có dữ liệu lịch sử đăng nhập.
                </div>
                <div
                  v-for="log in loginHistory"
                  :key="log.id"
                  class="d-flex align-items-center mb-3"
                >
                  <div class="flex-shrink-0 avatar-sm">
                    <div class="avatar-title bg-light text-primary rounded-3 fs-18">
                      <i :class="resolveLoginDeviceIcon(log.device)"></i>
                    </div>
                  </div>
                  <div class="flex-grow-1 ms-3">
                    <h6 class="mb-1">{{ log.device }}</h6>
                    <p class="text-muted mb-0">
                      {{ formatLoginTime(log.lastUsedAt || log.createdAt) }}
                    </p>
                  </div>
                  <div>
                    <span v-if="log.isCurrent" class="badge bg-success-subtle text-success">Phiên hiện tại</span>
                    <span v-else class="badge bg-light text-muted">Phiên cũ</span>
                  </div>
                </div>
              </BTab>
            </BTabs>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>
  </Layout>
</template>
