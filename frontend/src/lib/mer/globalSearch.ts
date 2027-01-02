import i18n from "i18next";
import { MODULE_MENUS, menuSubmenus } from "@/config/module-menus";
import { getDefaultOrgId } from "./auth";
import { listCustomers } from "./crm";
import { listProducts } from "./catalog";
import { listOrders } from "./pos";
import { filterModuleMenus, getSessionPermissions } from "./permissions";
import { matchesSearch, normalizeSearchText } from "./text";
import { formatMoney } from "./core";
import { enumLabel } from "./systemLabels";

// ─────────────────────────────────────────────────────────────────────────────
// Global search (FE-UP26) behind the template SearchOption box:
// quick commands, curated admin screens from MODULE_MENUS (inMenu
// business functions, already permission-filtered), and live customers /
// products / orders from the owning modules' existing list endpoints.
// Matching is accent/whitespace-insensitive in both languages
// (lib/mer/text): unaccented, accented and English queries all find
// the Customers screen. Labels travel as i18n keys (labelKey) with the
// English label as fallback data; SearchOption renders via t().
// Entity lookups are best-effort: a failing endpoint yields no group,
// never a broken search box.
// ─────────────────────────────────────────────────────────────────────────────

export interface SearchHit {
  /** English fallback label; render t(labelKey) when present. */
  label: string;
  labelKey?: string;
  labelParams?: Record<string, string>;
  sublabel?: string;
  sublabelKey?: string;
  href: string;
  icon: string;
}

export interface SearchGroup {
  /** English fallback title; render t(titleKey) when present. */
  title: string;
  titleKey?: string;
  hits: SearchHit[];
}

/** @deprecated Use normalizeSearchText from lib/mer/text. */
export function normalizeVi(text: string): string {
  return normalizeSearchText(text);
}

/** Both-language text for a key, for matching regardless of UI language. */
function bothLanguages(key: string, fallback: string): string[] {
  if (!i18n.isInitialized) return [fallback];
  return [
    fallback,
    i18n.t(key, { lng: "vi", defaultValue: fallback }),
    i18n.t(key, { lng: "en", defaultValue: fallback }),
  ];
}

interface QuickCommand extends SearchHit {
  keywords: string;
}

// Quick commands mapped to existing admin routes; keywords carry both
// languages (normalisation strips accents/case at match time).
const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Create order / sell",
    labelKey: "mer.search.command.createOrder",
    keywords:
      "tao don ban hang pos thu ngan hoa don ban create order sell checkout invoice",
    href: "/modules/pos-sales/orders",
    icon: "ri-shopping-cart-line",
  },
  {
    label: "Open inventory / view stock",
    labelKey: "mer.search.command.openInventory",
    keywords: "mo kho ton kho hang ton kiem kho inventory stock warehouse",
    href: "/modules/catalog-inventory/balances",
    icon: "ri-archive-line",
  },
  {
    label: "Customers",
    labelKey: "mer.search.command.customers",
    keywords: "khach hang khach crm diem thuong customers loyalty",
    href: "/modules/customer-crm/customers",
    icon: "ri-user-heart-line",
  },
  {
    label: "Products",
    labelKey: "mer.search.command.products",
    keywords: "san pham hang hoa mat hang sku products catalogue catalog",
    href: "/modules/catalog/products",
    icon: "ri-price-tag-3-line",
  },
  {
    label: "Orders",
    labelKey: "mer.search.command.orders",
    keywords: "don hang don ban lich su don orders sales history",
    href: "/modules/pos-sales/orders",
    icon: "ri-file-list-3-line",
  },
  {
    label: "Pending approvals",
    labelKey: "mer.search.command.approvals",
    keywords: "phe duyet duyet cho duyet viec can xu ly approvals pending",
    href: "/modules/executive-workspace/approvals",
    icon: "ri-checkbox-circle-line",
  },
  {
    label: "Revenue report",
    labelKey: "mer.search.command.revenueReport",
    keywords: "bao cao doanh thu thong ke kpi revenue report statistics",
    href: "/modules/reporting-alerts/reports",
    icon: "ri-bar-chart-line",
  },
  {
    label: "Employees",
    labelKey: "mer.search.command.employees",
    keywords:
      "nhan vien nhan su cham cong luong employees staff payroll attendance",
    href: "/modules/hrm-payroll/employees",
    icon: "ri-team-line",
  },
  {
    label: "E-invoices",
    labelKey: "mer.search.command.einvoices",
    keywords:
      "hoa don dien tu xuat hoa don thue e-invoice einvoice tax invoice",
    href: "/modules/integrations-invoicing/einvoices",
    icon: "ri-receipt-line",
  },
  {
    label: "Accounting / ledger",
    labelKey: "mer.search.command.accounting",
    keywords: "ke toan so cai but toan chung tu accounting ledger journal",
    href: "/modules/accounting/ledger",
    icon: "ri-book-open-line",
  },
  {
    label: "Overview",
    labelKey: "mer.search.command.overview",
    keywords: "tong quan dashboard trang chu overview home",
    href: "/dashboard",
    icon: "ri-dashboard-2-line",
  },
];

