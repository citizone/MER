"use client";
import React, { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  MENU_GROUP_LABELS,
  MENU_GROUP_LABEL_KEYS,
  MENU_GROUP_ORDER,
  MODULE_MENUS,
  menuSubmenus,
  type ModuleMenu,
  type ModuleSubmenu,
} from "@/config/module-menus";
import { loadMenuBadges, type MenuBadges } from "@/lib/mer/menuBadges";
import {
  filterModuleMenus,
  getSessionPermissions,
  isReadOnlySession,
} from "@/lib/mer/permissions";
import { matchesSearch } from "@/lib/mer/text";

// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// (reform B). Eight groups in the order the owner touches them:
// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// (see group labels in locales; search is accent-insensitive)
// and real work badges from the owning APIs (new orders awaiting
// (see group labels in locales; search is accent-insensitive)
// lib/mer/menuBadges.ts; a failed source shows no badge, never a
// fake number). Structure stays data-driven from MODULE_MENUS.
// (see group labels in locales; search is accent-insensitive)

const RECENT_KEY = "mer-menu-recent";
const USAGE_KEY = "mer-menu-usage";
const MAX_SHORTCUTS = 5;

// Daily shortcuts shown until the user builds their own frequent list.
const DEFAULT_SHORTCUTS = [
  "/modules/pos-sales/orders",
  "/modules/omnichannel/pre-orders",
  "/modules/catalog-inventory/balances",
  "/modules/mer-platform/inbox",
  "/modules/customer-crm/customers",
];

interface Shortcut {
  path: string;
  labelKey: string;
  label: string;
  icon: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function recordVisit(shortcut: Shortcut) {
  try {
    const recent = readJson<Shortcut[]>(RECENT_KEY, []).filter(
      item => item.path !== shortcut.path
    );
    recent.unshift(shortcut);
    window.localStorage.setItem(
      RECENT_KEY,
      JSON.stringify(recent.slice(0, 12))
    );
    const usage = readJson<Record<string, number>>(USAGE_KEY, {});
    usage[shortcut.path] = (usage[shortcut.path] ?? 0) + 1;
    window.localStorage.setItem(USAGE_KEY, JSON.stringify(usage));
  } catch {
    // Storage unavailable (private mode): shortcuts stay default.
  }
}

const badgeText = (count: number | null): string | undefined =>
  count !== null && count > 0 ? (count > 99 ? "99+" : String(count)) : undefined;

const Navdata = () => {
  const { t } = useTranslation();
  const pathname = usePathname() ?? "";
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [badges, setBadges] = useState<MenuBadges>({
    newOrders: null,
    inboxNew: null,
    lowStock: null,
  });
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);
  const [readOnly] = useState<boolean>(() => isReadOnlySession());

  const visibleMenus = useMemo(
    () => filterModuleMenus(MODULE_MENUS, getSessionPermissions()),
    []
  );

  useEffect(() => {
    let alive = true;
    void loadMenuBadges().then(result => {
      if (alive) setBadges(result);
    });
    return () => {
      alive = false;
    };
  }, [pathname]);

  // Frequent = most visited, then most recent, then daily defaults.
  useEffect(() => {
    const byPath = new Map<string, Shortcut>();
    for (const mod of visibleMenus) {
      for (const sub of menuSubmenus(mod)) {
        byPath.set(sub.path, {
          path: sub.path,
          labelKey: sub.labelKey,
          label: sub.label,
          icon: mod.icon,
        });
      }
    }
    const usage = readJson<Record<string, number>>(USAGE_KEY, {});
    const recent = readJson<Shortcut[]>(RECENT_KEY, []);
    const ranked = [...byPath.values()]
      .filter(item => (usage[item.path] ?? 0) > 0)
      .sort((a, b) => (usage[b.path] ?? 0) - (usage[a.path] ?? 0));
    const picked: Shortcut[] = [];
    const seen = new Set<string>();
    for (const item of [
      ...ranked,
      ...recent.map(item => byPath.get(item.path)).filter(Boolean),
      ...DEFAULT_SHORTCUTS.map(path => byPath.get(path)).filter(Boolean),
    ] as Shortcut[]) {
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      picked.push(item);
      if (picked.length >= MAX_SHORTCUTS) break;
    }
    setShortcuts(picked);
  }, [visibleMenus, pathname]);

  const searching = query.trim().length > 0;
  const activeGroup = visibleMenus.find(mod =>
    menuSubmenus(mod).some(sub => pathname.startsWith(sub.path))
  )?.group;
  const groupOpen = (group: string): boolean =>
    searching ||
    (openGroups[group] ?? (group === "overview" || group === activeGroup));

  const submenuBadge = (
    mod: ModuleMenu,
    sub: ModuleSubmenu
  ): { badgeName?: string; badgeColor?: string; badgeTitle?: string } => {
    if (mod.slug === "omnichannel" && sub.id === "pre-orders") {
      return {
        badgeName: badgeText(badges.newOrders),
        badgeColor: "danger",
        badgeTitle: t("mer.menu.badgeNewOrders"),
      };
    }
    if (mod.slug === "mer-platform" && sub.id === "inbox") {
      return {
        badgeName: badgeText(badges.inboxNew),
        badgeColor: "danger",
        badgeTitle: t("mer.menu.badgeInboxNew"),
      };
    }
    if (mod.slug === "catalog-inventory" && sub.id === "balances") {
      return {
        badgeName: badgeText(badges.lowStock),
        badgeColor: "warning",
        badgeTitle: t("mer.menu.badgeLowStock"),
      };
    }
    return {};
  };

