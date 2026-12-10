"use client";
import React, { useState } from "react";
import {
  MENU_GROUP_LABELS,
  MENU_GROUP_ORDER,
  MODULE_MENUS,
  menuSubmenus,
} from "@/config/module-menus";
import {
  filterModuleMenus,
  getSessionPermissions,
} from "@/lib/mer/permissions";

// ─────────────────────────────────────────────────────────────────────────────
// MER sidebar menu — professional ERP navigation, grouped as
// Tổng quan / Bán hàng / Kho & sản phẩm / Khách hàng /
// Kế toán & tài chính / Nhân sự / Báo cáo / Vận hành /
// Website & Platform / Hệ thống (MENU_GROUP_ORDER).
// The structure is DATA-DRIVEN: it renders the curated inMenu sections
// of MODULE_MENUS (src/config/module-menus.ts, generated from the
// backend ROUTE_INVENTORY by scripts/generate-module-menus.mjs, where
// MENU_ALLOWLIST curates business functions only — docs/onboarding/
// guide/auth-flow/technical sections stay reachable by URL but never
// appear here).
// Item shape matches the Velzon VerticalLayout consumer:
// { label, isHeader } | { id, label, icon, link } |
// { id, label, icon, link, stateVariables, click, subItems[] }.
// Labels are Vietnamese; i18next renders unknown keys verbatim.
// ─────────────────────────────────────────────────────────────────────────────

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

  for (const group of MENU_GROUP_ORDER) {
    const modules = visibleMenus
      .filter(m => m.group === group)
      .map(mod => ({ mod, items: menuSubmenus(mod) }))
      .filter(({ items }) => items.length > 0);
    if (modules.length === 0) continue;
    menuItems.push({ label: MENU_GROUP_LABELS[group] || group, isHeader: true });
    for (const { mod, items } of modules) {
      menuItems.push({
        id: mod.slug,
        label: mod.title,
        icon: mod.icon,
        link: "/#",
        stateVariables: !!openMenus[mod.slug],
        click: groupClick(mod.slug, mod.title),
        subItems: items.map(sub => ({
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
