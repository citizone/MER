# UX-07 — Onboarding & hướng dẫn tại bước người dùng bị kẹt

*Bao phủ: UX-07 (checklist, ví dụ, import guidance, tooltip đúng ngữ cảnh,
hướng dẫn khắc phục lỗi), UX-07-T1 (bước tiếp theo theo điều kiện thật),
UX-07-T2 (lưu trạng thái thiết lập và tiếp tục), UX-NC01 (thiết kế dữ liệu
& API), UX-NC02 (luồng chính), UX-NC03 (ngoại lệ & phục hồi), UX-NC04
(kiểm thử & bằng chứng) — cho tính năng "Hướng dẫn thao tác ngay tại bước
người dùng bị kẹt".*

## 0. Hiện trạng (đã triển khai trên develop, 10/12/2026)

**Tính năng onboarding/hướng dẫn đã được xây**: checklist 3 luồng
(setup/import/sale) trên dashboard và tại trang **Hướng dẫn thiết lập**
(`user-accounts/onboarding`), mã bước ổn định, trạng thái từng bước suy ra
từ dữ liệu thật của module sở hữu, lưu tiến độ để quay lại đúng bước còn
thiếu, và bảng ánh xạ lỗi → hành động sửa.

| Khối | Bằng chứng |
|---|---|
| Checklist + hướng dẫn theo bước | `frontend/src/components/mer/onboarding/OnboardingChecklist.tsx`, định nghĩa bước/điều kiện ở `frontend/src/lib/mer/onboarding.ts`; gắn vào `dashboard/page.tsx` và `UsersSection` (submenu `onboarding` trong `module-menus.ts`) |
| API lưu tiến độ | `OnboardingController` (`orgs/:orgId/onboarding`, mục 1.3) + `OnboardingProgressService` trong user-accounts |
| Danh tính người thao tác tin cậy | `api_sessions.account_id` (migration `007-api-sessions-account.sql`); session guard xóa `x-actor-id` do client gửi và chỉ đặt từ hàng session đã xác thực. Session cũ chưa có `account_id` phải đăng nhập lại mới dùng được tiến độ onboarding |
| Envelope lỗi ARCH-03 + `MerApiError` | `frontend/src/lib/mer/api.ts`; `onboardingErrorGuidance(code)` dịch mã lỗi thành nguyên nhân + hành động sửa (mục 1.4) |
| Chống gửi trùng | PUT/DELETE progress idempotent theo (org, user, flow); API client gắn `Idempotency-Key` ổn định theo org/flow/step/draftRef |
| Kiểm thử | `tests/contract/onboarding-progress.test.ts` (mục 5) |

Giới hạn trung thực: kho tiến độ hiện là **in-memory** sau interface
`OnboardingProgressStore` (cùng chuẩn các module MER hiện tại) — bản
PostgreSQL phải tôn trọng cùng interface để bền qua restart. Checklist
không có banner tại từng màn hình liên quan và không dùng tour toàn cục;
hướng dẫn gắn theo bước trong checklist. Việc chuyển thẻ Notion sang
Review/QA/Done vẫn cần nghiệm thu của người phụ trách — code + bằng chứng
ở mục 5 là đầu vào cho cổng đó, không tự thay thế.

## 1. UX-NC01 — Thiết kế dữ liệu & API

### 1.1. Mã bước (step codes)

Mỗi bước hướng dẫn có mã ổn định, gắn tại 3 luồng mà thẻ UX-07 nêu
(UX-07.1): nhập danh mục, tạo đơn đầu tiên, chốt ca — cộng vòng thiết lập
ban đầu:

| Mã bước | Bước | Điều kiện hoàn thành (đọc từ hệ thống, không tự khai) |
|---|---|---|
| `SETUP-01` | Khai thông tin workspace/chi nhánh | Có ≥1 chi nhánh trong registry |
| `SETUP-02` | Tạo kho đầu tiên | `GET /orgs/:orgId/inventory/warehouses` có ≥1 bản ghi |
| `SETUP-03` | Cấu hình phương thức thanh toán | Có tài khoản kế toán 111 (tiền mặt) hoặc 112 (ngân hàng/thẻ) đang hoạt động — MER chưa có thực thể cấu hình phương thức thanh toán riêng, tiền mặt hạch toán vào 111 và ngân hàng/thẻ vào 112 |
| `SETUP-04` | Nhập danh mục đầu tiên | catalog có ≥1 sản phẩm (`IMPORT-*` là luồng con) |
| `IMPORT-01` | Tải file / nhập danh mục | Có ≥1 đợt xuất bản PIM (publish batch); mã đợt mới nhất là `draftRef` |
| `IMPORT-02` | Xem trước lỗi theo SKU × kênh | Đợt xuất bản có dòng dữ liệu; checklist hiện số đợt + số lỗi để mở xem trước |
| `IMPORT-03` | Sửa dòng lỗi & xuất bản lại phần lỗi | Đợt đã published/partially-published hoặc có lượt chạy `resend` |
| `SALE-01` | Mở ca đầu tiên | pos-sales có ≥1 ca (ca đang mở là `draftRef`) |
| `SALE-02` | Tạo đơn đầu tiên | pos-sales có ≥1 đơn hoàn tất |
| `SALE-03` | Chốt ca | Ca đầu tiên đã đóng và đối soát |

