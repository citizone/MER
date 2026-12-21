# Commerce Orders — Commerce Orders — Đơn hàng online

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-orders` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý đơn hàng online kiểu Botble: vòng đời trạng thái, vận đơn, đổi/trả, hủy đơn và dashboard doanh thu.

## Chức năng chính

- Mã đơn tự sinh theo tổ chức, 8 trạng thái với chuyển trạng thái hợp lệ
- Trạng thái thanh toán tự chiếu từ sổ giao dịch, dòng thời gian mọi thay đổi
- Mã vận đơn và hãng vận chuyển, ghi chú admin/khách, tra cứu đơn công khai bằng mã và số điện thoại
- Yêu cầu đổi/trả kèm lý do và duyệt yêu cầu, hủy đơn kèm lý do
- Danh sách lọc/tìm kiếm không dấu, dashboard doanh thu và đơn theo trạng thái

## API

**11 route**, base `/api/v1/orgs/:orgId/commerce-orders` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/commerce-orders/dashboard` |
| `orders` | 9 | `POST /api/v1/orgs/:orgId/commerce-orders/orders` |
| `track` | 1 | `GET /api/v1/orgs/:orgId/commerce-orders/track` |

<details><summary>Toàn bộ 11 route</summary>

- `GET /api/v1/orgs/:orgId/commerce-orders/track`
- `POST /api/v1/orgs/:orgId/commerce-orders/orders`
- `GET /api/v1/orgs/:orgId/commerce-orders/orders`
- `GET /api/v1/orgs/:orgId/commerce-orders/dashboard`
- `GET /api/v1/orgs/:orgId/commerce-orders/orders/:orderId`
- `PATCH /api/v1/orgs/:orgId/commerce-orders/orders/:orderId/status`
- `POST /api/v1/orgs/:orgId/commerce-orders/orders/:orderId/cancel`
- `PATCH /api/v1/orgs/:orgId/commerce-orders/orders/:orderId/tracking`
- `POST /api/v1/orgs/:orgId/commerce-orders/orders/:orderId/notes`
- `POST /api/v1/orgs/:orgId/commerce-orders/orders/:orderId/return-requests`
- `PATCH /api/v1/orgs/:orgId/commerce-orders/orders/:orderId/return-requests/:returnRequestId`

</details>

## Phụ thuộc

- Phụ thuộc: [customer-crm](customer-crm.md)
- Module khác phụ thuộc vào module này: [commerce-checkout](commerce-checkout.md), [commerce-transactions](commerce-transactions.md), [commerce-reviews](commerce-reviews.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-orders/`
- Admin: menu `/modules/commerce-orders/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-orders/`, `tests/frontend-api/modules/commerce-orders/`

[← Mục lục tài liệu](../index.md)
