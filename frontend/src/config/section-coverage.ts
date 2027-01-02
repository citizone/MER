// ─────────────────────────────────────────────────────────────────────────────
// SECTION COVERAGE — which submenu ids each dedicated module screen
// actually renders. Root cause of the blank-page reports: module
// screens dispatch with `section === "…"` / `case "…":` chains, so a
// submenu added to MODULE_MENUS (e.g. the UP26 wave) without a matching
// branch rendered only the breadcrumb — an empty page body
// (user-accounts/permissions was the reported case).
//
// The module section route consults this registry: a declared submenu
// that the dedicated screen does not handle renders
// GenericSectionView (real API data) instead of a blank body.
// tests/contract/admin-navigation.test.ts re-extracts the handled ids
// from the component sources and fails if this registry drifts.
// ─────────────────────────────────────────────────────────────────────────────

/** Submenu ids rendered by each dedicated module screen component. */
export const HANDLED_SECTIONS: Record<string, readonly string[]> = {
  "catalog": ["products", "categories", "brands", "tags", "attributes", "collections", "labels", "search", "facets", "sku-rules"],
  "architecture-operations": ["traces"],
  "audit-activity": ["audit-logs", "alerts", "timeline"],
  "notifications": ["notifications", "summary", "preferences", "bulk", "changes", "mark-all-read"],
  "user-accounts": ["user-accounts", "invite", "register", "accept-invite", "verify-email", "auth", "job-roles", "onboarding", "role-templates", "permissions", "roles"],
  "product-seo": ["products", "categories", "tags", "storefronts", "brands", "trade-in", "root", "audit"],
  "catalog-inventory": ["warehouses", "balances", "receipts", "issues", "adjustments", "transfers", "reservations", "lots", "fefo-suggestion", "label-print-jobs", "barcodes", "thresholds", "expiry-thresholds", "label-templates", "movements", "expiry-report", "expiry-scan"],
  "customer-crm": ["customers", "leads", "merge", "winback-campaigns", "chains", "segments"],
  "customer-self-service": ["accounts", "orders", "returns", "loyalty", "warranty", "bookings", "notification-preferences"],
  "reporting-alerts": ["reports", "revenue", "metrics", "purchase-suggestions", "suggestion-quality", "definitions", "schedules", "alert-rules", "alert-tasks", "digests", "runs", "alerts"],
  "bi-budgeting": ["budgets", "scenarios", "kpis", "widgets", "forecasts"],
  "pos-sales": ["shifts", "orders", "buy-backs", "products", "build-orders"],
  "accounting": ["journal-entries", "ledger", "trial-balance", "input-invoices", "periods", "accounts"],
  "purchasing": ["orders", "receipts", "draft-receipts", "suppliers"],
  "supplier-portal": ["accounts", "purchase-orders", "asn", "documents", "payables", "confirmations", "notifications"],
  "advanced-warehouse": ["assignments", "putaway-suggestions", "pick-tasks", "count-sessions", "zones", "bins"],
  "finance-receivables": ["receivables", "payables", "documents", "payments", "aging", "bank-reconciliation", "installments", "agency-partners", "agency-collections", "agency-settlements", "debt-reminders"],
  "omnichannel": ["orders", "pre-orders", "channels", "price-sync"],
  "multivendor": ["sellers", "seller-products", "sub-orders", "payouts", "returns", "disputes", "settlements", "reports", "commission-rules"],
  "b2b-sales": ["quotations", "orders", "invoices", "price-list", "dealer", "customers"],
  "hrm-payroll": ["employees", "contracts", "attendance", "leave-requests", "payroll-runs", "job-postings", "candidates", "departments", "positions", "store-org-config"],
  "performance": ["cycles", "goals", "reviews", "employees", "salespeople", "commission-rules", "commission-accruals"],
  "projects-tasks": ["projects", "tasks", "templates", "timers"],
  "documents-approvals": ["documents", "approvals", "approval-inbox", "signing-batches", "ocr-jobs"],
  "multi-company": ["companies", "intercompany-transactions", "consolidation", "points-settlements", "consolidated-realtime", "intercompany-matching", "accountant-grants", "accountant-portfolio"],
  "services-booking": ["bookings", "offerings", "reminders"],
  "fnb-kitchen": ["orders", "tickets", "recipes", "areas", "tables"],
  "manufacturing-quality": ["orders", "boms"],
  "assets-maintenance": ["assets", "maintenance", "schedules", "idle", "depreciation-journal-proposals", "lookup", "reminders"],
  "delivery-cod": ["deliveries", "fee-tables", "sla-windows", "cod"],
  "logistics-fulfilment": ["rate-quotes", "shipments", "label-batches", "rate-tables", "promises", "carriers", "routing-rules", "tracking", "cod-reconciliations"],
  "marketing-automation": ["campaigns", "vouchers", "evaluate", "flash-sales", "carts", "redemptions"],
  "support-warranty": ["centers", "serials", "lookup", "packs", "claims", "tickets", "policy", "sla-alerts", "surveys"],
  "integrations-invoicing": ["payments", "einvoices", "cash-registers", "providers"],
  "product-pim": ["price-lists", "price-resolution", "publish-batches", "attribute-sets", "profiles", "channel-sku-mappings", "channel-rule-sets"],
  "industry-packs": ["industry-packs", "compare", "configuration", "applications", "starter-kit", "features", "import-preview", "templates", "upgrade-suggestions"],
  "automation-api": ["api-keys", "webhooks", "rules", "webhook-deliveries", "events", "executions"],
  "trade-in": ["valuations", "condition-grades", "subsidies"],
  "social-live-commerce": ["conversations", "live-sessions", "care-campaigns", "channels", "webhooks", "chatbot-flows", "assignments", "draft-orders"],
  "ai-copilot": ["documents", "accounting-proposals", "ask", "suggestions", "forecasts", "drafts", "anomalies", "audit-log"],
  "strategy-okr": ["objectives", "key-results", "cycles", "decisions"],
  "executive-workspace": ["workspaces", "overview", "briefing", "approvals", "action-items"],
  "release-progress": ["releases", "gate-templates"],
  "platform-admin": ["root", "branding"],
  "platform-seo": ["rendering", "slugs", "redirects", "sitemaps", "local", "links", "sitelinks", "branches", "regions", "clusters", "gate", "settings", "metadata", "entities", "schema", "searchbox", "cwv", "indexation", "search-console", "audits", "gbp"],
  "growth-ai": ["actions"],
  "platform-core": ["modules", "site-modules", "flags", "history", "lifecycle", "entitlements", "solution-composer", "settings"],
  "site-builder": ["sites"],
  "content-cms": ["types", "entries"],
  "mer-platform": ["dashboard", "inbox", "articles", "site-copy", "media", "items", "tech-products", "food-items", "food-orders", "delivery-zones", "classified-listings", "settings", "history"],
  "website-packs": ["blueprints", "provision"],
  "customization-engine": ["objects", "fields", "rules", "versions"],
  "headless-api": ["keys"],
  "extension-sdk": ["plugins", "installed", "hooks", "policy", "admin-extensions"],
  "customer-delivery": ["projects", "milestones", "handovers"],
  "data-migration": ["jobs", "mappings", "runs"],
  "frontend-delivery-kit": ["kits", "pages", "components"],
  "product-insights": ["metrics", "snapshots", "insights"],
  "site-operations": ["operations", "upgrade-waves", "provision"],
  "media-publishing": ["homepage", "categories", "breaking", "assignments"],
  "real-estate": ["listings", "properties", "projects", "leads"],
  "classifieds": ["listings", "categories", "reports", "posters"],
  "payment-gateways": ["dashboard", "providers", "connections", "transactions", "refunds", "webhook-events", "reconciliation", "settings", "simulator"],
  "wallet-payments": ["dashboard", "providers", "connections", "sessions", "transactions", "refunds", "settings"],
  "bank-qr-payments": ["dashboard", "providers", "connections", "banks", "sessions", "transactions", "refunds", "reconciliation", "settings"],
  "commerce-cart": ["dashboard", "carts", "abandoned"],
  "commerce-checkout": ["dashboard", "sessions"],
  "commerce-orders": ["dashboard", "orders"],
  "commerce-transactions": ["dashboard", "transactions", "orders"],
  "commerce-shipping-tax": ["dashboard", "zones", "methods", "tax-classes"],
  "commerce-promotions": ["dashboard", "coupons", "promotions", "flash-sales"],
  "commerce-reviews": ["dashboard", "reviews", "wishlist", "compare"],
};

