# UX-05 — App shell & module navigation (đặc tả như đã xây)

*English summary: The app-shell/navigation specification as actually built
in `frontend/` — data-driven per-module sidebar, routes, breadcrumb,
dashboard hub, auth guard — followed by the three acceptance items that are
NOT built yet (role-filtered layout, tenant/branch switcher,
not-authorized route).*

## 1. Cấu trúc shell

- Root layout `frontend/src/app/layout.tsx`: `<html lang="vi">`, nạp
  `themes.scss` + Be Vietnam Pro, bọc `ClientProviders`.
- Khu vực có layout: `src/app/(with-layout)/layout.tsx` → Velzon
  `VerticalLayout` (mặc định): **topbar** (logo, tìm kiếm, thông báo, hồ sơ
  — `components/layout/Header.tsx`), **sidebar** (`components/layout/Sidebar.tsx`
  + menu data), **footer**, vùng nội dung có `BreadCrumb` đầu trang.
- Khu vực auth: `(auth)` với `AuthLayout` — login/register; login nối thật
  vào user-accounts + TOTP (`components/auth/Login.tsx`, `lib/mer/auth.ts`).

## 2. Điều hướng theo module (phần cốt lõi — đã xây)

- **Một module backend = một menu lớn.** Sidebar sinh từ dữ liệu
  `frontend/src/config/module-menus.ts` — file **được generate** từ
  `ROUTE_INVENTORY` của backend bằng `frontend/scripts/generate-module-menus.mjs`
  (không viết tay): 41 module, 201 submenu tại thời điểm sinh; backend thêm
  route thì chạy lại generator.
- Mỗi module thuộc 1 trong 8 nhóm menu: Hệ thống, Thương mại điện tử, Tài
  chính, Bán hàng, Cung ứng & Kho, Nhân sự, Vận hành, Ngành dọc
  (`MENU_GROUP_LABELS`).
- Submenu phân loại theo đúng bề mặt API của module: `functions` (Chức năng
  chính), `settings` (Cài đặt), `configuration` (Cấu hình), `logs`
  (Logs & Tracking). Mỗi submenu ghi rõ method + path + **quyền yêu cầu**
  của từng endpoint nó tiêu thụ.
- Route: `/modules/<slug>` (trang đích = `ModuleOverview`: bản đồ submenu
  theo kind) và `/modules/<slug>/<section>` (một route động duy nhất cho mọi
  module; module đã có màn hình thì render section component, chưa có thì
  `ModulePlaceholder` hiện bản đồ endpoint — không dữ liệu giả).
- Dashboard hub `(with-layout)/dashboard` render từ cùng config nên điều
  hướng không lệch khỏi API thật.
- Breadcrumb: `components/Common/BreadCrumb.tsx` (pageTitle = module,
  title = submenu) đặt đầu mọi màn hình module.

## 3. Bảo vệ route hiện có

- `frontend/middleware.ts`: kiểm tra cookie `authUser`; chưa đăng nhập →
  redirect `/login`; đã đăng nhập vào trang public → redirect `/dashboard`.
  Matcher hiện liệt kê `/dashboard/*`, `/mer/*`, `/profile/*`, … — **lưu ý:
  `/modules/*` chưa nằm trong matcher** (điểm cần bổ sung; hiện các màn hình
  module dựa vào việc gọi API bị 401 và lớp đăng nhập).
- Backend là nơi thực thi quyền thật: mọi endpoint khai permission trong
  route inventory và từ chối tại handler của module sở hữu.

## 4. Phần CHƯA đạt theo acceptance của thẻ UX-05

| Yêu cầu trên thẻ | Trạng thái | Bằng chứng / thiết kế đóng |
|---|---|---|
| Layout theo quyền | **Chưa có** | Sidebar hiện hiển thị mọi module cho mọi người dùng; config đã có `permission` theo endpoint nhưng shell chưa lọc menu theo vai trò. Thiết kế đóng: sau login, lấy danh sách quyền của tài khoản (user-accounts) → ẩn submenu mà mọi endpoint đều ngoài quyền; backend vẫn là chốt chặn thật. |
| Tenant/branch switcher | **Chưa có** | `lib/mer/auth.ts` lấy `orgId` từ `NEXT_PUBLIC_MER_ORG_ID` (mặc định single-tenant) hoặc truyền tường minh; không có UI chuyển tenant/chi nhánh. CORE-05 (registry) là phụ thuộc gốc mà thẻ đã cảnh báo lệch ưu tiên P1/P0. Thiết kế đóng: dropdown ở topbar cạnh hồ sơ, đổi org → nạp lại session theo org mới + menu theo quyền của org đó. |
| Route not-authorized | **Chưa có** | Không tồn tại trang 403/not-authorized trong `frontend/src/app` (đã kiểm chứng bằng tìm kiếm code); người dùng thiếu quyền hiện chỉ gặp lỗi API hoặc bị đẩy về login. Thiết kế đóng: route `/not-authorized` + middleware/guard chuyển hướng khi API trả 403 ở lần tải đầu của màn hình. |

## Kết luận thẻ UX-05

Phần khung (shell, menu theo module, breadcrumb, dashboard hub, auth guard)
đã xây và đặc tả ở trên; **3/4 đầu ra nghiệm thu còn lại chưa có** (layout
theo quyền, switcher, not-authorized) → UX-05 **phủ một phần**, giữ
Backlog, phần thiếu đã nêu chính xác để đợt frontend shell nhận việc.
