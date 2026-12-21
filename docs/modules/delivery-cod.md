# Delivery & COD — Giao hàng & COD

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `delivery-cod` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Quản lý chặng giao cuối cho đơn POS, B2B và đa kênh, kèm bằng chứng giao hàng và dòng tiền COD của từng shipper.

## Chức năng chính

- Tạo vận đơn gắn với đơn POS, B2B hoặc đa kênh
- Gán shipper nội bộ hoặc đối tác bên ngoài, đổi người giao trước khi xuất phát
- Theo dõi vòng đời lấy hàng, đang giao, đã giao, thất bại hoặc hoàn trả
- Ghi nhận bằng chứng giao hàng gồm người nhận, thời gian và ghi chú
- Theo dõi COD đã thu, đã nộp, còn giữ và đối soát theo đợt
- Bảng phí giao hàng, khung SLA và cảnh báo giao hàng thất bại

## API

**26 route**, base `/api/v1/orgs/:orgId/delivery` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `cod` | 6 | `GET /api/v1/orgs/:orgId/delivery/cod/summary` |
| `deliveries` | 9 | `POST /api/v1/orgs/:orgId/delivery/deliveries` |
| `failure-alerts` | 1 | `GET /api/v1/orgs/:orgId/delivery/failure-alerts` |
| `fee-tables` | 5 | `POST /api/v1/orgs/:orgId/delivery/fee-tables` |
| `sla-windows` | 5 | `POST /api/v1/orgs/:orgId/delivery/sla-windows` |

<details><summary>Toàn bộ 26 route</summary>

- `POST /api/v1/orgs/:orgId/delivery/deliveries`
- `GET /api/v1/orgs/:orgId/delivery/deliveries`
- `GET /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId`
- `POST /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId/assign`
- `POST /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId/pick`
- `POST /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId/dispatch`
- `POST /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId/deliver`
- `POST /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId/fail`
- `POST /api/v1/orgs/:orgId/delivery/deliveries/:deliveryId/return`
- `GET /api/v1/orgs/:orgId/delivery/cod/summary`
- `POST /api/v1/orgs/:orgId/delivery/cod/remittances`
- `GET /api/v1/orgs/:orgId/delivery/cod/remittances`
- `POST /api/v1/orgs/:orgId/delivery/fee-tables`
- `GET /api/v1/orgs/:orgId/delivery/fee-tables`
- `GET /api/v1/orgs/:orgId/delivery/fee-tables/:feeTableId`
- `PATCH /api/v1/orgs/:orgId/delivery/fee-tables/:feeTableId`
- `DELETE /api/v1/orgs/:orgId/delivery/fee-tables/:feeTableId`
- `POST /api/v1/orgs/:orgId/delivery/sla-windows`
- `GET /api/v1/orgs/:orgId/delivery/sla-windows`
- `GET /api/v1/orgs/:orgId/delivery/sla-windows/:slaWindowId`
- `PATCH /api/v1/orgs/:orgId/delivery/sla-windows/:slaWindowId`
- `DELETE /api/v1/orgs/:orgId/delivery/sla-windows/:slaWindowId`
- `POST /api/v1/orgs/:orgId/delivery/cod/reconcile-batch`
- `POST /api/v1/orgs/:orgId/delivery/cod/settlement-schedule`
- `GET /api/v1/orgs/:orgId/delivery/cod/settlement-calendar`
- `GET /api/v1/orgs/:orgId/delivery/failure-alerts`

</details>

## Phụ thuộc

- Phụ thuộc: [b2b-sales](b2b-sales.md), [omnichannel](omnichannel.md)
- Module khác phụ thuộc vào module này: [logistics-fulfilment](logistics-fulfilment.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/industry/modules/delivery-cod/`
- Admin: menu `/modules/delivery-cod/deliveries` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/delivery-cod/`, `tests/frontend-api/modules/delivery-cod/`

[← Mục lục tài liệu](../index.md)
