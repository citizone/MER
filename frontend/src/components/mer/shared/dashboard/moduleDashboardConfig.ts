// ─────────────────────────────────────────────────────────────────────────────
// Per-module dashboard curation for all 67 modules.
//
// Each entry names the module's business list sections (submenu ids from
// src/config/module-menus.ts, the generated source of truth) whose real
// GET list endpoints feed the module landing dashboard: KPI totals,
// status donut, 14-day trend, recent items and the action queue.
// A tuple [sectionId, n] picks the n-th parameter-free GET endpoint of
// that section when the first one is an aggregate/object response
// (e.g. delivery COD summary) rather than a list.
//
// Rules enforced by tests/contract/module-dashboards.test.ts:
//  • every module in MODULE_MENUS has exactly one entry here;
//  • every named section exists and declares a parameter-free GET;
//  • no source points at a search/resolve/health/export-style endpoint.
// Labels, routes and icons are resolved from MODULE_MENUS at render
// time, so menu regeneration cannot drift this registry's wording.
// ─────────────────────────────────────────────────────────────────────────────

export type DashboardSourceRef = string | readonly [string, number];

export interface ModuleDashboardConfig {
  sources: readonly DashboardSourceRef[];
  /** Extra statuses (beyond the generic set) that need a human. */
  attention?: readonly string[];
}

