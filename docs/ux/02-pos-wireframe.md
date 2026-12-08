# UX-02 — Wireframe POS (thanh toán tại quầy bằng bàn phím)

*English summary: Wireframe/layout specification for the keyboard-first POS
checkout surface, tied to the real pos-sales API and Velzon components. The
admin POS screens exist; the cashier checkout terminal UI and the prototype
keyboard test (UX-02.3) do NOT exist yet — see "Hiện trạng".*

## Hiện trạng (bằng chứng trên develop)

- Backend pos-sales: 22 route — shifts, orders, buy-backs, products,
  build-orders (`docs/rest-api-coverage.md`; inventory trong
  `frontend/src/config/module-menus.ts`).
- Màn hình **admin** POS đã xây (Frontend Phase 2):
  `frontend/src/components/mer/pos/PosSection.tsx` gồm `OrdersSection`
  (danh sách + chi tiết đơn, **chỉ đọc**, có `OrderLinesTable`),
  `ShiftsSection` (mở/đóng ca có form), `BuyBacksSection`, `ProductsSection`,
  `BuildOrdersSection`; typed surface ở `frontend/src/lib/mer/pos.ts`.
- **Màn hình thu ngân (checkout terminal) chưa được xây.** Quyết định đã ghi
  trong Frontend Phase 2: checkout POST là bề mặt terminal riêng; admin chỉ
  đọc đơn/ca. Tài liệu này là đặc tả wireframe cho bề mặt đó — đầu ra thiết
  kế của thẻ UX-02 — và là căn cứ để đợt frontend POS-terminal triển khai.

## Bố cục wireframe (màn hình mục tiêu 1024×768 và 1366×768, cảm ứng + bàn phím)

```
┌──────────────────────────────────────────────────────────────┐
│ Topbar rút gọn: tên ca · thu ngân · trạng thái kết nối       │
├──────────────────────────────────────┬───────────────────────┤
│ [ Ô quét mã / tìm SKU            ]   │  GIỎ HÀNG             │
│  (luôn giữ focus — xem thứ tự focus) │  dòng: tên · SL · giá │
│  Kết quả tìm: lưới sản phẩm gọn      │  ...                  │
│                                      │  Giảm giá / điểm CRM  │
│                                      │  TỔNG TIỀN (chữ lớn)  │
├──────────────────────────────────────┴───────────────────────┤
│ [Tiền mặt] [Thẻ] [Chuyển khoản] [Trả góp]   [ XÁC NHẬN (F9)] │
└──────────────────────────────────────────────────────────────┘
```

Component Velzon dùng: `Card`, `Table` (dòng giỏ), `Input` (ô quét),
`Button`/`ButtonGroup` (phương thức), `Modal` (xác nhận/chốt ca),
`Alert` (lỗi tại chỗ), `Badge` (trạng thái ca/đơn). Không tự vẽ layout CSS —
dùng grid Bootstrap của template.

## UX-02.1 — Thứ tự focus (định rõ, không để trình duyệt tự quyết)

1. Vào màn hình / sau mỗi đơn hoàn tất → focus ở **ô quét mã**.
2. Quét mã hợp lệ (Enter từ máy quét) → món vào giỏ, focus **ở nguyên ô quét**.
3. Sửa số lượng: phím tắt chọn dòng (↑/↓) → Enter mở sửa lượng inline →
   Enter xác nhận → focus **về ô quét**.
4. Chuyển thanh toán: phím tắt (vd F8) → focus vào nhóm phương thức; phím số
   chọn phương thức; nếu tiền mặt → focus ô tiền khách đưa, hiện tiền thừa.
5. Xác nhận: F9 hoặc Enter tại nút xác nhận → gửi đơn (kèm `Idempotency-Key`
   do API client tự gắn) → hiện xác nhận/in hóa đơn → focus **về ô quét**
   cho khách tiếp theo.
6. Esc luôn quay về ô quét và **không xóa giỏ**.

## UX-02.2 — Quét mã lạ

- Hiển thị mã vừa quét trong `Alert` inline ngay dưới ô quét ("Không tìm
  thấy mã 893…"), **giỏ hàng giữ nguyên**, focus ở ô quét để quét tiếp.
- Không dùng modal cho lỗi này (modal cướp focus và bắt dùng chuột).

## Thanh toán, lỗi mạng, xác nhận

- **Giỏ hàng**: mọi thay đổi lượng/giá hiển thị tổng tiền cập nhật ngay;
  dòng combo hiển thị snapshot thành phần (PIM-02); hàng hết hạn bị backend
  chặn (409 `STOCK_EXPIRED`) → Alert nêu đúng SKU + lý do, dòng đó đánh dấu.
- **Lỗi mạng**: API client ánh xạ mất kết nối thành mã `NETWORK_ERROR`
  (`frontend/src/lib/mer/api.ts`). Wireframe yêu cầu: đơn đang gửi chuyển
  trạng thái "chưa xác nhận", nút gửi lại giữ nguyên `Idempotency-Key` để
  backend không ghi trùng; **không** tự xóa giỏ. Hàng chờ offline đầy đủ
  thuộc POS-08/offline — chưa có, xem [06](06-responsive-pwa.md).
- **Xác nhận**: màn hình xác nhận nêu mã đơn, tổng tiền, tiền thừa; trạng
  thái in hóa đơn; nút "Đơn mới" đưa focus về ô quét.

## UX-02.3 — Kịch bản kiểm thử prototype (đặc tả — CHƯA chạy)

Quét 2 món hợp lệ xen 1 mã lạ, hoàn tất chỉ bằng bàn phím; ghi: số lần phải
dùng chuột (mục tiêu 0), số lần chọn nhầm dòng, thời gian/đơn; chạy trên
1024×768 và 1366×768. Kịch bản này cần prototype/màn hình terminal thật và
người kiểm thử — chưa thực hiện.

## Phần chưa đạt của thẻ UX-02

Đã có: đặc tả wireframe + thứ tự focus + xử lý mã lạ/lỗi mạng (tài liệu
này), backend POS đầy đủ, màn hình admin POS. Chưa có: màn hình checkout
terminal và lượt kiểm thử prototype UX-02.3. UX-02 ở mức **phủ một phần**,
giữ Backlog; đợt frontend POS-terminal nhận việc theo đặc tả này.
