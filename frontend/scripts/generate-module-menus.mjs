#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// generate-module-menus.mjs — derives frontend/src/config/module-menus.ts
// from the backend ROUTE_INVENTORY (tests/contract/module-groups.test.ts).
//
// Why: the admin navigation must be grounded in the REAL REST surface of
// every backend module (ARCH-03 / ARCH-18), not a hand-maintained guess —
// but a professional ERP sidebar shows business functions, not API
// resources. So every derived section stays declared (its route keeps
// working), while MENU_ALLOWLIST below curates which sections appear in
// the sidebar (inMenu). Docs/onboarding/guide/auth-flow/technical
// sections are never allowlisted. When a backend batch adds routes,
// re-run this script; new sections default to hidden until curated:
//
//   node frontend/scripts/generate-module-menus.mjs
//
// Derivation rules:
//   * one top-level menu per backend module (41 modules, 657 routes);
//   * routes are grouped by the resource segment after the module base
//     path (/orgs/:orgId/<base>/<resource>/...);
//   * each resource group becomes ONE submenu, classified by kind:
//       functions     — the module's main business resources (lists/CRUD)
//       settings      — tunable parameters (thresholds, policies, tables)
//       configuration — connections / automation / integration config
//       logs          — history, tracking, audit-style read surfaces
//     Classification comes from RESOURCE_KIND below (curated per module
//     from the endpoint semantics) with a heuristic fallback;
//   * every submenu records the exact endpoints it consumes so a screen
//     builder never has to guess the API;
//   * labels/titles are i18n keys (labelKey/titleKey, mer.menu.*) with
//     the English label retained as fallback data (label/title); the
//     Vietnamese source tables below + LABEL_EN are synced into
//     frontend/src/components/Common/locales/{en,vi}.json on each run,
//     so the sidebar/search render via t(labelKey) in vi or en.
//
// The MODULE_META / RESOURCE_KIND / MENU_ALLOWLIST tables are the only
// hand-maintained parts; source labels are Vietnamese with their
// English equivalents in LABEL_EN (admin UI languages: vi + en only).
// A new Vietnamese label without a LABEL_EN entry fails the run.
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../..");
const inventoryPath = resolve(
  repoRoot,
  "tests/contract/module-groups.test.ts"
);
const outPath = resolve(here, "../src/config/module-menus.ts");

// slug -> { title, icon, group } — group order follows the backend catalog.
const MODULE_META = {
  "architecture-operations": { title: "Vận hành kiến trúc", icon: "ri-server-line", group: "system" },
  "user-accounts": { title: "Người dùng & phân quyền", icon: "ri-user-settings-line", group: "system" },
  "audit-activity": { title: "Nhật ký & Audit", icon: "ri-file-list-3-line", group: "system" },
  notifications: { title: "Thông báo", icon: "ri-notification-3-line", group: "system" },
  "multi-company": { title: "Đa công ty", icon: "ri-building-4-line", group: "finance" },
  "platform-admin": { title: "Quản trị nền tảng", icon: "ri-settings-3-line", group: "system" },
  "dev-console": { title: "Dev Console", icon: "ri-terminal-box-line", group: "system" },
  "platform-seo": { title: "SEO nền tảng & Google", icon: "ri-search-eye-line", group: "website" },
  "industry-packs": { title: "Gói ngành", icon: "ri-stack-line", group: "website" },
  "automation-api": { title: "Tự động hoá & API", icon: "ri-robot-line", group: "system" },
  "ai-copilot": { title: "AI Copilot", icon: "ri-sparkling-2-line", group: "system" },
  "growth-ai": { title: "Growth AI — Tăng trưởng", icon: "ri-line-chart-line", group: "system" },
  catalog: { title: "Kho & sản phẩm", icon: "ri-archive-line", group: "inventory" },
  "product-pim": { title: "PIM — Thuộc tính & nội dung", icon: "ri-database-2-line", group: "inventory" },
  "product-seo": { title: "SEO sản phẩm", icon: "ri-search-eye-line", group: "website" },
  omnichannel: { title: "Omnichannel — Đa kênh", icon: "ri-global-line", group: "sales" },
  multivendor: { title: "Sàn đa người bán", icon: "ri-store-2-line", group: "sales" },
  "commerce-orders": { title: "Đơn hàng online", icon: "ri-shopping-bag-3-line", group: "sales" },
  "commerce-cart": { title: "Giỏ hàng", icon: "ri-shopping-cart-line", group: "sales" },
  "commerce-checkout": { title: "Thanh toán một bước", icon: "ri-bank-card-line", group: "sales" },
  "commerce-transactions": { title: "Giao dịch", icon: "ri-exchange-dollar-line", group: "sales" },
  "commerce-promotions": { title: "Khuyến mãi", icon: "ri-coupon-3-line", group: "sales" },
  "commerce-shipping-tax": { title: "Vận chuyển & Thuế", icon: "ri-truck-line", group: "sales" },
  "commerce-reviews": { title: "Đánh giá & Yêu thích", icon: "ri-star-line", group: "sales" },
  accounting: { title: "Kế toán", icon: "ri-book-2-line", group: "finance" },
  "finance-receivables": { title: "Công nợ & Tài chính", icon: "ri-money-dollar-circle-line", group: "finance" },
  "integrations-invoicing": { title: "Tích hợp & Hoá đơn điện tử", icon: "ri-links-line", group: "finance" },
  "payment-gateways": { title: "Cổng thanh toán", icon: "ri-secure-payment-line", group: "finance" },
  "wallet-payments": { title: "Ví điện tử", icon: "ri-wallet-3-line", group: "finance" },
  "bank-qr-payments": { title: "Ngân hàng & VietQR", icon: "ri-qr-code-line", group: "finance" },
  "customer-crm": { title: "CRM — Khách hàng", icon: "ri-team-line", group: "customers" },
  "pos-sales": { title: "POS — Bán hàng tại quầy", icon: "ri-store-2-line", group: "sales" },
  "b2b-sales": { title: "Bán sỉ B2B", icon: "ri-briefcase-4-line", group: "sales" },
  "customer-self-service": { title: "Cổng khách hàng", icon: "ri-customer-service-2-line", group: "customers" },
  "marketing-automation": { title: "Marketing tự động", icon: "ri-megaphone-line", group: "sales" },
  "trade-in": { title: "Thu cũ đổi mới", icon: "ri-swap-box-line", group: "sales" },
  "social-live-commerce": { title: "Social & Livestream", icon: "ri-live-line", group: "sales" },
  "catalog-inventory": { title: "Tồn kho", icon: "ri-inbox-archive-line", group: "inventory" },
  purchasing: { title: "Mua hàng", icon: "ri-shopping-cart-2-line", group: "inventory" },
  "supplier-portal": { title: "Cổng nhà cung cấp", icon: "ri-truck-line", group: "inventory" },
  "advanced-warehouse": { title: "Kho vận (WMS)", icon: "ri-layout-grid-line", group: "inventory" },
  "logistics-fulfilment": { title: "Logistics & Giao vận", icon: "ri-route-line", group: "inventory" },
  "hrm-payroll": { title: "Nhân sự & Lương", icon: "ri-user-star-line", group: "people" },
  performance: { title: "Hiệu suất & Hoa hồng", icon: "ri-line-chart-line", group: "people" },
  "projects-tasks": { title: "Dự án & Công việc", icon: "ri-task-line", group: "people" },
  "reporting-alerts": { title: "Báo cáo & Cảnh báo", icon: "ri-bar-chart-2-line", group: "overview" },
  "bi-budgeting": { title: "BI & Ngân sách", icon: "ri-pie-chart-2-line", group: "overview" },
  "documents-approvals": { title: "Tài liệu & Phê duyệt", icon: "ri-file-check-line", group: "finance" },
  "strategy-okr": { title: "Chiến lược & OKR", icon: "ri-focus-3-line", group: "overview" },
  "executive-workspace": { title: "Không gian điều hành", icon: "ri-dashboard-3-line", group: "overview" },
  "release-progress": { title: "Tiến độ phát hành", icon: "ri-rocket-2-line", group: "system" },
  "support-warranty": { title: "Hỗ trợ & Bảo hành", icon: "ri-shield-check-line", group: "customers" },
  "services-booking": { title: "Dịch vụ & Đặt lịch", icon: "ri-calendar-check-line", group: "customers" },
  "fnb-kitchen": { title: "F&B & Bếp", icon: "ri-restaurant-2-line", group: "sales" },
  "manufacturing-quality": { title: "Sản xuất & Chất lượng", icon: "ri-factory-line", group: "inventory" },
  "assets-maintenance": { title: "Tài sản & Bảo trì", icon: "ri-tools-line", group: "inventory" },
  "delivery-cod": { title: "Giao hàng & COD", icon: "ri-e-bike-2-line", group: "inventory" },
  "platform-core": { title: "Lõi nền tảng", icon: "ri-cpu-line", group: "website" },
  "site-builder": { title: "Dựng website", icon: "ri-layout-masonry-line", group: "website" },
  "content-cms": { title: "Quản trị nội dung (CMS)", icon: "ri-article-line", group: "website" },
  "mer-platform": { title: "MER Platform", icon: "ri-layout-grid-line", group: "website" },
  "headless-api": { title: "API Headless", icon: "ri-code-s-slash-line", group: "website" },
  "website-packs": { title: "Gói website", icon: "ri-window-line", group: "website" },
  "customization-engine": { title: "Động cơ tuỳ biến", icon: "ri-tools-line", group: "website" },
  "site-operations": { title: "Vận hành website", icon: "ri-server-line", group: "website" },
  "media-publishing": { title: "Xuất bản tin tức", icon: "ri-newspaper-line", group: "website" },
  "real-estate": { title: "Bất động sản", icon: "ri-building-line", group: "website" },
  classifieds: { title: "Đăng tin rao vặt", icon: "ri-advertisement-line", group: "website" },
  "extension-sdk": { title: "SDK mở rộng", icon: "ri-puzzle-2-line", group: "website" },
  "customer-delivery": { title: "Bàn giao khách hàng", icon: "ri-hand-heart-line", group: "website" },
  "data-migration": { title: "Chuyển đổi dữ liệu", icon: "ri-database-2-line", group: "website" },
  "frontend-delivery-kit": { title: "Bộ giao diện bàn giao", icon: "ri-layout-4-line", group: "website" },
  "product-insights": { title: "Phân tích sản phẩm", icon: "ri-line-chart-line", group: "overview" },
};

// Sidebar groups in professional ERP order (the "Tổng quan" header with
// Dashboard is rendered by LayoutMenuData above these groups).
// Daily-work groups for a 3–10 store retail chain (reform B): eight
// groups only, in the order the owner touches them each day. Reports
// live under Tổng quan, operations modules sit with the team that
// owns the work (projects→Nhân sự, approvals→Tài chính, bookings→
// Khách hàng, F&B→Bán hàng, manufacturing/assets→Kho & sản phẩm).
const GROUP_LABELS = {
  overview: "Tổng quan",
  sales: "Bán hàng",
  inventory: "Kho & sản phẩm",
  customers: "Khách hàng",
  finance: "Tài chính",
  people: "Nhân sự",
  website: "Website & nội dung",
  system: "Hệ thống",
};

const GROUP_ORDER = Object.keys(GROUP_LABELS);

// Module order inside each group, as a human ERP would list them.
// Modules missing here sort after listed ones (stable, deterministic).
const MODULE_ORDER = [
  // Tổng quan (điều hành + báo cáo)
  "executive-workspace", "reporting-alerts", "bi-budgeting", "strategy-okr", "product-insights",
  // Bán hàng
  "pos-sales", "commerce-orders", "commerce-cart", "commerce-checkout", "commerce-transactions",
  "commerce-promotions", "commerce-shipping-tax", "commerce-reviews",
  "omnichannel", "multivendor", "b2b-sales", "social-live-commerce", "trade-in", "fnb-kitchen", "marketing-automation",
  // Kho & sản phẩm
  "catalog", "catalog-inventory", "advanced-warehouse", "purchasing", "supplier-portal",
  "logistics-fulfilment", "delivery-cod", "product-pim", "manufacturing-quality", "assets-maintenance",
  // Khách hàng
  "customer-crm", "customer-self-service", "services-booking", "support-warranty",
  // Tài chính
  "accounting", "finance-receivables", "documents-approvals", "integrations-invoicing", "payment-gateways",
  "wallet-payments", "bank-qr-payments", "multi-company",
  // Nhân sự
  "hrm-payroll", "performance", "projects-tasks",
  // Website & nội dung — MER Platform đứng đầu nhóm, nổi bật
  "mer-platform", "site-builder", "content-cms", "website-packs", "media-publishing", "real-estate",
  "classifieds", "product-seo", "platform-seo", "industry-packs", "customization-engine",
  "headless-api", "extension-sdk", "site-operations", "platform-core",
  "customer-delivery", "data-migration", "frontend-delivery-kit",
  // Hệ thống
  "user-accounts", "notifications", "platform-admin", "dev-console", "automation-api", "ai-copilot", "growth-ai",
  "audit-activity", "architecture-operations", "release-progress",
];

