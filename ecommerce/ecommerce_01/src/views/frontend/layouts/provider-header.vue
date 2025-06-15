<script>
import {onBeforeUnmount, onMounted, ref, watch} from "vue";

export default {
  setup() {
    // Dark mode state
    const isDarkMode = ref(false);

    const toggleDarkMode = () => {
      if (isDarkMode.value) {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("dark", null);
      } else {
        document.documentElement.classList.add("dark");
        localStorage.setItem("dark", "enabled");
      }
      isDarkMode.value = !isDarkMode.value;
    };

    const initializeDarkMode = () => {
      const darkMode = localStorage.getItem("dark");
      isDarkMode.value = darkMode === "enabled";
    };

    // Toggling sidebar and slide-nav
    const toggleSlideNav = () => {
      document.body.classList.toggle("slide-nav");
    };

    const toggleSidebar = () => {
      const body = document.body;
      body.classList.toggle("mini-sidebar");
    };

    // Handle mouseover logic
    const handleMouseover = (e) => {
      e.stopPropagation();
      const body = document.body;
      const toggleBtn = document.getElementById("toggle_btn");

      if (
        body.classList.contains("mini-sidebar") &&
        toggleBtn &&
        isElementVisible(toggleBtn)
      ) {
        const target = e.target.closest(".sidebar, .header-left");

        if (target) {
          body.classList.add("expand-menu");
          slideDownSubmenu();
        } else {
          body.classList.remove("expand-menu");
          slideUpSubmenu();
        }

        e.preventDefault();
      }
    };

    // Initialize mouseover listener
    const initMouseoverListener = () => {
      document.addEventListener("mouseover", handleMouseover);
    };

    // Remove mouseover listener before component unmounts
    onBeforeUnmount(() => {
      document.removeEventListener("mouseover", handleMouseover);
    });

    // On component mount
    onMounted(() => {
      initializeDarkMode();
      initMouseoverListener();
    });

    // Watch dark mode changes
    watch(isDarkMode, (newVal) => {
      if (newVal) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    });

    // Helper function to check element visibility
    const isElementVisible = (el) => {
      return el && el.offsetWidth > 0 && el.offsetHeight > 0;
    };

    // Dummy functions for slide down/up submenu (you'll need to implement this)
    const slideDownSubmenu = () => {
      console.log("Submenu slides down");
    };

    const slideUpSubmenu = () => {
      console.log("Submenu slides up");
    };

    return {
      isDarkMode,
      toggleDarkMode,
      toggleSlideNav,
      toggleSidebar,
    };
  },
};
</script>


