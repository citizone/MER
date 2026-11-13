# ĐẶC TẢ TOÀN DIỆN KIẾN TRÚC, CHỨC NĂNG & KẾ HOẠCH TRIỂN KHAI DỰ ÁN MER-CMS

> **Tài liệu hợp nhất chính thức** tổng hợp từ toàn bộ hồ sơ thiết kế, backlog công việc, hợp đồng RESTful OpenAPI và định hướng sản phẩm của nền tảng **MER-CMS**.

---

## 1. TỔNG QUAN DỰ ÁN & MÔ HÌNH KIẾN TRÚC

### 1.1 Sứ mệnh & Mục tiêu sản phẩm
**MER-CMS** là nền tảng quản trị doanh nghiệp thương mại & dịch vụ đa kênh (Next-gen ERP / Headless Commerce / Multi-tenant SaaS), kế thừa sự linh hoạt của Botble/Laravel Core kết hợp với kiến trúc Frontend Micro-Frontends hiện đại trên nền Nuxt 3 (SSR + TypeScript) và Vue 3.

Nền tảng được thiết kế giải quyết triệt để các bài toán cốt lõi:
1. **Kiến trúc Headless & Micro-Frontends**: Tách biệt hoàn toàn giữa tầng xử lý nghiệp vụ (Backend RESTful API) và tầng hiển thị (Frontends).
2. **Kế toán kép & Tính toàn vẹn dữ liệu**: Mọi biến động hàng hóa, tiền tệ, công nợ đều được hạch toán qua Posting Engine với sổ nhật ký (Journal Entries) và sổ cái kép, chống ghi nhận trùng lặp qua `idempotency-key`.
3. **Đa doanh nghiệp (Multi-tenancy)**: Phân lập dữ liệu nghiêm ngặt theo `Tenant ID` -> `Legal Entity` -> `Branch` -> `Warehouse`.
4. **Vận hành độc lập trên cùng máy chủ (Zero Conflict)**: Đồng vận hành mượt mà với dự án `WeConstruction` trên cùng VPS thông qua việc tái cấu trúc toàn bộ dải cổng mạng và định danh mạng Docker.

---

### 1.2 Bảng phân bổ cổng mạng & Định tuyến Domain (Zero-Conflict VPS)

| Thành phần | Domain / Subdomain | Công nghệ | Cổng Host MER | Cổng WeConstruction | Chức năng chính |
|---|---|---|:---:|:---:|---|
| **Nginx Edge Gateway (HTTP)** | Tất cả domain | Nginx 1.25 Alpine | **8082** | 8080 | Gateway tiếp nhận traffic, cấp phát & gia hạn SSL ACME |
| **Nginx Edge Gateway (HTTPS)** | Tất cả domain | Nginx 1.25 Alpine | **8442** | 8440 | Gateway bảo mật SSL termination, HSTS, Rate Limit |
| **Frontend Main** | `mercms.shop` | Nuxt 3 + TS (pnpm) | **3001** | 3000 | Cổng thông tin công khai, giới thiệu giải pháp, landing page |
| **Frontend Affiliate** | `affiliate.mercms.shop` | Nuxt 3 + TS (pnpm) | **3002** | - | Cổng đối tác tiếp thị, quản lý hoa hồng, link tracking |
| **Frontend Controller** | `controller.mercms.shop` | Nuxt 3 + TS (pnpm) | **3003** | - | Bảng điều khiển hạ tầng, trạng thái nodes, quản trị API Keys |
| **Backend CMS** | `admin.mercms.shop` | Laravel Botble FPM | **8002** | 8000 | Quản trị nghiệp vụ lõi, cấu hình phân hệ, RBAC |
| **API Gateway** | `api.mercms.shop` | Laravel RESTful API | **8002** | - | Gateway cung cấp RESTful API xác thực Sanctum / API Key |
| **Swagger API Docs** | `docs.mercms.shop` | Swagger UI OpenAPI | **8089** | 8088 | Tài liệu trực quan 578+ endpoints OpenAPI 3.1 |
| **phpMyAdmin GUI** | `phpmyadmin.mercms.shop` | phpMyAdmin Alpine | **8086** | 8085 | Giao diện quản trị trực quan cơ sở dữ liệu MySQL |
| **MySQL Database** | Nội bộ Docker (`mysql`) | MySQL 8.0 Community | **13309** | 13308 | Cơ sở dữ liệu quan hệ utf8mb4 chính thức |
| **Redis Cache/Queue** | Nội bộ Docker (`redis`) | Redis 7.2 Alpine | **16381** | 16380 | Cache dữ liệu, Session driver, Queue runner |

---

### 1.3 Kiến trúc bảo mật & Thông tin xác thực cấp cao

