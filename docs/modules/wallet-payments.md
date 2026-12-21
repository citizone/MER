# Wallet Payments — Ví điện tử

[← Mục lục tài liệu](../index.md) · Nhóm C — Tài chính & kế toán

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `wallet-payments` | C — Tài chính & kế toán | extended | growth, business, enterprise |

## Nhiệm vụ

Thanh toán ví điện tử cho checkout/POS/đơn hàng qua MoMo và ZaloPay theo đúng giao thức sandbox/production chính thức, dùng chung lõi payment-gateways.

## Chức năng chính

- Adapter MoMo captureWallet/payWithATM: tạo phiên, QR/deeplink, truy vấn, hoàn tiền và IPN ký HMAC-SHA256
- Adapter ZaloPay: tạo đơn, callback key2, truy vấn trạng thái, hoàn tiền và truy vấn hoàn tiền
- ShopeePay trong registry ở trạng thái chờ phê duyệt đối tác, không tạo kết nối khi chưa có credential
- Dashboard, danh sách giao dịch, hoàn tiền và cài đặt riêng cho nhóm ví điện tử

## API

**12 route**, base `/api/v1/orgs/:orgId/wallet-payments` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `connections` | 1 | `GET /api/v1/orgs/:orgId/wallet-payments/connections` |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/wallet-payments/dashboard` |
| `providers` | 1 | `GET /api/v1/orgs/:orgId/wallet-payments/providers` |
| `refunds` | 1 | `GET /api/v1/orgs/:orgId/wallet-payments/refunds` |
| `sessions` | 1 | `POST /api/v1/orgs/:orgId/wallet-payments/sessions` |
| `settings` | 1 | `GET /api/v1/orgs/:orgId/wallet-payments/settings` |
| `transactions` | 5 | `GET /api/v1/orgs/:orgId/wallet-payments/transactions` |
| `webhooks` | 1 | `POST /api/v1/orgs/:orgId/wallet-payments/webhooks/:provider` |

<details><summary>Toàn bộ 12 route</summary>

- `GET /api/v1/orgs/:orgId/wallet-payments/dashboard`
- `GET /api/v1/orgs/:orgId/wallet-payments/providers`
- `GET /api/v1/orgs/:orgId/wallet-payments/connections`
- `POST /api/v1/orgs/:orgId/wallet-payments/sessions`
- `GET /api/v1/orgs/:orgId/wallet-payments/transactions`
- `GET /api/v1/orgs/:orgId/wallet-payments/transactions/:transactionId`
- `POST /api/v1/orgs/:orgId/wallet-payments/transactions/:transactionId/query`
- `POST /api/v1/orgs/:orgId/wallet-payments/transactions/:transactionId/cancel`
- `POST /api/v1/orgs/:orgId/wallet-payments/transactions/:transactionId/refunds`
- `GET /api/v1/orgs/:orgId/wallet-payments/refunds`
- `GET /api/v1/orgs/:orgId/wallet-payments/settings`
- `POST /api/v1/orgs/:orgId/wallet-payments/webhooks/:provider`

</details>

## Phụ thuộc

- Phụ thuộc: [payment-gateways](payment-gateways.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/finance/modules/wallet-payments/`
- Admin: menu `/modules/wallet-payments/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/wallet-payments/`, `tests/frontend-api/modules/wallet-payments/`

[← Mục lục tài liệu](../index.md)
