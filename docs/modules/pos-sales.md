# POS Sales — POS — Bán hàng tại quầy

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `pos-sales` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Vận hành bán hàng tại quầy từ mở ca, thanh toán đến trả hàng, đồng thời phối hợp tồn kho, kế toán và CRM trong một lần chốt đơn.

## Chức năng chính

- Mở/đóng ca bán hàng và đối soát tiền mặt kỳ vọng
- Tạo đơn với giảm giá từng dòng, VAT và kiểm tra tồn trước khi bán
- Ghi nhận thanh toán tiền mặt, chuyển khoản hoặc thẻ và in biên nhận
- Trả hàng, đổi hàng theo thời hạn chính sách và hoàn tiền
- Mua lại thiết bị cũ của khách và nhập vào kho hàng cũ
- Đơn lắp ráp theo linh kiện, kiểm tra combo và gợi ý bán thêm

## API

**22 route**, base `/api/v1/orgs/:orgId/pos` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `build-orders` | 5 | `POST /api/v1/orgs/:orgId/pos/build-orders` |
| `buy-backs` | 2 | `POST /api/v1/orgs/:orgId/pos/buy-backs` |
| `orders` | 9 | `POST /api/v1/orgs/:orgId/pos/orders` |
| `products` | 2 | `GET /api/v1/orgs/:orgId/pos/products/:productId/upsell-suggestions` |
| `shifts` | 4 | `POST /api/v1/orgs/:orgId/pos/shifts` |

<details><summary>Toàn bộ 22 route</summary>

- `POST /api/v1/orgs/:orgId/pos/shifts`
- `GET /api/v1/orgs/:orgId/pos/shifts`
- `GET /api/v1/orgs/:orgId/pos/shifts/:shiftId`
- `POST /api/v1/orgs/:orgId/pos/shifts/:shiftId/close`
- `POST /api/v1/orgs/:orgId/pos/orders`
- `GET /api/v1/orgs/:orgId/pos/orders`
- `GET /api/v1/orgs/:orgId/pos/orders/:orderId`
- `GET /api/v1/orgs/:orgId/pos/orders/:orderId/receipt`
- `POST /api/v1/orgs/:orgId/pos/orders/:orderId/returns`
- `GET /api/v1/orgs/:orgId/pos/orders/:orderId/returns`
- `POST /api/v1/orgs/:orgId/pos/orders/:orderId/exchanges`
- `GET /api/v1/orgs/:orgId/pos/orders/:orderId/exchanges`
- `POST /api/v1/orgs/:orgId/pos/buy-backs`
- `GET /api/v1/orgs/:orgId/pos/buy-backs`
- `GET /api/v1/orgs/:orgId/pos/orders/:orderId/display-state`
- `GET /api/v1/orgs/:orgId/pos/products/:productId/upsell-suggestions`
- `POST /api/v1/orgs/:orgId/pos/build-orders`
- `GET /api/v1/orgs/:orgId/pos/build-orders`
- `GET /api/v1/orgs/:orgId/pos/build-orders/:buildOrderId`
- `POST /api/v1/orgs/:orgId/pos/build-orders/:buildOrderId/complete`
- `POST /api/v1/orgs/:orgId/pos/build-orders/:buildOrderId/cancel`
- `GET /api/v1/orgs/:orgId/pos/products/:productId/combo-availability`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md), [customer-crm](customer-crm.md), [accounting](accounting.md), [catalog](catalog.md), [hrm-payroll](hrm-payroll.md), [performance](performance.md)
- Module khác phụ thuộc vào module này: [fnb-kitchen](fnb-kitchen.md), [trade-in](trade-in.md), [customer-self-service](customer-self-service.md), [ai-copilot](ai-copilot.md), [reporting-alerts](reporting-alerts.md), [bi-budgeting](bi-budgeting.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/pos-sales/`
- Admin: menu `/modules/pos-sales/orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/pos-sales/`, `tests/frontend-api/modules/pos-sales/`

[← Mục lục tài liệu](../index.md)