#### A. Cặp khóa API Gateway (Sanctum High-Entropy Secret)
- **Chuẩn xác thực**: Laravel Sanctum Personal Access Token (SHA-256 Hashed).
- **Phạm vi quyền**: Toàn quyền Gateway (`abilities: ["*"]`).
- **Khóa bảo mật cấp cao**:
  ```env
  KEY_API=mer_live_sec_5d6dbd1b146025d282b0154a7dc6e793b53be04e432c9ab1e7d7948713b0ef2e
  ```
- **Cách truyền khi gọi API**:
  - Header: `Authorization: Bearer mer_live_sec_5d6dbd1b146025d282b0154a7dc6e793b53be04e432c9ab1e7d7948713b0ef2e`
  - Hoặc Header: `X-API-KEY: mer_live_sec_5d6dbd1b146025d282b0154a7dc6e793b53be04e432c9ab1e7d7948713b0ef2e`

#### B. Tài khoản Quản trị cấp cao (Superadmin Credentials)
- **Email đăng nhập**: `admin@mercms.shop`
- **Username**: `admin`
- **Mật khẩu an toàn cao**: `MerCMS_2026!Sec_61301303E0E2677325E502EED01285F2#`
- **Quyền hạn**: `super_user = 1`, `manage_supers = 1`, sở hữu toàn bộ bảng phân quyền Botble.

---

## 2. HẠ TẦNG DOCKER & BỘ ĐIỀU KHIỂN MANAGE.SH

### 2.1 Cấu trúc Docker Compose hướng module
Hệ thống được tổ chức thành 3 compose file độc lập và liên kết bằng chỉ thị `include:` trong `docker-compose.yml`:
1. `docker-compose.infra.yml`: Nginx 1.25, Certbot, MySQL 8.0, Redis 7, phpMyAdmin, Swagger UI.
2. `docker-compose.backend.yml`: Laravel Botble FPM Container kết hợp Nginx nội bộ, Cron Scheduler service.
3. `docker-compose.frontend.yml`: Nuxt 3 Micro-Frontends (`mer_frontend_main`, `mer_frontend_affiliate`, `mer_frontend_controller`).

### 2.2 Quy trình cấp phát & gia hạn SSL Let's Encrypt
1. **Fallback Dummy SSL**: Thư mục `docker/ssl/dummy/` chứa chứng chỉ tự ký để Nginx có thể khởi động ngay lập tức mà không gặp lỗi thiếu certificate.
2. **Cấp phát SSL tự động (`scripts/init-ssl.sh`)**:
   - Sử dụng Certbot ACME HTTP-01 challenge qua port 80 (cổng host 8082).
   - Đăng ký chứng chỉ SAN gộp 8 domain: `mercms.shop`, `admin.mercms.shop`, `api.mercms.shop`, `docs.mercms.shop`, `affiliate.mercms.shop`, `controller.mercms.shop`, `phpmyadmin.mercms.shop`, `www.mercms.shop`.
   - Tự động hoán đổi symlink từ dummy sang chứng chỉ thực tại `/etc/letsencrypt/live/mercms.shop/`.
3. **Tự động gia hạn định kỳ (`scripts/renew-ssl.sh`)**:
   - Tích hợp cronjob kiểm tra hạn chứng chỉ mỗi đêm; khi còn dưới 30 ngày, Certbot tự động renew và trigger `nginx -s reload` zero-downtime.

### 2.3 Khởi tạo & nạp dữ liệu không phụ thuộc MySQL client
Hệ thống tích hợp `DatabaseSqlSeeder.php` nạp dữ liệu thông qua PHP PDO từng chunk câu lệnh, kết hợp cùng `SettingSeeder.php` (kích hoạt 28 plugins, bật REST API) và `ApiSeeder.php` (khởi tạo tài khoản superadmin và API Token), hoàn toàn không cần binary `mysql` cài ngoài host.

---

## 3. DANH MỤC 58 CHỨC NĂNG NGHIỆP VỤ (FUNCTIONAL REQUIREMENTS: FR-01 -> FR-58)

