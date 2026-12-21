# F&B & Kitchen — F&B & Bếp

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `fnb-kitchen` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Vận hành khu vực phục vụ, bàn ăn và phiếu bếp cho quán cà phê, nhà hàng, gắn đơn tại bàn với POS và tồn nguyên liệu.

## Chức năng chính

- Quản lý khu vực, bàn và trạng thái trống, đang dùng hoặc đã đặt
- Mở đơn tại bàn qua POS, ghi doanh thu và lượt khách vào CRM
- Phiếu bếp theo trạng thái chờ, đang nấu, đã phục vụ hoặc đã hủy
- Công thức món ăn và trừ nguyên liệu trong kho khi hoàn thành phiếu
- Chỉ đóng bàn khi không còn phiếu đang xử lý trong bếp
- Báo cáo lợi nhuận theo món và vòng quay bàn

## API

**16 route**, base `/api/v1/orgs/:orgId/fnb` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `areas` | 2 | `POST /api/v1/orgs/:orgId/fnb/areas` |
| `orders` | 2 | `POST /api/v1/orgs/:orgId/fnb/orders` |
| `recipes` | 3 | `POST /api/v1/orgs/:orgId/fnb/recipes` |
| `tables` | 4 | `POST /api/v1/orgs/:orgId/fnb/tables` |
| `tickets` | 5 | `GET /api/v1/orgs/:orgId/fnb/tickets` |

<details><summary>Toàn bộ 16 route</summary>

- `POST /api/v1/orgs/:orgId/fnb/areas`
- `GET /api/v1/orgs/:orgId/fnb/areas`
- `POST /api/v1/orgs/:orgId/fnb/tables`
- `GET /api/v1/orgs/:orgId/fnb/tables`
- `GET /api/v1/orgs/:orgId/fnb/tables/:tableId`
- `POST /api/v1/orgs/:orgId/fnb/tables/:tableId/close`
- `POST /api/v1/orgs/:orgId/fnb/recipes`
- `GET /api/v1/orgs/:orgId/fnb/recipes`
- `GET /api/v1/orgs/:orgId/fnb/recipes/:dishSku`
- `POST /api/v1/orgs/:orgId/fnb/orders`
- `GET /api/v1/orgs/:orgId/fnb/orders/:orderId`
- `GET /api/v1/orgs/:orgId/fnb/tickets`
- `GET /api/v1/orgs/:orgId/fnb/tickets/:ticketId`
- `POST /api/v1/orgs/:orgId/fnb/tickets/:ticketId/start`
- `POST /api/v1/orgs/:orgId/fnb/tickets/:ticketId/complete`
- `POST /api/v1/orgs/:orgId/fnb/tickets/:ticketId/cancel`

</details>

## Phụ thuộc

- Phụ thuộc: [pos-sales](pos-sales.md), [catalog-inventory](catalog-inventory.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/industry/modules/fnb-kitchen/`
- Admin: menu `/modules/fnb-kitchen/orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/fnb-kitchen/`, `tests/frontend-api/modules/fnb-kitchen/`

[← Mục lục tài liệu](../index.md)