export function searchQuickCommands(term: string): SearchHit[] {
  if (!normalizeSearchText(term)) return QUICK_COMMANDS.slice(0, 5);
  return QUICK_COMMANDS.filter(c =>
    matchesSearch(term, c.keywords, ...bothLanguages(c.labelKey ?? "", c.label))
  ).slice(0, 5);
}

export function searchScreens(term: string): SearchHit[] {
  if (!normalizeSearchText(term)) return [];
  const menus = filterModuleMenus(MODULE_MENUS, getSessionPermissions());
  const hits: SearchHit[] = [];
  for (const mod of menus) {
    for (const sub of menuSubmenus(mod)) {
      if (
        matchesSearch(
          term,
          sub.path,
          sub.id,
          mod.slug,
          ...bothLanguages(sub.labelKey, sub.label),
          ...bothLanguages(mod.titleKey, mod.title)
        )
      ) {
        hits.push({
          label: sub.label,
          labelKey: sub.labelKey,
          sublabel: mod.title,
          sublabelKey: mod.titleKey,
          href: sub.path,
          icon: mod.icon,
        });
        if (hits.length >= 8) return hits;
      }
    }
  }
  return hits;
}

const fmtVnd = (v?: number | null): string => {
  if (v === undefined || v === null) return "";
  return formatMoney(v, {
    locale: i18n.language?.startsWith("en") ? "en" : "vi",
  });
};

/**
 * Live entity groups from existing list endpoints. Customers and
 * products accept a search term server-side; POS orders have no
 * search parameter, so the most recent page is filtered locally by
 * id / status / total. Every source is isolated with allSettled.
 */
export async function searchEntities(term: string): Promise<SearchGroup[]> {
  const orgId = getDefaultOrgId();
  const q = term.trim();
  if (!orgId || q.length < 2) return [];

  const [customers, products, orders] = await Promise.allSettled([
    listCustomers(orgId, { search: q }, 1, 5),
    listProducts(orgId, { q }, 1, 5),
    listOrders(orgId, {}, 1, 20),
  ]);

  const groups: SearchGroup[] = [];
  if (customers.status === "fulfilled" && customers.value.items.length > 0) {
    groups.push({
      title: "Customers",
      titleKey: "mer.search.group.customers",
      hits: customers.value.items.map(c => ({
        label: c.name,
        sublabel: c.phone || c.email || undefined,
        href: "/modules/customer-crm/customers",
        icon: "ri-user-heart-line",
      })),
    });
  }
  if (products.status === "fulfilled" && products.value.items.length > 0) {
    groups.push({
      title: "Products",
      titleKey: "mer.search.group.products",
      hits: products.value.items.map(p => ({
        label: p.name,
        sublabel: p.sku,
        href: "/modules/catalog/products",
        icon: "ri-price-tag-3-line",
      })),
    });
  }
  if (orders.status === "fulfilled") {
    const hits = orders.value.items
      .filter(o => matchesSearch(q, o.code, o.id, o.status, String(o.total)))
      .slice(0, 5)
      .map(o => ({
        label: `Order ${o.code ?? o.id.slice(0, 8)}`,
        labelKey: "mer.search.order",
        labelParams: { id: o.code ?? o.id.slice(0, 8) },
        sublabel: [
          o.status
            ? enumLabel(
                (key, params) =>
                  i18n.isInitialized ? i18n.t(key, params) : key,
                o.status
              )
            : "",
          fmtVnd(o.total),
        ]
          .filter(Boolean)
          .join(" · "),
        href: "/modules/pos-sales/orders",
        icon: "ri-file-list-3-line",
      }));
    if (hits.length > 0)
      groups.push({
        title: "Orders",
        titleKey: "mer.search.group.orders",
        hits,
      });
  }
  return groups;
}