| Mã FR | Tên chức năng | Phân hệ (Module) | Ưu tiên | Điều kiện nghiệm thu (Acceptance Criteria) |
|---|---|---|:---:|---|
| **FR-01** | Chi nhánh và kho | Tổ chức | **P0** | Chuyển bộ lọc chi nhánh chỉ hiển thị các kho được cấp quyền. Không rò rỉ dữ liệu kho khác. |
| **FR-02** | Thành viên và quyền theo địa điểm | Danh tính & quyền | **P0** | Thu ngân chi nhánh A truy cập trực tiếp đơn hàng của chi nhánh B phải bị từ chối 403 Forbidden. |
| **FR-03** | Danh mục và biến thể bán được | Hàng hóa | **P0** | Hai áo khác kích cỡ/màu sắc có tồn kho riêng biệt. Chặn tạo SKU trùng lặp trong cùng Tenant. |
| **FR-04** | Đơn vị bán và quy đổi | Hàng hóa | **P0** | Nhập 2 thùng (hệ số 24) rồi bán 3 chai thì tồn kho tự động tính chính xác còn 45 chai. |
| **FR-05** | Bảng giá theo thời điểm | Giá & khuyến mại | **P0** | Chặn khoảng hiệu lực chồng lấn trong cùng bảng giá và SKU. Đơn cũ giữ nguyên giá đã chốt. |
| **FR-06** | Combo và thành phần | Hàng hóa | **P1** | Bán 2 combo (mỗi bộ gồm 3 món) thì xuất kho đúng 6 món lẻ. Thuật toán chặn vòng lặp thành phần A->B->A. |
| **FR-07** | Nhà cung cấp và đặt mua | Mua hàng | **P0** | Duyệt đơn mua (PO) 10 chiếc ghi nhận cam kết mua, chưa làm tăng tồn kho khả dụng cho đến khi nhập. |
| **FR-08** | Nhận hàng từng đợt | Mua hàng | **P0** | Đặt 10 chiếc, nhận đợt 1 là 6 và đợt 2 là 4. Gửi lại request nhận lần đầu giữ nguyên số lượng đã nhận (idempotent). |
| **FR-09** | Trả nhà cung cấp | Mua hàng | **P1** | Nhận 10 đã trả 4 thì lần trả sau tối đa 6 chiếc. Duyệt trả hàng tự động tạo phiếu xuất kho và giảm công nợ 1 lần duy nhất. |
| **FR-10** | Thẻ kho và tồn có thể bán | Kho | **P0** | Khi tồn khả dụng còn 1 đơn vị, 2 quầy bán đồng thời chỉ 1 quầy chốt thành công theo chính sách chặn tồn âm (Pessimistic Locking). |
| **FR-11** | Chuyển kho và nhận thiếu | Kho | **P1** | Xuất 10 chiếc từ kho A, kho B nhận 8 chiếc. Kho B tăng 8, 2 chiếc còn lại nằm ở trạng thái trên đường (In-transit) hoặc hàng chờ xử lý. |
| **FR-12** | Kiểm kê và duyệt chênh lệch | Kho | **P1** | Tồn sổ sách 18, thực tế đếm 16, khi duyệt tạo bút toán điều chỉnh -2. Ô chưa đếm phải phân biệt rõ với giá trị 0. |
| **FR-13** | Vị trí kệ và lô hết hạn | Kho | **P1** | Hai lô cùng SKU đặt trên một kệ tra cứu được riêng biệt theo hạn dùng. Dời kệ bảo toàn tổng tồn kho. |
| **FR-14** | Mở ca và bàn giao tiền | Bán hàng & POS | **P0** | Tiền đầu ca 500.000đ, thu tiền mặt 200.000đ, kiểm đếm cuối ca 690.000đ thì ghi nhận cảnh báo lệch thiếu 10.000đ. |
| **FR-15** | Bán tại quầy và in lại biên nhận | Bán hàng & POS | **P0** | Quét 2 món, thu tiền và in biên nhận. Thao tác in lại giữ nguyên số hóa đơn, số lần xuất kho và nội dung chứng từ. |
| **FR-16** | Thanh toán nhiều phương thức | Tài chính | **P0** | Đơn 500.000đ thanh toán mặt 200.000đ và chuyển khoản 300.000đ. Webhook callback ngân hàng lặp lại chỉ ghi nhận thu tiền 1 lần. |
| **FR-17** | Đổi trả và hoàn tiền một phần | Bán hàng & POS | **P1** | Mua 3 chiếc, trả 1 chiếc ở 2 lần riêng biệt thì lần 3 chỉ cho phép trả tối đa 1. Đổi hàng liên kết đơn bán mới với phiếu trả. |
| **FR-18** | Serial và tiếp nhận bảo hành | CRM & Chăm sóc | **P2** | Quét mã serial number truy xuất chính xác đơn bán và ngày kích hoạt. Chặn tạo hồ sơ bảo hành trùng khi ca cũ đang mở. |
| **FR-19** | Hồ sơ khách và lịch sử mua | CRM & Chăm sóc | **P0** | Cho phép khách vãng lai thanh toán. Lịch sử giao dịch khách đăng ký chỉ hiển thị các đơn trong phạm vi chi nhánh được phân quyền. |
| **FR-20** | Tích điểm và hoàn điểm | CRM & Chăm sóc | **P1** | Trả hàng 1 phần hoàn trả chính xác số điểm tương ứng phần trả. Retry xử lý event không trừ điểm lần 2. |
| **FR-21** | Khuyến mại và mã ưu đãi | Giá & khuyến mại | **P1** | Mã voucher còn đúng 1 lượt dùng, 2 đơn thanh toán cùng tích tắc chỉ 1 đơn được áp dụng giảm giá. |
| **FR-22** | Gian hàng và đồng bộ đơn | Đa kênh & Giao vận | **P1** | Cùng mã đơn hàng từ Shopee/Lazada được phân biệt theo store_id. Nhận lại webhook từ cùng sàn chỉ cập nhật đơn hiện hữu. |
| **FR-23** | Giữ hàng và giải phóng khi hết hạn | Kho | **P1** | Request giải phóng tồn giữ và request xác nhận xuất kho xảy ra cùng lúc chỉ 1 thao tác chuyển trạng thái thành công. |
| **FR-24** | Đóng gói và giao nhiều kiện | Đa kênh & Giao vận | **P1** | Đơn có 2 kiện hàng, đối tác giao vận xác nhận giao thành công kiện 1 chỉ cập nhật trạng thái các dòng hàng thuộc kiện đó. |
| **FR-25** | Đối soát thu hộ và phí | Tài chính | **P1** | Tiền COD thu hộ 500.000đ, phí ship 20.000đ, nhà vận chuyển chuyển khoản 470.000đ thì tự động treo chênh lệch 10.000đ và link tới vận đơn gốc. |
| **FR-26** | Sổ quỹ và công nợ đến hạn | Tài chính | **P1** | Đơn nợ 800.000đ thu 300.000đ còn nợ 500.000đ. Nghiệp vụ chuyển quỹ tiền mặt vào tài khoản ngân hàng không làm tăng doanh thu. |
| **FR-27** | Phát hành hóa đơn và tra trạng thái | Kế toán & Hóa đơn | **P2** | Mất kết nối khi gửi cơ quan thuế thì hệ thống tự động query kiểm tra trạng thái trước khi phát hành lại, chống trùng hóa đơn. |
| **FR-28** | Lịch làm và chấm công | Nhân sự & Hiệu suất | **P2** | Ca làm việc qua nửa đêm tính đúng cặp vào-ra. Phiếu điều chỉnh giờ chấm công bắt buộc nhập lý do và người phê duyệt. |
| **FR-29** | Doanh thu cuối ca và truy đơn | Phân tích & Báo cáo | **P0** | Đơn bán nợ tính vào doanh thu theo chính sách chốt nhưng không làm tăng quỹ tiền mặt. Bấm tổng tiền thu mở danh sách phiếu thu. |
| **FR-30** | Lãi gộp và truy giá vốn | Phân tích & Báo cáo | **P1** | Doanh thu thuần 120.000đ, giá vốn đích danh/bình quân 80.000đ thì lãi gộp là 40.000đ. Đơn trả hàng đảo ngược cả doanh thu và giá vốn. |
| **FR-31** | Nhật ký thay đổi và duyệt ngoại lệ | Kiểm soát & Tự động | **P0** | Điều chỉnh tồn kho vượt hạn mức bị đưa vào hàng đợi chờ duyệt. Người tạo yêu cầu tuyệt đối không được tự phê duyệt. |
| **FR-32** | Nhập danh mục từ tệp | Dữ liệu & Nhập liệu | **P1** | Tệp Excel 100 dòng lỗi 3 dòng: import thành công 97 dòng, trả về file lỗi chỉ rõ số dòng và lý do. Import lại file sửa không nhân đôi 97 dòng cũ. |
| **FR-33** | Bán khi mất mạng và đồng bộ (Offline) | Bán hàng & POS | **P2** | Thiết bị POS gửi lại lệnh bán offline trả về đúng đơn cũ. Cùng idempotency key nhưng đổi chi tiết đơn hàng báo lỗi xung đột 409. |
| **FR-34** | Tenant, gói dịch vụ và quota | SaaS & Thuê bao | **P1** | Hai request đăng ký mở chi nhánh thứ 3 trong gói chỉ cho phép 2 chỉ 1 thành công. Tạm ngưng tenant không làm mất dữ liệu thanh toán. |
| **FR-35** | Mời, khóa và thu hồi quyền | Danh tính & quyền | **P0** | Thu hồi quyền tài khoản lập tức vô hiệu hóa request tiếp theo ngay cả khi màn hình đang mở. Token mời không được kích hoạt 2 lần. |
| **FR-36** | Quầy, thiết bị POS và mẫu in | Bán hàng & POS | **P0** | Sự cố máy in kẹt giấy sau khi thu tiền vẫn bảo toàn đúng 1 đơn hàng và 1 lần xuất kho; cho phép in lại đúng số biên nhận cũ. |
| **FR-37** | Định mức tồn và gợi ý đặt hàng | Kho | **P1** | Min = 10, Max = 30, Tồn hiện tại + dự kiến = 8 -> tự động đề xuất PO số lượng 22 theo quy tắc không MOQ; duyệt lại không tạo 2 PO. |
| **FR-38** | Khiếu nại và chăm sóc khách hàng | CRM & Chăm sóc | **P1** | Nhân viên ngoài phạm vi chi nhánh không đọc được ticket giới hạn; đóng khiếu nại không tự động chi tiền quỹ nếu thiếu phiếu chi. |
| **FR-39** | Hoa hồng và điều chỉnh khi trả hàng | Nhân sự & Hiệu suất | **P2** | Đơn 1.000.000đ hoa hồng 1% = 10.000đ. Trả hàng 40% tự động tạo bút toán điều chỉnh hoa hồng -4.000đ; retry không trừ lần 2. |
| **FR-40** | Xuất dữ liệu kế toán & đồng bộ | Kế toán & Hóa đơn | **P1** | Đẩy 100 chứng từ sang phần mềm kế toán lỗi 3 dòng: retry chỉ gửi 3 dòng lỗi, 97 dòng kia không bị ghi đúp; không lộ scope khác. |
| **FR-41** | Báo giá và đặt cọc | Bán hàng & POS | **P1** | Báo giá hết hiệu lực bị chặn chuyển thành đơn hàng. Đặt cọc 300.000đ cho đơn 1.000.000đ thì công nợ còn lại là 700.000đ. |
| **FR-42** | Thẻ quà tặng & số dư thẻ | CRM & Chăm sóc | **P2** | Thẻ 500.000đ dùng 120.000đ còn 380.000đ. Hai quầy cùng trừ số dư cuối cùng chỉ 1 quầy thành công; retry không trừ đúp. |
| **FR-43** | Thông báo & tự động hóa đa kênh | Kiểm soát & Tự động | **P1** | Sự kiện webhook/email gửi lặp 3 lần chỉ thực thi đúng 1 hành động gửi tin; khách hàng hủy nhận tin quảng cáo (Opt-out) bị chặn gửi. |
| **FR-44** | Chi phí nhập & đối chiếu NCC | Mua hàng | **P1** | PO đặt 10 chiếc, thực nhận 8 chiếc, hóa đơn NCC 10 chiếc: 2 chiếc chưa nhận đưa vào tài khoản tạm treo; phân bổ chi phí vận chuyển chuẩn xác. |
| **FR-45** | Báo cáo vận hành & tăng trưởng | Phân tích & Báo cáo | **P1** | Tồn đầu kỳ 10 + Nhập 5 - Xuất bán 4 = Tồn cuối kỳ 11. Báo cáo thiếu dữ liệu giá vốn phải ghi chú CHƯA ĐỦ DỮ LIỆU thay vì hiển thị lãi 0đ. |
| **FR-46** | Điều hành & phân rã biến động KPI | Phân tích & Báo cáo | **P1** | Doanh thu mục tiêu 100tr, thực tế 92tr: hệ thống phân rã các yếu tố tác động (-6tr do lượng, -1tr do giá, -1tr chiết khấu); số liệu khớp tuyệt đối. |
| **FR-47** | Nguyên vật liệu & phiên bản BOM | Sản xuất | **P1** | Chặn cấu trúc BOM đệ quy A->B->A. Phiên bản BOM sửa đổi được duyệt không làm thay đổi các lệnh sản xuất đã phát hành. |
| **FR-48** | Lệnh sản xuất, tiêu hao & giá thành | Sản xuất | **P1** | 100kg nguyên liệu = 90kg thành phẩm + 8kg phụ phẩm + 2kg hao hụt. Giá thành được tính chuẩn: Chi phí NVL + Nhân công + Khấu hao / 90kg. |
| **FR-49** | QC chất lượng, hao hụt & truy xuất | Chất lượng | **P1** | 90kg nhập kho chờ kiểm định: on_hand=90, blocked=90, available=0. Duyệt QC PASS chuyển 90kg sang available mà không tăng on_hand. |
| **FR-50** | Ngân sách, trung tâm chi phí & dòng tiền | Ngân sách | **P1** | Ngân sách phòng ban 100tr, thực chi 70tr, cam kết mở 20tr -> còn khả dụng 10tr. Khi cam kết thành thực chi, tổng ngân sách bảo toàn. |
| **FR-51** | Năng lực, chi phí lao động & năng suất | Nhân sự & Hiệu suất | **P1** | Nhu cầu sản xuất cần 60 giờ công, thực tế có 48 giờ -> cảnh báo thiếu 12 giờ. Năng suất = Sản lượng đạt / Giờ công hợp lệ. |
| **FR-52** | Tài sản vận hành, bảo trì & downtime | Tài sản & Bảo trì | **P2** | Phiếu sửa chữa máy móc chưa xác minh không được đóng; thời gian downtime chồng chéo không cộng dồn đúp; tính toán chỉ số OEE chuẩn. |
| **FR-53** | Xuất dùng nội bộ & chi phí theo phòng | Kho | **P1** | Kho còn 20 sản phẩm, xuất dùng nội bộ 3 cái thì tồn còn 17, ghi nhận chi phí theo phòng ban, không ghi nhận doanh thu bán hàng. |
| **FR-54** | Mua dịch vụ & chi phí không nhập kho | Mua hàng | **P1** | Mua phần mềm 12 triệu trả trước 12 tháng: dòng tiền ra 12 triệu, hạch toán chi phí trả trước phân bổ đều 1 triệu/tháng, không tăng tồn kho. |
| **FR-55** | F&B: phòng bàn, gọi món & gửi bếp | F&B Ngành | **P2** | Báo bếp 2 món, retry vẫn in đúng 1 ticket bếp. Tách 1 món sang bàn B: tổng 2 bàn bảo toàn món, thuế, phí và giá trị hóa đơn. |
| **FR-56** | Lịch hẹn dịch vụ & năng lực tài nguyên | Lịch hẹn Ngành | **P2** | Hai khách đặt cùng 1 khung giờ cuối của kỹ thuật viên chỉ 1 người thành công. Đổi lịch hẹn tự động giải phóng slot cũ. |
| **FR-57** | Gói liệu trình, dịch vụ & sổ lượt | Gói dịch vụ Ngành | **P2** | Gói trị liệu 10 buổi, dùng 3 buổi còn 7 buổi; retry buổi thứ 3 vẫn ghi nhận còn 7 buổi. Hai quầy dùng lượt cuối chỉ 1 quầy thành công. |
| **FR-58** | Lưu trú: đặt phòng, buồng phòng & OTA | Lưu trú Ngành | **P2** | Hai lượt đặt phòng cuối cùng cùng thời điểm chỉ 1 lượt thành công; khách check-out đưa phòng về trạng thái DIRTY chờ dọn dẹp. |