// Resource segment -> Vietnamese label (fallback: the raw segment).
const RESOURCE_LABELS = {
  root: "Tổng quan",
  bootstrap: "Khởi tạo dữ liệu nền",
  options: "Tuỳ chọn sản phẩm",
  openapi: "Tài liệu API (OpenAPI)",
  "ceo-dashboard": "Bảng điều hành CEO",
  products: "Sản phẩm",
  warehouses: "Kho hàng",
  balances: "Số dư tồn kho",
  movements: "Biến động kho",
  receipts: "Phiếu nhập",
  issues: "Phiếu xuất",
  adjustments: "Điều chỉnh tồn",
  transfers: "Chuyển kho",
  reservations: "Giữ chỗ tồn kho",
  thresholds: "Ngưỡng tồn kho",
  customers: "Khách hàng",
  segments: "Phân khúc khách hàng",
  merge: "Gộp khách hàng trùng",
  "winback-campaigns": "Chiến dịch winback",
  accounts: "Tài khoản",
  "notification-preferences": "Tuỳ chọn thông báo",
  orders: "Đơn hàng",
  track: "Tra cứu đơn hàng",
  quote: "Tính phí vận chuyển",
  returns: "Đổi / trả hàng",
  sellers: "Người bán (shop)",
  sales: "Doanh số người bán",
  "seller-products": "Sản phẩm người bán",
  "sub-orders": "Đơn theo shop",
  payouts: "Rút tiền người bán",
  disputes: "Tranh chấp",
  settlements: "Đối soát định kỳ",
  "audit-log": "Nhật ký sàn",
  "seller-center": "Trung tâm người bán",
  public: "Gian hàng công khai",
  loyalty: "Điểm thưởng & hạng",
  warranty: "Bảo hành",
  bookings: "Đặt lịch của khách",
  definitions: "Định nghĩa báo cáo",
  reports: "Chạy báo cáo",
  runs: "Lịch sử chạy báo cáo",
  metrics: "Chỉ số (metrics)",
  schedules: "Lịch báo cáo tự động",
  "alert-rules": "Luật cảnh báo",
  alerts: "Cảnh báo",
  "purchase-suggestions": "Gợi ý nhập hàng",
  "suggestion-quality": "Chất lượng gợi ý",
  budgets: "Ngân sách",
  scenarios: "Kịch bản dự phóng",
  kpis: "KPI",
  widgets: "Widget dashboard",
  shifts: "Ca bán hàng",
  "buy-backs": "Mua lại / đổi trả tại quầy",
  "journal-entries": "Bút toán",
  ledger: "Sổ cái",
  "trial-balance": "Bảng cân đối số phát sinh",
  periods: "Kỳ kế toán",
  "input-invoices": "Hoá đơn đầu vào",
  suppliers: "Nhà cung cấp",
  "draft-receipts": "Phiếu nhập nháp (từ ASN)",
  "purchase-orders": "Đơn mua hàng",
  asn: "Thông báo giao hàng (ASN)",
  confirmations: "Xác nhận đơn của NCC",
  documents: "Chứng từ",
  payables: "Công nợ phải trả",
  notifications: "Thông báo",
  zones: "Khu vực kho (zones)",
  bins: "Vị trí lưu trữ (bins)",
  assignments: "Phân công",
  "putaway-suggestions": "Gợi ý cất hàng",
  "pick-tasks": "Tác vụ lấy hàng",
  "count-sessions": "Phiên kiểm kê",
  receivables: "Công nợ phải thu",
  "agency-partners": "Đối tác thu hộ",
  "agency-collections": "Thu hộ đại lý",
  "agency-settlements": "Quyết toán thu hộ",
  "points-settlements": "Quyết toán điểm chuỗi",
  tenants: "Tenant (tổ chức thuê)",
  branding: "Nhận diện thương hiệu",
  payments: "Thanh toán",
  aging: "Tuổi nợ",
  "bank-reconciliation": "Đối chiếu ngân hàng",
  installments: "Trả góp",
  "debt-reminders": "Nhắc nợ tự động",
  channels: "Kênh bán",
  "pre-orders": "Đơn đặt trước",
  "price-sync": "Đồng bộ giá đa kênh",
  "price-list": "Bảng giá sỉ",
  quotations: "Báo giá",
  invoices: "Hoá đơn",
  departments: "Phòng ban",
  positions: "Chức danh",
  employees: "Nhân viên",
  contracts: "Hợp đồng lao động",
  attendance: "Chấm công",
  "leave-requests": "Đơn nghỉ phép",
  "payroll-runs": "Kỳ lương",
  cycles: "Chu kỳ đánh giá",
  goals: "Mục tiêu cá nhân",
  reviews: "Đánh giá hiệu suất",
  "commission-rules": "Luật hoa hồng",
  "commission-accruals": "Hoa hồng phát sinh",
  "channel-sku-mappings": "Ánh xạ SKU theo kênh",
  settings: "Cài đặt",
  items: "Nội dung website",
  history: "Lịch sử thay đổi",
  charts: "Biểu đồ",
  calendar: "Lịch",
  "seed-defaults": "Nạp nội dung mặc định",
  metadata: "Metadata dùng chung",
  rendering: "SSR / prerender & trạng thái HTTP",
  entities: "Thực thể & dữ liệu cấu trúc",
  slugs: "Slug dùng chung",
  redirects: "Chuyển hướng (redirect)",
  sitemaps: "Sitemap tổng hợp",
  schema: "Schema / JSON-LD",
  local: "SEO địa phương",
  cwv: "Core Web Vitals",
  links: "Liên kết nội bộ",
  indexation: "Theo dõi index",
  "search-console": "Google Search Console",
  audits: "Kiểm toán SEO",
  gate: "Cổng kiểm tra SEO",
  sitelinks: "Sẵn sàng Sitelinks",
  searchbox: "Searchbox sitelink",
  branches: "Chi nhánh & Local Pack",
  gbp: "Google Business Profile",
  regions: "Vùng địa lý",
  clusters: "Cụm nội dung",
  lots: "Lô hàng & hạn dùng",
  "expiry-thresholds": "Ngưỡng cảnh báo hạn dùng",
  "expiry-report": "Báo cáo hạn dùng",
  "fefo-suggestion": "Gợi ý xuất FEFO",
  "expiry-scan": "Quét hạn dùng",
  "label-templates": "Mẫu tem mã vạch",
  "label-print-jobs": "Lệnh in tem",
  barcodes: "Tra cứu mã vạch",
  "kpi-definitions": "Định nghĩa KPI",
  "kpi-values": "Giá trị KPI",
  "budget-targets": "Ngân sách vs thực tế",
  "dashboard-compare": "Dashboard so sánh kỳ",
  scorecard: "Bảng điểm mục tiêu",
  rollup: "Tổng hợp (rollup)",
  "cycle-scorecard": "Tổng hợp chu kỳ",
  alignment: "Căn chỉnh mục tiêu",
  verification: "Checklist kiểm chứng",
  pilot: "Đo lường pilot",
  "own-branding": "Thương hiệu của tổ chức tôi",
  copilot: "Trợ lý AI",
  brands: "Trang thương hiệu (SEO)",
  "trade-in": "Trang thu cũ (SEO)",
  "price-lists": "Bảng giá (PIM)",
  "price-resolution": "Tra cứu giá hiệu lực",
  "channel-rule-sets": "Luật xuất bản theo kênh",
  "publish-batches": "Xuất bản hàng loạt",
  "job-postings": "Tin tuyển dụng",
  candidates: "Ứng viên",
  "store-org-config": "Cấu hình tổ chức cửa hàng",
  salespeople: "KPI nhân viên bán hàng",
  tasks: "Công việc",
  approvals: "Phê duyệt",
  "intercompany-transactions": "Giao dịch liên công ty",
  consolidation: "Hợp nhất báo cáo",
  offerings: "Dịch vụ cung cấp",
  reminders: "Nhắc lịch",
  areas: "Khu vực phục vụ",
  tables: "Bàn",
  recipes: "Công thức / định lượng",
  tickets: "Phiếu hỗ trợ / bếp",
  boms: "Định mức nguyên liệu (BOM)",
  schedules: "Lịch bảo trì",
  maintenance: "Bảo trì",
  deliveries: "Vận đơn",
  cod: "Đối soát COD",
  "fee-tables": "Bảng phí vận chuyển",
  "sla-windows": "Khung SLA giao hàng",
  carriers: "Hãng vận chuyển",
  "rate-tables": "Bảng giá cước",
  promises: "Cam kết giao hàng",
  "rate-quotes": "Báo phí vận chuyển",
  shipments: "Lô hàng",
  tracking: "Theo dõi hành trình",
  "label-batches": "In nhãn vận đơn",
  "cod-reconciliations": "Đối soát COD (logistics)",
  "routing-rules": "Luật chọn kho xuất",
  campaigns: "Chiến dịch",
  vouchers: "Voucher",
  redemptions: "Lượt dùng voucher",
  evaluate: "Đánh giá khuyến mãi",
  "flash-sales": "Flash sale",
  carts: "Giỏ hàng bỏ quên",
  centers: "Trung tâm bảo hành",
  policy: "Chính sách bảo hành",
  serials: "Serial / IMEI",
  lookup: "Tra cứu bảo hành",
  packs: "Gói bảo hành mở rộng",
  claims: "Yêu cầu bảo hành",
  providers: "Nhà cung cấp tích hợp",
  dashboard: "Tổng quan thanh toán",
  connections: "Kết nối thanh toán",
  transactions: "Giao dịch thanh toán",
  refunds: "Hoàn tiền",
  "webhook-events": "Sự kiện webhook",
  simulator: "Mô phỏng thanh toán",
  sessions: "Phiên thanh toán",
  banks: "Danh sách ngân hàng",
  einvoices: "Hoá đơn điện tử",
  "attribute-sets": "Bộ thuộc tính",
  profiles: "Hồ sơ sản phẩm đa kênh",
  audit: "Kiểm tra SEO",
  categories: "Danh mục (SEO)",
  tags: "Thẻ (tags)",
  storefronts: "Storefront",
  search: "Tìm kiếm nâng cao",
  facets: "Bộ lọc thuộc tính (facets)",
  "sku-rules": "Quy tắc sinh SKU",
  "cash-registers": "Máy tính tiền (kết nối thuế)",
  compare: "So sánh gói ngành",
  applications: "Ứng dụng gói ngành",
  configuration: "Cấu hình gói ngành",
  "api-keys": "API keys",
  webhooks: "Webhooks",
  "webhook-deliveries": "Lượt gửi webhook",
  events: "Sự kiện",
  rules: "Luật tự động hoá",
  executions: "Lượt thực thi",
  "condition-grades": "Cấp tình trạng máy",
  subsidies: "Trợ giá thu cũ",
  valuations: "Định giá thu cũ",
  webhooksIn: "Webhook vào",
  conversations: "Hội thoại",
  "chatbot-flows": "Kịch bản chatbot",
  "live-sessions": "Phiên livestream",
  "care-campaigns": "Chiến dịch chăm sóc",
  "draft-orders": "Đơn nháp từ chat",
  "accounting-proposals": "Đề xuất hạch toán",
  ask: "Hỏi đáp số liệu",
  suggestions: "Gợi ý AI",
  forecasts: "Dự báo",
  anomalies: "Bất thường",
  drafts: "Bản nháp AI",
  "audit-log": "Nhật ký AI",
  objectives: "Mục tiêu (Objectives)",
  "key-results": "Kết quả then chốt (KR)",
  decisions: "Nhật ký quyết định",
  workspaces: "Không gian theo vai trò",
  overview: "Tổng quan điều hành",
  briefing: "Bản tin điều hành",
  "action-items": "Việc cần xử lý",
  "gate-templates": "Mẫu cổng phát hành",
  releases: "Đợt phát hành",
  roles: "Vai trò & quyền",
  "user-accounts": "Tài khoản người dùng",
  companies: "Công ty",
  projects: "Dự án",
  assets: "Tài sản",
  operations: "Tổng quan vận hành",
  "industry-packs": "Gói ngành",
  invite: "Mời người dùng",
  register: "Đăng ký tài khoản",
  "accept-invite": "Chấp nhận lời mời",
  "verify-email": "Xác thực email",
  auth: "Xác thực & phiên",
  modules: "Danh mục module",
  traces: "Truy vết (traces)",
  "audit-logs": "Nhật ký audit",
  timeline: "Dòng thời gian",
  onboarding: "Hướng dẫn thiết lập",
  models: "Mô hình AI",
  prompts: "Prompt AI",
  usage: "Mức dùng AI",
  incidents: "Sự cố AI",
  actions: "Hàng đợi hành động AI",
  commands: "Lệnh ngôn ngữ tự nhiên",
  "seasonal-events": "Sự kiện mùa vụ",
  inbox: "Hộp thư AI đa kênh",
  cdp: "CDP & phân khúc",
  pricing: "Định giá thông minh",
  offline: "Đồng bộ offline POS",
  transfers: "Điều chuyển hàng",
  delivery: "Tuyến giao hàng",
  reconciliation: "Đối soát ngân hàng",
  tax: "Kiểm tra thuế",
  partners: "Đối tác & ứng dụng",
  benchmarks: "So sánh ngành (benchmark)",
  owner: "Tổng quan chủ shop",
  social: "Bán hàng mạng xã hội",
  "trace-package": "Gói truy vết",
  "job-roles": "Vai trò công việc",
  "role-templates": "Mẫu vai trò",
  "bulk-metadata": "Metadata hàng loạt",
  "traffic-alerts": "Cảnh báo lưu lượng",
  "feed-auto-fix": "Tự sửa feed",
  "replenishment-suggestions": "Gợi ý bổ sung hàng",
  "portal-summary": "Tổng quan cổng nhà cung cấp",
  "alert-tasks": "Việc cảnh báo",
  "build-orders": "Đơn lắp ráp",
  "health-check": "Kiểm tra sức khoẻ",
  "price-alerts": "Cảnh báo giá",
  "payment-schedule": "Lịch thanh toán",
  "pick-waves": "Đợt lấy hàng (pick wave)",
  "fefo-promotions": "Khuyến mãi FEFO",
  "cycle-counts": "Kiểm kê luân phiên",
  "cashflow-forecast": "Dự báo dòng tiền",
  "quick-assessments": "Đánh giá nhanh",
  "improvement-plans": "Kế hoạch cải tiến",
  "approval-inbox": "Hộp thư phê duyệt",
  "signing-batches": "Đợt ký số",
  "ocr-jobs": "Tác vụ OCR",
  "consolidated-realtime": "Hợp nhất thời gian thực",
  "intercompany-matching": "Đối chiếu liên công ty",
  "accountant-grants": "Cấp quyền kế toán",
  "accountant-portfolio": "Danh mục kế toán phụ trách",
  "booking-links": "Liên kết đặt lịch",
  "treatment-cards": "Thẻ liệu trình",
  "bom-explosion": "Phân rã định mức (BOM)",
  "production-plan": "Kế hoạch sản xuất",
  "lot-traces": "Truy vết lô",
  "depreciation-journal-proposals": "Đề xuất bút toán khấu hao",
  "failure-alerts": "Cảnh báo hỏng hóc",
  "carrier-comparison": "So sánh hãng vận chuyển",
  "late-risk": "Rủi ro giao trễ",
  "customer-notices": "Thông báo khách hàng",
  "personal-offers": "Ưu đãi cá nhân hoá",
  "reply-suggestions": "Gợi ý trả lời",
  "sla-alerts": "Cảnh báo SLA",
  "starter-kit": "Bộ khởi đầu",
  "import-preview": "Xem trước nhập dữ liệu",
  "upgrade-suggestions": "Gợi ý nâng cấp",
  "partner-events": "Sự kiện đối tác",
  "partner-subscriptions": "Đăng ký đối tác",
  "kpi-sync": "Đồng bộ KPI",
  "prioritized-inbox": "Hộp thư ưu tiên",
  "support-sessions": "Phiên hỗ trợ",
  "site-modules": "Module của website",
  "admin-schema": "Lược đồ quản trị (admin schema)",
  "merge-defaults": "Gộp cấu hình mặc định",
  "upgrade-waves": "Đợt nâng cấp",
  "admin-extensions": "Điểm mở rộng quản trị",
  "templates": "Mẫu",
  "provision": "Cấp phát",
  "blueprint": "Bản thiết kế (blueprint)",
  "listings": "Tin đăng",
  "permissions": "Quyền",
  "chains": "Chuỗi",
  "reorders": "Đặt hàng lại",
  "wallet": "Ví",
  "digests": "Bản tổng hợp",
  "revenue": "Doanh thu",
  "quotes": "Báo giá",
  "omnichannel": "Đa kênh",
  "dealer": "Đại lý",
  "kpi": "KPI",
  "timers": "Bộ hẹn giờ",
  "fnb": "F&B",
  "commissions": "Hoa hồng",
  "idle": "Thời gian chờ",
  "journeys": "Hành trình khách hàng",
  "messages": "Tin nhắn",
  "integrations": "Tích hợp",
  "surveys": "Khảo sát",
  "variants": "Biến thể",
  "features": "Tính năng",
  "digest": "Tổng hợp",
  "health": "Sức khoẻ hệ thống",
  "pages": "Trang",
  "resolve": "Phân giải",
  "history": "Lịch sử",
  "enable": "Bật module",
  "lifecycle": "Vòng đời",
  "config": "Cấu hình",
  "flags": "Cờ tính năng",
  "sites": "Website",
  "types": "Loại nội dung",
  "entries": "Mục nội dung",
  "keys": "Khoá API",
  "blueprints": "Bản thiết kế",
  "fields": "Trường dữ liệu",
  "values": "Giá trị",
  "export": "Xuất dữ liệu",
  "objects": "Đối tượng dữ liệu",
  "import": "Nhập dữ liệu",
  "versions": "Phiên bản",
  "rollback": "Quay lui phiên bản",
  "breaking": "Thay đổi phá vỡ tương thích",
  "homepage": "Trang chủ",
  "properties": "Bất động sản",
  "leads": "Khách quan tâm",
  "posters": "Người đăng tin",
  "hooks": "Hook mở rộng",
  "plugins": "Plugin",
  "installed": "Đã cài đặt",
  "milestones": "Cột mốc bàn giao",
  "handovers": "Bàn giao & đào tạo",
  "jobs": "Tác vụ chuyển đổi",
  "mappings": "Ánh xạ trường dữ liệu",
  "kits": "Bộ giao diện",
  "components": "Thành phần giao diện",
  "snapshots": "Ảnh chụp chỉ số",
  "insights": "Nhận định hành động",
};

