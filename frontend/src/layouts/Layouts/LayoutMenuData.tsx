"use client";
import React, { useState } from "react";
import {
  MENU_GROUP_LABELS,
  MODULE_MENUS,
} from "@/config/module-menus";
import {
  filterModuleMenus,
  getSessionPermissions,
} from "@/lib/mer/permissions";

// ─────────────────────────────────────────────────────────────────────────────
// MER sidebar menu — one top-level menu per backend module.
// The structure is DATA-DRIVEN: it renders MODULE_MENUS
// (src/config/module-menus.ts, generated from the backend ROUTE_INVENTORY
// by scripts/generate-module-menus.mjs). Each module expands to its
// submenus — main functions first, then settings, configuration, and
// logs/tracking — exactly as derived from the module's REST surface.
// Item shape matches the Velzon VerticalLayout consumer:
// { label, isHeader } | { id, label, icon, link } |
// { id, label, icon, link, stateVariables, click, subItems[] }.
// Labels are Vietnamese; i18next renders unknown keys verbatim.
// ─────────────────────────────────────────────────────────────────────────────

const GROUP_ORDER = [
  "system",
  "ecommerce",
  "finance",
  "sales",
  "supply",
  "people",
  "operations",
  "industry",
];

const Navdata = () => {
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const [iscurrentState, setIscurrentState] = useState("Dashboard");

  function updateIconSidebar(e: any) {
    if (e && e.target && e.target.getAttribute("sub-items")) {
      const ul: any = document.getElementById("two-column-menu");
      const iconItems: any = ul.querySelectorAll(".nav-icon.active");
      let activeIconItems = [...iconItems];
      activeIconItems.forEach(item => {
        item.classList.remove("active");
        var id = item.getAttribute("sub-items");
        const getID = document.getElementById(id) as HTMLElement;
        if (getID) getID.classList.remove("show");
      });
    }
  }

  const groupClick = (slug: string, name: string) => (e: any) => {
    e.preventDefault();
    setOpenMenus(prev => ({ ...prev, [slug]: !prev[slug] }));
    setIscurrentState(name);
    updateIconSidebar(e);
  };

  const menuItems: any[] = [
    {
      label: "Tổng quan",
      isHeader: true,
    },
    {
      id: "dashboard",
      label: "Dashboard",
      icon: "ri-dashboard-2-line",
      link: "/dashboard",
    },
  ];

  // UX-UP26: hide screens the signed-in role cannot use (endpoint
  // permissions in MODULE_MENUS vs session.permissions). Unknown
  // permissions and owner/admin keep the full menu — see
  // lib/mer/permissions.ts for the safety rules.
  const visibleMenus = filterModuleMenus(
    MODULE_MENUS,
    getSessionPermissions()
  );

  for (const group of GROUP_ORDER) {
    const modules = visibleMenus.filter(m => m.group === group);
    if (modules.length === 0) continue;
    menuItems.push({ label: MENU_GROUP_LABELS[group] || group, isHeader: true });
    for (const mod of modules) {
      menuItems.push({
        id: mod.slug,
        label: mod.title,
        icon: mod.icon,
        link: "/#",
        stateVariables: !!openMenus[mod.slug],
        click: groupClick(mod.slug, mod.title),
        subItems: mod.submenus.map(sub => ({
          id: `${mod.slug}-${sub.id}`,
          label: sub.label,
          link: sub.path,
          parentId: mod.slug,
        })),
      });
    }
  }

  return <React.Fragment>{menuItems}</React.Fragment>;
};

export default Navdata;