---

## 4. CHUẨN HỢP ĐỒNG API RESTFUL & OPENAPI 3.1

### 4.1 Quy chuẩn chung (API Architecture & Standards)
- **Base URL**: `https://api.mercms.shop/api/v1`
- **Định dạng dữ liệu**: `application/json; charset=utf-8`
- **Cấu trúc Envelope chuẩn hóa**:
  ```json
  {
    "status": "success",
    "code": "OK",
    "message": "Thao tác thành công",
    "data": {
      "object": { ... } // Khi trả về chi tiết 1 đối tượng
      // HOẶC
      "objects": [ ... ] // Khi trả về danh sách phân trang
    },
    "meta": {
      "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "trace_id": "c1f7a2d8-4e3b-4c5a-8b1a-7d2e3f4a5b6c",
      "api_version": "v1",
      "timestamp": "2026-11-13T12:00:00Z",
      "scope": {
        "tenant_id": "tenant-uuid",
        "legal_entity_id": "legal-uuid",
        "branch_id": "branch-uuid",
        "warehouse_id": "warehouse-uuid"
      },
      "pagination": {
        "cursor": "eyJpZCI6MTAwfQ==",
        "limit": 50,
        "has_more": true,
        "next_cursor": "eyJpZCI6MTUwfQ==",
        "total_count": 342
      }
    },
    "error": null
  }
  ```
