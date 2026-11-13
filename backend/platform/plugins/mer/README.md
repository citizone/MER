# MER (Micro-Enterprise Resource) - Tài Liệu Kế Hoạch & Bản Đồ Tính Năng Toàn Diện

> **Hệ thống Quản trị Doanh nghiệp & Thương mại Điện tử Tích hợp MER v2**  
> Nền tảng: **Laravel 11 + Botble CMS + Vue 3 (Composition API / TypeScript) + RESTful API Engine v2 + Cron Scraper Pipeline**

---

## 1. Kiến Trúc Tổng Thể & Tài Nguyên Code Hiện Có

Plugin `mer` đóng vai trò là lõi mở rộng (Enterprise Extension Layer) cho Botble CMS / Ecommerce:

```
platform/plugins/mer/
├── config/                 # Cấu hình plugin & permissions
├── database/migrations/    # 5 Migrations quản lý bảng API, Endpoints, Scraper, Affiliate/MLM
├── resources/
│   ├── data/               # Cấu hình JSON hệ thống (features.json, default_endpoints.json [210 endpoints], categories...)
│   ├── js/                 # Giao diện Vue 3 + TypeScript
│   │   ├── components/     # Vue Shared Components (Card, Button, Modal, Table, Tabs...)
│   │   ├── components/pages/ # 15 Vue Page Components (Orders, Affiliate, Endpoints, Cron...)
│   │   └── services/       # Client API Services (merAdminClient, i18n, notify, excelHelper)
│   ├── lang/               # Đa ngôn ngữ đồng bộ song song (vi.json, en.json, vi/mer.php, en/mer.php)
│   └── views/              # Blade views nạp Vue Mount Shell (shell.blade.php, app.blade.php)
├── routes/                 # web.php (Admin Routes & Endpoints) + api.php & api/*.php (13 files route RESTful)
└── src/
    ├── Console/Commands/   # 14 Artisan Console Commands (Scraper, Sync, Organize, Clean, Settle)
    ├── Http/Controllers/   # 20 Admin Controllers + 10 Dedicated RESTful API Controllers (kết nối toàn diện 26 plugins)
    ├── Models/             # 5 Core Models (MerApiEndpoint, MerApiKey, MerApiLog, ScrapeSource, ScrapeLog)
    └── Services/           # 16 Business Logic Services (Affiliate, Scraper, FastImport, OpenApi...)
```

---

## 2. Bản Đồ Menu Cấp 1, Cấp 2, Cấp 3 & Tình Trạng Thực Tế

Trạng thái được chia làm 3 nhóm rõ ràng:
- :white_check_mark: **Đã Hoàn Thiện (100% Full-Stack)**: Đã có DB, Controller, Vue 3, i18n, Route hoạt động thực tế.
- :link: **Tích Hợp Sẵn (Botble Core)**: Liên kết trực tiếp vào các module chuẩn của Botble Ecommerce/CMS.
- :hourglass: **Chưa Xây Dựng (Placeholder Shell)**: Hiện đang dẫn tới trang giới thiệu tính năng `MerComingSoon.vue` thông qua `resources/data/features.json`.