### 1.2. Trường dữ liệu & module nguồn (không tạo bản sao dữ liệu nguồn)

| Trường | Module nguồn chịu trách nhiệm | Cách đọc |
|---|---|---|
| Trạng thái từng bước (`done`/`pending`) | Suy ra tại chỗ từ dữ liệu của module sở hữu (bảng 1.1) | Gọi endpoint đọc tương ứng; **không lưu cờ done riêng** để tránh lệch |
| Tiến độ phiên (`flowId`, `currentStepCode`, `draftRef`, `updatedAt`) | user-accounts (mục 1.3) | `GET /orgs/:orgId/onboarding/progress` |
| Nội dung hướng dẫn theo bước (tiêu đề, mô tả, đích liên kết) | Tĩnh trong frontend, khóa theo `stepCode` | File cấu hình cạnh `module-menus.ts` |
| Lỗi tại bước (`error.code`, `error.message`, trường lỗi) | Module sở hữu phát lỗi qua envelope ARCH-03 | API client đã trích sẵn |
| Người thao tác / thời điểm | audit-activity | Đã có theo backbone |

### 1.3. API contract (đã triển khai)

Tính năng chỉ cần đúng một bề mặt lưu tiến độ; mọi dữ liệu còn lại đọc từ
module sở hữu. Bề mặt đó đã tồn tại:

```
GET   /orgs/:orgId/onboarding/progress            → { flows: [{ flowId, currentStepCode, draftRef, updatedAt }] }
PUT   /orgs/:orgId/onboarding/progress/:flowId    → lưu { currentStepCode, draftRef } (idempotent theo (org,user,flow))
DELETE /orgs/:orgId/onboarding/progress/:flowId   → xóa khi flow hoàn tất/hủy
```

- Chủ sở hữu: user-accounts. Quyền: `user-accounts.onboarding.read` (GET)
  và `user-accounts.onboarding.write` (PUT/DELETE) — cấp cho
  owner/admin/staff, không cấp cho customer.
- Audit: `onboarding.progress-saved`, `onboarding.step-resumed` (khi lưu
  bước khác bước đã lưu), `onboarding.flow-completed` (khi xóa tiến độ
  của luồng đã hoàn tất) ghi vào audit trail với actor + tenant.
- Kiểm tra đầu vào: flow/step lạ → `ONBOARDING_FLOW_INVALID` /
  `ONBOARDING_STEP_INVALID`; thiếu actor → `ONBOARDING_ACTOR_REQUIRED`
  (401); `draftRef` quá 200 ký tự → `ONBOARDING_DRAFT_REF_INVALID`.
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

- **Điểm vào**: thẻ checklist trên dashboard (tự ẩn khi cả 3 luồng hoàn
  tất) và trang Hướng dẫn thiết lập trong user-accounts (luôn hiện).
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
- **Hướng dẫn đúng ngữ cảnh**: mỗi bước trong checklist có mô tả + gợi ý
  xử lý khóa theo `stepCode`, bước tiếp theo được làm nổi bật; không dùng
  tour toàn cục.
- **Import guidance**: bước IMPORT-02/03 liên kết sâu tới màn hình
  product-pim nơi lỗi theo SKU × kênh được trình bày và xuất bản lại.

## 3. UX-07-T2 & UX-07.4 — Lưu trạng thái, thoát giữa chừng, quay lại

- Mỗi lần tải checklist, frontend suy ra bước còn thiếu đầu tiên của từng
  luồng rồi đồng bộ `PUT progress` (1.3) với `currentStepCode` +
  `draftRef`; luồng hoàn tất thì `DELETE progress`. Tải lại trang hoặc
  đăng nhập lại → checklist hiện bước đã lưu để tiếp tục đúng chỗ; nháp
  thật vẫn ở module sở hữu, truy qua `draftRef`. Nếu API tiến độ lỗi,
  checklist vẫn dùng được và lỗi được hiển thị, không chặn người dùng.
- **Kịch bản nghiệm thu UX-07.4** (thoát giữa lúc sửa SKU trùng rồi quay
  lại): phiên nhập PIM giữ các dòng lỗi chưa sửa và các dòng đã hợp lệ
  nguyên trạng — dữ liệu này nằm ở phiên nhập của product-pim (module sở
  hữu), bản ghi tiến độ chỉ giữ `draftRef` trỏ tới phiên đó. Thiết kế đạt
  yêu cầu "còn dòng cần sửa, các dòng đã hợp lệ vẫn còn" theo đúng cơ chế
  tham chiếu, không sao chép.