// Resource segment -> kind overrides, per module where the generic
// heuristic would misclassify. kind: functions | settings | configuration | logs
const RESOURCE_KIND = {
  "commerce-shipping-tax": { zones: "settings", methods: "settings", "tax-classes": "settings", quote: "logs", tax: "logs" },
  "commerce-promotions": { coupons: "settings", promotions: "settings", "flash-sales": "settings" },
  "mer-platform": { settings: "settings", history: "logs", "delivery-zones": "settings" },
  "catalog-inventory": {
    thresholds: "settings",
    movements: "logs",
    "expiry-thresholds": "settings",
    "label-templates": "configuration",
    "expiry-report": "logs",
    "expiry-scan": "logs",
  },
  "delivery-cod": { "fee-tables": "settings", "sla-windows": "settings", cod: "logs" },
  "support-warranty": { policy: "settings" },
  "trade-in": { "condition-grades": "settings", subsidies: "settings" },
  "b2b-sales": { "price-list": "settings" },
  "platform-seo": {
    settings: "configuration",
    metadata: "configuration",
    schema: "configuration",
    entities: "configuration",
    searchbox: "configuration",
    gate: "settings",
    audits: "logs",
    indexation: "logs",
    cwv: "logs",
    "search-console": "logs",
    gbp: "logs",
  },
  "platform-admin": { branding: "configuration", "own-branding": "settings" },
  "release-progress": { verification: "logs", pilot: "logs" },
  "bi-budgeting": { "kpi-definitions": "configuration", "budget-targets": "settings" },
  "customer-self-service": { "notification-preferences": "settings" },
  "user-accounts": { roles: "configuration" },
  notifications: { preferences: "settings", bulk: "logs", changes: "logs", "mark-all-read": "logs" },
  performance: { "commission-rules": "settings", "commission-accruals": "logs" },
  "finance-receivables": { "debt-reminders": "configuration" },
  omnichannel: { channels: "configuration", "price-sync": "configuration" },
  multivendor: { "commission-rules": "settings", "audit-log": "logs", public: "configuration", "seller-center": "configuration" },
  "social-live-commerce": {
    channels: "configuration",
    webhooks: "configuration",
    "chatbot-flows": "configuration",
    assignments: "logs",
    "draft-orders": "logs",
  },
  "integrations-invoicing": { providers: "configuration" },
  "payment-gateways": {
    providers: "configuration",
    connections: "configuration",
    "webhook-events": "logs",
    reconciliation: "logs",
    settings: "settings",
    simulator: "configuration",
    webhooks: "configuration",
  },
  "wallet-payments": {
    providers: "configuration",
    connections: "configuration",
    settings: "settings",
    webhooks: "configuration",
  },
  "bank-qr-payments": {
    providers: "configuration",
    connections: "configuration",
    banks: "configuration",
    reconciliation: "logs",
    settings: "settings",
    webhooks: "configuration",
  },
  "automation-api": {
    "api-keys": "configuration",
    webhooks: "configuration",
    rules: "configuration",
    "webhook-deliveries": "logs",
    executions: "logs",
    events: "logs",
  },
  "reporting-alerts": {
    definitions: "configuration",
    schedules: "configuration",
    "alert-rules": "configuration",
    runs: "logs",
    alerts: "logs",
  },
  "bi-budgeting": { widgets: "configuration", kpis: "configuration" },
  "logistics-fulfilment": {
    carriers: "configuration",
    "rate-tables": "settings",
    promises: "settings",
    "routing-rules": "configuration",
    tracking: "logs",
    "cod-reconciliations": "logs",
  },
  "advanced-warehouse": { zones: "configuration", bins: "configuration" },
  "marketing-automation": { redemptions: "logs" },
  "ai-copilot": { "audit-log": "logs", anomalies: "logs" },
  "audit-activity": { root: "logs", alerts: "logs", timeline: "logs" },
  "architecture-operations": { traces: "logs", metrics: "logs", modules: "configuration" },
  "industry-packs": { configuration: "configuration", applications: "logs" },
  accounting: { accounts: "configuration", periods: "settings" },
  "product-pim": {
    "attribute-sets": "configuration",
    profiles: "configuration",
    "channel-sku-mappings": "configuration",
    "channel-rule-sets": "configuration",
  },
  "release-progress": { "gate-templates": "configuration" },
  "strategy-okr": { decisions: "logs" },
  "customer-crm": { segments: "configuration" },
  "supplier-portal": { notifications: "logs", confirmations: "logs" },
  "fnb-kitchen": { recipes: "settings", areas: "configuration", tables: "configuration" },
  "services-booking": { offerings: "configuration", reminders: "configuration" },
  "manufacturing-quality": { boms: "settings" },
  "assets-maintenance": { schedules: "configuration" },
  purchasing: { suppliers: "configuration" },
  catalog: { "sku-rules": "configuration" },
  "product-seo": { audit: "logs" },
  "customer-delivery": { summary: "logs", options: "configuration" },
  "data-migration": { summary: "logs", options: "configuration" },
  "frontend-delivery-kit": { summary: "logs", options: "configuration" },
  "product-insights": { summary: "logs", options: "configuration" },
  "hrm-payroll": {
    departments: "configuration",
    positions: "configuration",
    "store-org-config": "configuration",
  },
};

