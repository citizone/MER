# Public read-only admin demo — vào 1 chạm, không mật khẩu

Khách vào xem thử trang quản trị MER mà không cần đăng ký, không
cần mật khẩu:

- Trang giới thiệu: `https://mercms.shop/demo-admin`
- Nút "Vào demo admin" gắn ở: hero trang chủ, header (desktop) +
  thanh CTA mobile, section admin showcase, bảng giá, trang giá
  trị, cuối bài viết (journey strip + link trong bài), trang 404
  và trang lỗi frontend/admin.
- Vào thẳng: `https://admin.mercms.shop/login?demo=1` (tự đăng nhập
  demo, vào thẳng dashboard) hoặc nút demo trên màn đăng nhập.
  Phiên demo hết hạn → về `/login?demo=expired`, bấm 1 chạm vào lại.

## Luồng 1 chạm

1. Bấm nút trên mercms.shop → frontend gọi
   `POST /api/v1/orgs/<demoOrgId>/user-accounts/auth/demo-ticket`
   nhận vé (ticket) dùng **một lần**, hạn **90 giây**, server chỉ
   lưu hash của vé.
2. Trình duyệt chuyển sang
   `admin.mercms.shop/login?demo=1#ticket=…` — vé nằm trong
   fragment (`#`) nên không gửi lên server, không vào log/Referer;
   màn đăng nhập xoá vé khỏi thanh địa chỉ ngay rồi đổi vé qua
   `POST …/auth/demo-session` lấy phiên demo chỉ xem.
3. Vé bị huỷ sau **mọi** lần trình diện (dùng lại, hết hạn, sai
   tenant đều cháy vé); trạng thái tài khoản demo được kiểm tra lại
   lúc đổi vé. Gọi vé thất bại (API/CORS) thì nút vẫn chuyển sang
   `admin…/login?demo=1` để admin tự tạo+đổi vé — không kẹt.
4. **Không có mật khẩu demo ở bất kỳ frontend/URL nào.** Mật khẩu
   tài khoản demo mặc định sinh ngẫu nhiên mỗi lần API khởi động
   rồi bỏ đi — không ai đăng nhập demo bằng mật khẩu được nữa.
   Đăng nhập thường cho owner/staff giữ nguyên.

## Vì sao trước đây khách kẹt ở "Đã xảy ra lỗi" (ảnh mobile)

1. **Crash Carousel (đã sửa ở luồng E)**: `AuthCover` dùng Carousel
   của reactstrap, react-transition-group gọi
   `ReactDOM.findDOMNode` — API đã gỡ ở React 19 — toàn bộ màn đăng
   nhập rơi vào error boundary. Đã thay bằng xoay trích dẫn thuần.
2. **Trang lỗi chỉ có nút "Tải lại trang"**: tải lại vào đúng lỗi
   cũ là kẹt vòng lặp (session cũ/hỏng, chunk lỗi). Nay mọi bề mặt
   lỗi (error boundary, global-error, 404, hết phiên) đều có lối
   thoát: Về trang chủ / Vào demo / Zalo, kèm nút xoá phiên cũ
   đăng nhập lại.
3. **Các bẫy điều hướng còn lại đã gỡ**: `/` của admin từng
   redirect sang `/auth/login` (route không tồn tại → 404);
   middleware tin bất kỳ cookie `authUser` nào (cookie hỏng/lệch
   shape gây vòng lặp /login ↔ /dashboard) và thiếu matcher
   `/modules/*`; `/mer/<section-lạ>` trả "coming soon" soft-404.
   Nay cookie hỏng bị xoá + coi như chưa đăng nhập, URL sai trả
   404 thật thân thiện, route bảo vệ giữ `?next=` để đăng nhập
   xong về đúng module.

## Cơ chế an toàn (backend, không chỉ ẩn UI)

1. **Tách tenant**: tài khoản demo nằm trong tổ chức riêng slug
   `mer-demo` (id xác định `457d18c5-f962-5c77-b6c7-cc075302f3d8`),
   chỉ chứa dữ liệu seed mẫu, không chạm dữ liệu khách thật.
2. **Role `demo` chỉ đọc**: chỉ gồm quyền `*.read` của các module
   (trừ danh sách tài khoản, API key, cấu hình platform) + marker
   `demo.readonly`. Gắn thêm role/job role khác cũng bị cắt về chỉ đọc.
