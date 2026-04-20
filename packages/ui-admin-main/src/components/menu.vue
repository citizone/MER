<script>
  import { layoutComputed } from "../state/helpers";
  import { ADMIN_NAV_SECTIONS, resolveNavItemByPath } from "@/constants/admin-navigation.js";

  export default {
    data() {
      return {
        settings: {
          minScrollbarLength: 60,
        },
        rmenu: localStorage.getItem("rmenu") || "vertical",
        overlayClickHandler: null,
        resizeHandler: null,
      };
    },
    computed: {
      ...layoutComputed,
      layoutType: {
        get() {
          return this.$store?.state?.layout?.layoutType || "vertical";
        },
      },
      navSections() {
        return ADMIN_NAV_SECTIONS;
      },
      navGroups() {
        return [
          {
            id: "sidebarGroupSenci",
            title: "Senci",
            icon: "ri-apps-2-line",
            sections: this.navSections,
          },
          // {
          //   id: "sidebarGroupMisa",
          //   title: "Misa",
          //   icon: "ri-building-4-line",
          //   sections: [],
          // },
        ];
      },
    },

    watch: {
      $route: {
        handler: "onRoutechange",
        immediate: true,
        deep: true,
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

      const collapses = document.querySelectorAll(".navbar-nav .collapse");
      collapses.forEach((collapse) => {
        collapse.addEventListener("show.bs.collapse", (event) => {
          event.stopPropagation();
          const closestCollapse = collapse.parentElement.closest(".collapse");

          if (closestCollapse) {
            const siblingCollapses = closestCollapse.querySelectorAll(".collapse");
            siblingCollapses.forEach((siblingCollapse) => {
              if (siblingCollapse.classList.contains("show")) {
                siblingCollapse.classList.remove("show");
                siblingCollapse.parentElement.firstChild?.setAttribute("aria-expanded", "false");
              }
            });
            return;
          }

          const siblings = [];
          let sibling = collapse.parentNode.firstChild;
          while (sibling) {
            if (sibling.nodeType === 1 && sibling !== collapse.parentElement) {
              siblings.push(sibling);
            }
            sibling = sibling.nextSibling;
          }

          siblings.forEach((item) => {
            if (item.childNodes.length > 2 && item.firstElementChild) {
              item.firstElementChild.setAttribute("aria-expanded", "false");
              item.firstElementChild.classList.remove("active");
            }

            const ids = item.querySelectorAll("*[id]");
            ids.forEach((inner) => {
              inner.classList.remove("show");
              inner.parentElement.firstChild?.setAttribute("aria-expanded", "false");
              inner.parentElement.firstChild?.classList.remove("active");
              if (inner.childNodes.length > 2) {
                inner.querySelectorAll("ul li a").forEach((subitem) => {
                  if (subitem.hasAttribute("aria-expanded")) {
                    subitem.setAttribute("aria-expanded", "false");
                  }
                });
              }
            });
          });
        });

        collapse.addEventListener("hide.bs.collapse", (event) => {
          event.stopPropagation();
          const childCollapses = collapse.querySelectorAll(".collapse");
          childCollapses.forEach((childCollapse) => {
            childCollapse.classList.remove("show");
            childCollapse.parentElement.firstChild?.setAttribute("aria-expanded", "false");
          });
        });
      });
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

    methods: {
      onRoutechange() {
        this.initActiveMenu();
        const activeItems = document.getElementsByClassName("mm-active");
        if (!activeItems.length || !this.$refs.isSimplebar) {
          return;
        }

        const currentPosition = activeItems[0].offsetTop;
        if (currentPosition > 500) {
          this.$refs.isSimplebar.value.getScrollElement().scrollTop = currentPosition + 300;
        }
      },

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

        const matchedNav = resolveNavItemByPath(pathName, this.navSections);
        if (matchedNav?.item?.to) {
          const fallbackMenuItem = items.find((item) => item.getAttribute("href") === matchedNav.item.to);
          if (fallbackMenuItem) {
            this.activateParentDropdown(fallbackMenuItem);
            return;
          }
        }

        if (matchedNav?.sidebarId) {
          this.activateSectionBySidebarId(matchedNav.sidebarId);
          return;
        }

        const id = pathName.replace("/", "");
        if (id) {
          document.body.classList.add("twocolumn-panel");
        }
        this.activateIconSidebarActive(pathName);
      },

      updateMenu(e, event) {
        document.body.classList.remove("twocolumn-panel");
        const ul = document.getElementById("navbar-nav");
        if (ul) {
          Array.from(ul.querySelectorAll(".show")).forEach((item) => item.classList.remove("show"));
        }

        const icons = document.getElementById("two-column-menu");
        if (icons) {
          Array.from(icons.querySelectorAll(".nav-icon.active")).forEach((item) => item.classList.remove("active"));
        }

        const targetMenu = document.getElementById(e);
        if (targetMenu) {
          targetMenu.classList.add("show");
        }

        const clickTarget = event?.currentTarget || event?.target;
        if (clickTarget) {
          clickTarget.classList.add("active");
        }

        this.activateIconSidebarActive(`#${e}`);
      },

      removeActivation(items) {
        items.forEach((item) => {
          if (item.classList.contains("menu-link") && item.nextElementSibling) {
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

      activateParentDropdown(item) {
        item.classList.add("active");
        this.openCollapseAncestors(item);
        return false;
      },

      openCollapseAncestors(startElement) {
        let collapse =
          startElement?.classList?.contains("collapse") && startElement.classList.contains("menu-dropdown")
            ? startElement
            : startElement?.closest(".collapse.menu-dropdown");

        while (collapse) {
          collapse.classList.add("show");
          collapse.previousElementSibling?.classList.add("active");
          collapse.previousElementSibling?.setAttribute("aria-expanded", "true");
          this.activateIconSidebarActive(`#${collapse.getAttribute("id")}`);
          collapse = collapse.parentElement?.closest(".collapse.menu-dropdown");
        }
      },

      activateIconSidebarActive(id) {
        const menu = document.querySelector(`#two-column-menu .simplebar-content-wrapper a[href='${id}'].nav-icon`);
        if (menu !== null) {
          menu.classList.add("active");
        }
      },

      activateSectionBySidebarId(sidebarId) {
        const section = document.getElementById(sidebarId);
        if (!section) {
          return;
        }

        this.openCollapseAncestors(section);
      },
    },
  };
</script>

<template>
  <BContainer fluid>
    <div id="two-column-menu"></div>

    <template v-if="layoutType === 'vertical' || layoutType === 'semibox' || layoutType === 'twocolumn'">
      <div class="navbar-nav" id="navbar-nav">
        <li v-for="group in navGroups" :key="group.id" class="nav-item">
          <a class="nav-link menu-link" :href="`#${group.id}`" data-bs-toggle="collapse" role="button"
            aria-expanded="false" :aria-controls="group.id">
            <i :class="group.icon"></i>
            <span>{{ group.title }}</span>
          </a>

          <div class="collapse menu-dropdown" :id="group.id">
            <ul class="nav nav-sm flex-column">
              <li v-if="!group.sections.length" class="nav-item">
                <span class="nav-link disabled">Chưa có menu</span>
              </li>

              <li v-for="section in group.sections" :key="section.sidebarId" class="nav-item">
                <a class="nav-link menu-link" :href="`#${section.sidebarId}`" data-bs-toggle="collapse" role="button"
                  aria-expanded="false" :aria-controls="section.sidebarId">
                  <i :class="[section.icon, 'me-2']"></i>
                  <span>{{ section.title }}</span>
                </a>

                <div class="collapse menu-dropdown" :id="section.sidebarId">
                  <ul class="nav nav-sm flex-column">
                    <li v-for="item in section.items" :key="item.id || item.to" class="nav-item">
                      <router-link :to="item.to" class="nav-link">
                        <i :class="[item.icon, 'me-2']"></i>
                        <span>{{ item.label }}</span>
                      </router-link>
                    </li>
                  </ul>
                </div>
              </li>
            </ul>
          </div>
        </li>
      </div>
    </template>
  </BContainer>
</template>
