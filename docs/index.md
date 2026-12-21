# MER — Mục lục tài liệu

> Cổng vào duy nhất của `docs/`. File này và `docs/modules/*.md` được sinh tự động
> bằng `node scripts/generate-module-docs.mjs` từ catalog + route inventory trong code;
> mô tả viết tay nằm ở `scripts/module-docs-data.json`. Đừng sửa tay file đã sinh.

## Tổng quan

MER gồm hai mục tiêu trên cùng một nền tảng: **MER ERP** (phần mềm bán hàng/quản trị doanh nghiệp) và **MER Platform** (nền tảng dựng website cho khách theo CORE + pack ngành, không xây lại admin). Hiện có **67 module** thuộc **8 nhóm (A–H)**, tổng **1585 API route** (nguồn: `ROUTE_INVENTORY`).

Cách đọc: xem bảng nhóm dưới đây để biết nhóm nào phục vụ việc gì → mở file module trong nhóm để xem nhiệm vụ, chức năng, API, phụ thuộc và vị trí code của đúng module đó → tài liệu vận hành/chuẩn/ADR nằm ở mục cuối trang.

## Nhóm module

| Nhóm | Tên nhóm | Phục vụ việc gì | Module | Route |
| --- | --- | --- | ---: | ---: |
| A | Điều hành & chiến lược | Ban điều hành theo dõi mục tiêu/OKR, chỉ số tổng hợp và tiến độ phát hành để ra quyết định. | 3 | 50 |
| B | Nhân sự | Quản lý nhân viên, chấm công, lương và đánh giá hiệu suất. | 2 | 82 |
| C | Tài chính & kế toán | Sổ sách kế toán, công nợ/dòng tiền, hoá đơn và tích hợp tài chính. | 6 | 126 |
| D | Bán hàng & khách hàng | Bán tại quầy/đa kênh/B2B, chăm sóc khách hàng, marketing và các nghiệp vụ bán hàng theo ngành (dịch vụ, F&B, giao hàng COD). | 15 | 302 |
| E | Sản phẩm, kho & chuỗi cung ứng | Danh mục sản phẩm/PIM/SEO, tồn kho, mua hàng, kho nâng cao, giao vận và sản xuất. | 12 | 314 |
| F | Vận hành & quản trị nội bộ | Dự án/công việc, tài liệu phê duyệt, tài sản, hỗ trợ bảo hành, báo cáo và ngân sách. | 6 | 153 |
| G | Nền tảng hệ thống & tăng trưởng | Tài khoản/phân quyền, kiểm toán, đa công ty, tự động hoá/API, AI và quản trị nền tảng/SEO. | 11 | 322 |
| H | MER Platform & Website | Dựng và vận hành website khách hàng trên CORE + pack ngành/blueprint, tuỳ biến không fork lõi, headless API và extension SDK. | 12 | 236 |

### Nhóm A — Điều hành & chiến lược (3 module)

Ban điều hành theo dõi mục tiêu/OKR, chỉ số tổng hợp và tiến độ phát hành để ra quyết định.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [Executive Workspace — Không gian điều hành](modules/executive-workspace.md) | extended | 13 | Lớp đọc và điều phối dành cho lãnh đạo, tổng hợp số liệu trực tiếp từ các module sở hữu dữ liệu thay vì tạo nguồn sự thật thứ hai. Mỗi vai trò có không gian làm việc riêng gồm widget, menu và hành động được cấu hình sẵn. |
| [Release Progress — Tiến độ phát hành](modules/release-progress.md) | extended | 18 | Theo dõi mỗi đợt phát hành như một đơn vị bàn giao có phiên bản, quyết định bởi các cổng chất lượng (quality gate) có ký xác nhận kèm bằng chứng. Tiến độ là tổng hợp xác định từ trạng thái các cổng. |
| [Strategy & OKR — Chiến lược & OKR](modules/strategy-okr.md) | extended | 19 | Quản trị mục tiêu chiến lược theo chu kỳ: mục tiêu, kết quả then chốt (KR) và sáng kiến liên kết, với tiến độ tính từ giá trị gốc, mục tiêu và giá trị hiện tại. Module cũng lưu nhật ký quyết định điều hành để rà soát kết quả sau này. |

### Nhóm B — Nhân sự (2 module)

Quản lý nhân viên, chấm công, lương và đánh giá hiệu suất.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [HRM & Payroll — Nhân sự & Lương](modules/hrm-payroll.md) | core | 49 | Sở hữu dữ liệu gốc nhân sự và bảng lương hàng tháng: phòng ban, chức danh, nhân viên, hợp đồng, chấm công, nghỉ phép. Kỳ lương tạo phiếu lương cho từng nhân viên và hạch toán chi phí vào sổ kế toán. |
| [Performance — Hiệu suất & Hoa hồng](modules/performance.md) | extended | 33 | Vận hành nhịp đánh giá hiệu suất của doanh nghiệp: chu kỳ đánh giá, mục tiêu/KPI theo nhân viên, tự đánh giá và đánh giá của quản lý. Điểm cuối có trọng số kèm xếp loại và lịch sử đánh giá từng nhân viên. |

