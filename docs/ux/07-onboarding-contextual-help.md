# UX-07 — Onboarding & hướng dẫn tại bước người dùng bị kẹt

*Bao phủ: UX-07 (checklist, ví dụ, import guidance, tooltip đúng ngữ cảnh,
hướng dẫn khắc phục lỗi), UX-07-T1 (bước tiếp theo theo điều kiện thật),
UX-07-T2 (lưu trạng thái thiết lập và tiếp tục), UX-NC01 (thiết kế dữ liệu
& API), UX-NC02 (luồng chính), UX-NC03 (ngoại lệ & phục hồi), UX-NC04
(kiểm thử & bằng chứng) — cho tính năng "Hướng dẫn thao tác ngay tại bước
người dùng bị kẹt".*

## 0. Hiện trạng trung thực (kiểm chứng trên develop)

**Tính năng onboarding/hướng dẫn chưa được xây trong `frontend/`**: không
có checklist thiết lập, không có hệ thống tooltip/hướng dẫn theo ngữ cảnh,
không có mã bước, không có lưu tiến độ onboarding. Tìm kiếm code cho
`onboarding`/`shepherd` trong `frontend/src` = 0 kết quả (file
`assets/scss/shepherd.css` là CSS sót lại của template, không có JS tour
nào được nối; `package.json` không có thư viện tour).

Các khối nền **đã có** mà thiết kế dưới đây dựa vào:

| Khối nền | Bằng chứng |
|---|---|
| Envelope lỗi ARCH-03 `{error:{code,message}}` + `MerApiError` | `frontend/src/lib/mer/api.ts` — interceptor trích `code`/`message`, mất mạng → `NETWORK_ERROR` |
| Pattern hiện lỗi tại chỗ, giữ dữ liệu đã nhập | `ErrorNotice` trong `components/mer/shared.tsx`; form là React controlled state nên lỗi API không xóa dữ liệu người dùng đã nhập |
| Chống gửi trùng | API client tự gắn `Idempotency-Key` cho mutation khi được cấp key; backend idempotent theo chuẩn backbone |
| Đích cấu hình có thật để liên kết sâu | Các submenu `settings`/`configuration` của từng module trong `module-menus.ts` (vd phương thức thanh toán, ngưỡng tồn, kênh bán) — mỗi đích có endpoint + quyền rõ ràng |
| Truy vết người thao tác | audit-activity ghi mọi mutation theo actor + correlation id |

Tài liệu này là **thiết kế** để đóng các thẻ — tương ứng đúng đầu ra của
UX-NC01 — và là đặc tả cho UX-07/T1/T2/NC02/NC03/NC04 khi được xây. Không
mục nào dưới đây được coi là đã chạy.

## 1. UX-NC01 — Thiết kế dữ liệu & API

### 1.1. Mã bước (step codes)

Mỗi bước hướng dẫn có mã ổn định, gắn tại 3 luồng mà thẻ UX-07 nêu
(UX-07.1): nhập danh mục, tạo đơn đầu tiên, chốt ca — cộng vòng thiết lập
ban đầu:

| Mã bước | Bước | Điều kiện hoàn thành (đọc từ hệ thống, không tự khai) |
|---|---|---|
| `SETUP-01` | Khai thông tin workspace/chi nhánh | Có ≥1 chi nhánh trong registry |
| `SETUP-02` | Tạo kho đầu tiên | `GET /orgs/:orgId/inventory/warehouses` có ≥1 bản ghi |
| `SETUP-03` | Cấu hình phương thức thanh toán | Module finance/accounting có ≥1 phương thức đang bật |
| `SETUP-04` | Nhập danh mục đầu tiên | catalog có ≥1 sản phẩm (`IMPORT-*` là luồng con) |
| `IMPORT-01` | Tải file / nhập danh mục | File đã nạp vào phiên nhập |
| `IMPORT-02` | Xem trước lỗi theo SKU × kênh | PIM-05 preview trả danh sách lỗi (đã có ở backend product-pim) |
| `IMPORT-03` | Sửa dòng lỗi & xuất bản lại phần lỗi | PIM-05-T2 re-export (đã có ở backend) |
| `SALE-01` | Mở ca đầu tiên | pos-sales có ca đang mở |
| `SALE-02` | Tạo đơn đầu tiên | pos-sales có ≥1 đơn hoàn tất |
| `SALE-03` | Chốt ca | Ca đầu tiên đã đóng và đối soát |

### 1.2. Trường dữ liệu & module nguồn (không tạo bản sao dữ liệu nguồn)

