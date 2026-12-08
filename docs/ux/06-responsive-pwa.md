# UX-06 — Responsive & PWA (trạng thái trung thực)

*English summary: Responsive behaviour is inherited intact from the Velzon
template (Bootstrap 5.3 grid + layout adaptations) and documented below.
PWA is NOT implemented: no manifest, no service worker, no offline cache —
verified in code. The card therefore stays partially covered.*

## 1. Responsive — kế thừa từ template (đã có)

Chuẩn của dự án là không tự viết lại responsive: `frontend/` giữ nguyên
hành vi của Velzon/Bootstrap 5.3.8.

| Breakpoint | Min-width | Hành vi layout (Velzon) |
|---|---|---|
| xs | 0 | Một cột; sidebar ẩn sau nút hamburger ở topbar |
| sm | 576px | Một cột, form xếp dọc |
| md | 768px | Menu dọc thu về bản md (180px); lưới 2 cột bắt đầu khả thi |
| lg | 992px | Menu dọc đầy đủ 250px; màn hình POS/admin dùng lưới nhiều cột |
| xl | 1200px | Desktop chuẩn |
| xxl | 1400px | Desktop lớn; boxed layout tối đa 1300px |

Nguồn: `$grid-breakpoints`, `$vertical-menu-width*` trong
`frontend/src/assets/scss/_variables.scss` và `_variables-custom.scss`.
Các màn hình module dùng `Row`/`Col` của reactstrap theo lưới này; bảng dữ
liệu cuộn ngang trong card thay vì vỡ layout (hành vi Bootstrap `.table-responsive`
và `TableContainer` của Velzon).

Thiết bị mục tiêu theo thẻ: tablet (md), mobile (xs/sm), trình duyệt POS
(lg, 1024×768 → xem đặc tả ở [02](02-pos-wireframe.md)). **Lưu ý trung
thực:** chưa có lượt kiểm thử responsive chạy trên thiết bị thật/staging
được ghi lại — hành vi hiện là kế thừa theo cấu trúc template, chưa có bằng
chứng test; mục này nằm trong checklist ở [08](08-accessibility-qa.md).

## 2. Cache hiện tại

- App không cài cache phía client cho dữ liệu API: mọi lần tải màn hình đều
  gọi API qua `lib/mer/api.ts` (axios). Không có tầng cache dữ liệu nhạy cảm
  nào được thêm vào → đúng yêu cầu "không cache dữ liệu nhạy cảm ngoài
  chính sách" theo nghĩa chưa tồn tại cache để lạm dụng.
- Phiên đăng nhập nằm ở cookie `authUser` (middleware kiểm tra sự tồn tại);
  token Bearer gắn qua interceptor của API client, không ghi vào
  localStorage bởi code MER (redux-persist của template chỉ dùng cho state
  giao diện của template).
- Chế độ mock (`NEXT_PUBLIC_USE_MOCK=true`) dùng fixture cục bộ trong
  `lib/mer/*.ts`, chỉ phục vụ phát triển màn hình.

## 3. PWA & offline — CHƯA triển khai (kiểm chứng trong code)

| Hạng mục PWA | Trạng thái | Bằng chứng |
|---|---|---|
| Web app manifest | **Không có** | `frontend/public/` chỉ có các file svg (file/globe/next/vercel/window) + thư mục images; không `manifest.json`; `src/app/layout.tsx` không khai `manifest` trong metadata |
| Service worker | **Không có** | Tìm kiếm code `serviceWorker` trong `frontend/` = 0 kết quả; `next.config.js` không có plugin PWA; `package.json` không có `next-pwa`/`workbox` |
| Offline shell / cache tĩnh | **Không có** | Hệ quả của hai mục trên |
| Trạng thái offline cho nghiệp vụ | **Chưa có** | Mất mạng → API client ánh xạ thành lỗi `NETWORK_ERROR` và hiện qua `ErrorNotice`; không có hàng đợi đơn offline (luồng offline của POS thuộc POS-08, ngoài thẻ này) |
| Cài đặt như app (install prompt) | **Không có** | Hệ quả của thiếu manifest |

## 4. Thiết kế để đóng phần PWA (chưa làm)

1. Thêm `manifest.webmanifest` (tên "MER Admin", icon từ bộ nhận diện MER,
   `display: standalone`, theme color `#6B3F2D`).
2. Service worker chỉ cache **tài sản tĩnh** (JS/CSS/font) theo
   stale-while-revalidate; API luôn network-only — không bao giờ cache
   response nghiệp vụ (giữ nguyên tắc mục 2).
3. Offline: hiển thị banner trạng thái kết nối toàn cục trong shell; riêng
   hàng đợi đơn POS offline thuộc phạm vi POS-08, không gộp vào thẻ này.
4. Kiểm thử lại trên tablet/mobile/POS browser và ghi bằng chứng vào thẻ.

## Kết luận thẻ UX-06

Responsive: có (kế thừa + tài liệu này). Cache an toàn: đạt theo nghĩa
không tồn tại cache dữ liệu nhạy cảm. PWA/offline và lượt test thiết bị:
**chưa có** → UX-06 **phủ một phần**, giữ Backlog.
