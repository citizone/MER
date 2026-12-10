#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// generate-module-menus.mjs — derives frontend/src/config/module-menus.ts
// from the backend ROUTE_INVENTORY (tests/contract/module-groups.test.ts).
//
// Why: the admin navigation must mirror the REAL REST surface of every
// backend module (ARCH-03 / ARCH-18), not a hand-maintained guess. When a
// backend batch adds routes, re-run this script and the menu map updates:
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
// The MODULE_META / RESOURCE_KIND tables are the only hand-maintained
// parts; labels are Vietnamese, matching the admin UI language.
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
  "multi-company": { title: "Đa công ty", icon: "ri-building-4-line", group: "system" },
  "platform-admin": { title: "Quản trị nền tảng", icon: "ri-settings-3-line", group: "system" },
  "platform-seo": { title: "SEO nền tảng & Google", icon: "ri-search-eye-line", group: "system" },
  "industry-packs": { title: "Gói ngành", icon: "ri-stack-line", group: "system" },
  "automation-api": { title: "Tự động hoá & API", icon: "ri-robot-line", group: "system" },
  "ai-copilot": { title: "AI Copilot", icon: "ri-sparkling-2-line", group: "system" },
  "growth-ai": { title: "Growth AI — Tăng trưởng", icon: "ri-line-chart-line", group: "system" },
  catalog: { title: "Danh mục sản phẩm", icon: "ri-archive-line", group: "ecommerce" },
  "product-pim": { title: "PIM — Thuộc tính & nội dung", icon: "ri-database-2-line", group: "ecommerce" },
  "product-seo": { title: "SEO sản phẩm", icon: "ri-search-eye-line", group: "ecommerce" },
  omnichannel: { title: "Omnichannel — Đa kênh", icon: "ri-global-line", group: "ecommerce" },
  accounting: { title: "Kế toán", icon: "ri-book-2-line", group: "finance" },
  "finance-receivables": { title: "Công nợ & Tài chính", icon: "ri-money-dollar-circle-line", group: "finance" },
  "integrations-invoicing": { title: "Tích hợp & Hoá đơn điện tử", icon: "ri-links-line", group: "finance" },
  "customer-crm": { title: "CRM — Khách hàng", icon: "ri-team-line", group: "sales" },
  "pos-sales": { title: "POS — Bán hàng tại quầy", icon: "ri-store-2-line", group: "sales" },
  "b2b-sales": { title: "Bán sỉ B2B", icon: "ri-briefcase-4-line", group: "sales" },
  "customer-self-service": { title: "Cổng khách hàng", icon: "ri-customer-service-2-line", group: "sales" },
  "marketing-automation": { title: "Marketing tự động", icon: "ri-megaphone-line", group: "sales" },
  "trade-in": { title: "Thu cũ đổi mới", icon: "ri-swap-box-line", group: "sales" },
  "social-live-commerce": { title: "Social & Livestream", icon: "ri-live-line", group: "sales" },
  "catalog-inventory": { title: "Tồn kho", icon: "ri-inbox-archive-line", group: "supply" },
  purchasing: { title: "Mua hàng", icon: "ri-shopping-cart-2-line", group: "supply" },
  "supplier-portal": { title: "Cổng nhà cung cấp", icon: "ri-truck-line", group: "supply" },
  "advanced-warehouse": { title: "Kho vận (WMS)", icon: "ri-layout-grid-line", group: "supply" },
  "logistics-fulfilment": { title: "Logistics & Giao vận", icon: "ri-route-line", group: "supply" },
  "hrm-payroll": { title: "Nhân sự & Lương", icon: "ri-user-star-line", group: "people" },
  performance: { title: "Hiệu suất & Hoa hồng", icon: "ri-line-chart-line", group: "people" },
  "projects-tasks": { title: "Dự án & Công việc", icon: "ri-task-line", group: "operations" },
  "reporting-alerts": { title: "Báo cáo & Cảnh báo", icon: "ri-bar-chart-2-line", group: "operations" },
  "bi-budgeting": { title: "BI & Ngân sách", icon: "ri-pie-chart-2-line", group: "operations" },
  "documents-approvals": { title: "Tài liệu & Phê duyệt", icon: "ri-file-check-line", group: "operations" },
  "strategy-okr": { title: "Chiến lược & OKR", icon: "ri-focus-3-line", group: "operations" },
  "executive-workspace": { title: "Không gian điều hành", icon: "ri-dashboard-3-line", group: "operations" },
  "release-progress": { title: "Tiến độ phát hành", icon: "ri-rocket-2-line", group: "operations" },
  "support-warranty": { title: "Hỗ trợ & Bảo hành", icon: "ri-shield-check-line", group: "operations" },
  "services-booking": { title: "Dịch vụ & Đặt lịch", icon: "ri-calendar-check-line", group: "industry" },
  "fnb-kitchen": { title: "F&B & Bếp", icon: "ri-restaurant-2-line", group: "industry" },
  "manufacturing-quality": { title: "Sản xuất & Chất lượng", icon: "ri-factory-line", group: "industry" },
  "assets-maintenance": { title: "Tài sản & Bảo trì", icon: "ri-tools-line", group: "industry" },
  "delivery-cod": { title: "Giao hàng & COD", icon: "ri-e-bike-2-line", group: "industry" },
  "platform-core": { title: "Lõi nền tảng", icon: "ri-cpu-line", group: "system" },
  "site-builder": { title: "Dựng website", icon: "ri-layout-masonry-line", group: "system" },
  "content-cms": { title: "Quản trị nội dung (CMS)", icon: "ri-article-line", group: "system" },
  "headless-api": { title: "API Headless", icon: "ri-code-s-slash-line", group: "system" },
  "website-packs": { title: "Gói website", icon: "ri-window-line", group: "system" },
  "customization-engine": { title: "Động cơ tuỳ biến", icon: "ri-tools-line", group: "system" },
  "site-operations": { title: "Vận hành website", icon: "ri-server-line", group: "system" },
  "media-publishing": { title: "Xuất bản tin tức", icon: "ri-newspaper-line", group: "system" },
  "real-estate": { title: "Bất động sản", icon: "ri-building-line", group: "system" },
  classifieds: { title: "Đăng tin rao vặt", icon: "ri-advertisement-line", group: "system" },
  "extension-sdk": { title: "SDK mở rộng", icon: "ri-puzzle-2-line", group: "system" },
};