  const moduleBadge = (mod: ModuleMenu) => {
    const counts = menuSubmenus(mod)
      .map(sub => submenuBadge(mod, sub))
      .filter(item => item.badgeName);
    if (counts.length > 0) return counts[0];
    // MER Platform stays visibly pinned at the head of its group
    // even when the inbox is empty.
    if (mod.slug === "mer-platform") {
      return {
        badgeName: t("mer.menu.pinned"),
        badgeColor: "primary",
        badgeTitle: t("mer.menu.pinned"),
      };
    }
    return {};
  };

  const groupBadgeTotal = (group: string): number => {
    if (group === "sales") return badges.newOrders ?? 0;
    if (group === "inventory") return badges.lowStock ?? 0;
    if (group === "website") return badges.inboxNew ?? 0;
    return 0;
  };

  const visit = (mod: ModuleMenu, sub: ModuleSubmenu) => () =>
    recordVisit({
      path: sub.path,
      labelKey: sub.labelKey,
      label: sub.label,
      icon: mod.icon,
    });

  const menuItems: any[] = [
    {
      label: t("mer.menu.searchPlaceholder"),
      isHeader: true,
      isMenuSearch: true,
      value: query,
      placeholder: t("mer.menu.searchPlaceholder"),
      onChange: (value: string) => setQuery(value),
    },
  ];

  if (readOnly && !searching) {
    menuItems.push({
      label: t("mer.permission.viewerBadge"),
      isHeader: true,
      isNotice: true,
      icon: "ri-eye-line",
    });
  }

  if (!searching && shortcuts.length > 0) {
    menuItems.push({
      label: t("mer.menu.frequent"),
      isHeader: true,
    });
    for (const item of shortcuts) {
      menuItems.push({
        id: `shortcut-${item.path}`,
        label: t(item.labelKey, { defaultValue: item.label }),
        icon: item.icon,
        link: item.path,
        click: () => recordVisit(item),
        ...(item.path === "/modules/mer-platform/inbox"
          ? {
              badgeName: badgeText(badges.inboxNew),
              badgeColor: "danger",
              badgeTitle: t("mer.menu.badgeInboxNew"),
            }
          : {}),
      });
    }
  }

  let anyMatch = false;
  for (const group of MENU_GROUP_ORDER) {
    const modules = visibleMenus
      .filter(mod => mod.group === group)
      .map(mod => {
        const items = menuSubmenus(mod).filter(
          sub =>
            !searching ||
            matchesSearch(
              query,
              t(mod.titleKey, { defaultValue: mod.title }),
              mod.title,
              mod.slug,
              t(sub.labelKey, { defaultValue: sub.label }),
              sub.label,
              sub.id
            )
        );
        return { mod, items };
      })
      .filter(({ items }) => items.length > 0);
    const showDashboard =
      group === "overview" &&
      (!searching ||
        matchesSearch(
          query,
          t("mer.shell.dashboard"),
          t("mer.shell.overview"),
          "dashboard"
        ));
    if (modules.length === 0 && !showDashboard) continue;
    anyMatch = true;
    const open = groupOpen(group);
    menuItems.push({
      label: t(MENU_GROUP_LABEL_KEYS[group] ?? group, {
        defaultValue: MENU_GROUP_LABELS[group] || group,
      }),
      isHeader: true,
      group,
      collapsed: !open,
      badgeName: badgeText(groupBadgeTotal(group) || null),
      badgeColor: group === "inventory" ? "warning" : "danger",
      click: (e: any) => {
        e.preventDefault();
        setOpenGroups(prev => ({ ...prev, [group]: !open }));
      },
    });
    if (!open) continue;
    if (showDashboard) {
      menuItems.push({
        id: "dashboard",
        label: t("mer.shell.dashboard"),
        icon: "ri-dashboard-2-line",
        link: "/dashboard",
      });
    }
    for (const { mod, items } of modules) {
      const moduleOpen =
        searching ||
        (openMenus[mod.slug] ??
          items.some(sub => pathname.startsWith(sub.path)));
      menuItems.push({
        id: mod.slug,
        label: t(mod.titleKey, { defaultValue: mod.title }),
        icon: mod.icon,
        link: "/#",
        highlight: mod.slug === "mer-platform",
        ...moduleBadge(mod),
        stateVariables: moduleOpen,
        click: (e: any) => {
          e.preventDefault();
          setOpenMenus(prev => ({ ...prev, [mod.slug]: !moduleOpen }));
        },
        subItems: items.map(sub => ({
          id: `${mod.slug}-${sub.id}`,
          label: t(sub.labelKey, { defaultValue: sub.label }),
          link: sub.path,
          parentId: mod.slug,
          click: visit(mod, sub),
          ...submenuBadge(mod, sub),
        })),
      });
    }
  }

  if (searching && !anyMatch) {
    menuItems.push({
      label: t("mer.menu.noResults"),
      isHeader: true,
      isNotice: true,
      icon: "ri-search-line",
    });
  }

  return <React.Fragment>{menuItems}</React.Fragment>;
};

export default Navdata;
