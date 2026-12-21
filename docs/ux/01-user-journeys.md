# UX-01 — User journeys

*English summary: Persona journey maps (cashier, warehouse, accountant,
manager) drawn against the modules and screens that actually exist on
`develop`. The pilot usability test required by the card has NOT been run —
see "Phần chưa đạt" at the end.*

## 1. Hành trình gốc (theo thẻ UX-01): signup → setup → import → sale → close shift

| Bước | Người dùng làm gì | Module / màn hình | API chính | Trạng thái giao diện cần có |
|---|---|---|---|---|
| Signup | Đăng ký tài khoản, đăng nhập, qua MFA TOTP khi được bật | user-accounts — `(auth)/login`, `components/auth/Login.tsx` | `POST /orgs/:orgId/user-accounts/…/sessions`, MFA challenge | loading khi mở session; error khi sai mật khẩu/hết hạn OTP (envelope `{error:{code,message}}`) |
| Setup | Khai workspace, chi nhánh, kho, phương thức thanh toán, thuế | platform-access (registry), catalog-inventory (warehouses), finance (settings) | các submenu `settings`/`configuration` trong `src/config/module-menus.ts` | empty: checklist thiết lập trên dashboard + trang Hướng dẫn thiết lập (user-accounts/onboarding), trạng thái suy ra từ dữ liệu module sở hữu → xem [07](07-onboarding-contextual-help.md) |
| Import | Nhập danh mục sản phẩm (tay hoặc hàng loạt), xem trước lỗi theo SKU × kênh | catalog, product-pim (PIM-05 preview) | `POST /orgs/:orgId/pim/…` bulk preview/publish | error theo dòng: dòng lỗi giữ lại, dòng hợp lệ giữ nguyên (kịch bản UX-07.4) |
| Sale | Mở ca → bán hàng → thanh toán → in hóa đơn | pos-sales (ca, đơn) — màn hình admin: `components/mer/pos/PosSection.tsx` | shifts, orders, buy-backs | happy: đơn hoàn tất; error: mất mạng → xem [02](02-pos-wireframe.md); offline: chưa có hàng chờ offline (xem [06](06-responsive-pwa.md)) |
| Close shift | Chốt ca, đối soát tiền mặt/doanh thu | pos-sales shifts + executive overview | shift close, reporting metrics | lệch tiền → trạng thái cần giải trình, không khóa cứng người dùng |

## 2. Persona: Thu ngân (cashier)

1. Đăng nhập (user-accounts) → middleware kiểm tra cookie `authUser`, chưa có → `/login`.
2. Mở ca: POS shifts — backend kiểm tra điều kiện ca qua hrm-payroll (HR-SHIFT-01); không đủ điều kiện → lỗi rõ lý do ngay tại form.
3. Bán hàng: quét mã/tìm SKU (catalog barcode registry INV-BARCODE-01), giỏ hàng, áp điểm/hạng CRM, chọn phương thức, xác nhận — đặc tả bàn phím ở [02](02-pos-wireframe.md).
4. Đổi/trả & thu cũ: buy-backs theo chính sách support-warranty (POS-06/GAP-12).
5. Chốt ca: nhập tiền mặt thực tế → hệ thống đối chiếu; lệch → ghi nhận + chuyển quản lý xử lý ở executive inbox.

Điểm đau chính: tốc độ quét + không được mất giỏ khi gặp mã lạ/mất mạng → đã đặc tả ở UX-02; hàng hết hạn bị chặn tại tầng xuất kho (INV-EXPIRY-01) phải hiện thông báo đọc được, không lỗi kỹ thuật thô.

## 3. Persona: Kho (warehouse)

1. Nhận hàng: ASN từ supplier-portal → phiếu nhập nháp (purchasing) → nhập kho (catalog-inventory receipts).
2. Sắp xếp & tra tồn: balances theo kho/điều kiện (mới/đã qua sử dụng, GAP-13), ngưỡng tồn thấp bôi đậm trong màn hình mẫu catalog-inventory.
3. Xuất/chuyển kho: issues/transfers/reservations — mọi biến động vào movement ledger (submenu `logs`), truy vết sang audit-activity.
4. Kiểm kê & hạn dùng: adjustments; báo cáo lô hết hạn/sắp hết hạn + gợi ý xuất FEFO (INV-EXPIRY-01); cảnh báo phát sự kiện `inventory.expiry-warning`.
5. In tem: mẫu tem + job in ZPL (INV-BARCODE-01), quét mã tra ra sản phẩm/biến thể.

## 4. Persona: Kế toán (accountant)

1. Chứng từ đầu vào: hóa đơn mua vào qua ai-copilot extract → đề xuất hạch toán → **người duyệt mới ghi sổ** (AIC); chặn trùng/sai MST qua ACC-EINVOICE-01.
2. Sổ & đối chiếu: accounting journals; finance-receivables aging, nhắc nợ theo bậc (FIN-REMIND-01), đối chiếu ngân hàng (FIN-04).
3. Thu hộ & quyết toán: agency collections (GAP-18), quyết toán điểm liên cửa hàng (GAP-17, multi-company).
4. Báo cáo: reporting-alerts (chạy báo cáo, cảnh báo ngưỡng), bi-budgeting (ngân sách vs thực tế, variance).
5. Máy tính tiền & thuế: EINV-CASHREG-01 — batch truyền theo kỳ, retry không khai trùng.

## 5. Persona: Quản lý / chủ cửa hàng (manager)

1. Tổng quan: dashboard hub (`(with-layout)/dashboard`) = bản đồ module từ `module-menus.ts`; executive overview đọc số liệu live từ module sở hữu (doanh thu, công nợ, tồn, OKR) — mỗi số ghi nguồn.
2. Hộp duyệt: executive approvals — quyết định uỷ quyền về documents-approvals, sai người duyệt bị chặn tại module sở hữu.
3. Chiến lược: strategy-okr — cây mục tiêu, check-in, scorecard; release-progress theo dõi gate phát hành.
4. Cảnh báo: reporting-alerts instances → acknowledge/escalate; ai-copilot anomalies.

## 6. Quy ước trạng thái dùng chung mọi hành trình

- **Empty**: màn hình chưa có dữ liệu hiển thị bản đồ endpoint + hướng dẫn (pattern `ModulePlaceholder`) hoặc bảng rỗng có thông điệp — không bao giờ trang trắng.
- **Loading**: `Loader`/`Spinner` của Velzon; form gửi đi khóa nút gửi để chống trùng (kèm `Idempotency-Key` ở API client).
- **Error**: envelope lỗi ARCH-03 `{error:{code,message}}` → `ErrorNotice` (xem [04](04-component-library.md)); dữ liệu đã nhập được giữ.
- **Offline**: chưa có cơ chế offline thật — xem trạng thái trung thực ở [06](06-responsive-pwa.md).

## Phần chưa đạt của thẻ UX-01

Sơ đồ hành trình (đầu ra tài liệu) đã có ở tài liệu này. Thẻ còn yêu cầu
**usability test với pilot** — chưa thực hiện (cần người dùng thật trên môi
trường pilot; thuộc giai đoạn rollout như các thẻ NC05). Vì vậy UX-01 ở mức
**phủ một phần**, giữ Backlog.