### Nhóm C — Tài chính & kế toán (6 module)

Sổ sách kế toán, công nợ/dòng tiền, hoá đơn và tích hợp tài chính.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [Accounting — Kế toán](modules/accounting.md) | core | 11 | Sổ cái kép nơi mọi dòng tiền hội tụ: các module nguồn phát sự kiện, kế toán ghi bút toán chuẩn hoá, cân đối nợ/có và truy vết về chứng từ gốc. Đây là sổ sách chính thức cho các module tài chính và báo cáo. |
| [Bank QR Payments — Ngân hàng & VietQR](modules/bank-qr-payments.md) | extended | 15 | Thanh toán ngân hàng và QR cho checkout/POS/đơn hàng qua VNPay, VietQR, SePay và payOS, với đối soát chuyển khoản tự động và xử lý ngoại lệ có kiểm soát. |
| [Finance Receivables — Công nợ & Tài chính](modules/finance-receivables.md) | core | 37 | Sở hữu sổ phụ phải thu/phải trả: ai nợ doanh nghiệp, doanh nghiệp nợ ai, hạn nào và thanh toán tất toán ra sao. Mọi biến động tiền đều được hạch toán sang sổ cái kế toán. |
| [Integrations & Invoicing — Tích hợp & Hoá đơn điện tử](modules/integrations-invoicing.md) | extended | 25 | Mô hình hoá những gì diễn ra ngoài quầy thu ngân: giao dịch cổng thanh toán sau mỗi khoản thẻ/QR/ví, đối soát với sao kê nhà cung cấp, và hoá đơn điện tử lập từ chứng từ gốc, phát hành qua bộ chuyển đổi nhà cung cấp. |
| [Payment Gateways — Cổng thanh toán](modules/payment-gateways.md) | extended | 26 | Lõi thanh toán dùng chung cho MER: quản lý kết nối cổng thanh toán, giao dịch, hoàn tiền, webhook và đối soát cho mọi kênh bán, để module ví và ngân hàng/QR dùng chung một máy trạng thái thay vì nhân bản logic. |
| [Wallet Payments — Ví điện tử](modules/wallet-payments.md) | extended | 12 | Thanh toán ví điện tử cho checkout/POS/đơn hàng qua MoMo và ZaloPay theo đúng giao thức sandbox/production chính thức, dùng chung lõi payment-gateways. |

### Nhóm D — Bán hàng & khách hàng (15 module)

Bán tại quầy/đa kênh/B2B, chăm sóc khách hàng, marketing và các nghiệp vụ bán hàng theo ngành (dịch vụ, F&B, giao hàng COD).

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [B2B Sales — Bán sỉ B2B](modules/b2b-sales.md) | core | 21 | Quản lý bán hàng doanh nghiệp theo thỏa thuận, từ báo giá, giao hàng đến hóa đơn công nợ và theo dõi thanh toán. |
| [Commerce Cart — Commerce Cart — Giỏ hàng](modules/commerce-cart.md) | core | 15 | Giỏ hàng kiểu Botble cho khách vãng lai và khách hàng: thêm/sửa/xóa dòng, coupon, gộp giỏ khi đăng nhập, giỏ bỏ quên và khôi phục. |
| [Commerce Checkout — Commerce Checkout — Thanh toán một bước](modules/commerce-checkout.md) | core | 7 | Thanh toán một bước kiểu Botble: thông tin khách, địa chỉ, vận chuyển và thanh toán trên một trang, đặt hàng chống trùng. |
| [Commerce Orders — Commerce Orders — Đơn hàng online](modules/commerce-orders.md) | core | 11 | Quản lý đơn hàng online kiểu Botble: vòng đời trạng thái, vận đơn, đổi/trả, hủy đơn và dashboard doanh thu. |
| [Commerce Transactions — Commerce Transactions — Giao dịch](modules/commerce-transactions.md) | core | 9 | Sổ giao dịch gắn đơn hàng kiểu Botble: thu tiền, hoàn tiền, thu COD, đối soát và liên kết cổng thanh toán. |
| [Customer CRM — CRM — Khách hàng](modules/customer-crm.md) | core | 35 | Quản lý hồ sơ khách hàng dùng chung cho mọi kênh bán, gồm liên hệ, phân khúc, điểm thưởng, hạng thành viên và lịch sử mua hàng. |
| [Customer Self-Service — Cổng khách hàng](modules/customer-self-service.md) | extended | 20 | Cung cấp cổng tự phục vụ để khách hàng chỉ xem và thao tác trên dữ liệu của chính mình, gồm đơn hàng, điểm thưởng, bảo hành và lịch hẹn. |
| [Delivery & COD — Giao hàng & COD](modules/delivery-cod.md) | extended | 26 | Quản lý chặng giao cuối cho đơn POS, B2B và đa kênh, kèm bằng chứng giao hàng và dòng tiền COD của từng shipper. |
| [F&B & Kitchen — F&B & Bếp](modules/fnb-kitchen.md) | extended | 16 | Vận hành khu vực phục vụ, bàn ăn và phiếu bếp cho quán cà phê, nhà hàng, gắn đơn tại bàn với POS và tồn nguyên liệu. |
| [Marketing Automation — Marketing tự động](modules/marketing-automation.md) | extended | 34 | Cung cấp bộ máy khuyến mãi dùng chung cho POS và đa kênh, tính giảm giá, quà tặng và số tiền phải trả cho từng giỏ hàng. |
| [Omnichannel — Omnichannel — Đa kênh](modules/omnichannel.md) | extended | 22 | Kết nối website, sàn thương mại điện tử và kênh bán xã hội với cùng tồn kho, doanh thu và hồ sơ khách hàng của cửa hàng. |
| [POS Sales — POS — Bán hàng tại quầy](modules/pos-sales.md) | core | 22 | Vận hành bán hàng tại quầy từ mở ca, thanh toán đến trả hàng, đồng thời phối hợp tồn kho, kế toán và CRM trong một lần chốt đơn. |
| [Services & Booking — Dịch vụ & Đặt lịch](modules/services-booking.md) | extended | 23 | Bán dịch vụ theo thời gian với lịch hẹn không trùng nhân viên hoặc phòng, và ghi nhận doanh thu khi hoàn thành dịch vụ. |
| [Social & Live Commerce — Social & Livestream](modules/social-live-commerce.md) | extended | 30 | Tập trung hội thoại từ mạng xã hội, sàn, livechat và livestream vào một hộp thư để tư vấn, chốt đơn nháp và chăm sóc khách hàng. |
| [Trade-In & Device Buy-Back — Thu cũ đổi mới](modules/trade-in.md) | extended | 11 | Định giá thiết bị cũ của khách khi mua thiết bị mới, cộng ưu đãi liên quan và thu máy về kho hàng cũ với số tiền phải trả rõ ràng. |

