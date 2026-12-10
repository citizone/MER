import { MODULE_MENUS, menuSubmenus } from "@/config/module-menus";
import { getDefaultOrgId } from "./auth";
import { listCustomers } from "./crm";
import { listProducts } from "./catalog";
import { listOrders } from "./pos";
import { filterModuleMenus, getSessionPermissions } from "./permissions";

// ─────────────────────────────────────────────────────────────────────────────
// Global search (FE-UP26) behind the template SearchOption box:
// Vietnamese quick commands, curated admin screens from MODULE_MENUS
// (inMenu business functions, already permission-filtered), and live
// customers / products / orders from
// the owning modules' existing list endpoints. Matching is
// diacritic-insensitive so "khach hang" finds "Khách hàng". Entity
// lookups are best-effort: a failing endpoint yields no group, never
// a broken search box.
// ─────────────────────────────────────────────────────────────────────────────

export interface SearchHit {
  label: string;
  sublabel?: string;
  href: string;
  icon: string;
}

export interface SearchGroup {
  title: string;
  hits: SearchHit[];
}

/** Lowercase + strip Vietnamese diacritics (đ → d). */
export function normalizeVi(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

const matches = (term: string, ...fields: (string | undefined)[]): boolean =>
  fields.some(f => f && normalizeVi(f).includes(term));

interface QuickCommand extends SearchHit {
  keywords: string;
}

// Vietnamese quick commands mapped to existing admin routes.
const QUICK_COMMANDS: QuickCommand[] = [
  { label: "Tạo đơn / bán hàng", keywords: "tao don ban hang pos thu ngan hoa don ban", href: "/modules/pos-sales/orders", icon: "ri-shopping-cart-line" },
  { label: "Mở kho / xem tồn kho", keywords: "mo kho ton kho hang ton kiem kho", href: "/modules/catalog-inventory/balances", icon: "ri-archive-line" },
  { label: "Khách hàng", keywords: "khach hang khach crm diem thuong", href: "/modules/customer-crm/customers", icon: "ri-user-heart-line" },
  { label: "Sản phẩm", keywords: "san pham hang hoa mat hang sku", href: "/modules/catalog/products", icon: "ri-price-tag-3-line" },
  { label: "Đơn hàng", keywords: "don hang don ban lich su don", href: "/modules/pos-sales/orders", icon: "ri-file-list-3-line" },
  { label: "Phê duyệt chờ xử lý", keywords: "phe duyet duyet cho duyet viec can xu ly", href: "/modules/executive-workspace/approvals", icon: "ri-checkbox-circle-line" },
  { label: "Báo cáo doanh thu", keywords: "bao cao doanh thu thong ke kpi", href: "/modules/reporting-alerts/reports", icon: "ri-bar-chart-line" },
  { label: "Nhân viên", keywords: "nhan vien nhan su cham cong luong", href: "/modules/hrm-payroll/employees", icon: "ri-team-line" },
  { label: "Hóa đơn điện tử", keywords: "hoa don dien tu xuat hoa don thue", href: "/modules/integrations-invoicing/einvoices", icon: "ri-receipt-line" },
  { label: "Kế toán / sổ cái", keywords: "ke toan so cai but toan chung tu", href: "/modules/accounting/ledger", icon: "ri-book-open-line" },
  { label: "Tổng quan", keywords: "tong quan dashboard trang chu", href: "/dashboard", icon: "ri-dashboard-2-line" },
];

export function searchQuickCommands(term: string): SearchHit[] {
  const q = normalizeVi(term);
  if (!q) return QUICK_COMMANDS.slice(0, 5);
  return QUICK_COMMANDS.filter(c => matches(q, c.label, c.keywords)).slice(0, 5);
}

export function searchScreens(term: string): SearchHit[] {
  const q = normalizeVi(term);
  if (!q) return [];
  const menus = filterModuleMenus(MODULE_MENUS, getSessionPermissions());
  const hits: SearchHit[] = [];
  for (const mod of menus) {
    for (const sub of menuSubmenus(mod)) {
      if (matches(q, sub.label, mod.title, sub.path)) {
        hits.push({
          label: sub.label,
          sublabel: mod.title,
          href: sub.path,
          icon: mod.icon,
        });
        if (hits.length >= 8) return hits;
      }
    }
  }
  return hits;
}

const fmtVnd = (v?: number | null): string =>
  v === undefined || v === null ? "" : `${v.toLocaleString("vi-VN")} ₫`;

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
  const nq = normalizeVi(q);

  const [customers, products, orders] = await Promise.allSettled([
    listCustomers(orgId, { search: q }, 1, 5),
    listProducts(orgId, { q }, 1, 5),
    listOrders(orgId, {}, 1, 20),
  ]);

  const groups: SearchGroup[] = [];
  if (customers.status === "fulfilled" && customers.value.items.length > 0) {
    groups.push({
      title: "Khách hàng",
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
      title: "Sản phẩm",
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
      .filter(o => matches(nq, o.id, o.status, String(o.total)))
      .slice(0, 5)
      .map(o => ({
        label: `Đơn ${o.id.slice(0, 8)}…`,
        sublabel: [o.status, fmtVnd(o.total)].filter(Boolean).join(" · "),
        href: "/modules/pos-sales/orders",
        icon: "ri-file-list-3-line",
      }));
    if (hits.length > 0) groups.push({ title: "Đơn hàng", hits });
  }
  return groups;
}