- Bàn phím: các bước là danh sách tuyến tính, hành động là liên kết/nút
  thật nên thứ tự focus đi theo DOM; chưa có kiểm thử bàn phím/E2E tự
  động riêng cho checklist (xem [08](08-accessibility-qa.md)).

## 4. UX-NC03 — Ngoại lệ & phục hồi

| Ngoại lệ | Xử lý |
|---|---|
| Mất kết nối giữa bước | Form giữ state; gửi lại dùng cùng `Idempotency-Key` → không ghi trùng; tiến độ chỉ tiến khi API xác nhận đã lưu |
| Dữ liệu thiếu/không hợp lệ | Lỗi envelope trả về được ánh xạ tại đúng trường/bước (bảng 1.4); không mất dữ liệu đã nhập |
| Gửi trùng (double submit / retry) | Nút gửi disabled khi đang gửi + idempotency ở API client + PUT progress idempotent theo (org,user,flow) |
| Người dùng thiếu quyền ở bước đích | Hiện trạng thái "cần quản trị viên" + quyền còn thiếu, không liên kết chết; bước không đọc được do 403 cũng là "cần quản trị viên", lỗi đọc khác là "chưa kiểm tra được" — không bao giờ tự coi là xong |
| Audit | Mọi thao tác sửa dữ liệu thật diễn ra ở module sở hữu → audit-activity truy được người thao tác; ca "người mới một chi nhánh" (nghiệm thu của NC03) chạy trên đúng cơ chế này |

## 5. UX-NC04 — Kiểm thử & bằng chứng (chạy 10/12/2026)

`tests/contract/onboarding-progress.test.ts` (5 ca): lưu/tiếp tục tiến độ
theo (org, user, flow) kèm `draftRef` và cách ly tenant/user; lưu/xóa
idempotent + audit `onboarding.progress-saved/step-resumed/flow-completed`;
từ chối flow lạ, mã bước của luồng khác, caller ẩn danh, `draftRef` quá
dài; hợp đồng controller GET/PUT/DELETE và thiếu actor; quyền onboarding
của owner/admin/staff và customer không có quyền.

Bằng chứng chạy thật trên nhánh develop (Node 24.22.1, pnpm 10.28.2):

- `pnpm test` — **380/380 pass** (trước thay đổi: 375 ca, 10 fail ở
  baseline; các fail đó đã được sửa trong cùng đợt: hash-chain audit,
  kỳ vọng hạng loyalty, danh sách module hệ thống, helper purchasing,
  assert mã lỗi user-accounts, và cửa sổ báo cáo loại trừ đơn ghi cùng
  mili-giây).
- `pnpm build` (tsc + `@mer/web`) — **pass**.
- Frontend admin (`frontend/`): `npm run type-check` còn 10 lỗi có từ
  trước ở file không thuộc đợt này (omnichannel/pim/slices), không lỗi
  nào ở file onboarding; `npm run build` **chưa qua** vì repo thiếu file
  font `materialdesignicons-webfont.*`/`boxicons.eot` mà
  `assets/scss/themes.scss` tham chiếu — lỗi có từ trước, ngoài phạm vi
  cụm thẻ onboarding, cần bổ sung asset hoặc đổi nguồn font.
- Chưa chạy: kiểm thử bàn phím/E2E trình duyệt cho checklist và nghiệm
  thu trên môi trường thật (pilot) — thuộc cổng Review/QA của người phụ
  trách.

## 6. Verdict cho cụm thẻ này

| Thẻ | Mức phủ | Lý do |
|---|---|---|
| UX-NC01 | **Đạt (thiết kế)** | Schema + API contract + module nguồn ở mục 1 |
| UX-07 | Đạt phần code | Checklist, hướng dẫn theo bước, bảng lỗi → hành động sửa đã chạy trong code; chưa nghiệm thu pilot |
| UX-07-T1 | Đạt phần code | Bước tiếp theo suy ra từ điều kiện thật của module sở hữu; bước thiếu quyền hiện "cần quản trị viên" |
| UX-07-T2 | Đạt phần code | Lưu/tiếp tục tiến độ qua API idempotent; kho tiến độ in-memory sau interface (mục 0) |
| UX-NC02 | Đạt phần code | Luồng chính setup/import/sale trên dashboard + trang Hướng dẫn thiết lập |
| UX-NC03 | Đạt phần code | Ngoại lệ mục 4 + ca kiểm thử idempotent/cách ly/audit; chưa chạy ca mất kết nối trên trình duyệt thật |
| UX-NC04 | Đạt phần code | Contract tests + bằng chứng mục 5; frontend build còn chặn bởi asset font thiếu từ trước |
