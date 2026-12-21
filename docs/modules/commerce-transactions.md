# Commerce Transactions — Commerce Transactions — Giao dịch

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-transactions` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Sổ giao dịch gắn đơn hàng kiểu Botble: thu tiền, hoàn tiền, thu COD, đối soát và liên kết cổng thanh toán.

## Chức năng chính

- Giao dịch thu, hoàn, hủy, thu COD và điều chỉnh gắn từng đơn hàng
- Liên kết nhà cung cấp thanh toán và mã tham chiếu từ cổng/ví/QR ngân hàng
- Hoàn tiền một phần hoặc toàn phần, chặn hoàn vượt số đã thu
- Xác nhận kết quả từ cổng thanh toán, đối soát giao dịch kèm ghi chú
- Dashboard tổng thu/hoàn theo phương thức và trạng thái

## API

**9 route**, base `/api/v1/orgs/:orgId/commerce-transactions` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/commerce-transactions/dashboard` |
| `orders` | 3 | `GET /api/v1/orgs/:orgId/commerce-transactions/orders/:orderId/transactions` |
| `transactions` | 5 | `POST /api/v1/orgs/:orgId/commerce-transactions/transactions` |

<details><summary>Toàn bộ 9 route</summary>

- `POST /api/v1/orgs/:orgId/commerce-transactions/transactions`
- `GET /api/v1/orgs/:orgId/commerce-transactions/transactions`
- `GET /api/v1/orgs/:orgId/commerce-transactions/dashboard`
- `GET /api/v1/orgs/:orgId/commerce-transactions/orders/:orderId/transactions`
- `GET /api/v1/orgs/:orgId/commerce-transactions/transactions/:transactionId`
- `POST /api/v1/orgs/:orgId/commerce-transactions/orders/:orderId/cod-collection`
- `POST /api/v1/orgs/:orgId/commerce-transactions/orders/:orderId/refunds`
- `PATCH /api/v1/orgs/:orgId/commerce-transactions/transactions/:transactionId/status`
- `POST /api/v1/orgs/:orgId/commerce-transactions/transactions/:transactionId/reconcile`

</details>

## Phụ thuộc

- Phụ thuộc: [commerce-orders](commerce-orders.md), [payment-gateways](payment-gateways.md)
- Module khác phụ thuộc vào module này: [commerce-checkout](commerce-checkout.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-transactions/`
- Admin: menu `/modules/commerce-transactions/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-transactions/`, `tests/frontend-api/modules/commerce-transactions/`

[← Mục lục tài liệu](../index.md)
