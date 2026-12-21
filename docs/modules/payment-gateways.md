# Payment Gateways — Cổng thanh toán

[← Mục lục tài liệu](../index.md) · Nhóm C — Tài chính & kế toán

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `payment-gateways` | C — Tài chính & kế toán | extended | growth, business, enterprise |

## Nhiệm vụ

Lõi thanh toán dùng chung cho MER: quản lý kết nối cổng thanh toán, giao dịch, hoàn tiền, webhook và đối soát cho mọi kênh bán, để module ví và ngân hàng/QR dùng chung một máy trạng thái thay vì nhân bản logic.

## Chức năng chính

- Registry nhà cung cấp MoMo, ZaloPay, VNPay, VietQR, SePay, payOS và ShopeePay (chờ phê duyệt đối tác)
- Kết nối theo doanh nghiệp, sandbox/production, credential mã hoá AES-256-GCM và che secret khi hiển thị
- Phiên thanh toán gắn đơn hàng/hoá đơn/POS/khách hàng, idempotency và trạng thái chuẩn hoá
- Webhook/IPN xác thực chữ ký, chống replay/trùng, chỉ giao dịch đã xác thực mới ghi nhận đã thanh toán
- Hoàn tiền toàn phần/một phần, đối soát lệch/thiếu, nhật ký webhook và dashboard vận hành
- Sandbox simulator giả lập thành công/thất bại/chờ/hết hạn/huỷ/hoàn tiền, chặn cứng ở production

## API

**26 route**, base `/api/v1/orgs/:orgId/payment-gateways` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `connections` | 8 | `GET /api/v1/orgs/:orgId/payment-gateways/connections` |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/payment-gateways/dashboard` |
| `providers` | 1 | `GET /api/v1/orgs/:orgId/payment-gateways/providers` |
| `reconciliation` | 2 | `GET /api/v1/orgs/:orgId/payment-gateways/reconciliation` |
| `refunds` | 2 | `GET /api/v1/orgs/:orgId/payment-gateways/refunds` |
| `settings` | 2 | `GET /api/v1/orgs/:orgId/payment-gateways/settings` |
| `simulator` | 1 | `POST /api/v1/orgs/:orgId/payment-gateways/simulator/scenarios` |
| `transactions` | 6 | `GET /api/v1/orgs/:orgId/payment-gateways/transactions` |
| `webhook-events` | 1 | `GET /api/v1/orgs/:orgId/payment-gateways/webhook-events` |
| `webhooks` | 2 | `POST /api/v1/orgs/:orgId/payment-gateways/webhooks/:provider` |

<details><summary>Toàn bộ 26 route</summary>

- `GET /api/v1/orgs/:orgId/payment-gateways/dashboard`
- `GET /api/v1/orgs/:orgId/payment-gateways/providers`
- `GET /api/v1/orgs/:orgId/payment-gateways/connections`
- `POST /api/v1/orgs/:orgId/payment-gateways/connections`
- `GET /api/v1/orgs/:orgId/payment-gateways/connections/:connectionId`
- `PATCH /api/v1/orgs/:orgId/payment-gateways/connections/:connectionId`
- `DELETE /api/v1/orgs/:orgId/payment-gateways/connections/:connectionId`
- `POST /api/v1/orgs/:orgId/payment-gateways/connections/:connectionId/test`
- `POST /api/v1/orgs/:orgId/payment-gateways/connections/:connectionId/enable`
- `POST /api/v1/orgs/:orgId/payment-gateways/connections/:connectionId/disable`
- `GET /api/v1/orgs/:orgId/payment-gateways/transactions`
- `POST /api/v1/orgs/:orgId/payment-gateways/transactions`
- `GET /api/v1/orgs/:orgId/payment-gateways/transactions/:transactionId`
- `POST /api/v1/orgs/:orgId/payment-gateways/transactions/:transactionId/cancel`
- `POST /api/v1/orgs/:orgId/payment-gateways/transactions/:transactionId/query`
- `POST /api/v1/orgs/:orgId/payment-gateways/transactions/:transactionId/refunds`
- `GET /api/v1/orgs/:orgId/payment-gateways/refunds`
- `POST /api/v1/orgs/:orgId/payment-gateways/refunds/:refundId/complete`
- `GET /api/v1/orgs/:orgId/payment-gateways/webhook-events`
- `GET /api/v1/orgs/:orgId/payment-gateways/reconciliation`
- `POST /api/v1/orgs/:orgId/payment-gateways/reconciliation/:itemId/resolve`
- `GET /api/v1/orgs/:orgId/payment-gateways/settings`
- `PATCH /api/v1/orgs/:orgId/payment-gateways/settings`
- `POST /api/v1/orgs/:orgId/payment-gateways/simulator/scenarios`
- `POST /api/v1/orgs/:orgId/payment-gateways/webhooks/:provider`
- `GET /api/v1/orgs/:orgId/payment-gateways/webhooks/vnpay`

</details>

## Phụ thuộc

- Phụ thuộc: [accounting](accounting.md), [finance-receivables](finance-receivables.md)
- Module khác phụ thuộc vào module này: [wallet-payments](wallet-payments.md), [bank-qr-payments](bank-qr-payments.md), [commerce-transactions](commerce-transactions.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/finance/modules/payment-gateways/`
- Admin: menu `/modules/payment-gateways/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/payment-gateways/`, `tests/frontend-api/modules/payment-gateways/`

[← Mục lục tài liệu](../index.md)