### Nhóm E — Sản phẩm, kho & chuỗi cung ứng (12 module)

Danh mục sản phẩm/PIM/SEO, tồn kho, mua hàng, kho nâng cao, giao vận và sản xuất.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [Advanced Warehouse — Kho vận nâng cao (WMS)](modules/advanced-warehouse.md) | extended | 27 | Vận hành kho vật lý: hàng nằm ở đâu (khu vực → ô chứa), việc sàn kho còn nợ (cất hàng, lấy hàng) và tồn sổ sách có khớp thực tế không (kiểm kê). Module không giữ số lượng tồn riêng mà đọc trực tiếp sổ tồn kho và xử lý chênh lệch qua sổ đó. |
| [Catalog & Inventory — Danh mục sản phẩm](modules/catalog.md) | core | 38 | Quản lý dữ liệu gốc sản phẩm theo từng tenant (SKU, tên, trạng thái) làm nền cho storefront/SEO và các module bán hàng tham chiếu theo mã sản phẩm. Đây là bản ghi chuẩn của hàng hóa bán lẻ, gồm thương hiệu, danh mục, thuộc tính và biến thể. |
| [Catalog Inventory — Tồn kho](modules/catalog-inventory.md) | core | 37 | Là nguồn sự thật duy nhất về tồn kho vật lý: sổ cái biến động tồn theo SKU và kho, chỉ ghi thêm không sửa. Mọi module dịch chuyển hàng (POS, mua hàng, kho nâng cao) đều đi qua đây để quy tắc tồn khả dụng chỉ tồn tại một nơi và mọi biến động đều truy vết được. |
| [Commerce Promotions — Commerce Promotions — Khuyến mãi](modules/commerce-promotions.md) | core | 22 | Khuyến mãi bán hàng kiểu Botble: coupon, khuyến mãi tự động và flash sale có kiểm soát lượt dùng, không bán vượt số lượng. |
| [Commerce Reviews — Commerce Reviews — Đánh giá & Yêu thích](modules/commerce-reviews.md) | core | 17 | Đánh giá sản phẩm, yêu thích và so sánh kiểu Botble để khách tin tưởng và chọn hàng nhanh hơn. |
| [Commerce Shipping & Tax — Commerce Shipping & Tax — Vận chuyển & Thuế](modules/commerce-shipping-tax.md) | core | 18 | Cấu hình vận chuyển và thuế kiểu Botble cho checkout: vùng, phương thức tính phí, báo giá giao hàng và lớp thuế theo tỉnh. |
| [Logistics & Fulfilment — Logistics & giao vận](modules/logistics-fulfilment.md) | extended | 30 | Một mô hình vận đơn chung cho mọi hãng vận chuyển: vận đơn tham chiếu đơn bán (POS/đa kênh/thủ công), chọn hãng và dịch vụ qua báo giá cước xác định từ bảng giá, rồi theo hành trình trạng thái chuẩn hóa. Phí vận chuyển báo trước khi gửi và quyết toán sau; tiền COD đối soát theo từng hãng. |
| [Manufacturing & Quality — Sản xuất & chất lượng](modules/manufacturing-quality.md) | extended | 17 | Sản xuất nhẹ trên nền sổ tồn kho: định mức nguyên vật liệu (BOM), lệnh sản xuất xuất nguyên liệu khi bắt đầu và nhập thành phẩm khi hoàn thành, cùng cổng kiểm tra chất lượng giữ lô hàng không đạt khỏi kệ bán. |
| [Product PIM — PIM — Thuộc tính & nội dung](modules/product-pim.md) | core | 41 | Quản lý mọi nội dung khách hàng đọc về sản phẩm: mô tả ngắn/dài, thuộc tính có cấu trúc theo danh mục và tham chiếu media, được kiểm soát bằng điểm đầy đủ và quy trình biên tập để chỉ nội dung đã duyệt mới ra storefront. |
| [Product SEO — SEO sản phẩm](modules/product-seo.md) | extended | 26 | Vận hành pipeline SEO cho storefront công khai: từ một bản ghi sản phẩm đã xuất bản sinh trang index được, dữ liệu có cấu trúc, feed và sitemap luôn đồng bộ. Bao phủ sản phẩm, danh mục, thẻ, thương hiệu và trang thu cũ đổi mới theo chuẩn Google. |
| [Purchasing — Mua hàng](modules/purchasing.md) | core | 26 | Phụ trách phía mua của chuỗi cung ứng: nhà cung cấp, đơn mua hàng và phiếu nhập hàng. Khi nhập hàng, tồn đi vào qua sổ tồn kho và sự kiện nhập hàng để tài chính lập công nợ phải trả; module này không tự sửa sổ kho hay sổ tiền. |
| [Supplier Portal — Cổng nhà cung cấp](modules/supplier-portal.md) | extended | 15 | Bề mặt tự phục vụ giới hạn cho nhà cung cấp làm việc với một tenant, với nguyên tắc cốt lõi là cách ly: mỗi tài khoản cổng gắn đúng một người dùng đăng nhập với đúng một nhà cung cấp, nên nhà cung cấp chỉ thấy đơn mua, thông báo giao hàng, chứng từ và công nợ của chính mình. |

