# Bank QR Payments — Ngân hàng & VietQR

[← Mục lục tài liệu](../index.md) · Nhóm C — Tài chính & kế toán

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `bank-qr-payments` | C — Tài chính & kế toán | extended | growth, business, enterprise |

## Nhiệm vụ

Thanh toán ngân hàng và QR cho checkout/POS/đơn hàng qua VNPay, VietQR, SePay và payOS, với đối soát chuyển khoản tự động và xử lý ngoại lệ có kiểm soát.

## Chức năng chính

- VNPay QR/ATM/thẻ: URL ký HMAC-SHA512, IPN là nguồn sự thật, querydr và hoàn tiền
- VietQR động offline đúng chuẩn EMVCo kèm danh mục ngân hàng/BIN, không tự ghi nhận tiền về
- SePay webhook tiền vào xác thực API key để đối soát chuyển khoản/VietQR, xử lý lệch số tiền và giao dịch chưa khớp
- payOS payment link VietQR/NAPAS, truy vấn/huỷ link và webhook ký HMAC-SHA256
- Dashboard, giao dịch, hoàn tiền, đối soát và danh mục ngân hàng cho nhóm ngân hàng/QR

## API

**15 route**, base `/api/v1/orgs/:orgId/bank-qr-payments` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `banks` | 1 | `GET /api/v1/orgs/:orgId/bank-qr-payments/banks` |
| `connections` | 1 | `GET /api/v1/orgs/:orgId/bank-qr-payments/connections` |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/bank-qr-payments/dashboard` |
| `providers` | 1 | `GET /api/v1/orgs/:orgId/bank-qr-payments/providers` |
| `reconciliation` | 2 | `GET /api/v1/orgs/:orgId/bank-qr-payments/reconciliation` |
| `refunds` | 1 | `GET /api/v1/orgs/:orgId/bank-qr-payments/refunds` |
| `sessions` | 1 | `POST /api/v1/orgs/:orgId/bank-qr-payments/sessions` |
| `settings` | 1 | `GET /api/v1/orgs/:orgId/bank-qr-payments/settings` |
| `transactions` | 5 | `GET /api/v1/orgs/:orgId/bank-qr-payments/transactions` |
| `webhooks` | 1 | `POST /api/v1/orgs/:orgId/bank-qr-payments/webhooks/:provider` |

<details><summary>Toàn bộ 15 route</summary>

- `GET /api/v1/orgs/:orgId/bank-qr-payments/dashboard`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/providers`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/connections`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/banks`
- `POST /api/v1/orgs/:orgId/bank-qr-payments/sessions`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/transactions`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/transactions/:transactionId`
- `POST /api/v1/orgs/:orgId/bank-qr-payments/transactions/:transactionId/query`
- `POST /api/v1/orgs/:orgId/bank-qr-payments/transactions/:transactionId/cancel`
- `POST /api/v1/orgs/:orgId/bank-qr-payments/transactions/:transactionId/refunds`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/refunds`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/reconciliation`
- `POST /api/v1/orgs/:orgId/bank-qr-payments/reconciliation/:itemId/resolve`
- `GET /api/v1/orgs/:orgId/bank-qr-payments/settings`
- `POST /api/v1/orgs/:orgId/bank-qr-payments/webhooks/:provider`

</details>

## Phụ thuộc

- Phụ thuộc: [payment-gateways](payment-gateways.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/finance/modules/bank-qr-payments/`
- Admin: menu `/modules/bank-qr-payments/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/bank-qr-payments/`, `tests/frontend-api/modules/bank-qr-payments/`

[← Mục lục tài liệu](../index.md)