// ── Curated sidebar allowlist (source of truth for the menu) ────────────────
// Per module, the section ids shown in the sidebar, in display order.
// Only real business functions (list / create / manage / report screens).
// Everything not listed stays a declared section — its route remains
// reachable by direct URL — but never appears in the menu: docs,
// onboarding/guide, auth flows (invite / accept-invite / verify-email /
// register), lookup/action helpers, duplicate cross-module screens and
// technical internals. New API sections default to hidden until a human
// curates them here.
const MENU_ALLOWLIST = {
  // Bán hàng
  "pos-sales": ["orders", "shifts", "buy-backs"],
  "commerce-orders": ["dashboard", "orders"],
  "commerce-cart": ["carts", "abandoned"],
  "commerce-checkout": ["sessions"],
  "commerce-transactions": ["dashboard", "transactions"],
  "commerce-promotions": ["dashboard", "coupons", "promotions", "flash-sales"],
  "commerce-shipping-tax": ["dashboard", "zones", "methods", "tax-classes"],
  "commerce-reviews": ["dashboard", "reviews", "wishlist", "compare"],
  omnichannel: ["orders", "pre-orders", "channels"],
  multivendor: ["reports", "sellers", "seller-products", "sub-orders", "returns", "disputes", "payouts", "settlements"],
  "b2b-sales": ["quotations", "orders", "invoices", "dealer", "price-list"],
  "social-live-commerce": ["conversations", "live-sessions", "channels", "chatbot-flows"],
  "trade-in": ["valuations", "condition-grades", "subsidies"],
  "marketing-automation": ["campaigns", "vouchers", "flash-sales", "journeys"],
  // Kho & sản phẩm
  catalog: ["products", "categories", "brands", "tags", "attributes", "collections", "labels"],
  "catalog-inventory": ["balances", "receipts", "issues", "transfers", "adjustments", "warehouses", "movements"],
  "advanced-warehouse": ["pick-tasks", "count-sessions", "assignments", "zones", "bins"],
  purchasing: ["orders", "suppliers", "receipts", "invoices"],
  "supplier-portal": ["purchase-orders", "asn", "payables", "documents"],
  "logistics-fulfilment": ["shipments", "tracking", "carriers", "cod-reconciliations"],
  "delivery-cod": ["deliveries", "cod", "fee-tables"],
  "product-pim": ["profiles", "variants", "attribute-sets", "price-lists"],
  // Khách hàng
  "customer-crm": ["customers", "leads", "segments", "winback-campaigns"],
  "customer-self-service": ["orders", "returns", "loyalty"],
  "support-warranty": ["claims", "tickets", "serials", "centers", "policy"],
  // Kế toán & tài chính
  accounting: ["journal-entries", "ledger", "trial-balance", "input-invoices", "accounts", "periods"],
  "finance-receivables": ["receivables", "payables", "payments", "aging", "bank-reconciliation", "installments", "cashflow-forecast"],
  "integrations-invoicing": ["einvoices", "payments", "cash-registers", "providers"],
  "payment-gateways": ["dashboard", "providers", "connections", "transactions", "refunds", "webhook-events", "reconciliation", "settings"],
  "wallet-payments": ["dashboard", "providers", "connections", "sessions", "transactions", "refunds", "settings"],
  "bank-qr-payments": ["dashboard", "providers", "connections", "sessions", "transactions", "refunds", "reconciliation", "settings"],
  "multi-company": ["companies", "intercompany-transactions", "consolidation"],
  // Nhân sự
  "hrm-payroll": ["employees", "contracts", "attendance", "leave-requests", "payroll-runs", "job-postings", "candidates", "departments"],
  performance: ["cycles", "reviews", "goals", "commission-accruals", "commission-rules"],
  // Báo cáo
  "executive-workspace": ["overview", "action-items", "approvals", "briefing"],
  "reporting-alerts": ["reports", "revenue", "alerts", "schedules"],
  "bi-budgeting": ["budgets", "kpis", "scenarios"],
  "strategy-okr": ["objectives", "key-results", "cycles"],
  // Vận hành
  "projects-tasks": ["projects", "tasks"],
  "documents-approvals": ["documents", "approvals", "approval-inbox", "signing-batches"],
  "services-booking": ["bookings", "offerings", "treatment-cards"],
  "fnb-kitchen": ["orders", "tickets", "tables", "recipes"],
  "manufacturing-quality": ["orders", "production-plan", "boms", "lot-traces"],
  "assets-maintenance": ["assets", "maintenance", "schedules"],
  // Website & Platform — MER Platform first: it is the site owner's
  // daily screen (customer inbox, articles, images), so it must not
  // be buried under the platform-engineering modules.
  "mer-platform": ["dashboard", "inbox", "articles", "site-copy", "tech-products", "food-items", "food-orders", "delivery-zones", "classified-listings", "media", "settings"],
  "site-builder": ["sites"],
  "content-cms": ["types", "entries"],
  "website-packs": ["blueprints"],
  "media-publishing": ["homepage", "categories", "breaking", "assignments"],
  "real-estate": ["listings", "properties", "projects", "leads"],
  classifieds: ["listings", "categories", "posters", "reports"],
  "product-seo": ["root", "products", "categories"],
  "platform-seo": ["settings", "branches", "redirects", "sitemaps", "search-console", "audits"],
  "industry-packs": ["industry-packs"],
  "customization-engine": ["objects", "fields", "rules"],
  "headless-api": ["keys"],
  "extension-sdk": ["plugins"],
  "site-operations": ["operations", "upgrade-waves"],
  "platform-core": ["modules", "site-modules", "entitlements", "flags", "settings"], // solution-composer lives as a tab inside entitlements (menu stays compact)
  "customer-delivery": ["projects", "milestones", "handovers"],
  "data-migration": ["jobs", "mappings", "runs"],
  "frontend-delivery-kit": ["kits", "pages", "components"],
  "product-insights": ["metrics", "snapshots", "insights"],
  // Hệ thống
  "user-accounts": ["user-accounts", "roles"],
  "platform-admin": ["root", "branding", "support-sessions"],
  "dev-console": ["console"],
  "automation-api": ["rules", "api-keys", "webhooks", "executions"],
  "ai-copilot": ["ask", "forecasts", "suggestions"],
  "growth-ai": ["owner", "forecasts", "pricing"],
  "audit-activity": ["audit-logs", "alerts"],
  notifications: ["notifications", "summary", "preferences"],
  "architecture-operations": ["operations"],
  "release-progress": ["releases"],
};

// Section ids that must never be allowlisted, whatever the API surface
// grows: onboarding/guide/docs and auth-flow screens are reached from
// their own flows, not from an ERP sidebar.
const MENU_DENYLIST =
  /(^|-)(onboarding|guide|guides|docs|help|invite|accept-invite|verify-email|register|auth|starter-kit|import-preview)($|-)/;

// Business screens whose sidebar name is not a backend resource
// segment. The site owner thinks "customer inbox / articles /
// images", while the API resources are submissions / items?kind=
// article / media — deriving sections 1:1 from resource segments
// buried articles inside "Website content" and gave the inbox and
// the image library no menu entry at all. A synthetic section takes
// its endpoints from `sourceSegment` when the inventory has them
// (exact paths/permissions win) and falls back to the declared
// endpoints until the backend routes land in ROUTE_INVENTORY.
// `suppressSource` hides the raw resource section so the same
// endpoints never appear twice in the sidebar; articles keep the
// full items section alongside, so they do not suppress it.
// Item-kind screens (articles, MER Tech products, MER Ăn Vặt dishes,
// MER Rao Vặt listings) all ride the same items endpoints, filtered
// by kind in the admin config.
const merPlatformItemsSection = id => ({
  id,
  kind: "functions",
  sourceSegment: "items",
  suppressSource: false,
  endpoints: [
    { method: "GET", path: "/orgs/:orgId/mer-platform/items", permission: "mer-platform.read" },
    { method: "POST", path: "/orgs/:orgId/mer-platform/items", permission: "mer-platform.manage" },
    { method: "PATCH", path: "/orgs/:orgId/mer-platform/items/:itemId", permission: "mer-platform.manage" },
    { method: "DELETE", path: "/orgs/:orgId/mer-platform/items/:itemId", permission: "mer-platform.manage" },
    { method: "POST", path: "/orgs/:orgId/mer-platform/items/:itemId/transition", permission: "mer-platform.manage" },
  ],
});

const SYNTHETIC_SECTIONS = {
  // Dev Console is a platform-operator screen at its own top-level
  // route (/dev-console), not a /modules/<slug>/<section> screen.
  // Endpoints stay the real platform.* surface so the sidebar
  // permission filter only shows it to a platform session.
  "dev-console": [
    {
      id: "console",
      kind: "functions",
      sourceSegment: "root",
      suppressSource: true,
      path: "/dev-console",
      endpoints: [
        { method: "GET", path: "/platform/dev-console/status", permission: "platform.tenants.read" },
        { method: "POST", path: "/platform/dev-console/restart", permission: "platform.tenants.manage" },
      ],
    },
  ],
  // Cart/checkout admin reads live under /admin/* while the derived
  // segments (carts/sessions) are the public storefront surface; the
  // sidebar screens are the admin ones, declared synthetically.
  "commerce-cart": [
    {
      id: "dashboard",
      kind: "functions",
      sourceSegment: "admin",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/commerce-cart/admin/dashboard", permission: "commerce-cart.read" },
      ],
    },
    {
      id: "carts",
      kind: "functions",
      sourceSegment: "admin",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/commerce-cart/admin/carts", permission: "commerce-cart.read" },
        { method: "GET", path: "/orgs/:orgId/commerce-cart/admin/carts/:cartId", permission: "commerce-cart.read" },
      ],
    },
    {
      id: "abandoned",
      kind: "functions",
      sourceSegment: "admin",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/commerce-cart/admin/abandoned", permission: "commerce-cart.read" },
        { method: "POST", path: "/orgs/:orgId/commerce-cart/admin/sweep-abandoned", permission: "commerce-cart.manage" },
      ],
    },
  ],
  "commerce-checkout": [
    {
      id: "dashboard",
      kind: "functions",
      sourceSegment: "admin",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/commerce-checkout/admin/dashboard", permission: "commerce-checkout.read" },
      ],
    },
    {
      id: "sessions",
      kind: "functions",
      sourceSegment: "admin",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/commerce-checkout/admin/sessions", permission: "commerce-checkout.read" },
      ],
    },
  ],
  // CATALOG-FIX-2012: taxonomy registry screens ride the taxonomies
  // endpoints; the sidebar groups them under Kho & sản phẩm next to
  // Products (Inventory stays in catalog-inventory, same group).
  catalog: ["categories", "brands", "tags", "attributes", "collections", "labels"].map(
    id => ({
      id,
      kind: "functions",
      sourceSegment: "taxonomies",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/products/taxonomies/:kind", permission: "catalog.product.read" },
        { method: "POST", path: "/orgs/:orgId/products/taxonomies/:kind", permission: "catalog.product.manage" },
        { method: "PATCH", path: "/orgs/:orgId/products/taxonomies/:kind/:itemId", permission: "catalog.product.manage" },
        { method: "DELETE", path: "/orgs/:orgId/products/taxonomies/:kind/:itemId", permission: "catalog.product.manage" },
      ],
    })
  ),
  "mer-platform": [
    {
      id: "inbox",
      kind: "functions",
      sourceSegment: "submissions",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/mer-platform/submissions", permission: "mer-platform.read" },
        { method: "GET", path: "/orgs/:orgId/mer-platform/submissions/export.csv", permission: "mer-platform.read" },
        { method: "GET", path: "/orgs/:orgId/mer-platform/submissions/:id", permission: "mer-platform.read" },
        { method: "PATCH", path: "/orgs/:orgId/mer-platform/submissions/:id", permission: "mer-platform.manage" },
      ],
    },
    merPlatformItemsSection("articles"),
    merPlatformItemsSection("site-copy"),
    merPlatformItemsSection("tech-products"),
    merPlatformItemsSection("food-items"),
    merPlatformItemsSection("classified-listings"),
    {
      id: "media",
      kind: "functions",
      sourceSegment: "media",
      suppressSource: true,
      endpoints: [
        { method: "GET", path: "/orgs/:orgId/mer-platform/media", permission: "mer-platform.read" },
        { method: "POST", path: "/orgs/:orgId/mer-platform/media", permission: "mer-platform.manage" },
        { method: "DELETE", path: "/orgs/:orgId/mer-platform/media/:id", permission: "mer-platform.manage" },
      ],
    },
  ],
};