### Nhóm F — Vận hành & quản trị nội bộ (6 module)

Dự án/công việc, tài liệu phê duyệt, tài sản, hỗ trợ bảo hành, báo cáo và ngân sách.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [Assets & Maintenance — Tài sản & Bảo trì](modules/assets-maintenance.md) | extended | 23 | Biết doanh nghiệp sở hữu gì, còn giá trị bao nhiêu và khi nào cần chăm sóc: sổ đăng ký tài sản với khấu hao đường thẳng, lịch bảo trì định kỳ báo khi đến hạn, và phiếu việc ghi nhận bảo trì thực tế. |
| [BI & Budgeting — BI & Ngân sách](modules/bi-budgeting.md) | extended | 25 | Lớp kế hoạch và chỉ số: ngân sách có phiên bản, từ điển KPI và kịch bản dự báo, trong khi số thực tế luôn đọc trực tiếp từ sổ kế toán và đơn bán hàng. Mỗi giá trị KPI kèm khối chất lượng dữ liệu ngay cạnh con số. |
| [Documents & Approvals — Tài liệu & Phê duyệt](modules/documents-approvals.md) | core | 19 | Giữ vết giấy tờ của doanh nghiệp: hồ sơ tài liệu tham chiếu chứng từ gốc, nội dung có phiên bản kèm mã băm, quy trình phê duyệt nhiều bước tuần tự. Mỗi phê duyệt hoàn tất đều có bản ghi chữ ký trong hệ thống. |
| [Projects & Tasks — Dự án & Công việc](modules/projects-tasks.md) | core | 25 | Triển khai công việc theo dự án: dự án có ngân sách và cột mốc, công việc giao cho nhân viên với trạng thái, hạn và độ ưu tiên. Nhật ký thời gian biến giờ làm thành chi phí dự án đối chiếu với ngân sách. |
| [Reporting & Alerts — Báo cáo & Cảnh báo](modules/reporting-alerts.md) | extended | 33 | Định nghĩa và chạy báo cáo trên số liệu tính trực tiếp từ module sở hữu dữ liệu, kèm lịch gửi tự động. Quy tắc cảnh báo theo dõi chỉ số và mở cảnh báo có vòng đời xử lý rõ ràng. |
| [Support & Warranty — Hỗ trợ & Bảo hành](modules/support-warranty.md) | core | 28 | Nắm mọi thiết bị đã bán: sổ serial/IMEI ghi tại thời điểm bán, yêu cầu bảo hành với phân bổ chi phí theo tình trạng bảo hành lúc báo, đổi 1-1 trong cửa sổ cấu hình được, và gói bảo hành mở rộng bán kèm sản phẩm. |