export const MODULE_DASHBOARDS: Record<string, ModuleDashboardConfig> = {
  "pos-sales": { sources: ["orders", "shifts", "buy-backs", "build-orders"] },
  omnichannel: { sources: ["orders", "pre-orders", "channels"] },
  "b2b-sales": { sources: ["quotations", "orders", "invoices", "price-list"] },
  "social-live-commerce": {
    sources: ["conversations", "live-sessions", "channels", "draft-orders"],
  },
  // condition-grades is a settings object, not a list.
  "trade-in": { sources: ["valuations", "subsidies"] },
  "marketing-automation": {
    sources: ["campaigns", "vouchers", "flash-sales", "journeys"],
  },
  catalog: { sources: ["products", "sku-rules"] },
  "catalog-inventory": {
    sources: ["balances", "warehouses", "movements", "lots"],
  },
  "advanced-warehouse": {
    sources: ["pick-tasks", "count-sessions", "assignments", "zones"],
  },
  purchasing: { sources: ["orders", "suppliers", "receipts", "invoices"] },
  // Portal reads are supplier-scoped (403 for admin); accounts is the
  // admin-side list that drives this module's landing.
  "supplier-portal": {
    sources: ["accounts"],
  },
  "logistics-fulfilment": {
    sources: [
      "shipments",
      "carriers",
      "cod-reconciliations",
      "customer-notices",
    ],
  },
  // cod: endpoint 0 is the summary object, 1 is the remittance list.
  "delivery-cod": {
    sources: ["deliveries", ["cod", 1], "fee-tables", "failure-alerts"],
  },
  "product-pim": {
    sources: ["profiles", "variants", "attribute-sets", "price-lists"],
  },
  "customer-crm": { sources: ["customers", "segments", "winback-campaigns"] },
  // Portal reads are customer-scoped (403 for admin); accounts is the
  // admin-side list.
  "customer-self-service": {
    sources: ["accounts"],
  },
  "support-warranty": {
    sources: ["claims", "tickets", "serials", "centers"],
    attention: ["open", "new"],
  },
  accounting: { sources: ["journal-entries", "accounts"] },
  "finance-receivables": {
    sources: ["receivables", "payables", "payments", "installments"],
  },
  "integrations-invoicing": {
    sources: ["einvoices", "payments", "cash-registers", "providers"],
  },
  "payment-gateways": {
    sources: ["transactions", "connections", "refunds", "reconciliation"],
  },
  "wallet-payments": { sources: ["transactions", "connections", "refunds"] },
  "bank-qr-payments": {
    sources: ["transactions", "connections", "reconciliation"],
  },
  "multi-company": {
    sources: ["companies", "intercompany-transactions", "accountant-grants"],
  },
  "hrm-payroll": {
    sources: ["employees", "leave-requests", "payroll-runs", "candidates"],
  },
  performance: {
    sources: ["cycles", "reviews", "goals", "commission-accruals"],
  },
  // overview/briefing are aggregate objects; the lists drive the KPIs.
  "executive-workspace": {
    sources: ["action-items", "approvals", "workspaces"],
    attention: ["open"],
  },
  // revenue root-cause is an aggregate; alerts/schedules/runs are lists.
  "reporting-alerts": {
    sources: ["alerts", "schedules", "runs", "alert-tasks"],
    attention: ["open", "firing"],
  },
  "bi-budgeting": { sources: ["budgets", "kpis", "scenarios", "widgets"] },
  "strategy-okr": { sources: ["objectives", "decisions"] },
  "projects-tasks": { sources: ["projects", "tasks", "templates"] },
  "documents-approvals": {
    sources: ["documents", "approvals", "signing-batches", "ocr-jobs"],
  },
  "services-booking": {
    sources: ["bookings", "offerings", "treatment-cards", "reminders"],
  },
  "fnb-kitchen": { sources: ["tickets", "tables", "recipes", "areas"] },
  "manufacturing-quality": { sources: ["orders", "boms"] },
  "assets-maintenance": {
    sources: ["assets", "maintenance", "schedules", "reminders"],
  },
  "site-builder": { sources: ["sites"] },
  "content-cms": { sources: ["entries", "types"] },
  "mer-platform": { sources: ["items", "history"] },
  "website-packs": { sources: ["blueprints"] },
  // homepage is a composed object; categories/breaking/assignments list.
  "media-publishing": { sources: ["categories", "breaking", "assignments"] },
  "real-estate": { sources: ["listings", "properties", "projects", "leads"] },
  classifieds: {
    sources: ["listings", "categories", "reports"],
    attention: ["open"],
  },
  "product-seo": { sources: ["products", "categories", "tags", "brands"] },
  // settings/search-console status are objects; these four are lists.
  "platform-seo": { sources: ["branches", "redirects", "audits", "entities"] },
  "industry-packs": { sources: ["industry-packs"] },
  "customization-engine": {
    sources: ["objects", "fields", "rules", "versions"],
  },
  "headless-api": { sources: ["keys"] },
  "extension-sdk": {
    sources: ["plugins", "installed", "hooks", "admin-extensions"],
  },
  multivendor: { sources: ["sellers", "sub-orders", "returns", "payouts"] },
  "customer-delivery": { sources: ["projects", "milestones", "handovers"] },
  "data-migration": { sources: ["jobs", "mappings", "runs"] },
  "frontend-delivery-kit": { sources: ["kits", "pages", "components"] },
  "product-insights": { sources: ["snapshots", "insights"] },
  "site-operations": { sources: ["operations", "upgrade-waves"] },
  "platform-core": {
    sources: ["modules", "site-modules", "flags", "history"],
  },
  "user-accounts": {
    sources: ["user-accounts", "roles", "job-roles", "role-templates"],
  },
  // root endpoint 0 is the tenant list; branding is a settings object.
  "platform-admin": { sources: [["root", 0]] },
  "automation-api": {
    sources: ["rules", "api-keys", "webhooks", "executions"],
  },
  "ai-copilot": {
    sources: ["suggestions", "drafts", "anomalies", "audit-log"],
  },
  // owner overview is an aggregate; actions/incidents/models are lists.
  "growth-ai": { sources: ["actions", "incidents", "models"] },
  "audit-activity": { sources: ["audit-logs", "alerts", "anomalies"] },
  // operations metrics/health are aggregates; modules + sync lists feed KPIs.
  "architecture-operations": {
    sources: [["operations", 1], ["operations", 2], "traces"],
  },
  "release-progress": { sources: ["releases", "gate-templates"] },
  notifications: { sources: ["notifications"] },
  // Commerce dashboards read the admin list surfaces (cart/checkout
  // synthetic sections declare the /admin/* GETs).
  "commerce-cart": { sources: ["carts", "abandoned"], attention: ["abandoned"] },
  "commerce-checkout": { sources: ["sessions"], attention: ["open"] },
  "commerce-orders": { sources: ["orders"], attention: ["pending"] },
  "commerce-transactions": { sources: ["transactions"], attention: ["pending", "failed"] },
  "commerce-shipping-tax": { sources: ["zones", "methods", "tax-classes"] },
  "commerce-promotions": { sources: ["coupons", "promotions", "flash-sales"] },
  "commerce-reviews": { sources: ["reviews"], attention: ["pending"] },
};
