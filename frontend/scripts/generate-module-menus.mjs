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
//     builder never has to guess the API.
//
// The MODULE_META / RESOURCE_KIND / MENU_ALLOWLIST tables are the only
// hand-maintained parts; labels are Vietnamese, matching the admin UI
// language (vi + en only).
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
  "multi-company": { title: "Đa công ty", icon: "ri-building-4-line", group: "finance" },
  "platform-admin": { title: "Quản trị nền tảng", icon: "ri-settings-3-line", group: "system" },
  "platform-seo": { title: "SEO nền tảng & Google", icon: "ri-search-eye-line", group: "website" },
  "industry-packs": { title: "Gói ngành", icon: "ri-stack-line", group: "website" },
  "automation-api": { title: "Tự động hoá & API", icon: "ri-robot-line", group: "system" },
  "ai-copilot": { title: "AI Copilot", icon: "ri-sparkling-2-line", group: "system" },
  "growth-ai": { title: "Growth AI — Tăng trưởng", icon: "ri-line-chart-line", group: "system" },
  catalog: { title: "Danh mục sản phẩm", icon: "ri-archive-line", group: "inventory" },
  "product-pim": { title: "PIM — Thuộc tính & nội dung", icon: "ri-database-2-line", group: "inventory" },
  "product-seo": { title: "SEO sản phẩm", icon: "ri-search-eye-line", group: "website" },
  omnichannel: { title: "Omnichannel — Đa kênh", icon: "ri-global-line", group: "sales" },
  accounting: { title: "Kế toán", icon: "ri-book-2-line", group: "finance" },
  "finance-receivables": { title: "Công nợ & Tài chính", icon: "ri-money-dollar-circle-line", group: "finance" },
  "integrations-invoicing": { title: "Tích hợp & Hoá đơn điện tử", icon: "ri-links-line", group: "finance" },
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
  "projects-tasks": { title: "Dự án & Công việc", icon: "ri-task-line", group: "operations" },
  "reporting-alerts": { title: "Báo cáo & Cảnh báo", icon: "ri-bar-chart-2-line", group: "reports" },
  "bi-budgeting": { title: "BI & Ngân sách", icon: "ri-pie-chart-2-line", group: "reports" },
  "documents-approvals": { title: "Tài liệu & Phê duyệt", icon: "ri-file-check-line", group: "operations" },
  "strategy-okr": { title: "Chiến lược & OKR", icon: "ri-focus-3-line", group: "reports" },
  "executive-workspace": { title: "Không gian điều hành", icon: "ri-dashboard-3-line", group: "reports" },
  "release-progress": { title: "Tiến độ phát hành", icon: "ri-rocket-2-line", group: "system" },
  "support-warranty": { title: "Hỗ trợ & Bảo hành", icon: "ri-shield-check-line", group: "customers" },
  "services-booking": { title: "Dịch vụ & Đặt lịch", icon: "ri-calendar-check-line", group: "operations" },
  "fnb-kitchen": { title: "F&B & Bếp", icon: "ri-restaurant-2-line", group: "operations" },
  "manufacturing-quality": { title: "Sản xuất & Chất lượng", icon: "ri-factory-line", group: "operations" },
  "assets-maintenance": { title: "Tài sản & Bảo trì", icon: "ri-tools-line", group: "operations" },
  "delivery-cod": { title: "Giao hàng & COD", icon: "ri-e-bike-2-line", group: "inventory" },
  "platform-core": { title: "Lõi nền tảng", icon: "ri-cpu-line", group: "website" },
  "site-builder": { title: "Dựng website", icon: "ri-layout-masonry-line", group: "website" },
  "content-cms": { title: "Quản trị nội dung (CMS)", icon: "ri-article-line", group: "website" },
  "headless-api": { title: "API Headless", icon: "ri-code-s-slash-line", group: "website" },
  "website-packs": { title: "Gói website", icon: "ri-window-line", group: "website" },
  "customization-engine": { title: "Động cơ tuỳ biến", icon: "ri-tools-line", group: "website" },
  "site-operations": { title: "Vận hành website", icon: "ri-server-line", group: "website" },
  "media-publishing": { title: "Xuất bản tin tức", icon: "ri-newspaper-line", group: "website" },
  "real-estate": { title: "Bất động sản", icon: "ri-building-line", group: "website" },
  classifieds: { title: "Đăng tin rao vặt", icon: "ri-advertisement-line", group: "website" },
  "extension-sdk": { title: "SDK mở rộng", icon: "ri-puzzle-2-line", group: "website" },
};

