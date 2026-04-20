<script>
import router from "@/router";
import simplebar from "simplebar-vue";

import { layoutComputed } from "../state/helpers";
import Menu from "../components/menu.vue";
import NavBar from "../components/nav-bar.vue";
import RightBar from "../components/right-bar.vue";
import Footer from "../components/footer.vue";
import { ADMIN_NAV_SECTIONS, resolveNavSectionByPath } from "@/constants/admin-navigation.js";

export default {
  components: {
    NavBar,
    RightBar,
    Footer,
    Menu,
    simplebar,
  },
  data() {
    return {
      isMenuCondensed: false,
      rmenu: localStorage.getItem("rmenu") || "vertical",
      overlayClickHandler: null,
      resizeHandler: null,
      navSections: ADMIN_NAV_SECTIONS,
    };
  },

  computed: {
    ...layoutComputed,
  },

  watch: {
    $route: {
      handler() {
        this.$nextTick(() => {
          this.initActiveMenu();
        });
      },
      immediate: true,
      deep: true,
    },
  },

  created: () => {
    document.body.removeAttribute("data-layout", "horizontal");
    document.body.removeAttribute("data-topbar", "dark");
    document.body.removeAttribute("data-layout-size", "boxed");
  },

  methods: {
    initActiveMenu() {
      const pathName = window.location.pathname;
      const ul = document.getElementById("navbar-nav");

      if (!ul) {
        return;
      }

      const items = Array.from(ul.querySelectorAll("a.nav-link"));
      const activeItems = items.filter((item) => item.classList.contains("active"));
      this.removeActivation(activeItems);

      const matchingMenuItem = items.find((item) => item.getAttribute("href") === pathName);

      if (matchingMenuItem) {
        this.activateParentDropdown(matchingMenuItem);
        return;
      }

      document.body.classList.add("twocolumn-panel");
      const fallbackSidebarId = this.resolveSidebarByPath(pathName) || this.navSections[0]?.sidebarId;

      if (fallbackSidebarId) {
        this.updateMenu(fallbackSidebarId);
      }
    },

    updateMenu(sidebarId, event) {
      const ul = document.getElementById("navbar-nav");
      if (ul) {
        Array.from(ul.querySelectorAll(".show")).forEach((item) => {
          item.classList.remove("show");
        });
      }

      const icons = document.getElementById("two-column-menu");
      if (icons) {
        Array.from(icons.querySelectorAll(".nav-icon.active")).forEach((item) => {
          item.classList.remove("active");
        });
      }

      const targetElement = document.getElementById(sidebarId);
      if (targetElement) {
        targetElement.classList.add("show");
      }

      const clickTarget = event?.currentTarget || event?.target?.closest?.("a.nav-icon") || null;
      if (clickTarget) {
        clickTarget.classList.add("active");
      }

      this.activateIconSidebarActive(`#${sidebarId}`);
      document.body.classList.add("twocolumn-panel");
    },

    resolveSidebarByPath(pathName) {
      return resolveNavSectionByPath(pathName, this.navSections);
    },

    removeActivation(items) {
      items.forEach((item) => {
        if (item.classList.contains("menu-link")) {
          if (!item.classList.contains("active")) {
            item.setAttribute("aria-expanded", false);
          }
          item.nextElementSibling?.classList.remove("show");
        }

        if (item.classList.contains("nav-link")) {
          item.nextElementSibling?.classList.remove("show");
          item.setAttribute("aria-expanded", false);
        }

        item.classList.remove("active");
      });
    },

    activateIconSidebarActive(id) {
      const menu = document.querySelector(
        `#two-column-menu .simplebar-content-wrapper a[href='${id}'].nav-icon`
      );
      if (menu !== null) {
        menu.classList.add("active");
      }
    },

    activateParentDropdown(item) {
      item.classList.add("active");
      const parentCollapseDiv = item.closest(".collapse.menu-dropdown");

      if (!parentCollapseDiv) {
        return false;
      }

      parentCollapseDiv.classList.add("show");
      this.activateIconSidebarActive(`#${parentCollapseDiv.getAttribute("id")}`);
      document.body.classList.add("twocolumn-panel");
      return false;
    },

    toggleMenu() {
      document.body.classList.toggle("sidebar-enable");

      if (window.screen.width >= 992) {
        router.afterEach(() => {
          document.body.classList.remove("sidebar-enable");
          document.body.classList.remove("vertical-collpsed");
        });
        document.body.classList.toggle("vertical-collpsed");
      } else {
        router.afterEach(() => {
          document.body.classList.remove("sidebar-enable");
        });
        document.body.classList.remove("vertical-collpsed");
      }

      this.isMenuCondensed = !this.isMenuCondensed;
    },

    toggleRightSidebar() {
      document.body.classList.toggle("right-bar-enabled");
    },

    hideRightSidebar() {
      document.body.classList.remove("right-bar-enabled");
    },
  },

  mounted() {
    this.initActiveMenu();

    if (this.rmenu === "vertical" && this.layoutType === "twocolumn") {
      document.documentElement.setAttribute("data-layout", "vertical");
    }

    const overlay = document.getElementById("overlay");
    if (overlay) {
      this.overlayClickHandler = () => {
        document.body.classList.remove("vertical-sidebar-enable");
      };
      overlay.addEventListener("click", this.overlayClickHandler);
    }

    this.resizeHandler = () => {
      if (this.layoutType === "twocolumn") {
        const windowSize = document.documentElement.clientWidth;
        if (windowSize < 767) {
          document.documentElement.setAttribute("data-layout", "vertical");
          this.rmenu = "vertical";
          localStorage.setItem("rmenu", "vertical");
        } else {
          document.documentElement.setAttribute("data-layout", "vertical");
          this.rmenu = "vertical";
          localStorage.setItem("rmenu", "vertical");
          setTimeout(() => {
            this.initActiveMenu();
          }, 50);
        }
      }
    };

    window.addEventListener("resize", this.resizeHandler);
  },

  unmounted() {
    if (this.resizeHandler) {
      window.removeEventListener("resize", this.resizeHandler);
    }

    const overlay = document.getElementById("overlay");
    if (overlay && this.overlayClickHandler) {
      overlay.removeEventListener("click", this.overlayClickHandler);
    }
  },
};
</script>

