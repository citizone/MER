# Supplier Portal — Cổng nhà cung cấp

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `supplier-portal` | E — Sản phẩm, kho & chuỗi cung ứng | extended | growth, business, enterprise |

## Nhiệm vụ

Bề mặt tự phục vụ giới hạn cho nhà cung cấp làm việc với một tenant, với nguyên tắc cốt lõi là cách ly: mỗi tài khoản cổng gắn đúng một người dùng đăng nhập với đúng một nhà cung cấp, nên nhà cung cấp chỉ thấy đơn mua, thông báo giao hàng, chứng từ và công nợ của chính mình.

## Chức năng chính

- Quản lý tài khoản cổng nhà cung cấp và vô hiệu hóa tài khoản
- Xem đơn mua hàng của mình và xác nhận đơn: toàn bộ, một phần hoặc đổi lịch giao, lệch đơn bắt buộc nêu lý do
- Gửi thông báo giao hàng trước (ASN) và xem danh sách ASN, lịch sử xác nhận đơn
- Tải lên chứng từ nhà cung cấp và cập nhật trạng thái kiểm tra chứng từ
- Xem sao kê công nợ phải trả và lịch thanh toán
- Thông báo trong cổng và thẻ điểm đánh giá nhà cung cấp (scorecard)

## API

**15 route**, base `/api/v1/orgs/:orgId/supplier-portal` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `accounts` | 3 | `POST /api/v1/orgs/:orgId/supplier-portal/accounts` |
| `asn` | 2 | `POST /api/v1/orgs/:orgId/supplier-portal/asn` |
| `confirmations` | 1 | `GET /api/v1/orgs/:orgId/supplier-portal/confirmations` |
| `documents` | 3 | `POST /api/v1/orgs/:orgId/supplier-portal/documents` |
| `notifications` | 1 | `GET /api/v1/orgs/:orgId/supplier-portal/notifications` |
| `payables` | 1 | `GET /api/v1/orgs/:orgId/supplier-portal/payables` |
| `payment-schedule` | 1 | `GET /api/v1/orgs/:orgId/supplier-portal/payment-schedule` |
| `purchase-orders` | 2 | `GET /api/v1/orgs/:orgId/supplier-portal/purchase-orders` |
| `scorecard` | 1 | `GET /api/v1/orgs/:orgId/supplier-portal/scorecard` |

<details><summary>Toàn bộ 15 route</summary>

- `POST /api/v1/orgs/:orgId/supplier-portal/accounts`
- `GET /api/v1/orgs/:orgId/supplier-portal/accounts`
- `POST /api/v1/orgs/:orgId/supplier-portal/accounts/:accountId/deactivate`
- `GET /api/v1/orgs/:orgId/supplier-portal/purchase-orders`
- `POST /api/v1/orgs/:orgId/supplier-portal/purchase-orders/:orderId/confirm`
- `POST /api/v1/orgs/:orgId/supplier-portal/asn`
- `GET /api/v1/orgs/:orgId/supplier-portal/asn`
- `GET /api/v1/orgs/:orgId/supplier-portal/confirmations`
- `POST /api/v1/orgs/:orgId/supplier-portal/documents`
- `GET /api/v1/orgs/:orgId/supplier-portal/documents`
- `PATCH /api/v1/orgs/:orgId/supplier-portal/documents/:documentId/status`
- `GET /api/v1/orgs/:orgId/supplier-portal/payables`
- `GET /api/v1/orgs/:orgId/supplier-portal/notifications`
- `GET /api/v1/orgs/:orgId/supplier-portal/payment-schedule`
- `GET /api/v1/orgs/:orgId/supplier-portal/scorecard`

</details>

## Phụ thuộc

- Phụ thuộc: [purchasing](purchasing.md), [finance-receivables](finance-receivables.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/supply/modules/supplier-portal/`
- Admin: menu `/modules/supplier-portal/purchase-orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/supplier-portal/`, `tests/frontend-api/modules/supplier-portal/`

[← Mục lục tài liệu](../index.md)