### Nhóm G — Nền tảng hệ thống & tăng trưởng (11 module)

Tài khoản/phân quyền, kiểm toán, đa công ty, tự động hoá/API, AI và quản trị nền tảng/SEO.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [AI Copilot — AI Copilot](modules/ai-copilot.md) | extended | 15 | Lớp trợ lý AI dùng chung, không sở hữu dữ liệu nghiệp vụ: trích xuất chứng từ, hỏi đáp, đề xuất và dự báo trên dữ liệu các module khác, mọi ghi dữ liệu đều qua quyết định của con người. |
| [Architecture & Operations — Vận hành kiến trúc](modules/architecture-operations.md) | core | 13 | Chuẩn hoá kiến trúc, hợp đồng REST API, bảo mật và vận hành cho toàn bộ MER, đồng thời cung cấp bề mặt tra cứu vận hành theo từng tenant. |
| [Audit & Activity — Nhật ký & Audit](modules/audit-activity.md) | core | 9 | Lưu vết kiểm toán chỉ-ghi-thêm (append-only) cho MER: ai làm gì, trên đối tượng nào, khi nào, kèm diff trước/sau và chuỗi hash chống sửa đổi. |
| [Automation & API — Tự động hoá & API](modules/automation-api.md) | extended | 24 | Mở ERP cho máy móc một cách an toàn: API key theo tenant, đăng ký webhook từ outbox sự kiện và luật tự động hoá phản ứng theo sự kiện, mọi lần phát đều có ghi vết. |
| [Growth AI & Smart Commerce — Growth AI — Tăng trưởng](modules/growth-ai.md) | extended | 72 | Lớp tăng trưởng trên nền AI Copilot: biến đầu ra AI thành hành động kinh doanh có kiểm soát xuyên module, luôn qua dịch vụ của module chủ quản, sau khi con người phê duyệt và có ghi audit. |
| [Industry Packs — Gói ngành](modules/industry-packs.md) | extended | 13 | Biến ERP dùng chung thành điểm khởi đầu theo ngành nghề trong một bước, bằng gói mẫu gồm module khuyến nghị, cài đặt vận hành mặc định và bộ dữ liệu seed. |
| [Multi-Company — Đa công ty](modules/multi-company.md) | extended | 15 | Quản trị cấu trúc tập đoàn trong một tenant: danh mục công ty con/chi nhánh, quan hệ sở hữu, giao dịch nội bộ và báo cáo hợp nhất rút gọn. |
| [Notifications — Thông báo](modules/notifications.md) | core | 12 | Module CORE dùng chung ERP + Platform cho mọi thông báo trong ứng dụng: hộp thư cá nhân theo tenant, cảnh báo và tin nhắn nghiệp vụ, cập nhật gần thời gian thực cho dropdown và trang quản trị. |
| [Platform Admin — Quản trị nền tảng](modules/platform-admin.md) | core | 23 | Bề mặt của nhà vận hành nền tảng, không gắn theo một tenant: tạo tenant, quản trị vòng đời tenant và thương hiệu hiển thị của từng tenant. |
| [Platform SEO — SEO nền tảng & Google](modules/platform-seo.md) | extended | 76 | Nền tảng SEO dùng chung cho toàn bộ dự án theo chuẩn Google: mọi bề mặt công khai của mọi module phân giải metadata, canonical, redirect, sitemap và dữ liệu cấu trúc qua đây. |
| [User Accounts — Người dùng & phân quyền](modules/user-accounts.md) | core | 50 | Quản lý tài khoản nhân viên và khách hàng trong một tenant: vòng đời tài khoản, xác thực, phiên/thiết bị và gán vai trò theo hệ phân quyền RBAC của nền tảng. |

### Nhóm H — MER Platform & Website (12 module)

Dựng và vận hành website khách hàng trên CORE + pack ngành/blueprint, tuỳ biến không fork lõi, headless API và extension SDK.