// Per-module label overrides where the shared RESOURCE_LABELS entry is
// wrong or too generic for that module ("<module>:<section>").
const MENU_LABEL_OVERRIDES = {
  "commerce-orders:dashboard": "Tổng quan đơn hàng",
  "commerce-orders:orders": "Đơn hàng online",
  "commerce-cart:dashboard": "Tổng quan giỏ hàng",
  "commerce-cart:carts": "Giỏ hàng",
  "commerce-cart:abandoned": "Giỏ bỏ quên",
  "commerce-checkout:dashboard": "Tổng quan thanh toán",
  "commerce-checkout:sessions": "Phiên thanh toán",
  "commerce-transactions:dashboard": "Tổng quan giao dịch",
  "commerce-transactions:transactions": "Giao dịch",
  "commerce-promotions:dashboard": "Tổng quan khuyến mãi",
  "commerce-promotions:coupons": "Mã giảm giá",
  "commerce-promotions:promotions": "Khuyến mãi tự động",
  "commerce-promotions:flash-sales": "Flash sale",
  "commerce-shipping-tax:dashboard": "Tổng quan vận chuyển & thuế",
  "commerce-shipping-tax:zones": "Khu vực giao hàng",
  "commerce-shipping-tax:methods": "Phương thức giao hàng",
  "commerce-shipping-tax:tax-classes": "Nhóm thuế",
  "commerce-reviews:dashboard": "Tổng quan đánh giá",
  "commerce-reviews:reviews": "Đánh giá sản phẩm",
  "commerce-reviews:wishlist": "Danh sách yêu thích",
  "commerce-reviews:compare": "So sánh sản phẩm",
  "reporting-alerts:schedules": "Lịch báo cáo tự động",
  "purchasing:orders": "Đơn mua hàng",
  "purchasing:receipts": "Nhập hàng từ nhà cung cấp",
  "accounting:accounts": "Hệ thống tài khoản",
  "customer-self-service:orders": "Đơn hàng của khách",
  "customer-self-service:returns": "Đổi / trả của khách",
  "customer-self-service:portal-summary": "Tổng quan cổng khách hàng",
  "documents-approvals:documents": "Tài liệu",
  "services-booking:bookings": "Lịch hẹn dịch vụ",
  "services-booking:reviews": "Đánh giá dịch vụ",
  "fnb-kitchen:orders": "Đơn tại bàn",
  "fnb-kitchen:tickets": "Phiếu bếp",
  "manufacturing-quality:orders": "Lệnh sản xuất",
  "support-warranty:tickets": "Phiếu hỗ trợ",
  "assets-maintenance:lookup": "Tra cứu tài sản",
  "product-seo:root": "Tổng quan SEO sản phẩm",
  "product-seo:categories": "SEO danh mục",
  "platform-admin:root": "Tổng quan nền tảng",
  "dev-console:console": "Dev Console",
  "platform-seo:settings": "Cài đặt SEO",
  "media-publishing:categories": "Chuyên mục tin tức",
  "media-publishing:breaking": "Tin nóng",
  "classifieds:categories": "Danh mục rao vặt",
  "classifieds:reports": "Báo cáo vi phạm",
  "real-estate:projects": "Dự án bất động sản",
  "website-packs:blueprints": "Thư viện gói website",
  "customization-engine:objects": "Đối tượng tuỳ biến",
  "customization-engine:fields": "Trường tuỳ biến",
  "customization-engine:rules": "Quy tắc tuỳ biến",
  "headless-api:keys": "Khoá API website",
  "platform-core:modules": "Module nền tảng",
  "platform-core:settings": "Cài đặt hệ thống",
  "platform-core:entitlements": "Gói & quyền module",
  "platform-core:solution-composer": "Thiết kế giải pháp",
  "industry-packs:industry-packs": "Danh mục gói ngành",
  "site-operations:operations": "Website đang vận hành",
  "automation-api:executions": "Lịch sử tự động hoá",
  "growth-ai:owner": "Tổng quan tăng trưởng",
  "growth-ai:policy": "Chính sách AI",
  "extension-sdk:policy": "Chính sách phiên bản API",
  "notifications:summary": "Tổng quan thông báo",
  "notifications:preferences": "Cài đặt thông báo",
  "notifications:compose": "Soạn thông báo",
  "notifications:mark-all-read": "Đánh dấu đã đọc tất cả",
  "notifications:bulk": "Thao tác hàng loạt",
  "notifications:changes": "Cập nhật mới nhất",
  "notifications:notifications": "Hộp thư thông báo",
  "mer-platform:dashboard": "Tổng quan website",
  "mer-platform:inbox": "Hộp thư khách hàng",
  "mer-platform:articles": "Bài viết",
  "mer-platform:tech-products": "MER Tech — Sản phẩm (Catalog)",
  "catalog:products": "Sản phẩm",
  "catalog:categories": "Danh mục",
  "catalog:brands": "Thương hiệu",
  "catalog:tags": "Thẻ",
  "catalog:attributes": "Thuộc tính",
  "catalog:collections": "Bộ sưu tập",
  "catalog:labels": "Nhãn",
  "mer-platform:food-items": "MER Ăn Vặt — Món ăn",
  "mer-platform:food-orders": "Đơn món Ăn Vặt (bếp)",
  "mer-platform:delivery-zones": "Khu vực & phí giao món",
  "mer-platform:classified-listings": "MER Rao Vặt — Tin đăng",
  "mer-platform:media": "Hình ảnh",
  "mer-platform:settings": "Cài đặt giao diện & nội dung",
  "mer-platform:site-copy": "Biên tập nội dung trang",
  "platform-core:settings-history": "Lịch sử cài đặt",
  "mer-platform:history": "Lịch sử thay đổi",
  "customer-delivery:projects": "Dự án bàn giao",
  "customer-delivery:summary": "Tổng quan bàn giao",
  "customer-delivery:options": "Tuỳ chọn bàn giao",
  "data-migration:runs": "Lần chạy chuyển đổi",
  "data-migration:summary": "Tổng quan chuyển đổi",
  "data-migration:options": "Tuỳ chọn chuyển đổi",
  "frontend-delivery-kit:pages": "Trang giao diện",
  "frontend-delivery-kit:summary": "Tổng quan giao diện",
  "frontend-delivery-kit:options": "Tuỳ chọn giao diện",
  "product-insights:metrics": "Chỉ số sản phẩm",
  "product-insights:summary": "Tổng quan phân tích",
  "product-insights:options": "Tuỳ chọn phân tích",
};

const LOG_SEGMENTS = new Set([
  "movements", "traces", "timeline", "audit-log", "audit-logs", "executions",
  "webhook-deliveries", "redemptions", "notifications", "events",
]);

function kindFor(slug, segment) {
  const byModule = RESOURCE_KIND[slug];
  if (byModule && byModule[segment]) return byModule[segment];
  if (LOG_SEGMENTS.has(segment)) return "logs";
  return "functions";
}

