# UX-04 — Component library (kiểm kê từ code thật)

*English summary: Inventory of the component layers actually shipped in
`frontend/` — reactstrap/Bootstrap primitives, Velzon shared components,
layout components, and the MER pattern components — with the state matrix
(loading/empty/error/success) and usage rules. Honest gap: no frontend
unit/visual test suite exists yet.*

Thư viện component của MER Admin có 4 lớp, tất cả đang chạy trong
`frontend/` (bản sao trung thực của `template_admin/`, chuẩn UI/UX của dự
án). Không có component tự vẽ ngoài các lớp này.

## 1. Lớp nguyên thủy — reactstrap trên Bootstrap 5.3.8

`Button, ButtonGroup, Card, CardBody, Table, Form, FormGroup, Label, Input,
Modal, Alert, Badge, Nav, Dropdown, Pagination, Spinner, Tooltip, Popover…`
(reactstrap 9.2.3). Đây là lớp trả lời trực tiếp yêu cầu của thẻ:
**input, button, modal, table, tabs** (`Nav`/`TabContent`), **alerts** —
đều là component của thư viện, có sẵn trạng thái hover/focus/disabled và
thuộc tính ARIA của Bootstrap.

## 2. Lớp dùng chung của Velzon — `frontend/src/components/Common/`

| Component | Dùng cho |
|---|---|
| `TableContainer`, `TableContainerReactTable` | Bảng dữ liệu: sort, filter, phân trang |
| `Pagination` | Phân trang danh sách |
| `BreadCrumb` | Breadcrumb (title + pageTitle) trên mọi màn hình module |
| `DeleteModal` | Modal xác nhận xóa chuẩn |
| `ExportCSVModal` | Xuất CSV |
| `GlobalSearchFilter`, `SearchOption` | Tìm kiếm/lọc toàn cục |
| `Loader`, `Spinner` | Trạng thái loading |
| `NotificationDropdown`, `ProfileDropdown`, `LanguageDropdown`, `WebAppsDropdown`, `FullScreenDropdown` | Topbar |
| `RightSidebar` | Bộ tùy biến giao diện (theme/layout) của Velzon |
| `PreviewCardHeader`, `Prism`, `SafeApexChart`, `ChartsDynamicColor` | Card header, hiển thị code, biểu đồ an toàn SSR |

## 3. Lớp layout — `frontend/src/components/layout/` + `src/layouts/`

`Header`, `Sidebar` (render từ menu data), các layout của Velzon:
`VerticalLayout` (mặc định), `HorizontalLayout`, `TwoColumnLayout`,
`AuthLayout`, `NonAuthLayout`; menu data tại
`src/layouts/Layouts/LayoutMenuData.tsx` (sinh từ `module-menus.ts`).

## 4. Lớp pattern của MER — `frontend/src/components/mer/`

Đây là phần MER bổ sung trên chuẩn template, là khuôn cho mọi đợt màn hình:

| Component | Vai trò |
|---|---|
| `ModuleOverview` | Trang đích của module: bản đồ submenu theo kind |
| `ModulePlaceholder` | **Empty state chuẩn**: module chưa có màn hình riêng → hiện bản đồ endpoint thật (method, path, quyền), không bịa dữ liệu |
| `shared.tsx` — `MockNotice` | Báo đang ở chế độ mock (`NEXT_PUBLIC_USE_MOCK=true`) |
| `shared.tsx` — `ErrorNotice` / `SuccessNotice` | **Error/success state chuẩn**: Alert danger/success từ envelope lỗi ARCH-03 |
| `shared.tsx` — `Pager` | Phân trang cho `PaginatedResult` (Tổng N bản ghi · trang x/y, Trước/Sau) |
| `shared.tsx` — `fmtVnd`, `fmtNum`, `fmtTime`, `errText`, `useOrgId` | Định dạng vi-VN + trích thông điệp lỗi |
| Section dispatcher theo module: `inventory/InventorySection.tsx` (mẫu chuẩn, đủ 9 submenu), `pos/PosSection.tsx`, `crm/CrmSection.tsx`, … | Một component/con cho mỗi submenu; chỉ dùng primitive Velzon |

## 5. Ma trận trạng thái (mọi màn hình module phải có đủ)

| Trạng thái | Pattern bắt buộc |
|---|---|
| Loading | `Loader`/`Spinner`; nút gửi bị disabled khi đang gửi |
| Empty | Bảng rỗng có thông điệp, hoặc `ModulePlaceholder` nếu chưa có màn hình |
| Error | `ErrorNotice` với `message` từ envelope `{error:{code,message}}`; giữ dữ liệu đã nhập |
| Success | `SuccessNotice` hoặc toast (`react-toastify`/`react-hot-toast` có sẵn trong template) |
| Mock | `MockNotice` khi chạy dữ liệu mẫu |

## 6. Quy tắc dùng

1. Màn hình mới chỉ lắp từ 4 lớp trên; cần component mới → thêm vào
   `components/mer/` theo khuôn `shared.tsx`, không sửa component Velzon.
2. Mọi danh sách dùng `Pager` + envelope phân trang ARCH-03; mọi form có đủ
   4 trạng thái ở mục 5.
3. Chữ trong component MER là tiếng Việt; định dạng số qua helper ở
   `shared.tsx`.

## Phần thiếu (ghi trung thực)

Thẻ UX-04 nêu "unit/visual tests khi phù hợp": **hiện chưa có** bộ test
unit/visual nào cho frontend — `frontend/package.json` chỉ có script
`type-check`, `lint`, `format:check`, `build` (không có test runner). Việc
này được ghi vào checklist QA ở [08](08-accessibility-qa.md) làm follow-up;
thư viện component (đầu ra chính của thẻ) đã tồn tại, đang dùng thật ở các
màn hình module và đã kiểm kê ở tài liệu này → **đạt mức bằng chứng
Review/QA**, với thiếu sót test nêu rõ trong bằng chứng trên thẻ.