| STT | Nhóm Cấp 1 | Menu Cấp 2 | Menu Cấp 3 / Chức năng | Route / URL | Trạng Thái | Thành Phần Mã Nguồn Liên Quan |
|:---:|---|---|---|---|:---:|---|
| **1** | **Dashboard** | **Bảng Điều Khiển** | Tổng quan hệ thống KPI | `mer.dashboard` | :white_check_mark: Hoàn thiện | `MerDashboard.vue`, `MerDashboardApp.vue` |
| | | | Phân tích & Biểu đồ chuyên sâu | `mer.feature/analytics` | :hourglass: Chưa làm | Shell `features.json`: `analytics` |
| | | | Cảnh báo & Việc cần xử lý | `mer.feature/alerts` | :hourglass: Chưa làm | Shell `features.json`: `alerts` |
| | | | Báo cáo cuối ngày (EOD) | `mer.feature/daily-report` | :hourglass: Chưa làm | Shell `features.json`: `daily-report` |
| **2** | **Đơn hàng** | **Quản Lý Đơn** | Tất cả đơn hàng | `mer.orders.index` | :white_check_mark: Hoàn thiện | `MerOrders.vue`, `MerOrderController.php` |
| | | | Đơn chờ xử lý (Pending) | `mer/orders?status=pending` | :white_check_mark: Hoàn thiện | Bộ lọc `pending` trong `MerOrders.vue` |
| | | | Đơn đang đóng gói (Processing)| `mer/orders?status=processing`| :white_check_mark: Hoàn thiện | Bộ lọc `processing` trong `MerOrders.vue` |
| | | | Đặt hàng nhanh (Quick Order) | `mer.orders.quick-create` | :white_check_mark: Hoàn thiện | Tab Quick Order trong `MerOrders.vue` |
| | | | Xuất Excel Shipper / COD | Export Helper | :white_check_mark: Hoàn thiện | `exportOrdersExcel()` trong `MerOrders.vue` |
| | | | Đặt hàng trước (Pre-order) | `mer.feature/pre-orders` | :hourglass: Chưa làm | Shell `features.json`: `pre-orders` |
| | | | Trả hàng & Hoàn tiền | `order_returns.index` | :link: Botble Core | Module Botble Order Returns |
| | | | Hóa đơn & Lịch sử thanh toán | `ecommerce.invoice.index` | :link: Botble Core | Module Botble Ecommerce Invoice |
| **3** | **Sản phẩm** | **Quản Lý Sản Phẩm**| Danh sách tất cả sản phẩm | `products.index` | :link: Botble Core | Module Botble Ecommerce Products |
| | | | Danh mục sản phẩm phân cấp | `product-categories.index`| :link: Botble Core | Module Botble Product Categories |
| | | | Thuộc tính & Biến thể SP | `product-attribute-sets.index`| :link: Botble Core | Module Botble Product Attribute Sets |
| | | | Đánh giá & Phản hồi SP | `reviews.index` | :link: Botble Core | Module Botble Reviews |
| | | | Đăng nhanh SP bằng AI & SEO | `mer.fast-import.index` | :white_check_mark: Hoàn thiện | `MerFastImport.vue`, `FastProductImportController.php` |
| | | | Combo & Gói sản phẩm | `mer.feature/product-combos` | :hourglass: Chưa làm | Shell `features.json`: `product-combos` |
| | | | Bảng giá đại lý / sỉ / thợ | `mer.feature/price-books` | :hourglass: Chưa làm | Shell `features.json`: `price-books` |
| **4** | **Kho hàng** | **Quản Trị Kho** | Nhập danh mục & Data JSON | `mer.import.index` | :white_check_mark: Hoàn thiện | `MerImport.vue`, `ImportController.php` |
| | | | Tồn kho toàn diện đa kho | `mer.feature/inventory-stock` | :hourglass: Chưa làm | Shell `features.json`: `inventory-stock` |
| | | | Xuất kho & Xuất hủy hư hỏng | `mer.feature/inventory-export` | :hourglass: Chưa làm | Shell `features.json`: `inventory-export` |
| | | | Chuyển kho nội bộ chi nhánh | `mer.feature/inventory-transfer` | :hourglass: Chưa làm | Shell `features.json`: `inventory-transfer` |
| | | | Kiểm kê kho định kỳ | `mer.feature/inventory-audit` | :hourglass: Chưa làm | Shell `features.json`: `inventory-audit` |
| | | | Quản lý Lô, Serial, IMEI | `mer.feature/inventory-batches` | :hourglass: Chưa làm | Shell `features.json`: `inventory-batches` |
| | | | Nhà cung cấp & Đối tác nguồn | `mer.feature/inventory-suppliers`| :hourglass: Chưa làm | Shell `features.json`: `inventory-suppliers` |
| **5** | **Khách hàng**| **Khách Hàng & CRM**| Danh sách khách hàng | `ecommerce/customers` | :link: Botble Core | Module Botble Customers |
| | | | Mã giảm giá & Voucher | `discounts.index` | :link: Botble Core | Module Botble Discounts |
| | | | Nhóm & Hạng thành viên | `mer.feature/customer-tiers` | :hourglass: Chưa làm | Shell `features.json`: `customer-tiers` |
| | | | Công nợ khách hàng phải thu | `mer.feature/customer-debts` | :hourglass: Chưa làm | Shell `features.json`: `customer-debts` |
| | | | Chăm sóc khách hàng & Nhật ký| `mer.feature/customer-care` | :hourglass: Chưa làm | Shell `features.json`: `customer-care` |
| **6** | **Tài chính** | **Dòng Tiền & Sổ Quỹ**| Sổ quỹ tiền mặt, ngân hàng | `mer.feature/finance-cashbook` | :hourglass: Chưa làm | Shell `features.json`: `finance-cashbook` |
| | | | Lập phiếu thu tiền | `mer.feature/finance-receipts` | :hourglass: Chưa làm | Shell `features.json`: `finance-receipts` |
| | | | Lập phiếu chi tiền | `mer.feature/finance-expenses` | :hourglass: Chưa làm | Shell `features.json`: `finance-expenses` |
| | | | Công nợ tổng hợp (Thu/Trả) | `mer.feature/finance-debts` | :hourglass: Chưa làm | Shell `features.json`: `finance-debts` |
| | | | Đối soát COD đơn vị vận chuyển| `mer.feature/finance-reconciliation`| :hourglass: Chưa làm | Shell `features.json`: `finance-reconciliation`|
| | | | Hóa đơn điện tử (e-Invoice) | `ecommerce.invoice.index` | :link: Botble Core | Module Botble Invoices |
| | | | Báo cáo thuế GTGT cơ bản | `mer.feature/finance-tax` | :hourglass: Chưa làm | Shell `features.json`: `finance-tax` |
| **7** | **Marketing** | **Affiliate & MLM** | Dashboard hoa hồng & KPI | `mer.affiliate.index` | :white_check_mark: Hoàn thiện | `MerAffiliate.vue`, `AffiliateCommissionService.php` |
| | | | Danh sách CTV & Cấp trên | `mer.affiliate.index?tab=affiliates` | :white_check_mark: Hoàn thiện | Tab Cộng tác viên |
| | | | Đơn hoa hồng & Tỷ lệ duyệt | `mer.affiliate.index?tab=commissions`| :white_check_mark: Hoàn thiện | Tab Đơn hoa hồng |
| | | | Duyệt rút tiền & Chi trả ví | `mer.affiliate.index?tab=withdrawals`| :white_check_mark: Hoàn thiện | Tab Rút tiền & Modal tạo lệnh |
| | | | Link tiếp thị & Tạo QR Code | `mer.affiliate.index?tab=campaigns` | :white_check_mark: Hoàn thiện | Tab Chiến dịch, Cookie 30 ngày |
| | | | Cây phả hệ đại lý (MLM Tree)| `mer.affiliate.index?tab=tree` | :white_check_mark: Hoàn thiện | Tab Cây Phả Hệ |
| | | | Cấu hình tỷ lệ hoa hồng V1/V2| `mer.affiliate.index?tab=rates` | :white_check_mark: Hoàn thiện | Tab Tỷ Lệ Hoa Hồng |
| | | | Điều kiện danh hiệu & Kho mini| `mer.affiliate.index?tab=badges` | :white_check_mark: Hoàn thiện | Tab Danh Hiệu & Kho |
| | | | Sổ cái ví điểm thưởng (Ledger)| `mer.affiliate.index?tab=ledger` | :white_check_mark: Hoàn thiện | Tab Sổ Cái Ví |
| | | | Quyết toán hoa hồng (14 ngày)| `mer.affiliate.settle` | :white_check_mark: Hoàn thiện | Nút Quyết Toán & Command `mer:settle-affiliate`|
| | | | Bán hàng đa sàn (Omnichannel)| `mer.feature/marketing-omnichannel` | :hourglass: Chưa làm | Shell `features.json`: `marketing-omnichannel` |
| **8** | **Nhân sự** | **Phân Quyền & Ca Kíp**| Danh sách tài khoản nhân viên| `users.index` | :link: Botble Core | Module Botble Core Users |
| | | | Quản lý quyền & Khóa API Key | `mer.permissions` | :white_check_mark: Hoàn thiện | `MerPermissions.vue`, `PermissionController.php` |
| | | | Ca làm việc & Chấm công | `mer.feature/hr-shifts` | :hourglass: Chưa làm | Shell `features.json`: `hr-shifts` |
| | | | Hoa hồng nhân viên kinh doanh| `mer.feature/hr-commission` | :hourglass: Chưa làm | Shell `features.json`: `hr-commission` |
| | | | Bảng lương cơ bản nhân viên | `mer.feature/hr-payroll` | :hourglass: Chưa làm | Shell `features.json`: `hr-payroll` |
| **9** | **Báo cáo** | **Báo Cáo Doanh Thu**| Báo cáo doanh số bán hàng | `ecommerce.report.index` | :link: Botble Core | Module Botble Ecommerce Reports |
| | | | Báo cáo Lãi Lỗ thực tế (P&L) | `mer.feature/reports-profit-loss` | :hourglass: Chưa làm | Shell `features.json`: `reports-profit-loss` |
| | | | Báo cáo Xuất Nhập Tồn kho | `mer.feature/reports-inventory` | :hourglass: Chưa làm | Shell `features.json`: `reports-inventory` |
| | | | Báo cáo Công nợ độc lập | `mer.feature/reports-debts` | :hourglass: Chưa làm | Shell `features.json`: `reports-debts` |
| | | | Báo cáo Khách hàng & LTV | `mer.feature/reports-customers` | :hourglass: Chưa làm | Shell `features.json`: `reports-customers` |
| | | | Báo cáo Hiệu suất Nhân viên | `mer.feature/reports-employees` | :hourglass: Chưa làm | Shell `features.json`: `reports-employees` |
| | | | Báo cáo Tiếp thị liên kết | `mer.feature/reports-affiliate` | :hourglass: Chưa làm | Shell `features.json`: `reports-affiliate` |
| **10**| **Cấu hình** | **Hệ Thống MER** | Cấu hình chung module & CORS | `mer.settings` | :white_check_mark: Hoàn thiện | `MerSettings.vue`, `SettingsController.php` |
| | | | RESTful API Engine v2 | `mer.apis.index` | :white_check_mark: Hoàn thiện | `MerEndpoints.vue`, `ApiEndpointController.php` |
| | | | Swagger UI Documentation | `/docs/v2` | :white_check_mark: Hoàn thiện | `DocV2Controller.php`, `OpenApiGeneratorService.php` |
| | | | Mobile / Web App REST APIs | `/api/v2/*` | :white_check_mark: Hoàn thiện | `ApiV2Controller.php`, `ApiContentExtensionController.php` |
| | | | Quản lý Cron Jobs & Server | `mer.cron.index` | :white_check_mark: Hoàn thiện | `MerCron.vue`, `CronJobController.php` |
| | | | Content Scraper tự động | `mer.scraper.index` | :white_check_mark: Hoàn thiện | `MerScraperIndex.vue`, `MerScraperForm.vue` |
| | | | Wifipro Scraper & SEO Engine | `mer.scrape-wifipro.index` | :white_check_mark: Hoàn thiện | `MerWifipro.vue`, `ScrapeWifiproController.php` |
| | | | Thông tin Cửa hàng / Tiền tệ | `ecommerce.settings` | :link: Botble Core | Module Botble Ecommerce Settings |
| | | | Phương thức Thanh toán | `payments.methods` | :link: Botble Core | Module Botble Payment Methods |
| | | | Vận chuyển & Phí giao hàng | `ecommerce.settings.shipping` | :link: Botble Core | Module Botble Shipping Settings |
| | | | Mẫu in hóa đơn, phiếu xuất kho| `mer.feature/settings-print-templates` | :hourglass: Chưa làm | Shell `features.json`: `settings-print-templates` |
| | | | Cấu hình Thông báo (Zalo/SMS)| `mer.feature/settings-notifications` | :hourglass: Chưa làm | Shell `features.json`: `settings-notifications` |

