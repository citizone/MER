<script>
import axios from "axios";
import simplebar from "simplebar-vue";

import { layoutMethods } from "../state/helpers";
import defaultAvatar from "../assets/images/users/avatar-1.jpg";

import { ADMIN_NAV_SECTIONS, buildAdminSearchIndex } from "@/constants/admin-navigation.js";
import { getAdminDataModule } from "@/constants/admin-data.modules.js";
import {
  buildApiUrl,
  formatDateTimeValue,
  getRequestHeaders,
  getValueByPath,
  normalizeListPayload,
} from "@/composables/useAdminDataApi.js";

function normalizeText(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem("user") || localStorage.getItem("userdata");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function toTimestamp(value) {
  const date = new Date(value);
  const timestamp = date.getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function makeSearchScore(item, keyword) {
  const normalizedKeyword = normalizeText(keyword);
  const label = normalizeText(item.label);
  const routePath = normalizeText(item.to);
  const section = normalizeText(item.sectionTitle);
  const description = normalizeText(item.description);
  const keywords = (item.keywords || []).map((entry) => normalizeText(entry)).join(" ");

  const corpus = `${label} ${routePath} ${section} ${description} ${keywords}`;

  if (label.startsWith(normalizedKeyword)) {
    return 120;
  }

  if (label.includes(normalizedKeyword)) {
    return 100;
  }

  if (routePath.includes(normalizedKeyword)) {
    return 90;
  }

  if (section.includes(normalizedKeyword)) {
    return 80;
  }

  if (keywords.includes(normalizedKeyword)) {
    return 70;
  }

  if (corpus.includes(normalizedKeyword)) {
    return 60;
  }

  return 0;
}

export default {
  components: {
    simplebar,
  },

  data() {
    return {
      searchQuery: "",
      showSearchDropdown: false,
      searchIndex: buildAdminSearchIndex(ADMIN_NAV_SECTIONS),
      recentSearches: [],
      autoSearchEnabled: true,
      notificationLimit: 5,

      notifications: [],
      notificationsLoading: false,

      currentUser: readStoredUser(),
      bodyClickHandler: null,
      scrollHandler: null,
      notificationTimer: null,
    };
  },

  computed: {
    filteredSearchResults() {
      const keyword = this.searchQuery.trim();

      if (!keyword) {
        return this.searchIndex.slice(0, 8);
      }

      return this.searchIndex
        .map((item) => ({
          ...item,
          score: makeSearchScore(item, keyword),
        }))
        .filter((item) => item.score > 0)
        .sort((left, right) => {
          if (right.score !== left.score) {
            return right.score - left.score;
          }

          return left.label.localeCompare(right.label, "vi", { sensitivity: "base" });
        })
        .slice(0, 12);
    },

    notificationTotal() {
      return this.notifications.length;
    },

    notificationTabs() {
      const orders = this.notifications.filter((item) => item.type === "orders");
      const products = this.notifications.filter((item) => item.type === "products");
      const customers = this.notifications.filter((item) => item.type === "customers");

      return [
        {
          key: "all",
          title: `Tất cả (${this.notifications.length})`,
          items: this.notifications,
        },
        {
          key: "orders",
          title: `Đơn hàng (${orders.length})`,
          items: orders,
        },
        {
          key: "products",
          title: `Sản phẩm (${products.length})`,
          items: products,
        },
        {
          key: "customers",
          title: `Khách hàng (${customers.length})`,
          items: customers,
        },
      ];
    },

    userName() {
      const user = this.currentUser || {};
      const fullName = [user.first_name || user.firstName || "", user.last_name || user.lastName || ""]
        .join(" ")
        .trim();

      return (
        user.name ||
        fullName ||
        user.username ||
        user.email ||
        "Admin User"
      );
    },

    userRole() {
      const user = this.currentUser || {};
      const role = user.role || user.user_role || user.roles?.[0]?.name || "Admin";
      return String(role).replace(/_/g, " ");
    },

    userAvatar() {
      const user = this.currentUser || {};
      return user.avatar || user.avatar_url || user.profile_image || defaultAvatar;
    },

    displayBalance() {
      const user = this.currentUser || {};
      const rawBalance = Number(user.balance || user.wallet_balance || 0);

      if (!Number.isFinite(rawBalance) || rawBalance <= 0) {
        return "0 ₫";
      }

      return new Intl.NumberFormat("vi-VN").format(rawBalance) + " ₫";
    },
  },

  methods: {
    ...layoutMethods,

    refreshCurrentUser() {
      this.currentUser = readStoredUser();
    },

    loadAdminPreferences() {
      try {
        const preferences = JSON.parse(localStorage.getItem("admin-main-global-settings") || "null");
        if (!preferences || typeof preferences !== "object") {
          return;
        }

        this.autoSearchEnabled = preferences.autoSearch !== false;
        const normalizedLimit = Number(preferences.notificationLimit);
        if (Number.isFinite(normalizedLimit) && normalizedLimit > 0) {
          this.notificationLimit = Math.max(1, Math.min(20, normalizedLimit));
        }
      } catch {
        this.autoSearchEnabled = true;
        this.notificationLimit = 5;
      }
    },

    onSearchInput() {
      if (this.autoSearchEnabled) {
        this.showSearchDropdown = true;
      }
    },

    clearSearch() {
      this.searchQuery = "";
      this.showSearchDropdown = false;
    },

    loadRecentSearches() {
      try {
        const stored = JSON.parse(localStorage.getItem("admin_recent_searches") || "[]");
        this.recentSearches = Array.isArray(stored) ? stored.slice(0, 8) : [];
      } catch {
        this.recentSearches = [];
      }
    },

    pushRecentSearch(keyword) {
      const normalized = String(keyword || "").trim();
      if (!normalized) {
        return;
      }

      const updated = [
        normalized,
        ...this.recentSearches.filter((item) => normalizeText(item) !== normalizeText(normalized)),
      ].slice(0, 8);

      this.recentSearches = updated;
      localStorage.setItem("admin_recent_searches", JSON.stringify(updated));
    },

    chooseRecentSearch(keyword) {
      this.searchQuery = keyword;
      this.showSearchDropdown = true;
    },

    openSearchItem(item) {
      if (!item?.to) {
        return;
      }

      this.pushRecentSearch(item.label || item.to);
      this.showSearchDropdown = false;

      if (this.$route.path !== item.to) {
        this.$router.push(item.to);
      }
    },

    handleSearchSubmit() {
      const firstItem = this.filteredSearchResults[0];

      if (firstItem) {
        this.openSearchItem(firstItem);
        return;
      }

      this.pushRecentSearch(this.searchQuery);
      this.showSearchDropdown = false;
    },

    toggleHamburgerMenu() {
      const windowSize = document.documentElement.clientWidth;
      const layoutType = document.documentElement.getAttribute("data-layout");

      document.documentElement.setAttribute("data-sidebar-visibility", "show");
      const visibilityType = document.documentElement.getAttribute("data-sidebar-visibility");

      if (windowSize > 767) {
        document.querySelector(".hamburger-icon")?.classList.toggle("open");
      }

      if (layoutType === "horizontal") {
        document.body.classList.contains("menu")
          ? document.body.classList.remove("menu")
          : document.body.classList.add("menu");
      }

      if (visibilityType === "show" && (layoutType === "vertical" || layoutType === "semibox")) {
        if (windowSize < 1025 && windowSize > 767) {
          document.body.classList.remove("vertical-sidebar-enable");
          document.documentElement.getAttribute("data-sidebar-size") === "sm"
            ? document.documentElement.setAttribute("data-sidebar-size", "")
            : document.documentElement.setAttribute("data-sidebar-size", "sm");
        } else if (windowSize > 1025) {
          document.body.classList.remove("vertical-sidebar-enable");
          document.documentElement.getAttribute("data-sidebar-size") === "lg"
            ? document.documentElement.setAttribute("data-sidebar-size", "sm")
            : document.documentElement.setAttribute("data-sidebar-size", "lg");
        } else if (windowSize <= 767) {
          document.body.classList.add("vertical-sidebar-enable");
          document.documentElement.setAttribute("data-sidebar-size", "lg");
        }
      }

      if (layoutType === "twocolumn") {
        document.body.classList.contains("twocolumn-panel")
          ? document.body.classList.remove("twocolumn-panel")
          : document.body.classList.add("twocolumn-panel");
      }
    },

    initFullScreen() {
      document.body.classList.toggle("fullscreen-enable");
      if (!document.fullscreenElement && !document.mozFullScreenElement && !document.webkitFullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen();
        } else if (document.documentElement.mozRequestFullScreen) {
          document.documentElement.mozRequestFullScreen();
        } else if (document.documentElement.webkitRequestFullscreen) {
          document.documentElement.webkitRequestFullscreen(Element.ALLOW_KEYBOARD_INPUT);
        }
      } else if (document.cancelFullScreen) {
        document.cancelFullScreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.webkitCancelFullScreen) {
        document.webkitCancelFullScreen();
      }
    },

    toggleDarkMode() {
      const currentTheme = document.documentElement.getAttribute("data-bs-theme");
      const nextTheme = currentTheme === "dark" ? "light" : "dark";

      document.documentElement.setAttribute("data-bs-theme", nextTheme);
      this.changeMode({ mode: nextTheme });
    },

    buildNotificationMessage(type, record) {
      if (type === "orders") {
        const customerName = getValueByPath(record, "customer.name|customer_name|customer.full_name|name", "Khách hàng");
        const total = getValueByPath(record, "total|grand_total|amount|final_total", "-");
        return total && total !== "-" ? `${customerName} • ${total}` : customerName;
      }

      if (type === "products") {
        const category = getValueByPath(record, "category.name|category_name|category", "Chưa phân loại");
        const status = getValueByPath(record, "status|is_active", "-");
        return status && status !== "-" ? `${category} • ${status}` : category;
      }

      if (type === "customers") {
        const email = getValueByPath(record, "email", "");
        const phone = getValueByPath(record, "phone|phone_number", "");
        return [email, phone].filter(Boolean).join(" • ") || "Khách hàng mới";
      }

      return "Có cập nhật mới";
    },

    buildNotificationTitle(type, record) {
      if (type === "orders") {
        const code = getValueByPath(record, "id|order_id|order_code|code", "");
        return code ? `Đơn hàng #${code}` : "Đơn hàng mới";
      }

      if (type === "products") {
        const productName = getValueByPath(record, "name|title|slug", "");
        return productName ? `Sản phẩm ${productName}` : "Sản phẩm mới";
      }

      if (type === "customers") {
        const customerName = getValueByPath(record, "name|full_name|first_name", "");
        return customerName ? `Khách hàng ${customerName}` : "Khách hàng mới";
      }

      return "Thông báo mới";
    },

    async fetchNotifications() {
      this.notificationsLoading = true;
      const limit = Math.max(1, Math.min(20, Number(this.notificationLimit) || 5));

      const sources = [
        {
          type: "orders",
          icon: "ri-shopping-bag-3-line",
          moduleKey: "orders",
        },
        {
          type: "products",
          icon: "ri-price-tag-3-line",
          moduleKey: "products",
        },
        {
          type: "customers",
          icon: "ri-user-3-line",
          moduleKey: "customers",
        },
      ];

      const collected = [];

      await Promise.all(
        sources.map(async (source) => {
          const moduleConfig = getAdminDataModule(source.moduleKey);

          if (!moduleConfig?.apiPath || !moduleConfig?.basePath) {
            return;
          }

          try {
            const response = await axios.get(buildApiUrl(moduleConfig.apiPath), {
              headers: getRequestHeaders(),
              params: {
                page: 1,
                limit,
                per_page: limit,
                sort_by: "created_at",
                sort_order: "desc",
              },
            });

            const normalized = normalizeListPayload(response.data);
            const records = Array.isArray(normalized.records) ? normalized.records : [];

            records.forEach((record) => {
              const createdAt = getValueByPath(record, "created_at|createdAt|created|updated_at|updatedAt", "");
              const recordId = getValueByPath(record, moduleConfig.idKey || "id", "");
              const detailRoute = recordId && moduleConfig.canView !== false
                ? `${moduleConfig.basePath}/view/${encodeURIComponent(String(recordId))}`
                : moduleConfig.basePath;

              collected.push({
                id: `${source.type}-${recordId || Math.random()}`,
                type: source.type,
                icon: source.icon,
                title: this.buildNotificationTitle(source.type, record),
                message: this.buildNotificationMessage(source.type, record),
                createdAt,
                route: detailRoute,
                timestamp: toTimestamp(createdAt),
              });
            });
          } catch {
            // Bỏ qua lỗi từng nguồn để không làm hỏng toàn bộ dropdown.
          }
        })
      );

      this.notifications = collected
        .sort((left, right) => right.timestamp - left.timestamp)
        .slice(0, limit);

      this.notificationsLoading = false;
    },

    formatNotificationTime(value) {
      const timestamp = toTimestamp(value);

      if (!timestamp) {
        return "Mới cập nhật";
      }

      const diffInSeconds = Math.floor((Date.now() - timestamp) / 1000);

      if (diffInSeconds < 60) {
        return "Vừa xong";
      }

      const diffInMinutes = Math.floor(diffInSeconds / 60);
      if (diffInMinutes < 60) {
        return `${diffInMinutes} phút trước`;
      }

      const diffInHours = Math.floor(diffInMinutes / 60);
      if (diffInHours < 24) {
        return `${diffInHours} giờ trước`;
      }

      return formatDateTimeValue(value);
    },

    notificationAvatarClass(type) {
      if (type === "orders") {
        return "bg-info-subtle text-info";
      }

      if (type === "products") {
        return "bg-success-subtle text-success";
      }

      if (type === "customers") {
        return "bg-warning-subtle text-warning";
      }

      return "bg-primary-subtle text-primary";
    },

    openNotification(item) {
      if (item?.route) {
        this.$router.push(item.route);
      }
    },
  },

  mounted() {
    this.loadAdminPreferences();
    this.loadRecentSearches();
    this.refreshCurrentUser();
    this.fetchNotifications();

    this.bodyClickHandler = (event) => {
      if (!event.target.closest(".app-search")) {
        this.showSearchDropdown = false;
      }
    };
    document.body.addEventListener("click", this.bodyClickHandler);

    this.scrollHandler = () => {
      const pageTopbar = document.getElementById("page-topbar");
      if (!pageTopbar) {
        return;
      }

      if (document.body.scrollTop >= 50 || document.documentElement.scrollTop >= 50) {
        pageTopbar.classList.add("topbar-shadow");
      } else {
        pageTopbar.classList.remove("topbar-shadow");
      }
    };
    document.addEventListener("scroll", this.scrollHandler);

    this.notificationTimer = window.setInterval(() => {
      this.fetchNotifications();
    }, 60000);
  },

  unmounted() {
    if (this.bodyClickHandler) {
      document.body.removeEventListener("click", this.bodyClickHandler);
    }

    if (this.scrollHandler) {
      document.removeEventListener("scroll", this.scrollHandler);
    }

    if (this.notificationTimer) {
      window.clearInterval(this.notificationTimer);
    }
  },
};
</script>

<template>
  <header id="page-topbar">
    <div class="layout-width">
      <div class="navbar-header">
        <div class="d-flex">
          <div class="navbar-brand-box horizontal-logo">
            <router-link to="/admin/dashboard" class="logo logo-dark">
              <span class="logo-sm">
                <img src="../assets/images/logo-sm.png" alt="" height="22" />
              </span>
              <span class="logo-lg">Admin</span>
            </router-link>

            <router-link to="/admin/dashboard" class="logo logo-light">
              <span class="logo-sm">
                <img src="../assets/images/logo-sm.png" alt="" height="22" />
              </span>
              <span class="logo-lg">Admin</span>
            </router-link>
          </div>

          <button
            type="button"
            class="btn btn-sm px-3 fs-16 header-item vertical-menu-btn topnav-hamburger"
            id="topnav-hamburger-icon"
            @click="toggleHamburgerMenu"
          >
            <span class="hamburger-icon">
              <span></span>
              <span></span>
              <span></span>
            </span>
          </button>

          <form class="app-search d-none d-md-block" @submit.prevent="handleSearchSubmit">
            <div class="position-relative">
              <input
                id="search-options"
                v-model="searchQuery"
                type="text"
                class="form-control"
                placeholder="Tìm đường dẫn, module, trang..."
                autocomplete="off"
                @focus="showSearchDropdown = true"
                @input="onSearchInput"
              />
              <span class="mdi mdi-magnify search-widget-icon"></span>
              <span
                id="search-close-options"
                class="mdi mdi-close-circle search-widget-icon search-widget-icon-close"
                :class="{ 'd-none': !searchQuery }"
                @click.stop="clearSearch"
              ></span>
            </div>

            <div id="search-dropdown" class="dropdown-menu dropdown-menu-lg" :class="{ show: showSearchDropdown }">
              <simplebar data-simplebar style="max-height: 320px">
                <div class="dropdown-header">
                  <h6 class="text-overflow text-muted mb-0 text-uppercase">Tìm kiếm gần đây</h6>
                </div>

                <div class="dropdown-item bg-transparent text-wrap">
                  <button
                    v-for="keyword in recentSearches"
                    :key="`recent-${keyword}`"
                    type="button"
                    class="btn btn-soft-secondary btn-sm rounded-pill me-1 mb-1"
                    @click="chooseRecentSearch(keyword)"
                  >
                    {{ keyword }} <i class="mdi mdi-magnify ms-1"></i>
                  </button>

                  <span v-if="!recentSearches.length" class="text-muted fs-12">
                    Chưa có tìm kiếm gần đây.
                  </span>
                </div>

                <div class="dropdown-header mt-2">
                  <h6 class="text-overflow text-muted mb-1 text-uppercase">Trang</h6>
                </div>

                <button
                  v-for="item in filteredSearchResults"
                  :key="`search-${item.id}-${item.to}`"
                  type="button"
                  class="dropdown-item notify-item text-start border-0 bg-transparent"
                  @click="openSearchItem(item)"
                >
                  <div class="d-flex align-items-start">
                    <i :class="[item.icon, 'align-middle fs-18 text-muted me-2 mt-1']"></i>
                    <div>
                      <span class="d-block fw-medium">{{ item.label }}</span>
                      <small class="text-muted">{{ item.to }}<span v-if="item.sectionTitle"> • {{ item.sectionTitle }}</span></small>
                    </div>
                  </div>
                </button>

                <div v-if="searchQuery && !filteredSearchResults.length" class="px-3 py-2 text-muted fs-13">
                  Không tìm thấy route phù hợp.
                </div>
              </simplebar>

              <div class="text-center pt-3 pb-1">
                <button type="submit" class="btn btn-primary btn-sm">
                  Mở kết quả đầu tiên <i class="ri-arrow-right-line ms-1"></i>
                </button>
              </div>
            </div>
          </form>
        </div>

        <div class="d-flex align-items-center">
          <div class="ms-1 header-item d-none d-sm-flex">
            <BButton
              type="button"
              variant="ghost-secondary"
              class="btn-icon btn-topbar rounded-circle"
              data-toggle="fullscreen"
              @click="initFullScreen"
            >
              <i class="bx bx-fullscreen fs-22"></i>
            </BButton>
          </div>

          <div class="ms-1 header-item d-none d-sm-flex">
            <BButton
              type="button"
              variant="ghost-secondary"
              class="btn-icon btn-topbar rounded-circle light-dark-mode"
              @click="toggleDarkMode"
            >
              <i class="bx bx-moon fs-22"></i>
            </BButton>
          </div>

          <BDropdown
            variant="ghost-dark"
            dropstart
            class="ms-1 dropdown"
            :offset="{ alignmentAxis: 57, crossAxis: 0, mainAxis: -42 }"
            toggle-class="btn-icon btn-topbar rounded-circle arrow-none"
            id="page-header-notifications-dropdown"
            menu-class="dropdown-menu-lg dropdown-menu-end p-0"
            auto-close="outside"
          >
            <template #button-content>
              <i class="bx bx-bell fs-22"></i>
              <span class="position-absolute topbar-badge fs-10 translate-middle badge rounded-pill bg-danger">
                {{ notificationTotal }}
              </span>
            </template>

            <div class="dropdown-head bg-primary bg-pattern rounded-top dropdown-menu-lg">
              <div class="p-3">
                <BRow class="align-items-center">
                  <BCol>
                    <h6 class="m-0 fs-16 fw-semibold text-white">Thông báo</h6>
                  </BCol>
                  <BCol cols="auto" class="dropdown-tabs">
                    <BBadge variant="light-subtle" class="bg-light-subtle text-body fs-13">
                      {{ notificationTotal }} mới
                    </BBadge>
                  </BCol>
                </BRow>
              </div>
            </div>

            <BTabs nav-class="dropdown-tabs nav-tab-custom bg-primary px-2 pt-2">
              <BTab
                v-for="tab in notificationTabs"
                :key="`tab-${tab.key}`"
                :title="tab.title"
                class="tab-pane fade py-2 ps-2"
              >
                <simplebar data-simplebar style="max-height: 300px" class="pe-2">
                  <div v-if="notificationsLoading" class="p-3 text-muted">
                    Đang tải thông báo mới...
                  </div>

                  <div v-else-if="!tab.items.length" class="p-3 text-muted">
                    Không có thông báo trong nhóm này.
                  </div>

                  <button
                    v-for="item in tab.items"
                    :key="item.id"
                    type="button"
                    class="text-reset notification-item d-block dropdown-item position-relative text-start border-0 bg-transparent"
                    @click="openNotification(item)"
                  >
                    <div class="d-flex">
                      <div class="avatar-xs me-3 flex-shrink-0">
                        <span
                          class="avatar-title rounded-circle fs-16"
                          :class="notificationAvatarClass(item.type)"
                        >
                          <i :class="item.icon"></i>
                        </span>
                      </div>

                      <div class="flex-grow-1">
                        <h6 class="mt-0 mb-1 fs-13 fw-semibold">{{ item.title }}</h6>
                        <p class="mb-1 fs-12 text-muted">{{ item.message }}</p>
                        <p class="mb-0 fs-11 fw-medium text-uppercase text-muted">
                          <span>
                            <i class="mdi mdi-clock-outline"></i>
                            {{ formatNotificationTime(item.createdAt) }}
                          </span>
                        </p>
                      </div>
                    </div>
                  </button>
                </simplebar>
              </BTab>
            </BTabs>
          </BDropdown>

          <BDropdown
            variant="link"
            class="ms-sm-3 header-item topbar-user"
            toggle-class="rounded-circle arrow-none"
            menu-class="dropdown-menu-end"
            :offset="{ alignmentAxis: -14, crossAxis: 0, mainAxis: 0 }"
          >
            <template #button-content>
              <span class="d-flex align-items-center">
                <img class="rounded-circle header-profile-user" :src="userAvatar" alt="Header Avatar" />
                <span class="text-start ms-xl-2">
                  <span class="d-none d-xl-inline-block ms-1 fw-medium user-name-text">{{ userName }}</span>
                  <span class="d-none d-xl-block ms-1 fs-12 user-name-sub-text">{{ userRole }}</span>
                </span>
              </span>
            </template>

            <h6 class="dropdown-header">Xin chào {{ userName }}!</h6>

            <router-link class="dropdown-item" to="/profile">
              <i class="mdi mdi-account-circle text-muted fs-16 align-middle me-1"></i>
              <span class="align-middle">Hồ sơ</span>
            </router-link>

            <router-link class="dropdown-item" to="/profile">
              <i class="mdi mdi-wallet text-muted fs-16 align-middle me-1"></i>
              <span class="align-middle">Số dư: <b>{{ displayBalance }}</b></span>
            </router-link>

            <router-link class="dropdown-item" to="/admin/settings">
              <i class="mdi mdi-cog-outline text-muted fs-16 align-middle me-1"></i>
              <span class="align-middle">Cài đặt</span>
            </router-link>

            <div class="dropdown-divider"></div>

            <router-link class="dropdown-item" to="/logout">
              <i class="mdi mdi-logout text-muted fs-16 align-middle me-1"></i>
              <span class="align-middle">Đăng xuất</span>
            </router-link>
          </BDropdown>
        </div>
      </div>
    </div>
  </header>
</template>