- **Xử lý số tiền và số lượng lớn**: Toàn bộ số tiền (VND, USD) và số lượng tồn kho chính xác tuyệt đối truyền dưới dạng chuỗi thập phân (`"1250000.00"`), không dùng float trong JSON để tránh sai số dấu phẩy động.
- **Xử lý chống ghi trùng (`Idempotency-Key`)**: Mọi mutation quan trọng (tạo đơn, thu tiền, xuất kho, thanh toán) bắt buộc truyền header `Idempotency-Key: <UUID>`. Request lặp lại trả về kết quả đã thực hiện trước đó mà không tái sinh giao dịch.

### 4.2 Danh mục 16 nhóm API chuẩn (578 Endpoints) + Nhóm API-17 mở rộng
1. **API-01: Tổ chức, tài khoản & phân quyền** (Tenants, Legal Entities, Branches, Warehouses, Users, Roles, Permissions).
2. **API-02: Danh mục, SKU, bảng giá & nhập dữ liệu** (Categories, Brands, Products, Variants, Units, Conversions, Pricebooks).
3. **API-03: Nhà cung cấp, mua hàng & nhận hàng** (Suppliers, Purchase Orders, PO Lines, Receipts, Vendor Invoices).
4. **API-04: Kho, lô, giữ hàng, chuyển & kiểm kê** (Stocks, Serial/Lots, Shelf Locations, Reservations, Transfers, Stock Takes).
5. **API-05: POS, đơn bán, báo giá & đổi trả** (Registers, Shifts, Quotations, Orders, Order Lines, Returns, Exchanges).
6. **API-06: Thanh toán, quỹ, công nợ & đối soát** (Payments, Cashboxes, Payment Methods, Cash Flows, Bank Reconciliation).
7. **API-07: Khách hàng, ưu đãi, thẻ & chăm sóc** (Customers, Groups, Loyalty Points, Gift Cards, Coupons, Tickets).
8. **API-08: Đa kênh, giao vận & bảo hành** (Marketplace Channels, Shipments, Packages, Tracking, Warranty Claims).
9. **API-09: Nhân sự, công việc, KPI & đánh giá** (Employees, Shifts, Timesheets, Commissions, KPIs, Appraisals).
10. **API-10: Kế toán, thuế, sổ & tài sản** (Chart of Accounts, Tax Codes, Journal Entries, General Ledger, Subledger, Fixed Assets).
11. **API-11: Báo cáo, dashboard & nguyên nhân** (Sales Reports, Profit/Loss, Inventory Reports, Cashflow Forecast, KPI Decomposition).
12. **API-12: Tự động hóa, tích hợp & vận hành** (Webhooks, Automation Rules, Notification Templates, Background Jobs, Audit Logs).
13. **API-13: Nguyên vật liệu, BOM & sản xuất** (BOM Formulas, Work Orders, Consumptions, Routing, Production Output).
14. **API-14: Chất lượng, hao hụt & truy xuất** (QC Inspections, Lot Tracing, Expiry Tracking, Scrap Records).
15. **API-15: Ngân sách, chi phí & dòng tiền** (Budgets, Cost Centers, Purchase Requests, Expense Claims, Cashflow Projection).
16. **API-16: Năng lực, thiết bị & bảo trì** (Machines, Maintenance Schedules, Downtime Logs, OEE Metrics).
17. **API-17: Bán lẻ mở rộng & Module ngành chuyên biệt** (F&B Table & Kitchen Tickets, Spa/Clinic Service Bookings, Hotel Room & Night Audit).