---

## 3. Hệ Thống 14 Artisan Commands Đã Xây Dựng (Background Automation)

Toàn bộ các lệnh Console tại `src/Console/Commands/` hỗ trợ tự động hóa vận hành:

1. `mer:scrape`: Thu thập bài viết tự động theo CSS Selector cấu hình.
2. `mer:scrape-shopcom`: Thu thập và đồng bộ thông tin linh kiện từ nguồn Shopcom.
3. `mer:scrape-wifipro`: Thu thập danh mục, bài viết, từ khóa SEO và thư viện ảnh từ Wifiprovn.
4. `mer:sync-shopcom-existing`: Quét và cập nhật giá, tồn kho cho sản phẩm đã tồn tại.
5. `mer:update-all-inventory`: Cập nhật đồng loạt trạng thái tồn kho thực tế.
6. `mer:fix-product-prices`: Rà soát và sửa lỗi giá bán, giá niêm yết bất hợp lý.
7. `mer:clean-posts`: Dọn dẹp các bài viết cào lỗi hoặc thiếu nội dung.
8. `mer:import-categories`: Nạp danh mục sản phẩm từ file JSON vào database.
9. `mer:organize-categories`: Chuẩn hóa cấu trúc danh mục, đường dẫn URL và meta tags.
10. `mer:organize-products`: Gán tự động danh mục, tag, thương hiệu và ảnh mặc định.
11. `mer:comprehensive-organize`: Tổ chức dữ liệu toàn diện (danh mục + sản phẩm + SEO).
12. `mer:deduplicate-collections`: Xử lý trùng lặp trong bộ sưu tập sản phẩm.
13. `mer:optimize-speed`: Tối ưu database, làm sạch cache và tăng tốc độ truy vấn.
14. `mer:settle-affiliate`: Quyết toán hoa hồng tự động cho các đơn hàng hoàn tất sau 14 ngày.