/**
 * Modules whose screen renders every declared submenu generically
 * (architecture-operations: `section !== "traces"` fallback view;
 * growth-ai: one data-driven card for all sections), so no submenu
 * of theirs ever falls through to GenericSectionView.
 */
export const GENERIC_SECTION_MODULES: ReadonlySet<string> = new Set([
  "architecture-operations",
  "growth-ai",
]);

/** True when the dedicated screen for `slug` renders `section` itself. */
export function isSectionHandled(slug: string, section: string): boolean {
  if (GENERIC_SECTION_MODULES.has(slug)) return true;
  return (HANDLED_SECTIONS[slug] ?? []).includes(section);
}

// ─────────────────────────────────────────────────────────────────────────────
// Generic-section endpoint selection (bugfix 2026-12-21, runtime-probed
// against the real API with an owner session).
//
// GenericSectionView used to call the FIRST parameter-free GET of the
// submenu. That called endpoints that are not parameter-free in
// practice and showed their 400/403/404 as the section's error:
//   executive/ceo-dashboard   needs ?from&to          -> 400
//   commerce-orders/track     needs ?code             -> 404
//   services/commissions      needs ?ratePct          -> 400
//   public/sites/resolve      needs ?domain, public   -> 400
//   supplier-portal/*, self-service/* (portal-scoped) -> 403 for admin
// Those sections now render the honest needs-input state instead of
// firing a doomed request at the wrong surface. When several readable
// GETs exist, a list-like endpoint (last segment = section id or a
// plural resource) wins over dashboard/summary/track-style aggregates.
// ─────────────────────────────────────────────────────────────────────────────