---

## 5. KẾ HOẠCH TRIỂN KHAI THEO 7 CHẶNG BACKLOG (MER ROADMAP)

### Chặng 0: Chuẩn bị & Xác lập Kiến trúc nền tảng (Hoàn thành)
- `MER-PLAT-ADR`: Thẩm định kiến trúc headless Botble Core, phân ranh giới Microservices và giao thức API.
- `MER-ENG-01`: Thiết lập cấu trúc repo, Docker Compose độc lập dải cổng mạng với WeConstruction.
- `MER-PLAT-DNS`: Cấu hình 7 domain/subdomain hướng về VPS.
- `MER-PLAT-COMPOSE`: Xây dựng Docker Compose cho Nginx, MySQL, Redis, Cron, Swagger, phpMyAdmin và Frontends.
- `MER-PLAT-TLS`: Khởi tạo SSL ACME Let's Encrypt tự động, cấp chứng chỉ SAN gộp 8 domain.
- `MER-ACC-01`: Thiết lập hồ sơ kế toán, danh mục tài khoản (Chart of Accounts) và nguyên tắc hạch toán kép.

### Chặng 1: Nền tảng Core & Hệ thống phân quyền (Đang hoàn thiện)
- `MER-PLAT-DATA`: Thiết lập cấu trúc database MySQL 8.0, phân quyền kết nối và Redis persistence.
- `MER-PLAT-WORK`: Thiết lập Cron Scheduler và Queue Worker xử lý tác vụ nền.
- `MER-PLAT-STORAGE`: Quản trị Media và upload tệp qua RESTful API.
- `MER-PLAT-BOTBLE`: Khởi chạy Botble Core Headless (tắt theme front, kích hoạt API module).
- `MER-PLAT-AUTH`: Cấu hình Sanctum Token, kiểm soát Session và Scope phân quyền Tenant.
- `MER-PLAT-ADMIN`: Triển khai trang quản trị Vue 3 / Nuxt tương tác 100% qua API.
- `MER-PLAT-NUXT`: Hoàn thiện 3 ứng dụng Nuxt 3 (Web chính, Affiliate, Controller) bằng TypeScript & pnpm.
- `MER-PLAT-SWAGGER`: Nạp toàn bộ đặc tả OpenAPI 3.1 (578 endpoints) vào `docs.mercms.shop`.

