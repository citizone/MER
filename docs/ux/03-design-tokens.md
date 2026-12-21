# UX-03 — Design tokens (kiểm kê từ code thật)

*English summary: The complete token inventory extracted from the shipped
SCSS theme — MER brand overrides in `_variables-custom.scss` / `custom.scss`
on top of Velzon defaults in `_variables.scss`. No token in this document is
invented; every value names its source file.*

Nguồn sự thật:
- `frontend/src/assets/scss/_variables-custom.scss` — token MER ghi đè (FE-01),
  nạp **sau** `_variables.scss` trong `app.scss` nên thắng mặc định template.
- `frontend/src/assets/scss/custom.scss` — biến CSS runtime `--vz-*`, nạp cuối
  trong `themes.scss`, chốt palette MER ở runtime.
- `frontend/src/assets/scss/_variables.scss` — mặc định Velzon/Bootstrap 5.3.
- `frontend/src/assets/scss/fonts/_fonts.scss` + layout gốc — font.

## 1. Màu (MER brand — từ bản sắc đã duyệt)

| Token | Giá trị | Vai trò | Nguồn |
|---|---|---|---|
| `$primary` / `--vz-primary` | `#6B3F2D` (coffee brown) | Hành động chính, link, focus ring | _variables-custom, custom |
| `$secondary` | `#8C5E41` (warm brown) | Hành động phụ, điểm nhấn ấm | _variables-custom |
| `$success` | `#2E7D4F` | Thành công, trạng thái tốt | _variables-custom |
| `$warning` | `#D9930D` | Cảnh báo | _variables-custom |
| `$danger` | `#E4572E` (energy orange-red) | Lỗi, nguy hiểm, xóa | _variables-custom |
| `$info` | `#4F7FA8` | Thông tin trung tính | _variables-custom |
| `$dark` (ink) | `#2A211C` | Chữ chính (`$body-color`) | _variables-custom |
| `$light` (cream) | `#F5EFE4` | Nền chính (`$body-bg`) | _variables-custom |
| `$link-hover-color` | `#54301F` | Hover của link/primary | _variables-custom |

Thang xám của template giữ nguyên (`$gray-100 #F3F6F9` … `$gray-900 #212529`)
cho viền, nền phụ, chữ phụ. Các theme Velzon khác (corporate, galaxy,
material…) vẫn nằm trong `themes.scss` nhưng runtime bị custom.scss chốt về
palette MER ở chế độ sáng; bản dark dùng `_variables-dark.scss`.

**Ví dụ**: nút xác nhận = `Button color="primary"` (nền #6B3F2D, chữ trắng —
tương phản 8.85:1, xem [08](08-accessibility-qa.md)); badge trạng thái lỗi =
`Badge color="danger"`.

**Quy tắc dùng**
1. Không hardcode mã hex trong component — dùng biến SCSS `$primary`… hoặc
   `var(--vz-primary)`; màu mới phải thêm vào `_variables-custom.scss`.
2. Màu ngữ nghĩa (success/warning/danger/info) chỉ cho trạng thái, không
   dùng trang trí.
3. `$danger #E4572E` đồng thời là màu energy của thương hiệu — khi dùng làm
   nền nút phải kèm chữ trắng đậm/cỡ lớn (tương phản 3.68:1, chỉ đạt AA cho
   chữ lớn — xem [08](08-accessibility-qa.md)).

## 2. Typography

| Token | Giá trị | Nguồn |
|---|---|---|
| Font chính | `"Be Vietnam Pro", "Poppins", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | _variables-custom (`$font-family-sans-serif`, `$headings-font-family`) |
| Trọng số nạp | 300, 400, 500, 600, 700, 800 (Google Fonts) | _fonts.scss + `<link>` ở `src/app/layout.tsx` |
| `$font-size-base` | `var(--vz-font-base)` (mặc định trình duyệt 16px) | _variables.scss |
| Thang cỡ chữ | h1 ×2.5, h2 ×2, h3 ×1.75, h4 ×1.5, h5 ×1.25, h6 ×1; `sm` ×0.875, `lg` ×1.25 | _variables.scss (`$font-sizes`) |
| Line height | base 1.5, sm 1.25, lg 2 | _variables.scss |
| Ngôn ngữ giao diện | `<html lang="vi">`, định dạng số/tiền/ngày theo `vi-VN` (`fmtVnd`, `fmtNum`, `fmtTime` trong `components/mer/shared.tsx`) | layout.tsx, shared.tsx |

**Quy tắc dùng**: mọi chữ dùng Be Vietnam Pro (không nạp thêm font khác);
số tiền luôn qua `fmtVnd` để thống nhất định dạng `vi-VN`.

## 3. Spacing

`$spacer: 1rem`; thang `$spacers`: 0=0, 1=0.25rem, 2=0.5rem, 3=1rem,
4=1.5rem, 5=3rem (Bootstrap). Kích thước khung: `$header-height: 70px`,
`$footer-height: 60px`, menu dọc 250px / 180px (md) / 70px (sm, thu gọn
icon), `$boxed-layout-width: 1300px`, padding mục menu 1.5rem × 0.625rem
(_variables-custom).

**Quy tắc dùng**: khoảng cách qua utility `m-*`/`p-*`/`gap-*` theo thang
trên; không đặt px tự do trong component MER.

## 4. Radius & shadow

| Token | Giá trị |
|---|---|
| `$border-radius` | 0.25rem |
| `$border-radius-sm` / `-lg` | 0.2rem / 0.3rem |
| `$border-radius-xl` / `-xxl` / `-pill` | 1rem / 2rem / 50rem |
| `$box-shadow` | `0 1px 2px rgba(56,65,74,.15)` |

Card dùng radius mặc định; modal dùng `-lg` (`$modal-content-border-radius`).

## 5. Focus

`$focus-ring-width: 0.25rem`, `$focus-ring-opacity: 0.25`,
`$focus-ring-color: rgba(var(--vz-primary-rgb), .25)` — vòng focus màu
primary mờ quanh phần tử đang focus (input, button). **Quy tắc: không bao
giờ tắt outline/focus ring**; chi tiết kiểm thử ở [08](08-accessibility-qa.md).

## 6. Responsive breakpoints (Bootstrap grid — kế thừa nguyên vẹn)

| Tên | Min-width | Dùng cho |
|---|---|---|
| xs | 0 | điện thoại dọc |
| sm | 576px | điện thoại ngang |
| md | 768px | tablet |
| lg | 992px | laptop nhỏ / POS |
| xl | 1200px | desktop |
| xxl | 1400px | desktop lớn |

Nguồn: `$grid-breakpoints` trong `_variables.scss`. Hành vi layout theo
breakpoint (menu thu gọn, topbar) là của Velzon — xem [06](06-responsive-pwa.md).

## Kết luận thẻ UX-03

Toàn bộ đầu ra của thẻ (màu, typography, spacing, radius, focus,
breakpoints) tồn tại trong code đang chạy và đã được kiểm kê kèm ví dụ +
quy tắc sử dụng ở tài liệu này → **đạt mức bằng chứng Review/QA**.
