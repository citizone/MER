# Trade-In & Device Buy-Back — Thu cũ đổi mới

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `trade-in` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Định giá thiết bị cũ của khách khi mua thiết bị mới, cộng ưu đãi liên quan và thu máy về kho hàng cũ với số tiền phải trả rõ ràng.

## Chức năng chính

- Định giá theo hạng tình trạng thiết bị và giá cơ sở do thẩm định viên nhập
- Cộng thưởng theo hạng thành viên CRM, có mức trần cho mỗi lần định giá
- Trợ giá theo quy tắc khi khách mua mẫu máy đích
- Chấp nhận báo giá gắn với đơn mua mới và tính số tiền còn phải trả
- Thu thiết bị, nhập kho dưới mã SKU hàng cũ và hết hạn báo giá quá thời hạn thu máy

## API

**11 route**, base `/api/v1/orgs/:orgId/trade-in` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `condition-grades` | 2 | `GET /api/v1/orgs/:orgId/trade-in/condition-grades` |
| `draft-orders` | 1 | `POST /api/v1/orgs/:orgId/social/draft-orders/:draftOrderId/confirm` |
| `subsidies` | 2 | `GET /api/v1/orgs/:orgId/trade-in/subsidies` |
| `valuations` | 6 | `POST /api/v1/orgs/:orgId/trade-in/valuations/expire-overdue` |

<details><summary>Toàn bộ 11 route</summary>

- `GET /api/v1/orgs/:orgId/trade-in/condition-grades`
- `PUT /api/v1/orgs/:orgId/trade-in/condition-grades`
- `GET /api/v1/orgs/:orgId/trade-in/subsidies`
- `POST /api/v1/orgs/:orgId/trade-in/subsidies`
- `POST /api/v1/orgs/:orgId/trade-in/valuations/expire-overdue`
- `POST /api/v1/orgs/:orgId/trade-in/valuations`
- `GET /api/v1/orgs/:orgId/trade-in/valuations`
- `GET /api/v1/orgs/:orgId/trade-in/valuations/:valuationId`
- `POST /api/v1/orgs/:orgId/trade-in/valuations/:valuationId/accept`
- `POST /api/v1/orgs/:orgId/trade-in/valuations/:valuationId/collect`
- `POST /api/v1/orgs/:orgId/social/draft-orders/:draftOrderId/confirm`

</details>

## Phụ thuộc

- Phụ thuộc: [customer-crm](customer-crm.md), [catalog-inventory](catalog-inventory.md), [pos-sales](pos-sales.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/trade-in/`
- Admin: menu `/modules/trade-in/valuations` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/trade-in/`, `tests/frontend-api/modules/trade-in/`

[← Mục lục tài liệu](../index.md)