### Chặng 2: Mua hàng & Quản lý Kho lõi (P0)
- `MER-FR-01`: Quản trị cây tổ chức: Pháp nhân, Chi nhánh và Kho trực thuộc.
- `MER-FR-03`: Danh mục sản phẩm, biến thể bán được (Variants/SKU) và thuộc tính.
- `MER-FR-04`: Đơn vị tính và bảng quy đổi đa cấp (Thùng -> Hộp -> Chai).
- `MER-FR-07`: Nhà cung cấp, đơn đặt mua hàng (PO) và quản lý tiến độ.
- `MER-FR-08`: Nhập kho từng phần theo PO và cập nhật thẻ kho.
- `MER-FR-10`: Quản lý tồn kho khả dụng (Available Stock) và thuật toán khóa tồn chống bán âm.

### Chặng 3: POS Bán lẻ, Thu ngân & Luồng Tiền (P0)
- `MER-FR-14`: Quản lý phiên ca làm việc (Shift), bàn giao tiền mặt và phát hiện lệch tiền cuối ca.
- `MER-FR-15`: Giao diện thu ngân POS tại quầy: Quét barcode, thanh toán, in biên nhận và in lại chứng từ.
- `MER-FR-16`: Cổng thanh toán đa phương thức: Tiền mặt, Thẻ ngân hàng, QR Code chuyển khoản, Ví điện tử.
- `MER-FR-26`: Sổ quỹ tiền mặt/ngân hàng, theo dõi công nợ khách hàng và nhà cung cấp.
- `MER-ACC-03`: Posting Engine tự động ghi nhận Journal Entries cho từng giao dịch bán hàng và nhập xuất.