export interface GenericEndpointLike {
  method: string;
  path: string;
}

/** GET paths that require query input or a portal/public surface. */
export const GENERIC_QUERY_REQUIRED_PATHS: ReadonlySet<string> = new Set([
  "/orgs/:orgId/executive/ceo-dashboard",
  "/orgs/:orgId/commerce-orders/track",
  "/orgs/:orgId/services/commissions",
  "/orgs/:orgId/assets/lookup/qr",
  "/orgs/:orgId/commerce-reviews/wishlist",
  "/orgs/:orgId/commerce-reviews/compare",
  "/orgs/:orgId/companies/accountant-portfolio",
  "/orgs/:orgId/industry-packs/compare",
  "/orgs/:orgId/inventory/balances/in-unit",
  "/orgs/:orgId/inventory/fefo-suggestion",
  "/orgs/:orgId/notifications/changes",
  "/orgs/:orgId/pim/price-resolution",
  "/orgs/:orgId/projects/timers/active",
  "/orgs/:orgId/purchasing/quotes/compare",
  "/orgs/:orgId/seo/links/suggestions",
  "/orgs/:orgId/seo/redirects/resolve",
  "/orgs/:orgId/b2b/dealer/catalog",
]);

/** Portal surfaces an admin/owner session is not linked to. */
const GENERIC_PORTAL_PREFIXES = [
  "/orgs/:orgId/supplier-portal/",
  "/orgs/:orgId/self-service/",
] as const;

/** Aggregate/action last segments that are not a section list. */
const GENERIC_NON_LIST_SEGMENTS: ReadonlySet<string> = new Set([
  "dashboard",
  "summary",
  "overview",
  "track",
  "resolve",
  "health",
  "export.csv",
  "gate",
  "status",
]);

export function isGenericReadableEndpoint(
  endpoint: GenericEndpointLike
): boolean {
  if (endpoint.method !== "GET") return false;
  // Admin generic view only calls org-scoped endpoints; public/platform
  // surfaces need their own inputs (domain, siteKey, platform role).
  if (!endpoint.path.startsWith("/orgs/:orgId/")) return false;
  if (
    !endpoint.path
      .split("/")
      .every(segment => !segment.startsWith(":") || segment === ":orgId")
  ) {
    return false;
  }
  if (GENERIC_QUERY_REQUIRED_PATHS.has(endpoint.path)) return false;
  if (
    GENERIC_PORTAL_PREFIXES.some(prefix => endpoint.path.startsWith(prefix))
  ) {
    return false;
  }
  return true;
}

/**
 * The endpoint GenericSectionView may call for a submenu, or undefined
 * when the section needs input/a dedicated screen (honest empty state,
 * never a doomed request).
 */
export function readableGenericEndpoint<T extends GenericEndpointLike>(
  sectionId: string,
  endpoints: readonly T[]
): T | undefined {
  const readable = endpoints.filter(isGenericReadableEndpoint);
  if (readable.length === 0) return undefined;
  const lastSegment = (path: string) =>
    path.split("/").filter(Boolean).pop() ?? "";
  return (
    readable.find(ep => lastSegment(ep.path) === sectionId) ??
    readable.find(ep => !GENERIC_NON_LIST_SEGMENTS.has(lastSegment(ep.path))) ??
    readable[0]
  );
}