| Module | Tier | Route | Nhiệm vụ |
| --- | --- | ---: | --- |
| [Classifieds — Đăng tin rao vặt](modules/classifieds.md) | industry | 20 | Nghiệp vụ chợ đăng tin/rao vặt: danh mục có thuộc tính riêng, tin người dùng đăng với kiểm duyệt và chống spam. Kèm blueprint gói đăng tin để dựng site cộng đồng. |
| [Content CMS — CMS nội dung](modules/content-cms.md) | core | 8 | CMS headless dùng chung cho mọi website khách: định nghĩa loại nội dung với trường tùy biến rồi biên tập bài theo quy trình duyệt. Nội dung đã xuất bản được frontend khách đọc qua Headless API. |
| [Customization Engine — Động cơ tùy biến](modules/customization-engine.md) | extended | 23 | Tùy biến riêng cho từng site bằng cấu hình thay vì fork lõi: trường tùy biến, đối tượng nghiệp vụ riêng và quy tắc điều kiện. Tùy biến được bảo toàn khi nâng cấp CORE/pack. |
| [Extension SDK — SDK mở rộng (plugin)](modules/extension-sdk.md) | extended | 10 | Cách tùy biến sâu cho một khách khi cấu hình không đủ, bằng plugin đăng ký theo site thay vì fork lõi. Plugin gắn hook sự kiện và điểm mở rộng admin dùng chung, theo chính sách phiên bản API công khai. |
| [Headless Delivery API — API Headless](modules/headless-api.md) | core | 6 | Cửa ngõ API công khai để frontend riêng của từng khách đọc nội dung đã xuất bản và theme của site. Truy cập được kiểm soát bằng khóa API theo site, scope và giới hạn tần suất. |
| [Media Publishing — Tòa soạn điện tử](modules/media-publishing.md) | industry | 19 | Nghiệp vụ xuất bản tin tức cho website báo/tạp chí trên nền CMS dùng chung: chuyên mục, tin nóng, bố cục trang chủ và quy trình phân công biên tập. Kèm blueprint gói tin tức tòa soạn để dựng site nhanh. |
| [MER Platform — Quản trị website](modules/mer-platform.md) | core | 74 | Quản trị toàn bộ những gì frontend công khai và admin MER đang vận hành trong một module: giao diện, text, bài viết, dự án, bảng giá, FAQ, menu/footer, SEO, liên hệ và cấu hình vận hành, để thay đổi đi trọn vòng setting trong admin → API → frontend mà không sửa code. |
| [MER Platform Core — Lõi nền tảng](modules/platform-core.md) | core | 29 | Kernel của MER Platform: quản lý registry module và trạng thái bật/tắt theo từng site mà không cần deploy lại hay mất dữ liệu. Đây là lớp CORE bắt buộc để ghép module thành website cho từng khách. |
| [Real Estate — Bất động sản](modules/real-estate.md) | industry | 23 | Nghiệp vụ website bất động sản: dự án, bất động sản, tin bán/cho thuê có kiểm duyệt và khách quan tâm (lead). Kèm blueprint gói bất động sản để dựng site cho sàn/môi giới. |
| [Site & Theme Engine — Dựng site](modules/site-builder.md) | core | 10 | Quản lý các site khách trên cùng một nền tảng: domain, thương hiệu, theme và trạng thái xuất bản. Cung cấp hợp đồng bàn giao Figma để frontend riêng của từng khách bám đúng dữ liệu và giao diện đã chốt. |
| [Site Operations — Vận hành site khách](modules/site-operations.md) | extended | 11 | Vận hành vòng đời site khách từ cấp phát theo blueprint, bàn giao theo checklist đến go-live, tạm dừng/khôi phục và nâng cấp theo đợt. Bảo đảm site chỉ lên sóng khi đủ điều kiện bàn giao. |
| [Website Packs & Blueprints — Gói website theo ngành](modules/website-packs.md) | extended | 3 | Thư viện blueprint gói website theo loại hình thị trường: chọn gói là dựng được site khung gồm CORE bắt buộc, module nghiệp vụ, loại nội dung, theme, dữ liệu mẫu, vai trò và menu mẫu. Phần còn lại là frontend Figma và tùy biến sau bàn giao, không xây lại admin. |

## Tài liệu ngoài module

### Kiến trúc & nền tảng

| Tài liệu | Dùng khi nào |
| --- | --- |
| [extension-sdk.md](extension-sdk.md) | Hướng dẫn viết plugin/extension cho site khách qua manifest và handler, không fork lõi, gồm chính sách phiên bản API công khai. |
| [frontend-architecture.md](frontend-architecture.md) | Kiến trúc frontend admin: bố cục thư mục, chuẩn Velzon từ template_admin và cách menu module sinh từ API backend. |
| [module-classification.md](module-classification.md) | Phân loại và taxonomy mọi module MER trong catalog dùng chung cho sản phẩm, billing và giao diện quản trị tenant. |
| [platform-framework.md](platform-framework.md) | Định hướng MER Platform Framework dựng website mọi ngành theo công thức CORE bắt buộc + pack ngành + frontend riêng theo Figma. |
| [rapid-custom-engine.md](rapid-custom-engine.md) | Lớp tùy biến nghiệp vụ riêng bằng cấu hình (customization-engine): có REST API và màn hình admin mà không fork lõi hay chờ deploy module mới. |
| [repo-inventory.md](repo-inventory.md) | Ảnh chụp kiểm kê repo tại đợt ARCH-19..ARCH-23 (2026-12-03, lịch sử) — cấu trúc/số liệu hiện hành xem index.md. |
| [website-packages.md](website-packages.md) | Thư viện gói website theo loại hình thị trường: chọn gói là dựng sẵn CORE + module + nội dung CMS + theme + dữ liệu mẫu. |

### Chuẩn kỹ thuật

