<script>
import router from "@/router";
import simplebar from "simplebar-vue";

import {
  layoutComputed
} from "../state/helpers";
import Menu from "../components/menu.vue";
import NavBar from "../components/nav-bar.vue";
import RightBar from "../components/right-bar.vue";
import Footer from "../components/footer.vue";

export default {
  components: {
    NavBar,
    RightBar,
    Footer,
    Menu,
    simplebar
  },
  data() {
    return {
      isMenuCondensed: false,
      rmenu: localStorage.getItem('rmenu') ? localStorage.getItem('rmenu') : 'twocolumn',
    };
  },

  computed: {
    ...layoutComputed,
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
      if (ul) {
        const items = Array.from(ul.querySelectorAll("a.nav-link"));
        let activeItems = items.filter((x) => x.classList.contains("active"));
        this.removeActivation(activeItems);
        let matchingMenuItem = items.find((x) => {
          return x.getAttribute("href") === pathName;
        });
        if (matchingMenuItem) {
          this.activateParentDropdown(matchingMenuItem);
        } else {
          var id = pathName.replace("/", "");
          if (id) document.body.classList.add("twocolumn-panel");
          this.activateIconSidebarActive(pathName);
        }
      }
    },

    updateMenu(e, event) {
      document.body.classList.remove("twocolumn-panel");
      const ul = document.getElementById("navbar-nav");
      if (ul) {
        const items = Array.from(ul.querySelectorAll(".show"));
        items.forEach((item) => {
          item.classList.remove("show");
        });
      }
      const icons = document.getElementById("two-column-menu");
      if (icons) {
        const activeIcons = Array.from(
          icons.querySelectorAll(".nav-icon.active")
        );
        activeIcons.forEach((item) => {
          item.classList.remove("active");
        });
      }
      const targetElement = document.getElementById(e);
      if (targetElement) {
        targetElement.classList.add("show");
      }
      if (event && event.target) {
        event.target.classList.add("active");
      }
      this.activateIconSidebarActive("#" + e);
    },

    removeActivation(items) {
      items.forEach((item) => {
        if (item.classList.contains("menu-link")) {
          if (!item.classList.contains("active")) {
            item.setAttribute("aria-expanded", false);
          }
          item.nextElementSibling.classList.remove("show");
        }
        if (item.classList.contains("nav-link")) {
          if (item.nextElementSibling) {
            item.nextElementSibling.classList.remove("show");
          }
          item.setAttribute("aria-expanded", false);
        }
        item.classList.remove("active");
      });
    },

    activateIconSidebarActive(id) {
      var menu = document.querySelector(
        "#two-column-menu .simplebar-content-wrapper a[href='" +
        id +
        "'].nav-icon"
      );
      if (menu !== null) {
        menu.classList.add("active");
      }
    },

    activateParentDropdown(item) {
      item.classList.add("active");
      let parentCollapseDiv = item.closest(".collapse.menu-dropdown");
      if (parentCollapseDiv) {
        parentCollapseDiv.classList.add("show");
        parentCollapseDiv.parentElement.children[0].classList.add("active");
        parentCollapseDiv.parentElement.children[0].setAttribute("aria-expanded", "true");
        if (parentCollapseDiv.parentElement.closest(".collapse.menu-dropdown")) {
          if (parentCollapseDiv.parentElement.closest(".collapse.menu-dropdown").previousElementSibling) {
            if (parentCollapseDiv.parentElement.closest(".collapse.menu-dropdown").previousElementSibling.parentElement.closest(".collapse.menu-dropdown")) {
              const grandparent = parentCollapseDiv.parentElement.closest(".collapse.menu-dropdown").previousElementSibling.parentElement.closest(".collapse.menu-dropdown");
              this.activateIconSidebarActive("#" + grandparent.getAttribute("id"));
              grandparent.classList.add("show");
            }
          }
          this.activateIconSidebarActive("#" + parentCollapseDiv.parentElement.closest(".collapse.menu-dropdown")
            .getAttribute("id"));

          parentCollapseDiv.parentElement.closest(".collapse").classList.add("show");
          if (parentCollapseDiv.parentElement.closest(".collapse").previousElementSibling)
            parentCollapseDiv.parentElement.closest(".collapse").previousElementSibling.classList.add("active");
          return false;
        }
        this.activateIconSidebarActive("#" + parentCollapseDiv.getAttribute("id"));
        return false;
      }
      return false;
    },

    toggleMenu() {
      document.body.classList.toggle("sidebar-enable");

      if (window.screen.width >= 992) {
        router.afterEach((routeTo, routeFrom) => {
          document.body.classList.remove("sidebar-enable");
          document.body.classList.remove("vertical-collpsed");
        });
        document.body.classList.toggle("vertical-collpsed");
      } else {
        router.afterEach((routeTo, routeFrom) => {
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
    if (this.rmenu == 'vertical' && this.layoutType == 'twocolumn') {
      document.documentElement.setAttribute("data-layout", "vertical");
    }
    document.getElementById('overlay').addEventListener('click', () => {
      document.body.classList.remove('vertical-sidebar-enable');
    });

    window.addEventListener("resize", () => {
      if (this.layoutType == 'twocolumn') {
        var windowSize = document.documentElement.clientWidth;
        if (windowSize < 767) {
          document.documentElement.setAttribute("data-layout", "vertical");
          this.rmenu = 'vertical';
          localStorage.setItem('rmenu', 'vertical');
        } else {
          document.documentElement.setAttribute("data-layout", "twocolumn");
          this.rmenu = 'twocolumn';
          localStorage.setItem('rmenu', 'twocolumn');
          setTimeout(() => {
            this.initActiveMenu();
          }, 50);
        }
      }
    });
  },
};
</script>

<template>
  <div>
    <div id="layout-wrapper">
      <NavBar />
      <div class="app-menu navbar-menu">
        <div class="navbar-brand-box">
          <router-link to="/" class="logo logo-dark">
            <span class="logo-sm">
              <img src="../assets/images/logo-sm.png" alt="" height="22" />
            </span>
            <span class="logo-lg">Admin</span>
          </router-link>

          <router-link to="/" class="logo logo-light">
            <span class="logo-sm">
              <img src="../assets/images/logo-sm.png" alt="" height="22" />
            </span>
            <span class="logo-lg">Admin</span>
          </router-link>
          <button type="button" class=" btn btn-sm p-0 fs-20 header-item float-end btn-vertical-sm-hover"
            id="vertical-hover">
            <i class="ri-record-circle-line"></i>
          </button>
        </div>

        <div id="scrollbar" v-if="rmenu == 'twocolumn'">
          <BContainer fluid>
            <div id="two-column-menu">
              <simplebar class="twocolumn-iconview list-unstyled">
                <a class="logo"><img src="../assets/images/logo-sm.png" alt="Logo" height="22" /></a>
                
                <!-- Dashboard -->
                <li>
                  <a href="#sidebarDashboard" class="nav-icon" role="button"
                    @click.prevent="updateMenu('sidebarDashboard', $event)">
                    <i class="ri-dashboard-2-line"></i>
                  </a>
                </li>

                <!-- Ecommerce -->
                <li>
                  <a href="#sidebarEcommerce" class="nav-icon" role="button"
                    @click.prevent="updateMenu('sidebarEcommerce', $event)">
                    <i class="ri-shopping-cart-line"></i>
                  </a>
                </li>

                <!-- Content -->
                <li>
                  <a href="#sidebarContent" class="nav-icon" role="button"
                    @click.prevent="updateMenu('sidebarContent', $event)">
                    <i class="ri-file-text-line"></i>
                  </a>
                </li>

                <!-- Users -->
                <li>
                  <a href="#sidebarUsers" class="nav-icon" role="button"
                    @click.prevent="updateMenu('sidebarUsers', $event)">
                    <i class="ri-user-line"></i>
                  </a>
                </li>

                <!-- Settings -->
                <li>
                  <a href="#sidebarSettings" class="nav-icon" role="button"
                    @click.prevent="updateMenu('sidebarSettings', $event)">
                    <i class="ri-settings-3-line"></i>
                  </a>
                </li>

              </simplebar>
            </div>
            <template v-if="layoutType === 'twocolumn'">
              <simplebar class="navbar-nav" id="navbar-nav">
                
                <!-- Dashboard -->
                <li class="nav-item">
                  <div class="collapse menu-dropdown" id="sidebarDashboard">
                    <ul class="nav nav-sm flex-column">
                      <li class="nav-item">
                        <router-link to="/" class="nav-link">
                          <i class="ri-home-line"></i> Dashboard
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/dashboard/analytics" class="nav-link">
                          <i class="ri-bar-chart-line"></i> Analytics
                        </router-link>
                      </li>
                    </ul>
                  </div>
                </li>

                <!-- Ecommerce -->
                <li class="nav-item">
                  <div class="collapse menu-dropdown" id="sidebarEcommerce">
                    <ul class="nav nav-sm flex-column">
                      <li class="nav-item">
                        <router-link to="/ecommerce/products" class="nav-link">
                          <i class="ri-product-hunt-line"></i> Sản phẩm
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/ecommerce/orders" class="nav-link">
                          <i class="ri-file-list-line"></i> Đơn hàng
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/ecommerce/customers" class="nav-link">
                          <i class="ri-user-3-line"></i> Khách hàng
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/ecommerce/add-product" class="nav-link">
                          <i class="ri-add-line"></i> Thêm sản phẩm
                        </router-link>
                      </li>
                    </ul>
                  </div>
                </li>

                <!-- Content -->
                <li class="nav-item">
                  <div class="collapse menu-dropdown" id="sidebarContent">
                    <ul class="nav nav-sm flex-column">
                      <li class="nav-item">
                        <router-link to="/blogs/list-view" class="nav-link">
                          <i class="ri-article-line"></i> Bài viết
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/pages/faqs" class="nav-link">
                          <i class="ri-question-line"></i> FAQs
                        </router-link>
                      </li>
                    </ul>
                  </div>
                </li>

                <!-- Users -->
                <li class="nav-item">
                  <div class="collapse menu-dropdown" id="sidebarUsers">
                    <ul class="nav nav-sm flex-column">
                      <li class="nav-item">
                        <router-link to="/pages/team" class="nav-link">
                          <i class="ri-team-line"></i> Quản lý Users
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/profile" class="nav-link">
                          <i class="ri-user-settings-line"></i> Profile
                        </router-link>
                      </li>
                    </ul>
                  </div>
                </li>

                <!-- Settings -->
                <li class="nav-item">
                  <div class="collapse menu-dropdown" id="sidebarSettings">
                    <ul class="nav nav-sm flex-column">
                      <li class="nav-item">
                        <router-link to="/pages/settings/home" class="nav-link">
                          <i class="ri-home-gear-line"></i> Cài đặt Home
                        </router-link>
                      </li>
                      <li class="nav-item">
                        <router-link to="/pages/profile-setting" class="nav-link">
                          <i class="ri-settings-4-line"></i> Cài đặt chung
                        </router-link>
                      </li>
                    </ul>
                  </div>
                </li>

              </simplebar>
            </template>
          </BContainer>
        </div>
        <Menu v-if="rmenu == 'vertical'" />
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