| Trường | Module nguồn chịu trách nhiệm | Cách đọc |
|---|---|---|
| Trạng thái từng bước (`done`/`pending`) | Suy ra tại chỗ từ dữ liệu của module sở hữu (bảng 1.1) | Gọi endpoint đọc tương ứng; **không lưu cờ done riêng** để tránh lệch |
| Tiến độ phiên (`flowId`, `currentStepCode`, `draftRef`, `updatedAt`) | **Cần bề mặt lưu mới — chưa tồn tại** (xem 1.3) | — |
| Nội dung hướng dẫn theo bước (tiêu đề, mô tả, đích liên kết) | Tĩnh trong frontend, khóa theo `stepCode` | File cấu hình cạnh `module-menus.ts` |
| Lỗi tại bước (`error.code`, `error.message`, trường lỗi) | Module sở hữu phát lỗi qua envelope ARCH-03 | API client đã trích sẵn |
| Người thao tác / thời điểm | audit-activity | Đã có theo backbone |

### 1.3. API contract đề xuất (CHƯA tồn tại — một bổ sung backend duy nhất)

Tính năng chỉ cần đúng một bề mặt lưu tiến độ; mọi dữ liệu còn lại đọc từ
module sở hữu:

```
GET   /orgs/:orgId/onboarding/progress            → { flows: [{ flowId, currentStepCode, draftRef, updatedAt }] }
PUT   /orgs/:orgId/onboarding/progress/:flowId    → lưu { currentStepCode, draftRef } (idempotent theo (org,user,flow))
DELETE /orgs/:orgId/onboarding/progress/:flowId   → xóa khi flow hoàn tất/hủy
```

- Chủ sở hữu đề xuất: user-accounts (gắn với tài khoản + workspace) — quyết
  định cuối thuộc batch xây dựng; quyền: `user-account.onboarding.write`
  theo chuẩn permission của route inventory.
- Sự kiện đề xuất: `onboarding.step-resumed` / `onboarding.flow-completed`
  qua outbox để audit truy được (không bắt buộc cho MVP).
- `draftRef` chỉ là **tham chiếu** (vd mã phiên nhập PIM, mã ca) — dữ liệu
  nháp thật vẫn nằm ở module sở hữu, không sao chép vào bản ghi tiến độ.

### 1.4. Bảng ánh xạ lỗi → hành động sửa (UX-07.2)

Tại bước lỗi, giao diện hiển thị: nguyên nhân (từ `error.code` tra bảng
dịch vi-VN) + **hành động sửa** (nút liên kết sâu tới đúng biểu mẫu) + giữ
nguyên dữ liệu đã nhập. Ví dụ khóa theo kịch bản thật của dự án:

| error.code (đã có ở backend) | Nguyên nhân hiển thị | Hành động sửa |
|---|---|---|
| `PRODUCT_SKU_TAKEN` / `VARIANT_SKU_TAKEN` | "SKU đã tồn tại" | Mở đúng dòng lỗi trong phiên nhập (IMPORT-02/03) |
| `STOCK_EXPIRED` (409) | "Lô hàng đã hết hạn" | Liên kết báo cáo hạn dùng + gợi ý FEFO (INV-EXPIRY-01) |
| Thiếu phương thức thanh toán khi tạo đơn | "Chưa cấu hình phương thức thanh toán" | Liên kết sâu tới submenu cấu hình thanh toán (đích của UX-07-T1) |
| `NETWORK_ERROR` | "Mất kết nối" | Nút thử lại giữ nguyên trạng thái form |

## 2. UX-07 & UX-07-T1 — Luồng chính & bước tiếp theo theo điều kiện thật

- **Điểm vào**: thẻ checklist trên dashboard hub (chỉ hiện khi còn bước
  `pending`), và banner tại màn hình liên quan khi người dùng chạm đúng
  bước đang thiếu.
- **Bước tiếp theo tính từ điều kiện thật (T1)**: checklist không dùng cờ
  tự đánh dấu — mỗi lần mở, hệ thống đọc trạng thái từ module sở hữu (bảng
  1.1) rồi mới kết luận bước nào xong. Mục chỉ "đạt" **sau khi dữ liệu đã
  lưu** ở module đích (đúng tiêu chí trên thẻ T1).
- **Liên kết sâu đúng quyền**: mỗi bước trỏ tới đúng màn hình cấu hình
  (theo `module-menus.ts`); bước mà vai trò hiện tại không có quyền sẽ hiện
  "cần quản trị viên thực hiện" thay vì liên kết chết — đây là cách xử lý
  kịch bản bàn giao của T1 (người mới chỉ được cấu hình một chi nhánh:
  bước tiếp theo phải dẫn tới màn hình **có quyền truy cập** và ghi nhận
  tiến độ sau khi lưu).
- **Tooltip đúng ngữ cảnh**: gắn theo `stepCode` tại đúng trường/bước —
  nội dung tĩnh khóa theo mã bước (mục 1.2), không dùng tour toàn cục.