// Sidebar groups in professional ERP order (the "Tổng quan" header with
// Dashboard is rendered by LayoutMenuData above these groups).
const GROUP_LABELS = {
  sales: "Bán hàng",
  inventory: "Kho & sản phẩm",
  customers: "Khách hàng",
  finance: "Kế toán & tài chính",
  people: "Nhân sự",
  reports: "Báo cáo",
  operations: "Vận hành",
  website: "Website & Platform",
  system: "Hệ thống",
};

const GROUP_ORDER = Object.keys(GROUP_LABELS);

// Module order inside each group, as a human ERP would list them.
// Modules missing here sort after listed ones (stable, deterministic).
const MODULE_ORDER = [
  // Bán hàng
  "pos-sales", "omnichannel", "b2b-sales", "social-live-commerce", "trade-in", "marketing-automation",
  // Kho & sản phẩm
  "catalog", "catalog-inventory", "advanced-warehouse", "purchasing", "supplier-portal",
  "logistics-fulfilment", "delivery-cod", "product-pim",
  // Khách hàng
  "customer-crm", "customer-self-service", "support-warranty",
  // Kế toán & tài chính
  "accounting", "finance-receivables", "integrations-invoicing", "multi-company",
  // Nhân sự
  "hrm-payroll", "performance",
  // Báo cáo
  "executive-workspace", "reporting-alerts", "bi-budgeting", "strategy-okr",
  // Vận hành
  "projects-tasks", "documents-approvals", "services-booking", "fnb-kitchen",
  "manufacturing-quality", "assets-maintenance",
  // Website & Platform
  "site-builder", "content-cms", "website-packs", "media-publishing", "real-estate",
  "classifieds", "product-seo", "platform-seo", "industry-packs", "customization-engine",
  "headless-api", "extension-sdk", "site-operations", "platform-core",
  // Hệ thống
  "user-accounts", "platform-admin", "automation-api", "ai-copilot", "growth-ai",
  "audit-activity", "architecture-operations", "release-progress",
];

// Resource segment -> Vietnamese label (fallback: the raw segment).
const RESOURCE_LABELS = {
  root: "Tổng quan",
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
  returns: "Đổi / trả hàng",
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
};

// Resource segment -> kind overrides, per module where the generic
// heuristic would misclassify. kind: functions | settings | configuration | logs
const RESOURCE_KIND = {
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
  performance: { "commission-rules": "settings", "commission-accruals": "logs" },
  "finance-receivables": { "debt-reminders": "configuration" },
  omnichannel: { channels: "configuration", "price-sync": "configuration" },
  "social-live-commerce": {
    channels: "configuration",
    webhooks: "configuration",
    "chatbot-flows": "configuration",
    assignments: "logs",
    "draft-orders": "logs",
  },
  "integrations-invoicing": { providers: "configuration" },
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
  omnichannel: ["orders", "pre-orders", "channels"],
  "b2b-sales": ["quotations", "orders", "invoices", "dealer", "price-list"],
  "social-live-commerce": ["conversations", "live-sessions", "channels", "chatbot-flows"],
  "trade-in": ["valuations", "condition-grades", "subsidies"],
  "marketing-automation": ["campaigns", "vouchers", "flash-sales", "journeys"],
  // Kho & sản phẩm
  catalog: ["products"],
  "catalog-inventory": ["balances", "receipts", "issues", "transfers", "adjustments", "warehouses", "movements"],
  "advanced-warehouse": ["pick-tasks", "count-sessions", "assignments", "zones", "bins"],
  purchasing: ["orders", "suppliers", "receipts", "invoices"],
  "supplier-portal": ["purchase-orders", "asn", "payables", "documents"],
  "logistics-fulfilment": ["shipments", "tracking", "carriers", "cod-reconciliations"],
  "delivery-cod": ["deliveries", "cod", "fee-tables"],
  "product-pim": ["profiles", "variants", "attribute-sets", "price-lists"],
  // Khách hàng
  "customer-crm": ["customers", "segments", "winback-campaigns"],
  "customer-self-service": ["orders", "returns", "loyalty"],
  "support-warranty": ["claims", "tickets", "serials", "centers", "policy"],
  // Kế toán & tài chính
  accounting: ["journal-entries", "ledger", "trial-balance", "input-invoices", "accounts", "periods"],
  "finance-receivables": ["receivables", "payables", "payments", "aging", "bank-reconciliation", "installments", "cashflow-forecast"],
  "integrations-invoicing": ["einvoices", "payments", "cash-registers", "providers"],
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
  // Website & Platform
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
  "platform-core": ["modules", "site-modules", "flags"],
  // Hệ thống
  "user-accounts": ["user-accounts", "roles"],
  "platform-admin": ["root", "branding", "support-sessions"],
  "automation-api": ["rules", "api-keys", "webhooks", "executions"],
  "ai-copilot": ["ask", "forecasts", "suggestions"],
  "growth-ai": ["owner", "forecasts", "pricing"],
  "audit-activity": ["audit-logs", "alerts"],
  "architecture-operations": ["operations"],
  "release-progress": ["releases"],
};