| Tài liệu | Dùng khi nào |
| --- | --- |
| [rest-api-coverage.md](rest-api-coverage.md) | Audit độ phủ REST API tại 2026-12-03/04 (lịch sử, 30 module lúc đó) — số route hiện hành xem index.md và file từng module. |
| [standards/i18n-standard.md](standards/i18n-standard.md) | Chuẩn i18n/l10n: chuỗi hiển thị nằm trong @mer/i18n, chỉ vi/en cùng bộ khóa, định dạng ngày/số/tiền theo locale. |
| [standards/input-validation.md](standards/input-validation.md) | Chuẩn kiểm tra dữ liệu đầu vào tại service boundary: báo mọi lỗi field cùng lúc trong một response 400. |
| [standards/seo-google-standard.md](standards/seo-google-standard.md) | Chuẩn SEO storefront theo Google (structured data, sitemap, hreflang) và module/test thực thi từng quy tắc. |
| [testing.md](testing.md) | Quy trình test MER ba lớp (contract, backend theo module, frontend-API) chạy bằng Node test runner, không skip test. |

### Runbook vận hành

| Tài liệu | Dùng khi nào |
| --- | --- |
| [deployment.md](deployment.md) | Hướng dẫn vận hành triển khai toàn bộ stack MER (compose dev/prod, thứ tự đọc tài liệu liên quan) cho người deploy. |
| [dns-inventory.md](dns-inventory.md) | Sổ quản trị mọi bản ghi DNS của mercms.shop: bản ghi nào tồn tại, vì sao, ai sở hữu và quy trình thay đổi/rà soát. |
| [runbooks/backup-restore.md](runbooks/backup-restore.md) | Chính sách và quy trình sao lưu, mã hóa, phân quyền và diễn tập phục hồi PostgreSQL, file tải lên và cấu hình. |
| [runbooks/ci-cd-release.md](runbooks/ci-cd-release.md) | Quy trình kiểm tra, phát hành và rollback thủ công theo script (repo không dùng GitHub Actions), dừng ở lỗi đầu tiên. |
| [runbooks/database-seed.md](runbooks/database-seed.md) | Cách seed dữ liệu demo thật vào Postgres và cơ chế lưu bền store qua snapshot JSONB, thay cho mock ở frontend. |
| [runbooks/deployment-docker-ssl.md](runbooks/deployment-docker-ssl.md) | Đưa máy chủ Linux trắng lên production MER: Docker Compose, Nginx, chứng chỉ Let's Encrypt tự gia hạn và pgAdmin. |
| [runbooks/development.md](runbooks/development.md) | Ghi chú ngắn khôi phục nhánh/mã nguồn bằng git revert và sao lưu–khôi phục thử DB trước khi đổi schema. |
| [runbooks/domain-mercms-shop.md](runbooks/domain-mercms-shop.md) | Các bước chỉ người vận hành làm được để đưa kiến trúc domain mercms.shop lên thật: DNS, chứng chỉ và Search Console. |
| [runbooks/first-run-bootstrap.md](runbooks/first-run-bootstrap.md) | Khởi tạo deployment mới: tạo tổ chức đầu tiên và tài khoản owner bằng biến BOOTSTRAP_*, không có tài khoản mặc định. |
| [runbooks/incident-response.md](runbooks/incident-response.md) | Ứng phó sự cố theo mức SEV1–SEV3, gồm mất dữ liệu, lộ dữ liệu chéo tenant, bypass auth và production sập. |
| [runbooks/local-dev-laptop.md](runbooks/local-dev-laptop.md) | Chạy MER trên laptop Windows bằng Node/pnpm không Docker, nối DB dev mer_dev trên VPS qua SSL, không chạm production. |
| [runbooks/smoke-test.md](runbooks/smoke-test.md) | Checklist smoke test và healthcheck chạy sau mỗi lần deploy, kèm script tự động và cách ghi kết quả kiểm chứng. |

### Bảo mật

| Tài liệu | Dùng khi nào |
| --- | --- |
| [data-safety.md](data-safety.md) | Hợp đồng an toàn dữ liệu: dữ liệu và file tải lên nằm ở đâu để rebuild/recreate container không bao giờ làm mất dữ liệu. |
| [runbooks/mfa-recovery.md](runbooks/mfa-recovery.md) | Reset MFA/TOTP cho tài khoản bị khóa bởi người vận hành và cách lưu secret TOTP mã hóa AES-256-GCM trong DB. |
| [security/threat-model.md](security/threat-model.md) | Mô hình mối đe dọa và rà soát bảo mật bề mặt nền tảng: API, worker, phiên, dữ liệu tenant, log và bản sao lưu. |

### UX/UI

