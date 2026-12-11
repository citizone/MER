# Customer Self-Service — Cổng khách hàng

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `customer-self-service` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Cung cấp cổng tự phục vụ để khách hàng chỉ xem và thao tác trên dữ liệu của chính mình, gồm đơn hàng, điểm thưởng, bảo hành và lịch hẹn.

## Chức năng chính

- Tài khoản cổng khách hàng gắn duy nhất với một hồ sơ CRM để cách ly dữ liệu
- Xem đơn từ POS, đa kênh và B2B cùng trạng thái giao hàng
- Gửi yêu cầu trả hàng trong thời hạn chính sách đổi trả
- Xem điểm, hạng thành viên, thông tin bảo hành và lịch hẹn dịch vụ
- Đặt lại từ đơn cũ và tạo lịch hẹn dịch vụ mới
- Ví quyền lợi gồm thẻ trả trước, voucher, gói liệu trình và tùy chọn thông báo

## API

**20 route**, base `/api/v1/orgs/:orgId/self-service` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `accounts` | 3 | `POST /api/v1/orgs/:orgId/self-service/accounts` |
| `bookings` | 2 | `POST /api/v1/orgs/:orgId/self-service/bookings` |
| `loyalty` | 1 | `GET /api/v1/orgs/:orgId/self-service/loyalty` |
| `notification-preferences` | 1 | `PUT /api/v1/orgs/:orgId/self-service/notification-preferences` |
| `orders` | 4 | `GET /api/v1/orgs/:orgId/self-service/orders` |
| `portal-summary` | 1 | `GET /api/v1/orgs/:orgId/self-service/portal-summary` |
| `reorders` | 2 | `GET /api/v1/orgs/:orgId/self-service/reorders` |
| `returns` | 2 | `POST /api/v1/orgs/:orgId/self-service/returns` |
| `wallet` | 3 | `GET /api/v1/orgs/:orgId/self-service/wallet` |
| `warranty` | 1 | `GET /api/v1/orgs/:orgId/self-service/warranty` |

<details><summary>Toàn bộ 20 route</summary>

- `POST /api/v1/orgs/:orgId/self-service/accounts`
- `GET /api/v1/orgs/:orgId/self-service/accounts`
- `POST /api/v1/orgs/:orgId/self-service/accounts/:accountId/deactivate`
- `PUT /api/v1/orgs/:orgId/self-service/notification-preferences`
- `GET /api/v1/orgs/:orgId/self-service/orders`
- `GET /api/v1/orgs/:orgId/self-service/orders/:source/:orderId`
- `GET /api/v1/orgs/:orgId/self-service/orders/:source/:orderId/tracking`
- `POST /api/v1/orgs/:orgId/self-service/returns`
- `GET /api/v1/orgs/:orgId/self-service/returns`
- `GET /api/v1/orgs/:orgId/self-service/loyalty`
- `GET /api/v1/orgs/:orgId/self-service/warranty`
- `POST /api/v1/orgs/:orgId/self-service/bookings`
- `GET /api/v1/orgs/:orgId/self-service/bookings`
- `GET /api/v1/orgs/:orgId/self-service/portal-summary`
- `POST /api/v1/orgs/:orgId/self-service/orders/:source/:orderId/reorder`
- `GET /api/v1/orgs/:orgId/self-service/reorders`
- `POST /api/v1/orgs/:orgId/self-service/reorders/:reorderId/confirm`
- `GET /api/v1/orgs/:orgId/self-service/wallet`
- `POST /api/v1/orgs/:orgId/self-service/wallet/balances`
- `POST /api/v1/orgs/:orgId/self-service/wallet/balances/:balanceId/use`

</details>

## Phụ thuộc

- Phụ thuộc: [customer-crm](customer-crm.md), [pos-sales](pos-sales.md), [omnichannel](omnichannel.md), [b2b-sales](b2b-sales.md), [logistics-fulfilment](logistics-fulfilment.md), [support-warranty](support-warranty.md), [services-booking](services-booking.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/customer-self-service/`
- Admin: menu `/modules/customer-self-service/orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/customer-self-service/`, `tests/frontend-api/modules/customer-self-service/`

[← Mục lục tài liệu](../index.md)
