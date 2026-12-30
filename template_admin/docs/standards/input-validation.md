# Chuẩn kiểm tra dữ liệu đầu vào (input validation)

Mọi giá trị người dùng nhập đều được kiểm tra tại service boundary
bằng `packages/backend-platform/src/validation.ts`. Tất cả lỗi field
được báo **cùng lúc** trong một response 400, không dừng ở lỗi đầu
tiên — form 10 field sai 3 field nhận đủ 3 thông báo.

## Định dạng lỗi

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "email không đúng định dạng email (ví dụ: ten@congty.vn); phone phải có đúng 10 chữ số, đang có 5",
    "requestId": "...",
    "details": {
      "fields": [
        { "field": "email", "code": "INVALID_EMAIL", "message": "..." },
        { "field": "phone", "code": "INVALID_PHONE_LENGTH", "message": "..." }
      ]
    }
  }
}
```

Lỗi nhập liệu luôn là **400**, không bao giờ là 500: `ApiErrorFilter`
map cả domain `RangeError` (SKU sai, thiếu SEO title...) về envelope
`VALIDATION_FAILED`.

## Helper chuẩn

| Helper | Kiểm tra |
| --- | --- |
| `assertEmail` / `assertOptionalEmail` | Đúng định dạng email, ≤254 ký tự, chuẩn hoá trim + lowercase |
| `assertPhoneVN` / `assertOptionalPhoneVN` | Di động VN `0[35789]` + 8 số; nhận `+84`/`84`, dấu cách/chấm/gạch; chuẩn hoá về `0xxxxxxxxx`; báo riêng lỗi chứa chữ, sai độ dài, sai đầu số |
| `assertString` | Bắt buộc, min/max độ dài |
| `assertNumber` | Số hữu hạn (chặn text/NaN), nguyên, min/max |
| `assertEnum` | Thuộc danh sách cho phép |
| `assertRequiredFields` | Báo mọi field thiếu cùng lúc |
| `FieldValidator` | Gom nhiều check, `throwIfInvalid()` ném một `ValidationError` chứa tất cả |

## Đã áp dụng

- `user-accounts`: email + displayName khi mời nhân viên/đăng ký khách.
- `customer-crm`: phone + email khi tạo/cập nhật khách hàng.
- `hrm-payroll`: phone + email khi tạo nhân viên.
- `assertNonEmptyString` (dùng khắp 44 module) và
  `requireIdempotencyKey`: 400 `VALIDATION_FAILED` thay vì 500.

Module mới phải dùng các helper trên cho mọi field người dùng nhập;
không tự viết regex email/SĐT riêng. Test:
`tests/contract/input-validation.test.ts`.