| Tài liệu | Dùng khi nào |
| --- | --- |
| [admin-ui-principles.md](admin-ui-principles.md) | Chuẩn bắt buộc khi xây mọi màn hình admin: lấy view/component từ template_admin (Velzon), cấu trúc menu–dashboard–list–CRUD của từng module. |
| [ux/01-user-journeys.md](ux/01-user-journeys.md) | Sơ đồ hành trình theo persona (thu ngân, kho, kế toán, quản lý) trên các module/màn hình đã có thật. |
| [ux/02-pos-wireframe.md](ux/02-pos-wireframe.md) | Đặc tả wireframe POS thanh toán tại quầy ưu tiên bàn phím/barcode, giỏ hàng, thanh toán và xử lý lỗi mạng. |
| [ux/03-design-tokens.md](ux/03-design-tokens.md) | Kiểm kê design token thật từ SCSS theme (ghi đè thương hiệu MER trên mặc định Velzon) và quy tắc sử dụng. |
| [ux/04-component-library.md](ux/04-component-library.md) | Kiểm kê các lớp component đang chạy trong frontend và ma trận trạng thái loading/empty/error/success kèm quy tắc dùng. |
| [ux/05-app-shell-navigation.md](ux/05-app-shell-navigation.md) | Đặc tả app shell và điều hướng module như đã xây: sidebar theo dữ liệu, route, breadcrumb, dashboard hub, auth guard. |
| [ux/06-responsive-pwa.md](ux/06-responsive-pwa.md) | Hành vi responsive kế thừa từ template Velzon và trạng thái PWA hiện tại (chưa triển khai manifest/service worker). |
| [ux/07-onboarding-contextual-help.md](ux/07-onboarding-contextual-help.md) | Thiết kế onboarding và hướng dẫn tại đúng bước người dùng bị kẹt: checklist, tooltip ngữ cảnh, lưu trạng thái thiết lập. |
| [ux/08-accessibility-qa.md](ux/08-accessibility-qa.md) | Baseline accessibility đo từ palette thật (tương phản WCAG, focus/bàn phím) và checklist QA hồi quy mỗi bản phát hành. |
| [ux/README.md](ux/README.md) | Mục lục bộ tài liệu UX của MER Admin, nguyên tắc lấy template_admin làm chuẩn và bảng đối chiếu thẻ UX với từng tài liệu. |

### ADR — quyết định kiến trúc

| Tài liệu | Dùng khi nào |
| --- | --- |
| [adr/0001-foundation.md](adr/0001-foundation.md) | Quyết định nền tảng ban đầu: Next.js + NestJS modular monolith + PostgreSQL, phiên opaque gắn tenant, phạm vi SEO storefront/admin. |
| [adr/0002-architecture-operations.md](adr/0002-architecture-operations.md) | Quyết định kiến trúc và vận hành tổng thể (frontend, backend, auth, API, bảo mật) kèm lý do và đánh đổi, mở rộng ADR-0001. |
| [adr/0003-infrastructure-docker-nginx-ssl.md](adr/0003-infrastructure-docker-nginx-ssl.md) | Quyết định hạ tầng một máy chủ: Docker Compose, Nginx, Let's Encrypt và pgAdmin, kèm lý do và đánh đổi. |

### Khác

| Tài liệu | Dùng khi nào |
| --- | --- |
| [api-test-coverage.md](api-test-coverage.md) | API test coverage matrix |
| [no-popup-admin-audit-2112.md](no-popup-admin-audit-2112.md) | Kiểm kê popup admin MER trước khi chuyển sang trang thực thể (21/12) |
| [runbooks/public-demo-admin.md](runbooks/public-demo-admin.md) | Public read-only admin demo — vào 1 chạm, không mật khẩu |
| [seo-ahrefs-audit.md](seo-ahrefs-audit.md) | Audit SEO theo Ahrefs Site Audit (mercms.shop) |

### Tài chính & thanh toán

| Tài liệu | Dùng khi nào |
| --- | --- |
| [payments.md](payments.md) | Kiến trúc payments, ma trận nhà cung cấp MoMo/ZaloPay/VNPay/VietQR/SePay/payOS, thiết lập sandbox, webhook/IPN, simulator và seam credential cần đăng ký. |

## Cập nhật tài liệu

Thêm/đổi module hoặc route: cập nhật code (catalog, `ROUTE_INVENTORY`), bổ sung mô tả module mới vào `scripts/module-docs-data.json`, rồi chạy:

```bash
node scripts/generate-module-docs.mjs
```

Test gate `tests/contract/module-docs.test.ts` fail khi module trong catalog thiếu file docs, có file `docs/modules/` thừa, index thiếu link module/tài liệu, hoặc file module thiếu mục Nhiệm vụ/Chức năng chính/API/Nhóm. Kiểm tra nhanh không ghi file: `node scripts/generate-module-docs.mjs --check`.

Nguồn sự thật: `packages/backend-modules/src/module-catalog.ts` (module/nhóm/tier/phụ thuộc), `tests/contract/module-groups.test.ts` (`ROUTE_INVENTORY`), `frontend/src/config/module-menus.ts` (menu admin), `scripts/module-docs-data.json` (mô tả viết tay).