### 4. Trung Tâm Điều Hành E-Commerce MER (13 Phân Hệ Kết Nối Trực Tiếp)

Đã kết nối và đưa toàn bộ 13 phân hệ E-commerce vào MER để quản trị tập trung:

| STT | Phân Hệ Kết Nối | Icon / Badge | Dữ Liệu Thời Gian Thực | Thao Tác Trực Tiếp Từ MER |
|:---:|---|:---:|---|---|
| **1** | **Sản phẩm (Products)** | `ti ti-box` / Xanh dương | Tổng SP, SP còn hàng, SP hết hàng | Quản lý danh mục sản phẩm, biến thể, giá bán |
| **2** | **Danh mục (Categories)** | `ti ti-category` / Tím | Tổng số danh mục, cấp cha/con | Quản lý cây phân cấp danh mục & SEO |
| **3** | **Thuộc tính (Attributes)** | `ti ti-adjustments-horizontal` / Cyan | Bộ thuộc tính & giá trị thuộc tính | Thiết lập màu sắc, kích thước, dung lượng |
| **4** | **Đánh giá (Reviews)** | `ti ti-star` / Vàng | Tổng đánh giá, đánh giá chờ duyệt, sao TB | Duyệt nhận xét, phản hồi khách hàng |
| **5** | **Khách hàng (Customers)** | `ti ti-users` / Xanh lá | Tổng khách hàng, khách mới (30 ngày qua) | Quản lý hồ sơ, địa chỉ, đơn mua |
| **6** | **Khuyến mãi (Discounts)** | `ti ti-ticket` / Cam | Tổng mã giảm giá, voucher đang chạy | Tạo coupon, flash sale, giảm giá theo đơn |
| **7** | **Hóa đơn (Invoices)** | `ti ti-file-certificate` / Teal | Tổng hóa đơn, hóa đơn đã thu tiền, tổng tiền | Xuất chứng từ hóa đơn bán hàng |
| **8** | **Hoàn trả (Returns)** | `ti ti-receipt-refund` / Đỏ | Tổng yêu cầu đổi trả, đơn đang chờ duyệt | Xử lý yêu cầu trả hàng, hoàn tiền ví |
| **9** | **Thanh toán (Payments)** | `ti ti-credit-card` / Indigo | Cổng thanh toán, giao dịch hoàn tất | Cấu hình VNPAY, Momo, COD, Ngân hàng |
| **10**| **Vận chuyển (Shipping)** | `ti ti-truck` / Chanh | Đơn vị vận chuyển, bảng quy tắc cước | Thiết lập bưu cục, phí giao theo tỉnh/quận |
| **11**| **Nhân sự (Users)** | `ti ti-user-check` / Đen xám | Tài khoản quản trị, nhân viên | Phân quyền vai trò, khóa truy cập |
| **12**| **Cấu hình Cửa hàng (Ecommerce)**| `ti ti-building-store` / Hồng | Tên shop, đơn vị tiền tệ mặc định (₫) | Thiết lập email, kho gửi, thông tin thương hiệu |
| **13**| **Báo cáo (Reports)** | `ti ti-report-analytics` / Azure | Doanh số tổng hợp, biểu đồ tăng trưởng | Xem báo cáo tài chính, sản phẩm bán chạy |

- **Backend Pre-hydration**: `MerAdminDataController::getEcommerceHubData()` tự động nạp số liệu trực tiếp vào HTML shell.
- **Dedicated Route**: `GET /admin/mer/ecommerce-hub/data` cung cấp dữ liệu JSON đầy đủ cho client.
- **Frontend Reactive Hub**: Card Grid tương tác có bộ lọc tìm kiếm tức thì trên cả `MerDashboard.vue` và `MerDashboardApp.vue`.

---

## 4. Bản Đồ Toàn Diện 26 Plugins Trong Backend (`platform/plugins`) & Kiến Trúc Tích Hợp MER

Toàn bộ 26 Plugins tại thư mục `backend/platform/plugins/` đã được tích hợp và quy hoạch đồng bộ vào hệ sinh thái Plugin MER:

| STT | Tên Plugin | Thư Mục | Chức Năng Nghiệp Vụ Chính | Trạng Thái Tích Hợp | Controller / Engine Xử Lý | Nhóm RESTful API v2 Phục Vụ |
|:---:|---|---|---|:---:|---|---|
| **1** | **analytics** | `plugins/analytics` | Thống kê Google Analytics GA4 (sessions, users, pageviews, bounce rate, top pages, referrers, browsers) | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php` | `GET /api/v2/analytics/*`, `POST /api/v2/analytics/settings` |
| **2** | **audit-log** | `plugins/audit-log` | Ghi vết hành động người dùng (CRUD, Login, IP, User Agent), dọn dẹp nhật ký | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php`, `ApiV2Controller.php` | `GET/DELETE /api/v2/audit-logs`, `GET /api/v2/audit-logs/{id}` |
| **3** | **backup** | `plugins/backup` | Sao lưu database & media, khôi phục snapshot (restore), tải về ZIP/SQL, xóa bản sao lưu | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php`, `ApiV2Controller.php` | `GET /api/v2/backups`, `POST run`, `POST restore`, `DELETE`, `GET download` |
| **4** | **block** | `plugins/block` | Khối nội dung tĩnh HTML/Blocks, shortcodes, widget động | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/blocks` |
| **5** | **blog** | `plugins/blog` | Tin tức, bài viết, danh mục bài viết, gắn thẻ tags, tác giả | :white_check_mark: Hoàn thiện | `ApiV2Controller.php`, `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/posts`, `post-categories`, `tags` |
| **6** | **captcha** | `plugins/captcha` | Bảo mật chống spam: Google reCAPTCHA v2/v3, Turnstile, thuật toán Math Captcha API cho mobile | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php` | `GET/POST /api/v2/captcha/settings`, `GET math`, `POST verify` |
| **7** | **contact** | `plugins/contact` | Hòm thư liên hệ khách hàng, cập nhật trạng thái đã xem, gửi email trả lời trực tiếp | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php`, `ApiContentExtensionController.php` | `GET/POST /api/v2/contacts`, `PUT status`, `POST reply` |
| **8** | **custom-field**| `plugins/custom-field`| Quản trị trường dữ liệu động tùy biến (Field Groups & Field Items) gán cho Post, Page, Product | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php`, `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/custom-fields/groups`, `items` |
| **9** | **ecommerce** | `plugins/ecommerce` | Lõi E-Commerce toàn diện (Sản phẩm, Đơn hàng, Khách hàng, Giảm giá, Hóa đơn, Đánh giá, Vận chuyển, Thuế, Tiền tệ) | :white_check_mark: Hoàn thiện | `MerEcommerceApiController.php`, `ApiV2Controller.php`, `MerOrderController.php` | `GET/POST/PUT/DELETE /api/v2/ecommerce/*`, `products`, `orders`... |
| **10**| **faq** | `plugins/faq` | Danh mục câu hỏi thường gặp và danh sách hỏi đáp | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/faqs`, `faq-categories` |
| **11**| **fob-comment**| `plugins/fob-comment` | Bình luận bài viết, xếp hạng, kiểm duyệt duyệt/ẩn, ngăn chặn spam | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST /api/v2/comments`, `PUT moderate`, `DELETE` |
| **12**| **gallery** | `plugins/gallery` | Thư viện hình ảnh, album ảnh, trình chiếu media | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/galleries` |
| **13**| **language** | `plugins/language` | Quản lý đa ngôn ngữ hệ thống, kích hoạt ngôn ngữ, thiết lập ngôn ngữ mặc định | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php`, `ApiPluginExtensionsController.php` | `GET /api/v2/languages`, `POST /api/v2/languages/set-default` |
| **14**| **language-advanced**| `plugins/language-advanced`| Dịch sâu từng trường thuộc tính dữ liệu theo model trong DB (`*_translations`) | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php` | `GET/POST /api/v2/language-advanced/translations` |
| **15**| **location** | `plugins/location` | Địa giới hành chính: Quốc gia, Tỉnh/Thành, Quận/Huyện, cây phân cấp địa phương | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php`, `ApiV2Controller.php` | `GET /api/v2/locations/countries`, `states`, `cities`, `tree` |
| **16**| **marketplace** | `plugins/marketplace` | Sàn thương mại đa người bán: Cửa hàng vendor, doanh thu gian hàng, yêu cầu rút tiền | :white_check_mark: Hoàn thiện | `ApiMarketplaceController.php` | `GET /api/v2/marketplace/stores`, `withdrawals`, `revenues` |
| **17**| **mer** | `plugins/mer` | Lõi điều hành tài nguyên MER: API Engine v2, API Keys & Rate limiting, Logging, Crons, Scrapers, Affiliate 14 ngày, Fast Import | :white_check_mark: Hoàn thiện | Toàn bộ Controllers & Services MER | `GET/POST/PUT/DELETE /api/v2/mer/*`, `/api/v2/affiliate/*`, `/api/v2/scrapers/*` |
| **18**| **newsletter** | `plugins/newsletter` | Quản lý danh sách email khách hàng đăng ký nhận bản tin tiếp thị | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST/DELETE /api/v2/newsletters` |
| **19**| **payment** | `plugins/payment` | Nhật ký giao dịch thanh toán, quản lý cổng thanh toán, trạng thái đơn | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/PUT /api/v2/payments`, `payments/gateways` |
| **20**| **paypal** | `plugins/paypal` | Cổng thanh toán quốc tế PayPal, cấu hình credentials & webhook IPN | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `POST /api/v2/payments/gateways/paypal`, `webhooks/paypal` |
| **21**| **request-log** | `plugins/request-log` | Ghi nhận lỗi truy cập HTTP 404/500, truy vết IP và User Agent | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/DELETE /api/v2/request-logs` |
| **22**| **simple-slider**| `plugins/simple-slider`| Banner Slider ảnh động và Slider Items, hiệu ứng chuyển trang | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/sliders`, `sliders/{id}/items` |
| **23**| **social-login**| `plugins/social-login` | Đăng nhập mạng xã hội SSO (Google, Facebook, Apple, GitHub, X, LinkedIn), sinh OAuth URL & Callback | :white_check_mark: Hoàn thiện | `ApiPluginExtensionsController.php` | `GET /api/v2/social-login/providers`, `settings`, `GET auth-url`, `POST callback` |
| **24**| **stripe** | `plugins/stripe` | Cổng thanh toán quốc tế Stripe, cấu hình API keys & webhook | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `POST /api/v2/payments/gateways/stripe`, `webhooks/stripe` |
| **25**| **testimonial** | `plugins/testimonial` | Đánh giá & lời chứng thực khách hàng (avatar, công ty, sao đánh giá) | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/POST/PUT/DELETE /api/v2/testimonials` |
| **26**| **translation** | `plugins/translation` | Quản trị bộ từ điển dịch đa ngôn ngữ giao diện (Locales, Theme & Plugin strings) | :white_check_mark: Hoàn thiện | `ApiContentExtensionController.php` | `GET/PUT /api/v2/translations/{locale}`, `locales` |

---

## 5. Thống Kê Hệ Thống RESTful API Engine v2 Xây Dựng Cho MER (210 Endpoints)

Hệ thống MER RESTful API v2 được xây dựng theo tiêu chuẩn quốc tế OpenAPI 3.0 với các đặc tính kỹ thuật vượt trội:
- **Tự động sinh tài liệu Swagger UI tương tác**: Truy cập tại `/docs/v2`.
- **Cơ chế xác thực linh hoạt**: Hỗ trợ đồng thời MER API Key Header (`x-api-key`), Bearer Token (Laravel Sanctum), và Public Endpoints.
- **Hệ thống Kiểm soát & Bảo vệ**: Giới hạn tần suất gọi (Rate Limiting), ghi nhật ký truy vết chi tiết (`MerApiLog`), bật/tắt endpoint tức thì không cần deploy code.
- **Quản lý Endpoints qua UI**: Giao diện Vue 3 `MerEndpoints.vue` cho phép cấu hình phân quyền và theo dõi lưu lượng thời gian thực.

### Thống Kê Chi Tiết 28 Nhóm Chức Năng RESTful API Mới Bổ Sung Từ 26 Plugins:

1. **Nhóm Analytics (Google Analytics GA4)**:
   - `GET /api/v2/analytics/general`: Thống kê sessions, users, pageviews, bounce rate theo chu kỳ.
   - `GET /api/v2/analytics/top-pages`: Danh sách URL có lưu lượng xem cao nhất.
   - `GET /api/v2/analytics/referrers`: Danh sách nguồn giới thiệu truy cập (Google, Facebook, Direct).
   - `GET /api/v2/analytics/browsers`: Tỷ lệ trình duyệt và thiết bị truy cập.
   - `GET /api/v2/analytics/settings`: Kiểm tra Property ID và trạng thái file JSON Service Account.
   - `POST /api/v2/analytics/settings`: Cập nhật cấu hình GA4 credentials.

2. **Nhóm Captcha & Anti-Spam Security**:
   - `GET /api/v2/captcha/settings`: Kiểm tra trạng thái bật/tắt, phân loại v2/v3/turnstile và Site Key.
   - `POST /api/v2/captcha/settings`: Cập nhật cấu hình khóa bảo mật Captcha.
   - `GET /api/v2/captcha/math`: Sinh thử thách toán học ngẫu nhiên kèm token mã hóa cho Mobile / SPA.
   - `POST /api/v2/captcha/verify`: Xác minh đáp án Math Captcha hoặc Google reCAPTCHA token.

3. **Nhóm Social Login (OAuth 2.0 SSO)**:
   - `GET /api/v2/social-login/providers`: Lấy danh sách 6 kênh OAuth (Google, Facebook, Apple, GitHub, X, LinkedIn) kèm trạng thái kích hoạt.
   - `GET /api/v2/social-login/settings`: Cấu hình chi tiết toàn bộ các kênh social login.
   - `POST /api/v2/social-login/settings`: Cập nhật Client ID và Secret Key cho từng mạng xã hội.
   - `GET /api/v2/social-login/auth-url/{provider}`: Tạo đường dẫn OAuth redirect cho frontend và mobile.
   - `POST /api/v2/social-login/callback/{provider}`: Tiếp nhận Authorization Code hoặc Access Token từ provider.

4. **Nhóm Translations Nâng Cao (Language Advanced)**:
   - `GET /api/v2/language-advanced/translations`: Truy vấn thuộc tính đa ngôn ngữ theo model, ID bản ghi và locale.
   - `POST /api/v2/language-advanced/translations`: Lưu hoặc cập nhật thuộc tính bản dịch vào bảng `{table}_translations`.

5. **Nhóm Backups Nâng Cao (System Snapshot Operations)**:
   - `POST /api/v2/backups/{folder}/restore`: Khôi phục toàn bộ database và media uploads từ bản sao lưu.
   - `DELETE /api/v2/backups/{folder}`: Xóa bản sao lưu khỏi hệ thống lưu trữ.
   - `GET /api/v2/backups/{folder}/download`: Tải về file nén ZIP hoặc SQL của snapshot.

6. **Nhóm Audit Logs Nâng Cao (Security Auditing)**:
   - `GET /api/v2/audit-logs/{id}`: Xem chi tiết một bản ghi truy vết người dùng.
   - `DELETE /api/v2/audit-logs`: Xóa toàn bộ hoặc dọn dẹp các bản ghi nhật ký thao tác cũ.

7. **Nhóm Contacts CRM Nâng Cao (Customer Interaction)**:
   - `PUT /api/v2/contacts/{id}/status`: Cập nhật trạng thái thư liên hệ (read, unread).
   - `POST /api/v2/contacts/{id}/reply`: Gửi email phản hồi trực tiếp cho khách hàng từ MER.

8. **Nhóm Custom Fields Mở Rộng (Dynamic Metadata Schema)**:
   - `GET /api/v2/custom-fields/groups`: Lấy danh sách nhóm trường mở rộng kèm field items.
   - `GET /api/v2/custom-fields/groups/{id}`: Xem chi tiết một nhóm trường.
   - `POST /api/v2/custom-fields/groups`: Tạo nhóm trường mới kèm quy tắc rules gán cho Model.
   - `PUT /api/v2/custom-fields/groups/{id}`: Cập nhật nhóm trường.
   - `DELETE /api/v2/custom-fields/groups/{id}`: Xóa nhóm trường và các trường con liên kết.
   - `POST /api/v2/custom-fields/groups/{id}/items`: Đồng bộ danh sách các trường con (Field Items).

---

## 6. Kế Hoạch Chi Tiết & Phân Rã Micro-Tasks Các Chức Năng Chưa Làm

Dưới đây là kế hoạch phân rã chi tiết thành từng **Micro-task** cụ thể theo 6 gói công việc (Work Packages) để bạn dễ dàng bắt đầu triển khai từng bước:

---

### GÓI 1: Quản Trị Kho Hàng & Tồn Kho Nâng Cao (Ưu Tiên 1 - Nghiệp Vụ Bán Lẻ)

#### Task 1.1: Quản lý Tồn kho Toàn diện (`inventory-stock`)
- [ ] **1.1.1 (DB)**: Tạo migration `mer_inventory_warehouses` (id, name, address, phone, is_default) và `mer_inventory_stocks` (product_id, warehouse_id, quantity, hold_quantity, min_alert, location_code).
- [ ] **1.1.2 (Backend)**: Tạo Model `MerWarehouse`, `MerStock` và Controller `InventoryStockController.php`:
  - API `GET /admin/mer/inventory/stock-data`: Trả về danh sách linh kiện kèm số lượng tồn, giá trị tồn (quantity * cost_price).
  - API `POST /admin/mer/inventory/quick-adjust`: Cập nhật nhanh số lượng tồn kho thực tế kèm ghi chú lý do.
- [ ] **1.1.3 (Frontend)**: Xây dựng `MerInventoryStock.vue`:
  - Thống kê KPI: Tổng mặt hàng, Tổng lượng tồn, Số mặt hàng sắp hết (dưới `min_alert`), Tổng giá trị kho.
  - Bảng sản phẩm: SKU, Tên, Danh mục, Tồn khả dụng, Đang giữ, Cảnh báo badge đỏ.
  - Modal điều chỉnh tồn kho tức thì (Popup chỉnh số lượng).
- [ ] **1.1.4 (Route & Menu)**: Trỏ menu `cms-plugins-mer-inventory-stock` sang `mer.inventory.stock`.

#### Task 1.2: Xuất Kho & Xuất Hủy Hư Hỏng (`inventory-export`)
- [ ] **1.2.1 (DB)**: Tạo migration `mer_inventory_exports` (id, code, export_type: 'sales'|'damage'|'return_supplier', warehouse_id, total_amount, reason, creator_id).
- [ ] **1.2.2 (Backend)**: Logic trừ tồn kho khi lập phiếu xuất hủy hoặc xuất mẫu kỹ thuật.
- [ ] **1.2.3 (Frontend)**: Xây dựng `MerInventoryExport.vue`: Bảng danh sách phiếu xuất và Form lập phiếu xuất vật tư.

#### Task 1.3: Chuyển Kho Nội Bộ & Kiểm Kê (`inventory-transfer` & `inventory-audit`)
- [ ] **1.3.1 (Transfer)**: Lập phiếu điều chuyển hàng hóa giữa các kho / chi nhánh kèm trạng thái `Đang chuyển` -> `Đã nhận`.
- [ ] **1.3.2 (Audit)**: Tạo phiếu kiểm kê thực tế: So sánh số liệu hệ thống và số lượng đếm thực tế, tự động sinh phiếu điều chỉnh chênh lệch.

#### Task 1.4: Quản lý Nhà Cung Cấp & Lô Serial/IMEI (`inventory-suppliers` & `inventory-batches`)
- [ ] **1.4.1 (Suppliers)**: Quản lý danh bạ nhà cung cấp phụ tùng/thiết bị, công nợ phải trả NCC.
- [ ] **1.4.2 (Batches/Serial)**: Theo dõi từng thiết bị theo mã Serial/IMEI riêng biệt để phục vụ bảo hành.

---

### GÓI 2: Quản Trị Tài Chính & Sổ Quỹ Tiền Mặt / COD (Ưu Tiên 2 - Dòng Tiền)

#### Task 2.1: Sổ Quỹ Tiền Mặt & Ngân Hàng (`finance-cashbook`)
- [ ] **2.1.1 (DB)**: Tạo migration `mer_cashbook_transactions`:
  - `id`, `code` (PT0001 / PC0001)
  - `type` ('receipt' = Thu, 'expense' = Chi)
  - `fund_type` ('cash' = Tiền mặt, 'bank' = Ngân hàng)
  - `amount` (Số tiền VNĐ)
  - `category` (Thu tiền bán hàng, Thu nợ khách, Chi tiền hàng, Chi thuê mặt bằng, Chi lương...)
  - `reference_type`, `reference_id` (Liên kết mã đơn hàng COD nếu có)
  - `payer_recipient` (Người nộp / Người nhận)
  - `created_by`, `note`
- [ ] **2.1.2 (Backend)**: Tạo `CashbookController.php` cung cấp dữ liệu biến động dòng tiền, tính số dư đầu kỳ, tổng thu, tổng chi, số dư cuối kỳ.
- [ ] **2.1.3 (Frontend)**: Xây dựng `MerCashbook.vue`:
  - Thẻ KPI: Quỹ tiền mặt, Quỹ ngân hàng, Tổng quỹ khả dụng.
  - Bảng sổ quỹ: Phân biệt dòng tiền màu Xanh lá (Thu) / Đỏ (Chi), lọc theo khoảng ngày.
  - Xuất Excel Sổ Quỹ Bán Lẻ.

#### Task 2.2: Phiếu Thu & Phiếu Chi Rời (`finance-receipts` & `finance-expenses`)
- [ ] **2.2.1**: Form tạo nhanh Phiếu Thu / Phiếu Chi với các nhóm lý do định sẵn.
- [ ] **2.2.2 (Auto Trigger)**: Khi đơn hàng trong `MerOrders.vue` được chuyển sang `completed`, hệ thống tự động sinh 1 Phiếu Thu (COD) vào sổ quỹ.

#### Task 2.3: Đối Soát COD Đơn Vị Vận Chuyển (`finance-reconciliation`)
- [ ] **2.3.1 (Excel Import)**: Cho phép tải lên file Excel bảng kê đối soát tiền COD từ bưu điện (GHTK, Viettel Post, GHN).
- [ ] **2.3.2 (Auto Match)**: So khớp tự động theo Mã Đơn Hàng: Đánh dấu đơn đã thanh toán COD và phát hiện lệch tiền cước/tiền thu hộ.

---

### GÓI 3: Khách Hàng, Hạng Thành Viên & Quản Lý Công Nợ (Ưu Tiên 3)

#### Task 3.1: Hạng Thành Viên & Chiết Khấu Tự Động (`customer-tiers`)
- [ ] **3.1.1 (DB)**: Tạo migration `mer_customer_tiers` (name: Bạc/Vàng/Kim Cương, min_spent, discount_percent, badge_color).
- [ ] **3.1.2 (Backend)**: Tự động tính toán tổng chi tiêu của khách hàng từ các đơn hoàn tất để tự động thăng hạng.
- [ ] **3.1.3 (Frontend)**: Xây dựng `MerCustomerTiers.vue` cấu hình mức thăng hạng.
- [ ] **3.1.4 (Áp dụng)**: Khi tạo đơn trong `MerOrders.vue`, tự động áp dụng % chiết khấu thành viên theo số điện thoại khách hàng.

#### Task 3.2: Quản lý Công Nợ Khách Hàng Phải Thu (`customer-debts`)
- [ ] **3.2.1 (DB)**: Bảng `mer_customer_debt_ledgers` theo dõi các đơn hàng cho nợ/gối đầu.
- [ ] **3.2.2 (Frontend)**: Xây dựng `MerCustomerDebts.vue`:
  - Thống kê: Tổng công nợ phải thu, Nợ trong hạn, Nợ quá hạn.
  - Danh sách khách nợ, nút "Ghi nhận trả nợ" (tự động tạo phiếu thu vào sổ quỹ).

#### Task 3.3: Chăm Sóc Khách Hàng & Nhật Ký Tương Tác (`customer-care`)
- [ ] **3.3.1**: Lưu trữ lịch sử liên hệ, khiếu nại, phản hồi kỹ thuật của khách hàng theo số điện thoại.

---

### GÓI 4: Sản Phẩm Mở Rộng: Combo, Bảng Giá & Đặt Hàng Trước (Ưu Tiên 4)

#### Task 4.1: Combo & Gói Sản Phẩm (`product-combos`)
- [ ] **4.1.1 (DB & Logic)**: Bảng `mer_product_combos` (combo_id, item_product_id, quantity).
- [ ] **4.1.2 (Frontend)**: Xây dựng `MerProductCombos.vue`: Đóng gói bộ linh kiện (ví dụ: Bộ phát Wifi + Nguồn + Dây mạng) với giá combo rẻ hơn mua lẻ.

#### Task 4.2: Bảng Giá Riêng Cho Đại Lý / Thợ Kỹ Thuật (`price-books`)
- [ ] **4.2.1**: Cho phép thiết lập bảng giá ưu đãi theo nhóm khách hàng (Bảng giá bán lẻ, Bảng giá thợ, Bảng giá sỉ đại lý).

#### Task 4.3: Đặt Hàng Trước Cho Mặt Hàng Hot / Hiếm (`pre-orders`)
- [ ] **4.3.1**: Nhận đặt trước các sản phẩm linh kiện sắp về kho, ghi nhận tiền đặt cọc và tự động thông báo khi hàng về kho.

---

### GÓI 5: Báo Cáo Doanh Nghiệp & Biểu Đồ Phân Tích Chuyên Sâu (Ưu Tiên 5)

#### Task 5.1: Biểu Đồ Phân Tích Chuyên Sâu (`analytics`)
- [ ] **5.1.1 (Service)**: Xây dựng `AnalyticsService.php` tổng hợp dữ liệu:
  - Doanh thu theo khung giờ (0h - 24h) để tối ưu giờ chạy quảng cáo / đăng bài.
  - Tỷ lệ hoàn đơn theo 63 tỉnh thành.
  - Tỷ trọng doanh thu theo từng danh mục thiết bị.
- [ ] **5.1.2 (Frontend)**: Xây dựng `MerAnalytics.vue` sử dụng thư viện Chart.js hoặc ApexCharts trực quan hóa dữ liệu.

#### Task 5.2: Báo Cáo Cuối Ngày Dành Cho Chủ Cửa Hàng (`daily-report`)
- [ ] **5.2.1**: Xây dựng `MerDailyReport.vue`:
  - Xem nhanh kết quả kinh doanh trong ngày: Số đơn tạo mới, Số đơn đã giao, Tiền mặt thực thu, Tiền bưu điện còn giữ, Sản phẩm bán chạy nhất hôm nay.
  - Hỗ trợ nút in nhanh "Báo Cáo Kết Ca".

#### Task 5.3: Báo Cáo Lãi Lỗ Thực Tế (`reports-profit-loss`)
- [ ] **5.3.1**: Công thức: `Lợi nhuận ròng = Doanh thu bán lẻ - Giá vốn hàng bán (COGS) - Chi phí vận hành sổ quỹ - Hoa hồng Affiliate đã chi`.

---

### GÓI 6: Tiện Ích Vận Hành & Bán Hàng Đa Sàn (Ưu Tiên 6)

#### Task 6.1: Mẫu In Hóa Đơn & Mã Vạch (`settings-print-templates`)
- [ ] **6.1.1**: Tùy biến mẫu in hóa đơn khổ K80 (máy in nhiệt) và A4/A5 cho đơn hàng giao đi.
- [ ] **6.1.2**: In tem nhãn mã vạch (Barcode / QR) dán lên linh kiện.

#### Task 6.2: Cấu Hình Thông Báo Tự Động (`settings-notifications`)
- [ ] **6.2.1**: Tự động gửi tin nhắn Zalo ZNS / SMS Brandname khi đơn hàng được tạo hoặc giao thành công.

#### Task 6.3: Bán Hàng Đa Sàn Omnichannel (`marketing-omnichannel`)
- [ ] **6.3.1**: Chuẩn bị kiến trúc Webhook đồng bộ đơn hàng từ Shopee / TikTok Shop về trung tâm xử lý đơn MER.

---

## 5. Quy Chuẩn Kỹ Thuật Khi Triển Khai Task Mới

1. **Chuẩn Đặt Tên**:
   - Backend Controller: `platform/plugins/mer/src/Http/Controllers/[Module]Controller.php`.
   - Data Method: Đăng ký tại `MerAdminDataController.php` hoặc Controller riêng với response JSON chuẩn `{ error: bool, data: any, message: string }`.
   - Frontend Vue: `platform/plugins/mer/resources/js/components/pages/Mer[Module].vue`.
2. **Chuẩn Đa Ngôn Ngữ (i18n)**:
   - Tuyệt đối không set cứng chuỗi tiếng Việt/Anh trực tiếp trên template hoặc alert/confirm.
   - Luôn sử dụng `{{ t('key_name', 'Chuỗi hiển thị') }}` và `t('key_name', 'Chuỗi hiển thị')`.
   - Cập nhật song song cả 2 file `platform/plugins/mer/resources/lang/vi.json` và `en.json`.
3. **Quy Trình Kiểm Tra & Biên Dịch**:
   - Sau khi tạo/sửa file Vue hoặc TypeScript: Chạy `npm run prod` để build bundle vào `platform/plugins/mer/public/js/mer-app.js`.
   - Kiểm tra log console để đảm bảo không có cảnh báo TypeScript hay lỗi cú pháp.