// Vietnamese menu label/title -> English (fallback data + en.json).
const LABEL_EN = {
  "Bàn giao khách hàng": "Customer Delivery",
  "Chuyển đổi dữ liệu": "Data Migration",
  "Bộ giao diện bàn giao": "Frontend Delivery Kit",
  "Phân tích sản phẩm": "Product Insights",
  "Dự án bàn giao": "Delivery Projects",
  "Cột mốc bàn giao": "Delivery Milestones",
  "Bàn giao & đào tạo": "Handovers & Training",
  "Tổng quan bàn giao": "Delivery Overview",
  "Tuỳ chọn bàn giao": "Delivery Options",
  "Tác vụ chuyển đổi": "Migration Jobs",
  "Ánh xạ trường dữ liệu": "Field Mappings",
  "Lần chạy chuyển đổi": "Migration Runs",
  "Tổng quan chuyển đổi": "Migration Overview",
  "Tuỳ chọn chuyển đổi": "Migration Options",
  "Bộ giao diện": "Frontend Kits",
  "Trang giao diện": "Frontend Pages",
  "Thành phần giao diện": "UI Components",
  "Tổng quan giao diện": "Frontend Overview",
  "Tuỳ chọn giao diện": "Frontend Options",
  "Chỉ số sản phẩm": "Product Metrics",
  "Ảnh chụp chỉ số": "Metric Snapshots",
  "Nhận định hành động": "Action Insights",
  "Tổng quan phân tích": "Insights Overview",
  "Tuỳ chọn phân tích": "Insights Options",
  "Sàn đa người bán": "Multivendor marketplace",
  "Người bán (shop)": "Sellers (shops)",
  "Doanh số người bán": "Seller sales",
  "Sản phẩm người bán": "Seller products",
  "Đơn theo shop": "Sub-orders by shop",
  "Rút tiền người bán": "Seller payouts",
  "Tranh chấp": "Disputes",
  "Đối soát định kỳ": "Periodic settlements",
  "Nhật ký sàn": "Marketplace audit log",
  "Trung tâm người bán": "Seller center",
  "Gian hàng công khai": "Public storefront",
  "Tra cứu đơn hàng": "Order tracking",
  "Tính phí vận chuyển": "Shipping quote",
  "Đơn hàng online": "Online orders",
  "Giỏ hàng": "Cart",
  "Thanh toán một bước": "One-step checkout",
  "Giao dịch": "Transactions",
  "Khuyến mãi": "Promotions",
  "Vận chuyển & Thuế": "Shipping & Tax",
  "Đánh giá & Yêu thích": "Reviews & Wishlist",
  "Tổng quan đơn hàng": "Orders overview",
  "Tổng quan giỏ hàng": "Cart overview",
  "Giỏ bỏ quên": "Abandoned carts",
  "Tổng quan giao dịch": "Transactions overview",
  "Tổng quan khuyến mãi": "Promotions overview",
  "Mã giảm giá": "Coupons",
  "Khuyến mãi tự động": "Automatic promotions",
  "Tổng quan vận chuyển & thuế": "Shipping & tax overview",
  "Khu vực giao hàng": "Shipping zones",
  "Phương thức giao hàng": "Shipping methods",
  "Nhóm thuế": "Tax classes",
  "Tổng quan đánh giá": "Reviews overview",
  "Đánh giá sản phẩm": "Product reviews",
  "Danh sách yêu thích": "Wishlist",
  "So sánh sản phẩm": "Product compare",
  "AI Copilot": "AI Copilot",
  "API Headless": "Headless API",
  "API keys": "API keys",
  "BI & Ngân sách": "BI & Budgeting",
  "Biến thể": "Variants",
  "Biến động kho": "Stock movements",
  "Bàn": "Tables",
  "Bán hàng": "Sales",
  "Bảng điều hành CEO": "CEO dashboard",
  "Bán hàng mạng xã hội": "Social selling",
  "Bán sỉ B2B": "B2B wholesale",
  "Báo cáo": "Reports",
  "Báo cáo & Cảnh báo": "Reports & Alerts",
  "Báo cáo hạn dùng": "Expiry reports",
  "Báo cáo vi phạm": "Violation reports",
  "Báo giá": "Quotations",
  "Báo phí vận chuyển": "Shipping quotes",
  "Bút toán": "Journal entries",
  "Bản nháp AI": "AI drafts",
  "Bản thiết kế": "Blueprints",
  "Bản thiết kế (blueprint)": "Blueprints",
  "Bản tin điều hành": "Executive briefings",
  "Bản tổng hợp": "Rollups",
  "Bảng cân đối số phát sinh": "Trial balance",
  "Bảng giá (PIM)": "Price lists (PIM)",
  "Bảng giá cước": "Rate cards",
  "Bảng giá sỉ": "Wholesale price list",
  "Bảng phí vận chuyển": "Shipping rate tables",
  "Bảng điểm mục tiêu": "Goal scorecards",
  "Bảo hành": "Warranty",
  "Bảo trì": "Maintenance",
  "Bất thường": "Anomalies",
  "Bất động sản": "Real estate",
  "Bật module": "Enable modules",
  "Bộ hẹn giờ": "Timers",
  "Bộ khởi đầu": "Starter kits",
  "Bộ lọc thuộc tính (facets)": "Attribute facets",
  "Bộ thuộc tính": "Attribute sets",
  "CDP & phân khúc": "CDP & segments",
  "CRM — Khách hàng": "CRM — Customers",
  "Ca bán hàng": "Sales shifts",
  "Cam kết giao hàng": "Delivery promises",
  "Checklist kiểm chứng": "Verification checklists",
  "Chi nhánh & Local Pack": "Branches & Local Pack",
  "Chiến dịch": "Campaigns",
  "Chiến dịch chăm sóc": "Care campaigns",
  "Chiến dịch winback": "Winback campaigns",
  "Chiến lược & OKR": "Strategy & OKR",
  "Chu kỳ đánh giá": "Review cycles",
  "Chuyên mục tin tức": "News categories",
  "Chuyển hướng (redirect)": "Redirects",
  "Chuyển kho": "Stock transfers",
  "Chuỗi": "Chains",
  "Chính sách AI": "AI policy",
  "Chính sách bảo hành": "Warranty policies",
  "Chính sách phiên bản API": "API versioning policy",
  "Chạy báo cáo": "Run reports",
  "Chấm công": "Attendance",
  "Chấp nhận lời mời": "Accept invite",
  "Chất lượng gợi ý": "Suggestion quality",
  "Chỉ số (metrics)": "Metrics",
  "Chức danh": "Job titles",
  "Chứng từ": "Documents",
  "Core Web Vitals": "Core Web Vitals",
  "Cài đặt": "Settings",
  "Cài đặt hệ thống": "System settings",
  "MER Platform": "MER Platform",
  "Nội dung website": "Website content",
  "Lịch sử thay đổi": "Change history",
  "Biểu đồ": "Charts",
  "Lịch": "Calendar",
  "Nạp nội dung mặc định": "Load default content",
  "Tổng quan website": "Website overview",
  "Hộp thư khách hàng": "Customer inbox",
  "Bài viết": "Articles",
  "MER Tech — Sản phẩm": "MER Tech — Products",
  "MER Ăn Vặt — Món ăn": "MER An Vat — Dishes",
  "MER Rao Vặt — Tin đăng": "MER Rao Vat — Listings",
  "Hình ảnh": "Images",
  "Cài đặt giao diện & nội dung": "Interface & content settings",
  "Biên tập nội dung trang": "Site copy editor",
  "Lịch sử cài đặt": "Settings history",
  "Cổng thanh toán": "Payment Gateways",
  "Ví điện tử": "Wallet Payments",
  "Ngân hàng & VietQR": "Bank & VietQR Payments",
  "Tổng quan thanh toán": "Payments overview",
  "Kết nối thanh toán": "Payment connections",
  "Giao dịch thanh toán": "Payment transactions",
  "Hoàn tiền": "Refunds",
  "Sự kiện webhook": "Webhook events",
  "Mô phỏng thanh toán": "Payment simulator",
  "Phiên thanh toán": "Payment sessions",
  "Danh sách ngân hàng": "Banks",
  "Cài đặt SEO": "SEO settings",
  "Công nợ & Tài chính": "Receivables & Finance",
  "Công nợ phải thu": "Accounts receivable",
  "Công nợ phải trả": "Accounts payable",
  "Công thức / định lượng": "Recipes / BOM",
  "Công ty": "Companies",
  "Công việc": "Tasks",
  "Căn chỉnh mục tiêu": "Goal alignment",
  "Cảnh báo": "Alerts",
  "Cảnh báo SLA": "SLA alerts",
  "Cảnh báo giá": "Price alerts",
  "Cảnh báo hỏng hóc": "Breakdown alerts",
  "Cảnh báo lưu lượng": "Traffic alerts",
  "Cấp phát": "Provisioning",
  "Cấp quyền kế toán": "Accounting access grants",
  "Cấp tình trạng máy": "Machine status feed",
  "Cấu hình": "Configuration",
  "Cấu hình gói ngành": "Industry pack configuration",
  "Cấu hình tổ chức cửa hàng": "Store organisation setup",
  "Cổng khách hàng": "Customer portal",
  "Cổng kiểm tra SEO": "SEO check gateway",
  "Cổng nhà cung cấp": "Supplier portal",
  "Cờ tính năng": "Feature flags",
  "Cụm nội dung": "Content clusters",
  "Danh mục (SEO)": "Categories (SEO)",
  "Danh mục gói ngành": "Industry pack catalogue",
  "Danh mục kế toán phụ trách": "Assigned accounting catalogue",
  "Danh mục module": "Module catalogue",
  "Danh mục rao vặt": "Classified categories",
  "Danh mục sản phẩm": "Product catalogue",
  "Kho & sản phẩm": "Warehouse & products",
  "Danh mục": "Categories",
  "Thương hiệu": "Brands",
  "Thẻ": "Tags",
  "Thuộc tính": "Attributes",
  "Bộ sưu tập": "Collections",
  "Nhãn": "Labels",
  "MER Tech — Sản phẩm (Catalog)": "MER Tech — Products (Catalog)",
  "Dashboard so sánh kỳ": "Period comparison dashboard",
  "Doanh thu": "Revenue",
  "Dòng thời gian": "Timeline",
  "Dịch vụ & Đặt lịch": "Services & Booking",
  "Dịch vụ cung cấp": "Services offered",
  "Dự báo": "Forecasts",
  "Dự báo dòng tiền": "Cash-flow forecast",
  "Dự án": "Projects",
  "Dự án & Công việc": "Projects & Tasks",
  "Dự án bất động sản": "Real-estate projects",
  "Dựng website": "Site builder",
  "F&B": "F&B",
  "F&B & Bếp": "F&B & Kitchen",
  "Flash sale": "Flash sales",
  "Giao dịch liên công ty": "Intercompany transactions",
  "Giao hàng & COD": "Delivery & COD",
  "Giá trị": "Values",
  "Giá trị KPI": "KPI values",
  "Giỏ hàng bỏ quên": "Abandoned carts",
  "Giữ chỗ tồn kho": "Stock reservations",
  "Google Business Profile": "Google Business Profile",
  "Google Search Console": "Google Search Console",
  "Growth AI — Tăng trưởng": "Growth AI — Growth",
  "Gói bảo hành mở rộng": "Extended warranty plans",
  "Gói ngành": "Industry packs",
  "Gói truy vết": "Trace packages",
  "Gói website": "Website packs",
  "Gộp cấu hình mặc định": "Merge default configuration",
  "Gộp khách hàng trùng": "Merge duplicate customers",
  "Gợi ý AI": "AI suggestions",
  "Gợi ý bổ sung hàng": "Replenishment suggestions",
  "Gợi ý cất hàng": "Putaway suggestions",
  "Gợi ý nhập hàng": "Purchase suggestions",
  "Gợi ý nâng cấp": "Upgrade suggestions",
  "Gợi ý trả lời": "Reply suggestions",
  "Gợi ý xuất FEFO": "FEFO issue suggestions",
  "Hiệu suất & Hoa hồng": "Performance & Commission",
  "Hoa hồng": "Commission",
  "Hoa hồng phát sinh": "Commission accruals",
  "Hook mở rộng": "Extension hooks",
  "Hoá đơn": "Invoices",
  "Hoá đơn điện tử": "E-invoices",
  "Hoá đơn đầu vào": "Input invoices",
  "Hàng đợi hành động AI": "AI action queue",
  "Hành trình khách hàng": "Customer journeys",
  "Hãng vận chuyển": "Carriers",
  "Hướng dẫn thiết lập": "Setup guide",
  "Hệ thống": "System",
  "Hệ thống tài khoản": "Chart of accounts",
  "Hỏi đáp số liệu": "Data Q&A",
  "Hồ sơ sản phẩm đa kênh": "Omnichannel product profiles",
  "Hỗ trợ & Bảo hành": "Support & Warranty",
  "Hội thoại": "Conversations",
  "Hộp thư AI đa kênh": "Omnichannel AI inbox",
  "Hộp thư phê duyệt": "Approval inbox",
  "Hộp thư ưu tiên": "Priority inbox",
  "Hợp nhất báo cáo": "Consolidated reports",
  "Hợp nhất thời gian thực": "Real-time consolidation",
  "Hợp đồng lao động": "Employment contracts",
  "In nhãn vận đơn": "Shipping label printing",
  "KPI": "KPIs",
  "KPI nhân viên bán hàng": "Sales staff KPIs",
  "Kho & sản phẩm": "Inventory & Products",
  "Kho hàng": "Warehouses",
  "Kho vận (WMS)": "Warehouse (WMS)",
  "Khoá API": "API keys",
  "Khoá API website": "Website API keys",
  "Khu vực kho (zones)": "Warehouse zones",
  "Khu vực phục vụ": "Service areas",
  "Khung SLA giao hàng": "Delivery SLA frames",
  "Khuyến mãi FEFO": "FEFO promotions",
  "Khách hàng": "Customers",
  "Khách quan tâm": "Interested customers",
  "Không gian theo vai trò": "Role workspaces",
  "Không gian điều hành": "Executive workspace",
  "Khảo sát": "Surveys",
  "Kiểm kê luân phiên": "Cycle counts",
  "Kiểm toán SEO": "SEO audits",
  "Kiểm tra SEO": "SEO checks",
  "Kiểm tra sức khoẻ": "Health checks",
  "Kiểm tra thuế": "Tax checks",
  "Kênh bán": "Sales channels",
  "Kế hoạch cải tiến": "Improvement plans",
  "Kế hoạch sản xuất": "Production plans",
  "Kế toán": "Accounting",
  "Kế toán & tài chính": "Accounting & Finance",
  "Kết quả then chốt (KR)": "Key results (KR)",
  "Kịch bản chatbot": "Chatbot scenarios",
  "Kịch bản dự phóng": "Forecast scenarios",
  "Kỳ kế toán": "Accounting periods",
  "Kỳ lương": "Payroll runs",
  "Liên kết nội bộ": "Internal links",
  "Liên kết đặt lịch": "Booking links",
  "Logistics & Giao vận": "Logistics & Fulfilment",
  "Loại nội dung": "Content types",
  "Luật chọn kho xuất": "Warehouse allocation rules",
  "Luật cảnh báo": "Alert rules",
  "Luật hoa hồng": "Commission rules",
  "Luật tự động hoá": "Automation rules",
  "Luật xuất bản theo kênh": "Channel publishing rules",
  "Lô hàng": "Batches",
  "Lô hàng & hạn dùng": "Batches & expiry",
  "Lõi nền tảng": "Platform core",
  "Lược đồ quản trị (admin schema)": "Admin schema",
  "Lượt dùng voucher": "Voucher redemptions",
  "Lượt gửi webhook": "Webhook deliveries",
  "Lượt thực thi": "Executions",
  "Lệnh in tem": "Label print jobs",
  "Lệnh ngôn ngữ tự nhiên": "Natural-language commands",
  "Lệnh sản xuất": "Production orders",
  "Lịch báo cáo tự động": "Automated report schedules",
  "Lịch bảo trì": "Maintenance schedules",
  "Lịch hẹn dịch vụ": "Service appointments",
  "Lịch sử": "History",
  "Lịch sử chạy báo cáo": "Report run history",
  "Lịch sử tự động hoá": "Automation history",
  "Lịch thanh toán": "Payment schedules",
  "Marketing tự động": "Marketing automation",
  "Metadata dùng chung": "Shared metadata",
  "Metadata hàng loạt": "Bulk metadata",
  "Module của website": "Site modules",
  "Module nền tảng": "Platform modules",
  "Gói & quyền module": "Package & module entitlements",
  "Thiết kế giải pháp": "Solution composer",
  "Mua hàng": "Purchasing",
  "Mua lại / đổi trả tại quầy": "In-store buy-backs / returns",
  "Máy tính tiền (kết nối thuế)": "POS terminals (tax connection)",
  "Mô hình AI": "AI models",
  "Mẫu": "Templates",
  "Mẫu cổng phát hành": "Release gate templates",
  "Mẫu tem mã vạch": "Barcode label templates",
  "Mẫu vai trò": "Role templates",
  "Mời người dùng": "Invite users",
  "Mục nội dung": "Content entries",
  "Mục tiêu (Objectives)": "Objectives",
  "Mục tiêu cá nhân": "Personal goals",
  "Mức dùng AI": "AI usage",
  "Ngân sách": "Budgets",
  "Ngân sách vs thực tế": "Budget vs actual",
  "Người dùng & phân quyền": "Users & Permissions",
  "Người đăng tin": "Posters",
  "Đơn món Ăn Vặt (bếp)": "Food orders (kitchen)",
  "Khu vực & phí giao món": "Delivery zones & fees",
  "Ngưỡng cảnh báo hạn dùng": "Expiry alert thresholds",
  "Ngưỡng tồn kho": "Stock thresholds",
  "Nhà cung cấp": "Suppliers",
  "Nhà cung cấp tích hợp": "Integration providers",
  "Nhân sự": "People",
  "Nhân sự & Lương": "HR & Payroll",
  "Nhân viên": "Employees",
  "Nhận diện thương hiệu": "Branding",
  "Nhập dữ liệu": "Data import",
  "Nhập hàng từ nhà cung cấp": "Supplier receipts",
  "Nhật ký & Audit": "Logs & Audit",
  "Nhật ký AI": "AI logs",
  "Nhật ký audit": "Audit log",
  "Nhật ký quyết định": "Decision log",
  "Nhắc lịch": "Reminders",
  "Nhắc nợ tự động": "Automated debt reminders",
  "Omnichannel — Đa kênh": "Omnichannel",
  "PIM — Thuộc tính & nội dung": "PIM — Attributes & Content",
  "POS — Bán hàng tại quầy": "POS — Point of Sale",
  "Phiên bản": "Versions",
  "Phiên hỗ trợ": "Support sessions",
  "Phiên kiểm kê": "Stock count sessions",
  "Phiên livestream": "Livestream sessions",
  "Phiếu bếp": "Kitchen tickets",
  "Phiếu hỗ trợ": "Support tickets",
  "Phiếu hỗ trợ / bếp": "Support / kitchen tickets",
  "Phiếu nhập": "Goods receipts",
  "Phiếu nhập nháp (từ ASN)": "Draft receipts (from ASN)",
  "Phiếu xuất": "Goods issues",
  "Phân công": "Assignments",
  "Phân giải": "Resolution",
  "Phân khúc khách hàng": "Customer segments",
  "Phân rã định mức (BOM)": "BOM breakdown",
  "Phê duyệt": "Approvals",
  "Phòng ban": "Departments",
  "Plugin": "Plugins",
  "Prompt AI": "AI prompts",
  "Quay lui phiên bản": "Version rollback",
  "Quy tắc sinh SKU": "SKU generation rules",
  "Quy tắc tuỳ biến": "Custom rules",
  "Quyết toán thu hộ": "Agency collection settlements",
  "Quyết toán điểm chuỗi": "Chain points settlements",
  "Quyền": "Permissions",
  "Quét hạn dùng": "Expiry scans",
  "Quản trị nền tảng": "Platform admin",
  "Quản trị nội dung (CMS)": "Content management (CMS)",
  "Rủi ro giao trễ": "Late-delivery risks",
  "SDK mở rộng": "Extension SDK",
  "SEO danh mục": "Category SEO",
  "SEO nền tảng & Google": "Platform SEO & Google",
  "SEO sản phẩm": "Product SEO",
  "SEO địa phương": "Local SEO",
  "SSR / prerender & trạng thái HTTP": "SSR / prerender & HTTP status",
  "Schema / JSON-LD": "Schema / JSON-LD",
  "Searchbox sitelink": "Sitelinks searchbox",
  "Serial / IMEI": "Serial / IMEI",
  "Sitemap tổng hợp": "Sitemap index",
  "Slug dùng chung": "Shared slugs",
  "So sánh gói ngành": "Compare industry packs",
  "So sánh hãng vận chuyển": "Carrier comparison",
  "So sánh ngành (benchmark)": "Industry benchmarks",
  "Social & Livestream": "Social & Livestream",
  "Storefront": "Storefront",
  "Sản phẩm": "Products",
  "Sản xuất & Chất lượng": "Manufacturing & Quality",
  "Sẵn sàng Sitelinks": "Sitelinks readiness",
  "Số dư tồn kho": "Stock balances",
  "Sổ cái": "General ledger",
  "Sức khoẻ hệ thống": "System health",
  "Sự cố AI": "AI incidents",
  "Sự kiện": "Events",
  "Sự kiện mùa vụ": "Seasonal events",
  "Sự kiện đối tác": "Partner events",
  "Tenant (tổ chức thuê)": "Tenants",
  "Thanh toán": "Payments",
  "Thay đổi phá vỡ tương thích": "Breaking changes",
  "Theo dõi hành trình": "Journey tracking",
  "Theo dõi index": "Index tracking",
  "Thu cũ đổi mới": "Trade-in",
  "Thu hộ đại lý": "Agency collections",
  "Thông báo": "Notifications",
  "Tổng quan thông báo": "Notifications overview",
  "Cài đặt thông báo": "Notification settings",
  "Soạn thông báo": "Compose notification",
  "Đánh dấu đã đọc tất cả": "Mark all as read",
  "Thao tác hàng loạt": "Bulk actions",
  "Cập nhật mới nhất": "Latest updates",
  "Hộp thư thông báo": "Notification inbox",
  "Thông báo giao hàng (ASN)": "Advance shipping notices (ASN)",
  "Thông báo khách hàng": "Customer notifications",
  "Thư viện gói website": "Website pack library",
  "Thương hiệu của tổ chức tôi": "My organisation's brand",
  "Thẻ (tags)": "Tags",
  "Thẻ liệu trình": "Treatment cards",
  "Thời gian chờ": "Wait times",
  "Thực thể & dữ liệu cấu trúc": "Entities & structured data",
  "Tin nhắn": "Messages",
  "Tin nóng": "Breaking news",
  "Tin tuyển dụng": "Job postings",
  "Tin đăng": "Listings",
  "Tiến độ phát hành": "Release progress",
  "Tra cứu bảo hành": "Warranty lookup",
  "Tra cứu giá hiệu lực": "Effective price lookup",
  "Tra cứu mã vạch": "Barcode lookup",
  "Tra cứu tài sản": "Asset lookup",
  "Trang": "Pages",
  "Trang chủ": "Home",
  "Trang thu cũ (SEO)": "Trade-in pages (SEO)",
  "Trang thương hiệu (SEO)": "Brand pages (SEO)",
  "Trung tâm bảo hành": "Warranty centres",
  "Truy vết (traces)": "Traces",
  "Truy vết lô": "Batch traceability",
  "Trường dữ liệu": "Fields",
  "Trường tuỳ biến": "Custom fields",
  "Trả góp": "Instalments",
  "Trợ giá thu cũ": "Trade-in subsidies",
  "Trợ lý AI": "AI assistant",
  "Tuyến giao hàng": "Delivery routes",
  "Tuổi nợ": "Debt ageing",
  "Tuỳ chọn thông báo": "Notification preferences",
  "Tài khoản": "Accounts",
  "Tài khoản người dùng": "User accounts",
  "Tài liệu": "Documents",
  "Tài liệu & Phê duyệt": "Documents & Approvals",
  "Tài sản": "Assets",
  "Tài sản & Bảo trì": "Assets & Maintenance",
  "Tác vụ OCR": "OCR tasks",
  "Tác vụ lấy hàng": "Pick tasks",
  "Tìm kiếm nâng cao": "Advanced search",
  "Tích hợp": "Integrations",
  "Tích hợp & Hoá đơn điện tử": "Integrations & E-invoicing",
  "Tính năng": "Features",
  "Tồn kho": "Inventory",
  "Tổng hợp": "Summary",
  "Tổng hợp (rollup)": "Rollups",
  "Tổng hợp chu kỳ": "Cycle summaries",
  "Tổng quan": "Overview",
  "Khởi tạo dữ liệu nền": "Bootstrap base data",
  "Tuỳ chọn sản phẩm": "Product options",
  "Tài liệu API (OpenAPI)": "API reference (OpenAPI)",
  "Tổng quan SEO sản phẩm": "Product SEO overview",
  "Tổng quan chủ shop": "Shop owner overview",
  "Tổng quan cổng khách hàng": "Customer portal overview",
  "Tổng quan cổng nhà cung cấp": "Supplier portal overview",
  "Tổng quan nền tảng": "Platform overview",
  "Tổng quan tăng trưởng": "Growth overview",
  "Tổng quan vận hành": "Operations overview",
  "Tổng quan điều hành": "Executive overview",
  "Tự sửa feed": "Feed self-repair",
  "Tự động hoá & API": "Automation & API",
  "Vai trò & quyền": "Roles & permissions",
  "Vai trò công việc": "Job roles",
  "Việc cảnh báo": "Alert tasks",
  "Việc cần xử lý": "Action items",
  "Voucher": "Vouchers",
  "Ví": "Wallets",
  "Vòng đời": "Lifecycle",
  "Vùng địa lý": "Regions",
  "Vận hành": "Operations",
  "Vận hành kiến trúc": "Architecture operations",
  "Vận hành website": "Site operations",
  "Vận đơn": "Waybills",
  "Vị trí lưu trữ (bins)": "Storage bins",
  "Webhook vào": "Inbound webhooks",
  "Webhooks": "Webhooks",
  "Website": "Websites",
  "Website & Platform": "Website & Platform",
  "Website & nội dung": "Website & Content",
  "Tài chính": "Finance",
  "Website đang vận hành": "Live websites",
  "Widget dashboard": "Dashboard widgets",
  "Xem trước nhập dữ liệu": "Import preview",
  "Xuất bản hàng loạt": "Bulk publishing",
  "Xuất bản tin tức": "News publishing",
  "Xuất dữ liệu": "Data export",
  "Xác nhận đơn của NCC": "Supplier order confirmations",
  "Xác thực & phiên": "Authentication & sessions",
  "Xác thực email": "Email verification",
  "Yêu cầu bảo hành": "Warranty claims",
  "Ánh xạ SKU theo kênh": "Channel SKU mappings",
  "Đa công ty": "Multi-company",
  "Đa kênh": "Omnichannel",
  "Điều chuyển hàng": "Stock transfers",
  "Điều chỉnh tồn": "Stock adjustments",
  "Điểm mở rộng quản trị": "Admin extension points",
  "Điểm thưởng & hạng": "Loyalty points & tiers",
  "Đo lường pilot": "Pilot measurement",
  "Đánh giá dịch vụ": "Service reviews",
  "Đánh giá hiệu suất": "Performance reviews",
  "Đánh giá khuyến mãi": "Promotion reviews",
  "Đánh giá nhanh": "Quick reviews",
  "Đã cài đặt": "Installed",
  "Đăng ký tài khoản": "Register account",
  "Đăng ký đối tác": "Partner registration",
  "Đăng tin rao vặt": "Classifieds",
  "Đơn hàng": "Orders",
  "Đơn hàng của khách": "Customer orders",
  "Đơn lắp ráp": "Assembly orders",
  "Đơn mua hàng": "Purchase orders",
  "Đơn nghỉ phép": "Leave requests",
  "Đơn nháp từ chat": "Chat draft orders",
  "Đơn tại bàn": "Table orders",
  "Đơn đặt trước": "Pre-orders",
  "Đại lý": "Agencies",
  "Đặt hàng lại": "Reorders",
  "Đặt lịch của khách": "Customer bookings",
  "Đề xuất bút toán khấu hao": "Depreciation journal proposals",
  "Đề xuất hạch toán": "Posting proposals",
  "Định giá thu cũ": "Trade-in pricing",
  "Định giá thông minh": "Smart pricing",
  "Định mức nguyên liệu (BOM)": "Ingredient BOM",
  "Định nghĩa KPI": "KPI definitions",
  "Định nghĩa báo cáo": "Report definitions",
  "Đối chiếu liên công ty": "Intercompany reconciliation",
  "Đối chiếu ngân hàng": "Bank reconciliation",
  "Đối soát COD": "COD reconciliation",
  "Đối soát COD (logistics)": "COD reconciliation (logistics)",
  "Đối soát ngân hàng": "Bank reconciliation",
  "Đối tác & ứng dụng": "Partners & apps",
  "Đối tác thu hộ": "Agency collection partners",
  "Đối tượng dữ liệu": "Data objects",
  "Đối tượng tuỳ biến": "Custom objects",
  "Đồng bộ KPI": "KPI sync",
  "Đồng bộ giá đa kênh": "Omnichannel price sync",
  "Đồng bộ offline POS": "POS offline sync",
  "Đổi / trả của khách": "Customer returns",
  "Đổi / trả hàng": "Returns",
  "Động cơ tuỳ biến": "Customisation engine",
  "Đợt ký số": "Digital signing batches",
  "Đợt lấy hàng (pick wave)": "Pick waves",
  "Đợt nâng cấp": "Upgrade waves",
  "Đợt phát hành": "Releases",
  "Ưu đãi cá nhân hoá": "Personalised offers",
  "Ứng dụng gói ngành": "Apply industry pack",
  "Ứng viên": "Candidates"
};

