import { notFound, redirect } from "next/navigation";
import { MODULE_MENUS } from "@/config/module-menus";

// Legacy /mer/<section> URLs (FE-02 placeholders) now redirect to the
// real module screens under /modules/<slug>/<section> that the sidebar
// menu already uses, instead of rendering a ComingSoon placeholder.
// The target section is resolved from MODULE_MENUS (generated from the
// backend route inventory), preferring the first curated sidebar
// function, so the redirect can never point at a section that does
// not exist. Unknown legacy sections stay a real 404.
export const LEGACY_SECTION_MODULES: Record<string, string> = {
  catalog: "catalog",
  pim: "product-pim",
  "product-seo": "product-seo",
  pos: "pos-sales",
  "trade-in": "trade-in",
  orders: "commerce-orders",
  crm: "customer-crm",
  accounting: "accounting",
  finance: "finance-receivables",
  purchasing: "purchasing",
  warehouse: "advanced-warehouse",
  inventory: "catalog-inventory",
  hrm: "hrm-payroll",
  performance: "performance",
  projects: "projects-tasks",
  approvals: "documents-approvals",
  omnichannel: "omnichannel",
  b2b: "b2b-sales",
  delivery: "delivery-cod",
  services: "services-booking",
  fnb: "fnb-kitchen",
  manufacturing: "manufacturing-quality",
  assets: "assets-maintenance",
  marketing: "marketing-automation",
  support: "support-warranty",
  reporting: "reporting-alerts",
  bi: "bi-budgeting",
  okr: "strategy-okr",
  executive: "executive-workspace",
  "user-accounts": "user-accounts",
  audit: "audit-activity",
  integrations: "integrations-invoicing",
  automation: "automation-api",
  governance: "platform-admin",
  "industry-packs": "industry-packs",
};

export function legacySectionTarget(
  section: string,
  entity?: string[]
): string | null {
  const slug = LEGACY_SECTION_MODULES[section];
  if (!slug) return null;
  const module = MODULE_MENUS.find(m => m.slug === slug);
  const submenu =
    module?.submenus.find(s => s.inMenu && s.kind === "functions") ??
    module?.submenus.find(s => s.inMenu) ??
    module?.submenus[0];
  if (!submenu) return null;
  const suffix = entity?.length
    ? `/${entity.map(encodeURIComponent).join("/")}`
    : "";
  return `${submenu.path}${suffix}`;
}

/** Shared by /mer/<section> and its [...entity] route (entity pages). */
export function MerSectionRenderer({
  section,
  entity,
}: {
  section: string;
  entity?: string[];
}): never {
  const target = legacySectionTarget(section, entity);
  // Unknown section: a real 404 with escape actions, not a
  // "coming soon" soft-404 that looks like a working page.
  if (!target) notFound();
  redirect(target);
}