### Chặng 4: Mở rộng Vận hành, Bán lẻ & Quản trị Nhân sự (P1)
- `MER-FR-05`: Bảng giá theo khung giờ, nhóm khách hàng và chi nhánh.
- `MER-FR-06`: Quản lý Combo, sản phẩm đóng gói và trừ kho thành phần tự động.
- `MER-FR-11`: Phiếu chuyển kho liên chi nhánh và quản lý hàng thất thoát/nhận thiếu.
- `MER-FR-12`: Kiểm kê định kỳ, cân bằng kho và phê duyệt chênh lệch.
- `MER-FR-17`: Quy trình đổi trả hàng, hoàn tiền mặt hoặc hoàn vào ví công nợ.
- `MER-FR-19`: Quản lý hồ sơ khách hàng CRM, tích lũy lịch sử mua và công nợ.
- `MER-FR-20`: Chương trình tích điểm thành viên và quy tắc hoàn điểm khi trả hàng.
- `MER-FR-21`: Quản lý chương trình khuyến mại, mã voucher và chiết khấu bậc thang.
- `MER-HR-01` -> `MER-HR-04`: Chấm công, tính hoa hồng bán hàng, KPI nhân viên và đánh giá hiệu suất.

### Chặng 5: Tích hợp Đa kênh, Sản xuất, Ngân sách & Ngành Dịch vụ (P1 - P2)
- `MER-PLAT-NOTIFY`: Notification Service gửi thông báo Email, SMS, Zalo ZNS qua hàng đợi.
- `MER-PLAT-INTEGRATION`: Integration Gateway đồng bộ sàn TMĐT (Shopee, Lazada, TikTok Shop) và giao vận.
- `MER-FR-44`: Đối chiếu hóa đơn nhà cung cấp và phân bổ chi phí mua hàng vào giá vốn.
- `MER-FR-47` -> `MER-FR-49`: Quản trị sản xuất: Định mức BOM, Lệnh sản xuất (Work Order), QC kiểm định và truy xuất nguồn gốc lô hàng.
- `MER-FR-50` -> `MER-FR-52`: Quản lý ngân sách phòng ban, dự báo dòng tiền và lịch bảo trì thiết bị OEE.
- `MER-FR-55` -> `MER-FR-58`: Phân hệ chuyên sâu ngành: Nhà hàng F&B (phòng bàn/bếp), Spa/Lịch hẹn, Khách sạn/Lưu trú.

### Chặng 6: Kiểm thử toàn diện, Diễn tập Khôi phục & Go-Live
- `MER-PLAT-SEC`: Kiểm thử an toàn thông tin OWASP, kiểm soát CORS, CSRF, Scope Injection và Rate Limiting.
- `MER-ACC-09`: Nạp số dư đầu kỳ, đối chiếu cân đối số phát sinh và khóa sổ kỳ kế toán ban đầu.
- `MER-ENG-05`: Kiểm thử chịu tải (Stress Test) mô phỏng 1000 lượt bán đồng thời.
- Diễn tập Backup & Disaster Recovery: Khôi phục toàn bộ database và volume tệp media trong vòng 15 phút.

---

## 6. HƯỚNG DẪN ĐIỀU HÀNH & KIỂM TRA HỆ THỐNG

### 6.1 Các lệnh quản trị nhanh với `manage.sh`
Tất cả các thao tác trên VPS được quản trị tập trung thông qua `manage.sh`:
```bash
# Xem menu quản trị tương tác đầy đủ
./manage.sh

# Khởi động toàn bộ cụm dịch vụ MER
./manage.sh start

# Kiểm tra trạng thái hoạt động của tất cả các container
./manage.sh status

# Xem nhật ký hệ thống thời gian thực
./manage.sh logs

# Chạy di trú dữ liệu & Seed dữ liệu sẵn sàng 100%
./manage.sh migrate
./manage.sh seed

# Cấp mới chứng chỉ SSL Let's Encrypt cho 8 domain/subdomain
./manage.sh ssl-init

# Gia hạn thủ công chứng chỉ SSL
./manage.sh ssl-renew

# Xóa toàn bộ bộ nhớ đệm ứng dụng, cấu hình và Redis cache
./manage.sh cache-clear
```

### 6.2 Kiểm tra kết nối API qua cURL
```bash
# Kiểm tra API Gateway xác thực thành công với API Key cấp cao
curl -k -H "Authorization: Bearer mer_live_sec_5d6dbd1b146025d282b0154a7dc6e793b53be04e432c9ab1e7d7948713b0ef2e" \
     -H "Accept: application/json" \
     https://api.mercms.shop/api/v1/tenants

# Kiểm tra Swagger UI
curl -k -I https://docs.mercms.shop
```

---
*Tài liệu được biên soạn và cập nhật tự động vào hệ thống mã nguồn MER CMS tại `c:\wamp64\www\MER\MER_CMS_SPECIFICATION.md`.*
