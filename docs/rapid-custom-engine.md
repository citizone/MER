# Rapid Custom Engine — tùy biến nghiệp vụ riêng không fork lõi

Module `customization-engine` là lớp tùy biến cao nhất của MER Platform
Framework. Mục tiêu: mỗi khách hàng/cửa hàng/doanh nghiệp có yêu cầu,
luồng xử lý và quy mô khác nhau, nhưng dev **không fork lõi, không chờ
deploy module mới** — định nghĩa bằng cấu hình là có ngay REST API đầy
đủ, màn hình admin dựng từ cấu hình, quy tắc nghiệp vụ và trường tính
toán. Mọi cấu hình nằm trong store riêng theo tenant, tách khỏi dữ liệu
lõi/blueprint, nên nâng cấp CORE/pack không ghi đè tùy biến của khách
(CUST-07).

## Bốn lớp tùy biến

| Lớp                                        | Thẻ        | Dùng khi                                                                |
| ------------------------------------------ | ---------- | ----------------------------------------------------------------------- |
| Trường tùy biến trên đối tượng chuẩn       | CUST-01    | Thêm trường riêng vào product/customer/order…                           |
| Đối tượng dữ liệu riêng + REST generic     | CUST-02/03 | Nghiệp vụ hoàn toàn riêng của khách (phiếu bảo hành, lịch hẹn, hồ sơ…)  |
| Quy tắc điều kiện → hành động              | CUST-04    | Luật nghiệp vụ riêng: chặn, gán giá trị, bắt buộc trường theo điều kiện |
| Trường tính toán / mặc định theo công thức | CUST-05    | Tổng tiền, điểm, hạn… tính từ trường số khác                            |
| Xuất/nhập + phiên bản + hoàn tác cấu hình  | CUST-06    | Sao chép cấu hình giữa các site, rollback khi cấu hình sai              |

## Dựng một nghiệp vụ riêng trong vài phút

Ví dụ cửa hàng cần "phiếu bảo hành" — không có trong lõi.

### 1. Định nghĩa đối tượng (một lần)

```http
POST /api/v1/orgs/:orgId/customization-engine/objects
{
  "code": "phieu-bao-hanh",
  "name": "Phiếu bảo hành",
  "titleField": "ten-khach",
  "statuses": ["moi", "dang-xu-ly", "hoan-thanh", "huy"],
  "transitions": {
    "moi": ["dang-xu-ly", "huy"],
    "dang-xu-ly": ["hoan-thanh", "huy"],
    "hoan-thanh": [], "huy": []
  },
  "fields": [
    { "key": "ten-khach", "label": "Tên khách", "type": "text", "required": true, "showInList": true },
    { "key": "loai-may", "label": "Loại máy", "type": "select",
      "options": ["dien-thoai", "laptop", "khac"], "defaultValue": "khac", "showInList": true },
    { "key": "ngay-nhan", "label": "Ngày nhận", "type": "date", "required": true },
    { "key": "phi-linh-kien", "label": "Phí linh kiện", "type": "number", "defaultValue": 0 },
    { "key": "phi-cong", "label": "Phí công", "type": "number", "defaultFormula": "100000" },
    { "key": "tong-phi", "label": "Tổng phí", "type": "computed",
      "formula": "{phi-linh-kien} + {phi-cong}", "showInList": true }
  ]
}
```

Kiểu trường: `text`, `richtext`, `number`, `boolean`, `date`, `select`
(bắt buộc `options`), `media` (URL http/https), `computed` (bắt buộc
`formula`). Mọi lỗi định nghĩa được báo cùng lúc trong một response
`VALIDATION_FAILED` kèm `details.fields`.

### 2. REST API có ngay

```http
POST   /orgs/:orgId/customization-engine/objects/phieu-bao-hanh/records
GET    /orgs/:orgId/customization-engine/objects/phieu-bao-hanh/records?loai-may=laptop&status=moi&page=1&pageSize=20
GET    /orgs/:orgId/customization-engine/objects/phieu-bao-hanh/records/:recordId
PATCH  /orgs/:orgId/customization-engine/objects/phieu-bao-hanh/records/:recordId
DELETE /orgs/:orgId/customization-engine/objects/phieu-bao-hanh/records/:recordId
```

- Validate mọi field cùng lúc: thiếu required, sai kiểu, select ngoài
  options, ngày không hợp lệ, media không phải URL, field lạ.
- Chuyển trạng thái sai luồng (`moi → hoan-thanh`) trả 409
  `INVALID_TRANSITION` kèm danh sách đích được phép.
- Lọc danh sách theo bất kỳ field nào bằng query (`?field=value`),
  phân trang chuẩn `page`/`pageSize`.