<template>
  <!-- Header -->
  <div class="header provider-header">
    <!-- Logo -->
    <div class="header-left active">
      <router-link to="/home/" class="logo logo-normal">
        <img src="@/assets/img/logo.svg" alt="Logo" />
      </router-link>
      <router-link to="/home/" class="logo-small">
        <img src="@/assets/img/logo-small.svg" alt="Logo" />
      </router-link>
      <a id="toggle_btn" href="javascript:void(0);" @click="toggleSidebar">
        <i class="ti ti-menu-deep"></i>
      </a>
    </div>
    <!-- /Logo -->

    <a
      id="mobile_btn"
      class="mobile_btn"
      href="#sidebar"
      @click="toggleSlideNav"
    >
      <span class="bar-icon">
        <span></span>
        <span></span>
        <span></span>
      </span>
    </a>

    <div class="header-user">
      <div class="nav user-menu">
        <!-- Search -->
        <div class="nav-item nav-search-inputs me-auto">
          <div class="top-nav-search">
            <a href="javascript:void(0);" class="responsive-search">
              <i class="fa fa-search"></i>
            </a>
            <form action="#" class="dropdown">
              <div class="searchinputs" id="dropdownMenuClickable">
                <input type="text" placeholder="Search" />
                <div class="search-addon">
                  <span><i class="feather-user"></i></span>
                </div>
              </div>
            </form>
          </div>
        </div>
        <!-- /Search -->

        <div class="d-flex align-items-center">
          <div class="me-2 site-link">
            <a
              href="javascript:void(0);"
              class="d-flex align-items-center justify-content-center me-2"
              ><i class="feather-globe me-1"></i>Visit Website</a
            >
          </div>
          <div class="provider-head-links">
            <div>
              <a
                href="#"
                @click="toggleDarkMode"
                :class="{
                  'dark-mode-toggle activate': true,
                  active: isDarkMode,
                }"
              >
                <i
                  class="ti"
                  :class="[isDarkMode ? 'ti-sun-filled' : 'ti-moon']"
                ></i>
              </a>
            </div>
          </div>
          <div class="provider-head-links">
            <a
              href="javascript:void(0);"
              class="d-flex align-items-center justify-content-center me-2 dropdown-toggle notify-link"
              data-bs-toggle="dropdown"
              data-bs-auto-close="outside"
              aria-expanded="true"
              ><i class="feather-bell"></i
            ></a>
            <div
              class="dropdown-menu dropdown-menu-end notification-dropdown p-3"
            >
              <div
                class="d-flex dropdown-body align-items-center justify-content-between border-bottom p-0 pb-3 mb-3"
              >
                <h6 class="notification-title">
                  Notifications <span class="fs-16 text-gray"> (2)</span>
                </h6>
                <div class="d-flex align-items-center">
                  <a href="#" class="text-primary fs-15 me-3 lh-1"
                    >Mark all as read</a
                  >
                  <div class="dropdown">
                    <a
                      href="javascript:void(0);"
                      class="bg-white dropdown-toggle"
                      data-bs-toggle="dropdown"
                      data-bs-auto-close="outside"
                      ><i class="ti ti-calendar-due me-1"></i>Today
                    </a>
                    <ul class="dropdown-menu mt-2 p-3">
                      <li>
                        <a
                          href="javascript:void(0);"
                          class="dropdown-item rounded-1"
                        >
                          This Week
                        </a>
                      </li>
                      <li>
                        <a
                          href="javascript:void(0);"
                          class="dropdown-item rounded-1"
                        >
                          Last Week
                        </a>
                      </li>
                      <li>
                        <a
                          href="javascript:void(0);"
                          class="dropdown-item rounded-1"
                        >
                          Last Week
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div class="noti-content">
                <div class="d-flex flex-column">
                  <div class="border-bottom mb-3 pb-3">
                    <router-link to="/pages/notification">
                      <div class="d-flex">
                        <span class="avatar avatar-lg me-2 flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-52.jpg"
                            alt="Profile"
                            class="rounded-circle"
                          />
                        </span>
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center">
                            <p class="mb-1 w-100">
                              <span class="text-dark fw-semibold"
                                >Stephan Peralt</span
                              >
                              rescheduled the service to 14/01/2024.
                            </p>
                            <span class="d-flex justify-content-end">
                              <i class="ti ti-point-filled text-primary"></i
                            ></span>
                          </div>
                          <span>Just Now</span>
                        </div>
                      </div>
                    </router-link>
                  </div>
                  <div class="border-bottom mb-3 pb-3">
                    <router-link to="/pages/notification" class="pb-0">
                      <div class="d-flex">
                        <span class="avatar avatar-lg me-2 flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-36.jpg"
                            alt="Profile"
                            class="rounded-circle"
                          />
                        </span>
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center">
                            <p class="mb-1 w-100">
                              <span class="text-dark fw-semibold"
                                >Harvey Smith</span
                              >
                              has requested your service.
                            </p>
                            <span class="d-flex justify-content-end">
                              <i class="ti ti-point-filled text-primary"></i
                            ></span>
                          </div>
                          <span>5 mins ago</span>
                          <div
                            class="d-flex justify-content-start align-items-center mt-2"
                          >
                            <span class="btn btn-light btn-sm me-2">Deny</span>
                            <span class="btn btn-dark btn-sm">Accept</span>
                          </div>
                        </div>
                      </div>
                    </router-link>
                  </div>
                  <div class="border-bottom mb-3 pb-3">
                    <router-link to="/pages/notification">
                      <div class="d-flex">
                        <span class="avatar avatar-lg me-2 flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-02.jpg"
                            alt="Profile"
                            class="rounded-circle"
                          />
                        </span>
                        <div class="flex-grow-1">
                          <p class="mb-1">
                            <span class="text-dark fw-semibold">
                              Anthony Lewis</span
                            >
                            has left feedback for your recent service
                          </p>
                          <span>10 mins ago</span>
                        </div>
                      </div>
                    </router-link>
                  </div>
                  <div class="border-0 mb-3 pb-0">
                    <router-link to="/pages/notification">
                      <div class="d-flex">
                        <span class="avatar avatar-lg me-2 flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-22.jpg"
                            alt="Profile"
                            class="rounded-circle"
                          />
                        </span>
                        <div class="flex-grow-1">
                          <p class="mb-1">
                            <span class="text-dark fw-semibold"
                              >Brian Villaloboshas
                            </span>
                            cancelled the service scheduled for 14/01/2024.
                          </p>
                          <span>15 mins ago</span>
                        </div>
                      </div>
                    </router-link>
                  </div>
                </div>
              </div>
              <div class="d-flex p-0 notification-footer-btn">
                <a href="#" class="btn btn-light rounded me-2">Cancel</a>
                <a href="#" class="btn btn-dark rounded">View All</a>
              </div>
            </div>
          </div>
          <div class="provider-head-links">
            <a
              href="javascript:void(0);"
              class="d-flex align-items-center justify-content-center me-2"
              ><i class="feather-maximize"></i
            ></a>
          </div>
          <div class="dropdown">
            <a href="javascript:void(0);" data-bs-toggle="dropdown">
              <div class="booking-user d-flex align-items-center">
                <span class="user-img">
                  <img src="@/assets/img/profiles/avatar-02.jpg" alt="user" />
                </span>
              </div>
            </a>
            <ul class="dropdown-menu p-2">
              <li>
                <router-link
                  class="dropdown-item d-flex align-items-center"
                  to="/"
                  ><i class="ti ti-logout me-1"></i>Logout</router-link
                >
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- Mobile Menu -->
    <div class="dropdown mobile-user-menu">
      <a
        href="javascript:void(0);"
        class="nav-link dropdown-toggle"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        ><i class="fa fa-ellipsis-v"></i
      ></a>
      <div class="dropdown-menu dropdown-menu-end">
        <a class="dropdown-item" href="javascript:void(0);">My Profile</a>
        <a class="dropdown-item" href="javascript:void(0);">Settings</a>
        <router-link class="dropdown-item" to="/">Logout</router-link>
      </div>
    </div>
    <!-- /Mobile Menu -->
  </div>
  <!-- /Header -->
</template>