- **Import guidance**: tại IMPORT-02, lỗi trình bày theo SKU × kênh ×
  trường (đúng đầu ra PIM-05-T1 đã có ở backend); hướng dẫn sửa nằm ngay
  tại dòng lỗi.

## 3. UX-07-T2 & UX-07.4 — Lưu trạng thái, thoát giữa chừng, quay lại

- Mọi lần chuyển bước/lưu nháp → `PUT progress` (1.3) với `currentStepCode`
  + `draftRef`. Tải lại trang hoặc đăng nhập lại → đọc `GET progress` →
  mở lại **đúng bước còn thiếu** và nạp lại nháp từ module sở hữu qua
  `draftRef`.
- **Kịch bản nghiệm thu UX-07.4** (thoát giữa lúc sửa SKU trùng rồi quay
  lại): phiên nhập PIM giữ các dòng lỗi chưa sửa và các dòng đã hợp lệ
  nguyên trạng — dữ liệu này nằm ở phiên nhập của product-pim (module sở
  hữu), bản ghi tiến độ chỉ giữ `draftRef` trỏ tới phiên đó. Thiết kế đạt
  yêu cầu "còn dòng cần sửa, các dòng đã hợp lệ vẫn còn" theo đúng cơ chế
  tham chiếu, không sao chép.
- Hoàn tất thiết lập bằng bàn phím: checklist và các bước đi theo thứ tự
  focus tuyến tính, nút hành động là `<button>` thật (primitive Velzon) —
  tiêu chí của T2; kiểm thử nằm ở [08](08-accessibility-qa.md).

## 4. UX-NC03 — Ngoại lệ & phục hồi (thiết kế)

| Ngoại lệ | Xử lý theo thiết kế |
|---|---|
| Mất kết nối giữa bước | Form giữ state; gửi lại dùng cùng `Idempotency-Key` → không ghi trùng; tiến độ chỉ tiến khi API xác nhận đã lưu |
| Dữ liệu thiếu/không hợp lệ | Lỗi envelope trả về được ánh xạ tại đúng trường/bước (bảng 1.4); không mất dữ liệu đã nhập |
| Gửi trùng (double submit / retry) | Nút gửi disabled khi đang gửi + idempotency ở API client + PUT progress idempotent theo (org,user,flow) |
| Người dùng thiếu quyền ở bước đích | Hiện trạng thái "cần quản trị viên" (mục 2), không liên kết chết, không lộ dữ liệu ngoài quyền |
| Audit | Mọi thao tác sửa dữ liệu thật diễn ra ở module sở hữu → audit-activity truy được người thao tác; ca "người mới một chi nhánh" (nghiệm thu của NC03) chạy trên đúng cơ chế này |

## 5. UX-NC04 — Kế hoạch kiểm thử & bằng chứng (chưa chạy)

Bộ ca tối thiểu khi xây xong: (1) luồng chuẩn SETUP→IMPORT→SALE theo bảng
1.1 với dữ liệu mẫu; (2) ca T1 — tài khoản giới hạn một chi nhánh, bước
tiếp theo dẫn đúng màn hình có quyền; (3) ca T2/UX-07.4 — thoát giữa lúc
sửa SKU trùng, tải lại, tiếp tục đúng chỗ, hoàn tất bằng bàn phím;
(4) ca NC03 — mất kết nối + gửi trùng, đối chiếu không ghi trùng và có
audit. Bằng chứng yêu cầu: ảnh/log/số liệu đính vào trường PR / Bằng chứng
của từng thẻ trước khi chuyển Review/QA. **Chưa ca nào được chạy** vì tính
năng chưa tồn tại.

## 6. Verdict cho cụm thẻ này

| Thẻ | Mức phủ | Lý do |
|---|---|---|
| UX-NC01 | **Đạt (thiết kế)** | Đầu ra của thẻ là schema + API contract + module nguồn cho từng trường — đã có đầy đủ ở mục 1 của tài liệu này |
| UX-07 | Một phần | Đã có thiết kế checklist/tooltip/guidance + pattern lỗi tại chỗ từ nền sẵn có; chưa có tính năng chạy, chưa chạy kịch bản UX-07.4 |
| UX-07-T1 | Chưa có | Hành vi runtime (đọc điều kiện thật, liên kết sâu, ghi tiến độ sau lưu) chưa được xây |
| UX-07-T2 | Chưa có | Chưa có bề mặt lưu tiến độ (1.3) và cơ chế phục hồi |
| UX-NC02 | Chưa có | Luồng chính chưa xây trên giao diện thật |
| UX-NC03 | Chưa có (mới thiết kế) | Mục 4 là thiết kế; ca nghiệm thu chưa chạy |
| UX-NC04 | Chưa có (mới kế hoạch) | Mục 5 là kế hoạch; chưa có ca kiểm thử/bằng chứng chạy |
