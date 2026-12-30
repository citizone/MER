# MER Phương án A — Admin Next.js (template_admin) + Frontend Nuxt

Chốt ngày 29/12/2026. Nhánh làm việc: `MER`, tạo từ `origin/develop`
(`698d8e3`) trong worktree riêng. Không reset --hard lên develop/main;
develop/main giữ đồng bộ như chuẩn hiện hành, hợp nhất khi kiểm chứng xong.

## Vì sao hai framework

- `template_admin/` là Velzon Next.js 4.4.3 (React): `src/app`,
  `src/components`, `src/layouts`. Đây là chuẩn giao diện admin đã chốt:
  lấy đúng view/components/CSS/thư viện, ráp API thật, không sáng chế
  input-text đơn giản, không popup (detail page riêng), màu cân đối
  frontend MER.
- Nuxt là Vue, không chạy nguyên `template_admin/src`. Nuxt dùng cho
  frontend khách hàng: SSR/SEO, tốc độ, cache phía hệ thống cho khách
  lần đầu/ẩn danh.

## Kiến trúc đích

| Lớp | Công nghệ | Vai trò |
|---|---|---|
| Admin | Next.js từ `template_admin` (`apps/web` hiện tại) | Quản trị mọi module, dashboard, POS, pha chế, chốt ca, sổ quỹ, công nợ, báo cáo món |
| Frontend | Nuxt (app mới `apps/storefront`) | mercms.shop, MER Tech, MER Market, cửa hàng online, tra cứu QR, VietQR thanh toán |
| API | `apps/api` hiện tại (RESTful, Swagger) | Nguồn sự thật nghiệp vụ duy nhất cho cả admin lẫn Nuxt |
| Worker | `apps/worker` | Mail, nhắc thanh toán, đồng bộ, job nền |
| Database | PostgreSQL 16, đa tổ chức (multi-tenant) | Migrate + seed dữ liệu thật, không mock frontend |

Nguyên tắc: admin và Nuxt không giữ dữ liệu riêng; mọi số liệu đọc/ghi
qua API + Postgres. Nội dung frontend sửa trong admin, frontend cập nhật
theo (không set cứng). Chỉ tiếng Việt + English; tìm kiếm chuẩn hoá dấu.

## Database theo luồng quán/ecommerce (bản mẫu Sheets 28–29/12)

Bản mẫu Google Sheets/Apps Script đã kiểm chứng đủ vòng: cửa hàng,
giỏ/đặt hàng, POS tại quầy, màn hình pha chế, VietQR theo đơn,
nguyên liệu + định lượng tự trừ, chốt ca, sổ quỹ, công nợ,
báo cáo lời/lỗ theo món, xuất CSV, QR khách/đơn/sản phẩm/biến thể,
mail tự động + xác thực email, dashboard doanh thu.

Nhóm bảng đích (mọi bảng có `organization_id`, khóa ngoại liên kết,
không rời rạc):

1. Catalog: categories (cây, SEO), brands, products (giá bán/vốn,
   khuyến mãi theo thời gian, slug/meta), variants/SKU, warehouses,
   stock_levels, serials.
2. Bán hàng: customers (điểm/hạng), orders (kênh Online/POS/Facebook/
   Zalo/Sàn), order_items, payments (tiền mặt/VietQR/chuyển khoản/thẻ,
   nhiều đợt), shipments, coupons/flash_sales, reviews, wishlists.
3. Kho quán: ingredients, recipes (định lượng món–nguyên liệu),
   stock_movements (nhật ký trừ/nhập, chống trừ hai lần theo đơn).
4. Vận hành: shifts (mở/chốt ca, tiền két kỳ vọng/thực tế/chênh lệch),
   cashbook (sổ quỹ thu/chi, chống ghi trùng theo mã thanh toán),
   debts (công nợ khách + nhà cung cấp), suppliers, purchase_orders.
5. Hệ thống: settings (Zalo/Facebook/Messenger/Telegram/TikTok/YouTube,
   hotline, địa chỉ, giờ mở cửa, ngân hàng VietQR BIN/số tài khoản/tên
   chủ tài khoản, PIN pha chế/POS), audit_logs, notifications.

Quy tắc tiền: giá/tồn luôn lấy từ database khi đặt hàng; VietQR sinh từ
số tiền còn lại của đơn; đơn hủy không tính doanh thu/lãi; báo cáo món
= doanh thu − giá vốn món − giá vốn nguyên liệu theo định lượng.

## Lộ trình

1. Khung `apps/storefront` Nuxt: layout MER (espresso/nâu/vàng/kem),
   trang chủ, danh mục, sản phẩm, giỏ, đặt hàng, tra cứu QR, VietQR.
2. API bổ sung module quán: ingredients/recipes/shifts/cashbook/debts/
   item-profit, POS order, kitchen queue — kèm test tấn công/đầu vào.
3. Admin Next: màn POS, pha chế, nguyên liệu/định lượng, ca, sổ quỹ,
   công nợ, báo cáo món theo chuẩn template_admin, detail page riêng.
4. Import dữ liệu từ Google Sheets (khách/sản phẩm/đơn/nguyên liệu)
   vào Postgres; Sheets giữ vai trò bản mẫu/nhập liệu ban đầu.
5. Kiểm chứng: build thật, click-test desktop/tablet/mobile, số liệu
   đối chiếu tiền đầu–cuối, rồi mới hợp nhất MER → develop/main và
   deploy VPS kèm khối lệnh cập nhật.

## Chờ dữ liệu thật

- Ngân hàng + số tài khoản + tên chủ tài khoản cho VietQR thật.
- Món/sản phẩm + nguyên liệu + định lượng thật (không bịa hàng/giá).
- Link Telegram/TikTok/YouTube nếu muốn hiện nút liên hệ.