// Locale entries collected while building modules, synced into the
// two locale files after module-menus.ts is written.
const menuLocaleEntries = [];
function enLabel(vi) {
  const en = LABEL_EN[vi];
  if (!en) throw new Error(`Menu label "${vi}" has no LABEL_EN English entry`);
  return en;
}

// ── Parse ROUTE_INVENTORY out of the contract test file ─────────────────────
const src = readFileSync(inventoryPath, "utf8");
const start = src.indexOf("ROUTE_INVENTORY");
if (start < 0) throw new Error("ROUTE_INVENTORY not found");
const body = src.slice(start);

const headers = [...body.matchAll(/(?:^|\],)\s{4}"?([a-z0-9-]+)"?:\s*\[/gm)].map(
  m => ({ slug: m[1], at: m.index })
);
const inventory = {};
headers.forEach((h, i) => {
  const seg = body.slice(h.at, i + 1 < headers.length ? headers[i + 1].at : body.length);
  const routes = [...seg.matchAll(/route\(\s*"(GET|POST|PUT|PATCH|DELETE)",\s*"([^"]+)",\s*"([^"]+)"/g)].map(
    m => ({ method: m[1], path: m[2], permission: m[3] })
  );
  inventory[h.slug] = routes;
});

const modules = Object.keys(inventory).map(slug => {
  const meta = MODULE_META[slug] || { title: slug, icon: "ri-apps-2-line", group: "system" };
  const routes = inventory[slug];
  const base = (() => {
    const orgRoute = routes.find(r => r.path.startsWith("/orgs/:orgId/"));
    if (!orgRoute) return "";
    return orgRoute.path.split("/")[3] || "";
  })();
  const groups = new Map();
  for (const r of routes) {
    const parts = r.path.split("/").filter(Boolean);
    const segment = r.path.startsWith("/orgs/:orgId/")
      ? parts[2] !== base
        ? parts[2]
        : parts[3] && !parts[3].startsWith(":")
          ? parts[3]
          : parts[2]
      : "root";
    if (!groups.has(segment)) groups.set(segment, []);
    groups.get(segment).push(r);
  }
  const allowlist = MENU_ALLOWLIST[slug];
  if (!allowlist) {
    console.warn(`WARN: module "${slug}" has no MENU_ALLOWLIST entry; all its sections stay out of the sidebar until curated.`);
  }
  const menuOrder = new Map((allowlist || []).map((id, i) => [id, i]));
  if (menuOrder.size !== (allowlist || []).length) {
    throw new Error(`MENU_ALLOWLIST["${slug}"] contains duplicate section ids`);
  }
  for (const id of menuOrder.keys()) {
    if (MENU_DENYLIST.test(id)) {
      throw new Error(`MENU_ALLOWLIST["${slug}"] must not contain docs/onboarding/auth-flow section "${id}"`);
    }
    const syntheticIds = new Set((SYNTHETIC_SECTIONS[slug] || []).map(x => x.id));
    if (!groups.has(id) && !syntheticIds.has(id)) {
      throw new Error(`MENU_ALLOWLIST["${slug}"] lists unknown section "${id}" (not in ROUTE_INVENTORY)`);
    }
  }
  const synthetics = SYNTHETIC_SECTIONS[slug] || [];
  const suppressed = new Set(
    synthetics.filter(x => x.suppressSource).map(x => x.sourceSegment)
  );
  const syntheticIds = new Set(synthetics.map(x => x.id));
  const submenus = [...groups.entries()]
    .filter(([segment]) => !suppressed.has(segment) && !syntheticIds.has(segment))
    .map(([segment, rs]) => {
    const labelVi =
      MENU_LABEL_OVERRIDES[`${slug}:${segment}`] || RESOURCE_LABELS[segment] || segment;
    const labelKey = `mer.menu.section.${slug}.${segment}`;
    const label = LABEL_EN[labelVi] || labelVi;
    menuLocaleEntries.push({ key: labelKey, en: label, vi: labelVi });
    return {
    id: segment,
    label,
    labelKey,
    kind: kindFor(slug, segment),
    path: `/modules/${slug}/${segment}`,
    inMenu: menuOrder.has(segment),
    endpoints: rs.map(r => ({ method: r.method, path: r.path, permission: r.permission })),
    };
  });
  for (const synthetic of synthetics) {
    const labelVi =
      MENU_LABEL_OVERRIDES[`${slug}:${synthetic.id}`] ||
      RESOURCE_LABELS[synthetic.id] ||
      synthetic.id;
    const labelKey = `mer.menu.section.${slug}.${synthetic.id}`;
    const label = LABEL_EN[labelVi] || labelVi;
    menuLocaleEntries.push({ key: labelKey, en: label, vi: labelVi });
    const sourceRoutes = groups.get(synthetic.sourceSegment);
    submenus.push({
      id: synthetic.id,
      label,
      labelKey,
      kind: synthetic.kind,
      path: synthetic.path || `/modules/${slug}/${synthetic.id}`,
      inMenu: menuOrder.has(synthetic.id),
      endpoints: sourceRoutes
        ? sourceRoutes.map(r => ({ method: r.method, path: r.path, permission: r.permission }))
        : synthetic.endpoints,
    });
  }
  // Sidebar items first, in curated allowlist order; hidden sections
  // after them by kind (stable sort keeps inventory order within a kind).
  const kindOrder = { functions: 0, settings: 1, configuration: 2, logs: 3 };
  submenus.sort((a, b) => {
    if (a.inMenu && b.inMenu) return menuOrder.get(a.id) - menuOrder.get(b.id);
    if (a.inMenu !== b.inMenu) return a.inMenu ? -1 : 1;
    return kindOrder[a.kind] - kindOrder[b.kind];
  });
  const titleKey = `mer.menu.module.${slug}`;
  const title = LABEL_EN[meta.title] || meta.title;
  menuLocaleEntries.push({ key: titleKey, en: title, vi: meta.title });
  return {
    slug,
    title,
    titleKey,
    icon: meta.icon,
    group: meta.group,
    apiBase: base ? `/orgs/:orgId/${base}` : "",
    routeCount: routes.length,
    submenus,
  };
});

for (const slug of Object.keys(MENU_ALLOWLIST)) {
  if (!modules.some(m => m.slug === slug)) {
    throw new Error(`MENU_ALLOWLIST lists unknown module "${slug}" (not in ROUTE_INVENTORY)`);
  }
}

// Deterministic ERP order: group order, then curated module order.
const groupRank = new Map(GROUP_ORDER.map((g, i) => [g, i]));
const moduleRank = new Map(MODULE_ORDER.map((slug, i) => [slug, i]));
modules.sort(
  (a, b) =>
    (groupRank.get(a.group) ?? GROUP_ORDER.length) -
      (groupRank.get(b.group) ?? GROUP_ORDER.length) ||
    (moduleRank.get(a.slug) ?? MODULE_ORDER.length) -
      (moduleRank.get(b.slug) ?? MODULE_ORDER.length)
);

const totalRoutes = modules.reduce((n, m) => n + m.routeCount, 0);
const totalSections = modules.reduce((n, m) => n + m.submenus.length, 0);
const totalMenuItems = modules.reduce(
  (n, m) => n + m.submenus.filter(sub => sub.inMenu).length,
  0
);

const GROUP_LABELS_EN = Object.fromEntries(
  Object.entries(GROUP_LABELS).map(([group, vi]) => [group, enLabel(vi)])
);
const GROUP_LABEL_KEYS = Object.fromEntries(
  GROUP_ORDER.map(group => [group, `mer.menu.group.${group}`])
);
for (const group of GROUP_ORDER) {
  menuLocaleEntries.push({
    key: GROUP_LABEL_KEYS[group],
    en: GROUP_LABELS_EN[group],
    vi: GROUP_LABELS[group],
  });
}

const out = `// ─────────────────────────────────────────────────────────────────────────────
// MODULE MENUS — generated by frontend/scripts/generate-module-menus.mjs
// from ROUTE_INVENTORY in tests/contract/module-groups.test.ts.
// DO NOT EDIT BY HAND. To change a label, a kind, or what the sidebar
// shows, edit the generator's MODULE_META / RESOURCE_LABELS /
// RESOURCE_KIND / MENU_ALLOWLIST tables and re-run it.
//
// One top-level menu per backend module (${modules.length} modules,
// ${totalRoutes} routes, ${totalSections} declared sections). Each
// section maps to a route under /modules/<slug>/<segment> and lists the
// exact ARCH-03 endpoints the screen consumes; kind: functions |
// settings | configuration | logs. Only sections with inMenu: true
// (${totalMenuItems} curated business functions) appear in the sidebar;
// the rest stay reachable by direct URL. Modules are ordered by
// MENU_GROUP_ORDER, then the generator's curated MODULE_ORDER.
// ─────────────────────────────────────────────────────────────────────────────

export type MenuKind = "functions" | "settings" | "configuration" | "logs";

export interface MenuEndpoint {
  method: string;
  path: string;
  permission: string;
}

export interface ModuleSubmenu {
  id: string;
  /** English label, retained as fallback data; render via t(labelKey). */
  label: string;
  labelKey: string;
  kind: MenuKind;
  path: string;
  /** Curated into the sidebar menu (MENU_ALLOWLIST in the generator). */
  inMenu: boolean;
  endpoints: MenuEndpoint[];
}

export interface ModuleMenu {
  slug: string;
  /** English title, retained as fallback data; render via t(titleKey). */
  title: string;
  titleKey: string;
  icon: string;
  group: string;
  apiBase: string;
  routeCount: number;
  submenus: ModuleSubmenu[];
}

/** English group labels (fallback data); render via MENU_GROUP_LABEL_KEYS. */
export const MENU_GROUP_LABELS: Record<string, string> = ${JSON.stringify(GROUP_LABELS_EN, null, 2)};

export const MENU_GROUP_LABEL_KEYS: Record<string, string> = ${JSON.stringify(GROUP_LABEL_KEYS, null, 2)};

export const MENU_GROUP_ORDER: string[] = ${JSON.stringify(GROUP_ORDER, null, 2)};

/** The curated sidebar items of a module, in display order. */
export const menuSubmenus = (mod: ModuleMenu): ModuleSubmenu[] =>
  mod.submenus.filter(s => s.inMenu);

export const MODULE_MENUS: ModuleMenu[] = ${JSON.stringify(modules, null, 2)};

export const findModuleMenu = (slug: string): ModuleMenu | undefined =>
  MODULE_MENUS.find(m => m.slug === slug);

export const findSubmenu = (
  slug: string,
  id: string
): { module: ModuleMenu; submenu: ModuleSubmenu } | undefined => {
  const module = findModuleMenu(slug);
  const submenu = module?.submenus.find(s => s.id === id);
  return module && submenu ? { module, submenu } : undefined;
};
`;

writeFileSync(outPath, out);

// Sync the generated mer.menu.{module,section,group}.* keys into the
// only two locale files (en = English source/fallback, vi = Vietnamese
// source tables above). Other keys — template, mer.* feature keys and
// hand-written shell keys like mer.menu.searchPlaceholder/pinned/badge*
// — are preserved.
for (const [lang, field] of [["en", "en"], ["vi", "vi"]]) {
  const localePath = resolve(
    here,
    `../src/components/Common/locales/${lang}.json`
  );
  const locale = JSON.parse(readFileSync(localePath, "utf8"));
  for (const key of Object.keys(locale)) {
    if (
      key.startsWith("mer.menu.module.") ||
      key.startsWith("mer.menu.section.") ||
      key.startsWith("mer.menu.group.")
    ) {
      delete locale[key];
    }
  }
  for (const entry of [...menuLocaleEntries].sort((a, b) =>
    a.key.localeCompare(b.key)
  )) {
    locale[entry.key] = entry[field];
  }
  writeFileSync(localePath, JSON.stringify(locale, null, 2) + "\n");
}
console.log(
  `Wrote ${outPath}: ${modules.length} modules, ${totalRoutes} routes, ${totalSections} sections, ${totalMenuItems} sidebar menu items.`
);