const GROUP_LABELS = {
  system: "Hệ thống",
  ecommerce: "Thương mại điện tử",
  finance: "Tài chính",
  sales: "Bán hàng",
  supply: "Cung ứng & Kho",
  people: "Nhân sự",
  operations: "Vận hành",
  industry: "Ngành dọc",
};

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
  const submenus = [...groups.entries()].map(([segment, rs]) => ({
    id: segment,
    label: RESOURCE_LABELS[segment] || segment,
    kind: kindFor(slug, segment),
    path: `/modules/${slug}/${segment}`,
    endpoints: rs.map(r => ({ method: r.method, path: r.path, permission: r.permission })),
  }));
  const kindOrder = { functions: 0, settings: 1, configuration: 2, logs: 3 };
  submenus.sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind]);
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

const totalRoutes = modules.reduce((n, m) => n + m.routeCount, 0);

const out = `// ─────────────────────────────────────────────────────────────────────────────
// MODULE MENUS — generated by frontend/scripts/generate-module-menus.mjs
// from ROUTE_INVENTORY in tests/contract/module-groups.test.ts.
// DO NOT EDIT BY HAND. To change a label or a kind, edit the generator's
// MODULE_META / RESOURCE_LABELS / RESOURCE_KIND tables and re-run it.
//
// One top-level menu per backend module (${modules.length} modules,
// ${totalRoutes} routes). Each submenu maps to a route under
// /modules/<slug>/<segment> and lists the exact ARCH-03 endpoints the
// screen consumes. kind: functions | settings | configuration | logs.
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
  `Wrote ${outPath}: ${modules.length} modules, ${totalRoutes} routes, ${modules.reduce(
    (n, m) => n + m.submenus.length,
    0
  )} submenus.`
);
