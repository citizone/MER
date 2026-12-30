# MER Platform Framework

MER không chỉ là ERP đang vận hành production. MER là **platform/framework
riêng** để dựng website cho khách hàng mọi ngành — tin tức, thương mại điện
tử, bất động sản, đăng tin, mỹ phẩm, ăn uống, dịch vụ — mà không xây lại hệ
thống admin cho từng khách.

Công thức: **CORE bắt buộc + pack ngành (blueprint) + frontend riêng theo
Figma từng khách.**

## Các lớp

| Lớp | Gồm những gì | Vai trò |
| --- | --- | --- |
| CORE bắt buộc | `platform-core`, `architecture-operations`, `audit-activity`, `user-accounts`, `platform-admin` (sau này thêm `site-builder`, `content-cms`, `headless-api` khi các module đó ra đời) | Lõi mọi website đều có: tài khoản, phân quyền, ghi vết, vận hành, quản trị nền tảng |
| Pack ngành | Blueprint trong `website-packs`; module ngành `media-publishing` (tin tức), `real-estate` (bất động sản), `classifieds` (đăng tin); ecommerce/mỹ phẩm/F&B/dịch vụ tái dùng catalog, POS, CRM, kho, đặt lịch hiện có | Chọn gói ngành là có site khung: module cần bật, cấu hình mặc định, vai trò/quyền mẫu, menu admin, dữ liệu seed, trang mẫu |
| Tùy biến cao | `customization-engine` (trường/biểu mẫu/màn hình/quy tắc riêng theo site), `extension-sdk` (plugin, hook, API riêng) | Yêu cầu riêng của khách xử lý bằng cấu hình hoặc extension, **không fork lõi** |
| Frontend khách | Giao diện riêng theo Figma từng khách, gọi Headless API, theme token từ Site Engine | Mỗi khách một giao diện, cùng một admin và một nguồn dữ liệu gốc |
| Vận hành | `site-operations` | Cấp phát site từ blueprint, domain/SSL, sao lưu, nâng cấp theo đợt, theo dõi sức khỏe từng site |

Ví dụ ghép module:

- Website tin tức = CORE + `content-cms` + `media-publishing` + blueprint tin tức.
- Ecommerce / mỹ phẩm = CORE + catalog + POS + CRM + kho + blueprint bán hàng.
- Bất động sản = CORE + `real-estate` (+ CRM cho khách quan tâm).
- Đăng tin = CORE + `classifieds` (+ thanh toán cho gói đẩy tin).

Chỉ phần frontend theo Figma là làm mới cho từng khách.

## Lõi registry (PLAT-02..04, đã triển khai)

Module code `platform-core` (nhóm H · Platform & Website) là kernel:

- **Manifest chuẩn** cho mọi module: mã, tên, phiên bản semver, nhóm, tier,
  cờ CORE, gói dịch vụ, phụ thuộc kèm khoảng phiên bản, quyền, tiền tố
  route, migration, seeder, sự kiện, khóa cấu hình. Module có sẵn suy ra
  manifest từ module catalog; module platform/extension sau này đăng ký
  cùng một hình dạng qua registry. Manifest sai cấu trúc hoặc trùng mã bị
  từ chối ngay khi đăng ký.
- **Giải quyết phụ thuộc**: bật một module sẽ kéo theo toàn bộ cây phụ
  thuộc theo thứ tự topo. Module không tồn tại, phụ thuộc không tồn tại,
  phiên bản không tương thích (exact/`^`/`>=`), gói dịch vụ không chứa
  module và vòng phụ thuộc đều được báo **cùng lúc**; có lỗi thì không bật
  nửa chừng.
- **Bật/tắt theo site không cần deploy lại và không mất dữ liệu**: tắt chỉ
  đổi trạng thái registry, dữ liệu của module giữ nguyên, bật lại là dùng
  tiếp. Module CORE không tắt được; module đang được module khác đang bật
  phụ thuộc cũng không tắt được (báo rõ module nào đang chặn). Mọi thay
  đổi ghi lịch sử và audit (`platform.module-enabled/disabled`), trạng thái
  lưu bền qua snapshot registry nên sống qua restart API.

API (org là site được quản lý):

- `GET /api/v1/orgs/:orgId/platform-core/modules` — registry manifest.
- `GET /api/v1/orgs/:orgId/platform-core/modules/:slug` — một manifest.
- `POST /api/v1/orgs/:orgId/platform-core/resolve` — chạy thử giải quyết
  phụ thuộc `{ modules: [...], packageTier?: "starter|growth|business|enterprise" }`.
- `GET /api/v1/orgs/:orgId/platform-core/site-modules` — trạng thái bật/tắt
  của mọi module trên site.
- `POST /api/v1/orgs/:orgId/platform-core/enable` — bật module + phụ thuộc.
- `POST /api/v1/orgs/:orgId/platform-core/modules/:slug/disable` — tắt module.
- `GET /api/v1/orgs/:orgId/platform-core/history` — lịch sử bật/tắt.

Quyền: `platform-core.read` cho đọc/resolve, `platform-core.manage` cho
bật/tắt. Dữ liệu nhập sai (thiếu `modules`, phần tử không phải chuỗi, gói
không hợp lệ) trả 400 `VALIDATION_FAILED` kèm mọi lỗi field cùng lúc.

## Nguyên tắc không fork

1. Tùy biến khách hàng bằng cấu hình (`customization-engine`) trước; khi
   cấu hình không đủ mới viết extension theo `extension-sdk`.
2. Nâng cấp CORE/pack không ghi đè tùy biến của site; kiểm tra tương thích
   phiên bản diễn ra trước khi bật/nâng cấp module cho site.
3. Dữ liệu gốc nằm tại module sở hữu; frontend khách chỉ đọc qua Headless
   API, không truy cập thẳng database, không xây backend riêng từng website.
4. Admin dùng chung theo chuẩn `template_admin`; menu sinh từ route
   inventory, module bật/tắt theo site quyết định phần admin khách nhìn thấy.
5. Dữ liệu mẫu dựng site bằng migrate/seeder vào database, không mock giả
   lập ở frontend.

## Lộ trình

PLAT (lõi registry) → SITE + CMS + HEAD (dựng được site thật) → PACK
blueprint tin tức/ecommerce → CUST tùy biến → SOPS vận hành → các pack
ngành còn lại và SDK. Đặc tả từng module và thẻ triển khai nằm trên Notion,
nhóm điều hành H · Platform & Website.