- Trường `computed` tự tính khi đọc/ghi, không nhập trực tiếp được.

### 3. Màn hình admin từ cấu hình

`GET /orgs/:orgId/customization-engine/objects/:code/admin-schema` trả
`formFields`, `listColumns`, `detailSections` (nhóm theo `section` của
field) và `statusActions`. Frontend admin (template_admin) dựng form,
bảng và nút chuyển trạng thái từ schema này — không code màn hình riêng
cho từng khách.

### 4. Quy tắc nghiệp vụ riêng

```http
POST /orgs/:orgId/customization-engine/rules
{
  "objectCode": "phieu-bao-hanh",
  "name": "Phí cao cần số điện thoại",
  "trigger": "beforeCreate",
  "conditions": [{ "field": "phi-linh-kien", "operator": "gt", "value": 1000000 }],
  "actions": [{ "type": "requireField", "field": "so-dien-thoai" }]
}
```

- Trigger: `beforeCreate`, `afterCreate`, `beforeUpdate`, `afterUpdate`.
- Điều kiện (AND): `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`,
  `empty`, `notEmpty`.
- Hành động: `setField` (gán giá trị), `block` (chặn kèm lý do, chỉ ở
  trigger before), `requireField` (bắt buộc khi điều kiện đúng, chỉ ở
  trigger before).

### 5. Công thức an toàn

Công thức là biểu thức số học trên trường số khác: `+ - * /`, ngoặc,
dấu âm. Tham chiếu trường bằng `{ten-truong}` (hoặc tên trần nếu không
có dấu gạch ngang). Engine tự viết parser — **không `eval`, không chạy
code tùy ý, không gọi hàm, không truy cập thuộc tính**. Công thức sai
cú pháp, tham chiếu trường không tồn tại/không phải số, tự tham chiếu
hoặc tạo vòng lặp đều bị chặn ngay khi định nghĩa. Chia cho 0 hoặc thiếu
dữ liệu đầu vào thì trường tính toán để trống, không ném lỗi khi đọc.
Trường `number` có thể có `defaultFormula` để mặc định theo công thức.

### 6. Xuất/nhập, phiên bản, hoàn tác

- `GET /export` — toàn bộ cấu hình (trường tùy biến, đối tượng, quy tắc)
  kèm phiên bản.
- `POST /import` — nhập cấu hình, validate toàn bộ trước; có lỗi là
  không nhập nửa chừng. `mode: "merge"` (mặc định) thêm/thay theo
  key/code, `mode: "replace"` thay toàn bộ cấu hình. Dữ liệu bản ghi
  không bị import/xoá.
- `GET /versions` — lịch sử + các snapshot cấu hình đã lưu.
- `POST /rollback { "version": n }` — hoàn tác cấu hình về snapshot;
  dữ liệu giữ nguyên (định nghĩa biến mất thì giá trị thành orphan, như
  khi xoá định nghĩa trường).

Mỗi thay đổi cấu hình tăng `version`, ghi lịch sử và chụp snapshot
(giữ 50 bản gần nhất) để rollback được.

## Giới hạn an toàn

- Không chạy code tùy ý của tenant dưới bất kỳ hình thức nào: công thức
  là parser số học đóng, quy tắc là dữ liệu điều kiện/hành động đóng.
- Cách ly tenant tuyệt đối: đối tượng/bản ghi/quy tắc của tenant khác
  trả 404, không lộ tồn tại.
- Trường tùy biến không được trùng tên trường lõi (`id`, `status`,
  `createdAt`…); trường của đối tượng riêng không trùng `id`,
  `createdAt`, `updatedAt` và trường trạng thái.
- Mọi mutation đều ghi audit; quyền đọc `customization-engine.read`,
  quyền ghi `customization-engine.manage`.

## Khi nào nâng thành module thật?

Rapid Custom Engine hợp cho nghiệp vụ riêng của một khách hoặc một nhóm
khách nhỏ. Nên nâng thành module lõi/pack khi:

- Nhiều khách cùng cần một nghiệp vụ giống nhau (đưa vào blueprint).
- Cần giao dịch phức tạp nhiều đối tượng, khóa đồng thời, báo cáo nặng,
  tích hợp bên ngoài (thanh toán, sàn, hóa đơn điện tử).
- Cần hiệu năng/truy vấn chuyên sâu ngoài lọc đơn giản theo field.

Khi nâng cấp, cấu hình tùy biến của khách vẫn nguyên vẹn: module thật
đọc/tiếp quản dữ liệu, còn lớp tùy biến tiếp tục phục vụ phần riêng còn
lại của từng khách.