// Section ids that must never be allowlisted, whatever the API surface
// grows: onboarding/guide/docs and auth-flow screens are reached from
// their own flows, not from an ERP sidebar.
const MENU_DENYLIST =
  /(^|-)(onboarding|guide|guides|docs|help|invite|accept-invite|verify-email|register|auth|starter-kit|import-preview)($|-)/;

// Per-module label overrides where the shared RESOURCE_LABELS entry is
// wrong or too generic for that module ("<module>:<section>").
const MENU_LABEL_OVERRIDES = {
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
  "industry-packs:industry-packs": "Danh mục gói ngành",
  "site-operations:operations": "Website đang vận hành",
  "automation-api:executions": "Lịch sử tự động hoá",
  "growth-ai:owner": "Tổng quan tăng trưởng",
  "growth-ai:policy": "Chính sách AI",
  "extension-sdk:policy": "Chính sách phiên bản API",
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
    if (!groups.has(id)) {
      throw new Error(`MENU_ALLOWLIST["${slug}"] lists unknown section "${id}" (not in ROUTE_INVENTORY)`);
    }
  }
  const submenus = [...groups.entries()].map(([segment, rs]) => ({
    id: segment,
    label: MENU_LABEL_OVERRIDES[`${slug}:${segment}`] || RESOURCE_LABELS[segment] || segment,
    kind: kindFor(slug, segment),
    path: `/modules/${slug}/${segment}`,
    inMenu: menuOrder.has(segment),
    endpoints: rs.map(r => ({ method: r.method, path: r.path, permission: r.permission })),
  }));
  // Sidebar items first, in curated allowlist order; hidden sections
  // after them by kind (stable sort keeps inventory order within a kind).
  const kindOrder = { functions: 0, settings: 1, configuration: 2, logs: 3 };
  submenus.sort((a, b) => {
    if (a.inMenu && b.inMenu) return menuOrder.get(a.id) - menuOrder.get(b.id);
    if (a.inMenu !== b.inMenu) return a.inMenu ? -1 : 1;
    return kindOrder[a.kind] - kindOrder[b.kind];
  });
  return {
    slug,
    title: meta.title,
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
  label: string;
  kind: MenuKind;
  path: string;
  /** Curated into the sidebar menu (MENU_ALLOWLIST in the generator). */
  inMenu: boolean;
  endpoints: MenuEndpoint[];
}

export interface ModuleMenu {
  slug: string;
  title: string;
  icon: string;
  group: string;
  apiBase: string;
  routeCount: number;
  submenus: ModuleSubmenu[];
}

export const MENU_GROUP_LABELS: Record<string, string> = ${JSON.stringify(GROUP_LABELS, null, 2)};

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
console.log(
  `Wrote ${outPath}: ${modules.length} modules, ${totalRoutes} routes, ${totalSections} sections, ${totalMenuItems} sidebar menu items.`
);