<template>
  <div>
    <div id="layout-wrapper">
      <NavBar />

      <div class="app-menu navbar-menu">
        <div class="navbar-brand-box">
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

          <button
            type="button"
            class="btn btn-sm p-0 fs-20 header-item float-end btn-vertical-sm-hover"
            id="vertical-hover"
          >
            <i class="ri-record-circle-line"></i>
          </button>
        </div>

        <div id="scrollbar" v-if="rmenu === 'twocolumn'">
          <BContainer fluid>
            <div id="two-column-menu">
              <simplebar class="twocolumn-iconview list-unstyled">
                <a class="logo">
                  <img src="../assets/images/logo-sm.png" alt="Logo" height="22" />
                </a>

                <li v-for="section in navSections" :key="`icon-${section.sidebarId}`">
                  <a
                    :href="`#${section.sidebarId}`"
                    class="nav-icon"
                    role="button"
                    @click.prevent="updateMenu(section.sidebarId, $event)"
                  >
                    <i :class="section.icon"></i>
                  </a>
                </li>
              </simplebar>
            </div>

            <template v-if="layoutType === 'twocolumn'">
              <simplebar class="navbar-nav" id="navbar-nav">
                <li v-for="section in navSections" :key="section.sidebarId" class="nav-item">
                  <div class="collapse menu-dropdown" :id="section.sidebarId">
                    <ul class="nav nav-sm flex-column">
                      <li class="menu-title mt-2 mb-1">
                        <span>{{ section.title }}</span>
                      </li>

                      <li v-for="item in section.items" :key="item.id || item.to" class="nav-item">
                        <router-link :to="item.to" class="nav-link">
                          <i :class="[item.icon, 'me-2']"></i>
                          {{ item.label }}
                        </router-link>
                      </li>
                    </ul>
                  </div>
                </li>
              </simplebar>
            </template>
          </BContainer>
        </div>

        <Menu v-if="rmenu === 'vertical'" />
        <div class="sidebar-background"></div>
      </div>

      <div class="vertical-overlay" id="overlay"></div>

      <div class="main-content">
        <div class="page-content">
          <BContainer fluid>
            <slot />
          </BContainer>
        </div>
        <Footer />
      </div>
    </div>

    <RightBar />
  </div>
</template>
