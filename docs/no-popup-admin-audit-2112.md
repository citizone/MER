# Kiểm kê popup admin MER trước khi chuyển sang trang thực thể (21/12)

Người dùng chốt 2026-12-21: admin MER không popup — CRUD và hành động
nghiệp vụ là trang thực thể riêng, dữ liệu module liên quan hiển thị
trong trang (chuẩn: `docs/admin-ui-principles.md`, mục "Chuẩn không
popup"). Báo cáo này là số liệu **trước** khi chuyển đổi, để đối chiếu
sau khi các module được chuyển xong. Guard giữ chuẩn về sau:
`tests/contract/no-popup-admin.test.ts`.

## Phạm vi & cách đếm

- Nguồn: git `HEAD` tại thời điểm kiểm kê (`e74c2d6`), không phải
  working tree đang sửa dở.
- Phạm vi: 127 file `.ts`/`.tsx` trong `frontend/src/components/mer`
  và `frontend/src/layouts`. "Module" trong bảng là thư mục con cấp 1
  của `components/mer` (file ở gốc gom vào `(mer root)`, layout gom
  vào `(layouts)`).
- Đếm theo điểm chạm trong code (JSX/call site), không đếm theo màn
  hình người dùng thấy:
  - **Modal**: JSX `<Modal …>` (không tính `ModalHeader/Body/Footer`:
    thêm 110 điểm chạm phụ; 27 file import `Modal` từ reactstrap).
  - **Offcanvas**: JSX `<Offcanvas …>`.
  - **CrudFormModal / DeleteConfirmModal**: JSX call site
    `<CrudFormModal …>` / `<DeleteConfirmModal …>` (định nghĩa trong
    `shared/` không tính là call site).
  - **window.confirm**: lời gọi `window.confirm(`.
- Cột **Tổng** cộng các điểm chạm trên; đây là khối lượng code phải
  chạm khi chuyển đổi, không phải số popup riêng biệt người dùng thấy
  (một `Modal` trong `shared/` phục vụ nhiều call site).

## Tổng quan

| Chỉ số | Số lượng |
|---|---:|
| File quét | 127 |
| File có ít nhất một điểm chạm popup | 55 |
| `<Modal>` trực tiếp | 41 |
| `<Offcanvas>` | 0 |
| Call site `CrudFormModal` | 148 |
| Call site `DeleteConfirmModal` | 35 |
| `window.confirm(` | 9 |
| **Tổng điểm chạm popup** | **233** |

Nhận xét chính:

- **Đòn bẩy lớn nhất nằm ở `shared/`**: chỉ 3 `<Modal>` nội bộ
  (`CrudFormModal.tsx`, `DeleteConfirmModal.tsx`, `MediaPicker.tsx`)
  nhưng phục vụ 148 + 35 = 183 call site. Chuyển 3 component dùng
  chung này sang `EntityPage` là phần lớn bề mặt popup biến mất mà
  không phải sửa từng call site.
- Còn lại 38 `<Modal>` trực tiếp rải ở các module (nhiều nhất:
  `payments` 6, `commerce` 5, `finance`/`accounting` 4) và 9
  `window.confirm` (chỉ ở `catalog` 5 và `platform` 4) phải chuyển
  từng chỗ thành trang thực thể/trang xác nhận.
- Không có `Offcanvas` nào trong phạm vi quét; sidebar mobile của
  layout là CSS-driven. Dropdown điều hướng có 3 điểm (menu thao tác
  dòng trong `CrudDataTable`, menu header và menu người dùng ở
  sidebar của layout) — được giữ theo chuẩn, không tính vào bảng.
- Ngoài các cột trên còn 1 `window.prompt(` ở
  `frontend/src/components/mer/pim/PimSection.tsx` (lý do từ chối) —
  guard cấm cả `window.prompt`/`window.alert` nên điểm này cũng phải
  chuyển thành trường nhập ngay trong trang.

## Theo module

| Module | File | Modal | Offcanvas | CrudFormModal | DeleteConfirmModal | window.confirm | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|
| `commerce` | 7 | 5 | 0 | 6 | 1 | 0 | 12 |
| `hrm` | 2 | 2 | 0 | 9 | 1 | 0 | 12 |
| `marketing` | 2 | 1 | 0 | 9 | 2 | 0 | 12 |
| `finance` | 2 | 4 | 0 | 6 | 1 | 0 | 11 |
| `logistics` | 1 | 2 | 0 | 7 | 2 | 0 | 11 |
| `social` | 1 | 0 | 0 | 8 | 3 | 0 | 11 |
| `delivery` | 1 | 2 | 0 | 6 | 2 | 0 | 10 |
| `support` | 1 | 0 | 0 | 10 | 0 | 0 | 10 |
| `bi` | 2 | 0 | 0 | 5 | 4 | 0 | 9 |
| `integrations` | 1 | 0 | 0 | 9 | 0 | 0 | 9 |
| `platform` | 17 | 3 | 0 | 1 | 1 | 4 | 9 |
| `catalog` | 4 | 0 | 0 | 1 | 2 | 5 | 8 |
| `okr` | 2 | 1 | 0 | 6 | 1 | 0 | 8 |
| `reporting` | 1 | 0 | 0 | 5 | 3 | 0 | 8 |
| `performance` | 2 | 1 | 0 | 5 | 1 | 0 | 7 |
| `accounting` | 2 | 4 | 0 | 2 | 0 | 0 | 6 |
| `fnb` | 1 | 1 | 0 | 5 | 0 | 0 | 6 |
| `growthAi` | 1 | 0 | 0 | 5 | 1 | 0 | 6 |
| `payments` | 4 | 6 | 0 | 0 | 0 | 0 | 6 |
| `assets` | 1 | 0 | 0 | 5 | 0 | 0 | 5 |
| `companies` | 1 | 0 | 0 | 5 | 0 | 0 | 5 |
| `documents` | 2 | 2 | 0 | 3 | 0 | 0 | 5 |
| `manufacturing` | 1 | 1 | 0 | 4 | 0 | 0 | 5 |
| `projects` | 1 | 0 | 0 | 5 | 0 | 0 | 5 |
| `b2b` | 1 | 0 | 0 | 4 | 0 | 0 | 4 |
| `warehouse` | 2 | 0 | 0 | 2 | 2 | 0 | 4 |
| `industryPacks` | 1 | 0 | 0 | 3 | 0 | 0 | 3 |
| `purchasing` | 2 | 0 | 0 | 1 | 2 | 0 | 3 |
| `services` | 1 | 1 | 0 | 2 | 0 | 0 | 3 |
| `shared` | 15 | 3 | 0 | 0 | 0 | 0 | 3 |
| `tradeIn` | 1 | 0 | 0 | 3 | 0 | 0 | 3 |
| `users` | 1 | 0 | 0 | 2 | 1 | 0 | 3 |
| `ai` | 1 | 0 | 0 | 2 | 0 | 0 | 2 |
| `crm` | 1 | 0 | 0 | 1 | 1 | 0 | 2 |
| `inventory` | 2 | 0 | 0 | 1 | 1 | 0 | 2 |
| `omnichannel` | 1 | 1 | 0 | 0 | 1 | 0 | 2 |
| `pos` | 1 | 1 | 0 | 0 | 1 | 0 | 2 |
| `notifications` | 2 | 0 | 0 | 0 | 1 | 0 | 1 |
| **Tổng** | **127** | **41** | **0** | **148** | **35** | **9** | **233** |

Module/thư mục không có điểm chạm popup nào ở `HEAD` (không cần
chuyển đổi, guard vẫn canh): `(layouts)`, `(mer root)`, `audit`,
`automation`, `branding`, `ceo`, `dashboard`, `executive`,
`onboarding`, `operations`, `pim` (trừ `window.prompt` nêu trên),
`platformAdmin`, `platformSeo`, `productSeo`, `profile`, `release`,
`selfService`, `supplierPortal`.

## File nặng nhất

| Điểm chạm | File |
|---:|---|
| 12 | `frontend/src/components/mer/hrm/HrmSection.tsx` |
| 11 | `frontend/src/components/mer/finance/FinanceSection.tsx` |
| 11 | `frontend/src/components/mer/logistics/LogisticsSection.tsx` |
| 11 | `frontend/src/components/mer/marketing/MarketingSection.tsx` |
| 11 | `frontend/src/components/mer/social/SocialSection.tsx` |
| 10 | `frontend/src/components/mer/delivery/DeliverySection.tsx` |
| 10 | `frontend/src/components/mer/support/SupportSection.tsx` |
| 9 | `frontend/src/components/mer/bi/BiSection.tsx` |
| 9 | `frontend/src/components/mer/integrations/IntegrationsSection.tsx` |
| 8 | `frontend/src/components/mer/okr/OkrSection.tsx` |
| 8 | `frontend/src/components/mer/reporting/ReportingSection.tsx` |

## Tiêu chí hoàn thành chuyển đổi

`tests/contract/no-popup-admin.test.ts` xanh, tức là:

1. Không còn `Modal`/`Offcanvas` (JSX, import reactstrap, hay
   `data-bs-toggle`) và không còn `window.confirm/prompt/alert` trong
   `frontend/src/components/mer` + `frontend/src/layouts`, trừ
   allowlist điều hướng khai báo kèm lý do (hiện trống).
2. Route `[...entity]` tồn tại dưới `frontend/src/app` và shell
   `EntityPage` tồn tại ở `frontend/src/components/mer/shared/`.
3. CRUD dùng chung render `EntityPage` thay cho modal.