3. **Session guard chặn ghi**: mọi request không phải GET/HEAD/OPTIONS
   từ phiên demo (hoặc bất kỳ phiên nào trong tenant demo, kể cả
   owner demo) đều bị từ chối 403 trước khi vào handler — kể cả các
   endpoint POST tính toán khai quyền `.read`. Ngoại lệ duy nhất:
   đăng xuất phiên của chính mình.
4. **Tài khoản demo không tự sửa được**: đổi mật khẩu, bật MFA, đổi
   role, merge, quên mật khẩu/OTP đều bị chặn; tự đăng ký vào tenant
   demo bị từ chối. Chủ tổ chức demo giữ mật khẩu sinh ngẫu nhiên
   không ai biết.
5. **Chống lạm dụng**: endpoint vé/phiên demo có rate-limit riêng
   theo IP (`API_DEMO_RATE_LIMIT_MAX`, mặc định 20 lượt/phút/IP,
   đếm chung Postgres), trần vé sống trong bộ nhớ, vé 90 giây một
   lần. Tài khoản demo miễn khóa đăng nhập để kẻ xấu không chặn
   demo của người khác.
6. **Reset định kỳ**: mỗi lần API khởi động, demo bootstrap khôi phục
   đúng trạng thái tài khoản demo (role, active, tắt MFA, mật khẩu
   ngẫu nhiên mới, xóa khóa) và hủy phiên cũ nếu trạng thái thay đổi.

## Vận hành trên VPS

Mặc định bật, không cần thêm biến môi trường. Sau khi deploy code mới:

```bash
cd /www/wwwroot/MER
bash manage.sh update
```

Dữ liệu mẫu trong tổ chức demo được **tự đổ/làm mới ở nền** khi
API khởi động nếu tổ chức demo chưa có đơn nào hoặc đơn mới nhất
đã quá 7 ngày (dashboard lọc 7/30/90 ngày nên dữ liệu cũ sẽ hiện
toàn 0). Auto-seed không chặn khởi động/đăng nhập demo, idempotent
(chạy lại không nhân đôi, đơn demo được trải lại 90 ngày gần
nhất). Tắt bằng `MER_DEMO_AUTOSEED=0`, đổi độ giàu bằng
`MER_DEMO_AUTOSEED_PROFILE=large`. Seed tay và auto-seed dùng chung
khóa advisory lock Postgres theo tổ chức: seed tay chờ nếu đang có
seed chạy, auto-seed thấy seed đang chạy thì bỏ qua lặng (log
`Auto-seed skipped`, không ERROR trùng SKU).

Đổ/làm mới ngay thủ công (profile large; KHÔNG đặt
`MER_SEED_ORG_ID` — biến đó seed vào tổ chức thật):

```bash
bash manage.sh seed-demo
```

Kiểm chứng nhanh sau deploy (mobile càng tốt):

1. Mở `https://mercms.shop`, bấm "Vào demo admin" ở hero → vào
   thẳng dashboard demo, không thấy form mật khẩu.
2. Mở POS/kho/CRM trong demo → dữ liệu mẫu hiện, không lỗi.
3. Thử tạo/sửa bất kỳ bản ghi nào → bị từ chối với thông báo chỉ xem.
4. Mở URL sai trên mercms.shop và admin.mercms.shop → trang 404
   thân thiện có nút về trang chủ/demo/giá/Zalo.

## Tắt hoặc đổi cấu hình demo

Trong `.env` trên VPS (xem `.env.production.example`):

```bash
MER_DEMO_ADMIN_ENABLED=0        # tắt demo (auto-login trả 404)
MER_DEMO_ADMIN_EMAIL=...        # đổi email demo
# MER_DEMO_ADMIN_PASSWORD=...   # không khuyến nghị; để trống = ngẫu nhiên
API_DEMO_RATE_LIMIT_MAX=20      # trần vào demo theo IP/phút
```

Đổi email/org phải đổi đồng bộ phía frontend
(`NEXT_PUBLIC_MER_DEMO_EMAIL`, `NEXT_PUBLIC_MER_DEMO_ORG_ID` nếu đổi
org) rồi rebuild frontend. Slug `mer-demo` là slug dành riêng cho
demo; đừng dùng cho khách thật.
