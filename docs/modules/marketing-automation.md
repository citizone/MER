# Marketing Automation — Marketing tự động

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `marketing-automation` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Cung cấp bộ máy khuyến mãi dùng chung cho POS và đa kênh, tính giảm giá, quà tặng và số tiền phải trả cho từng giỏ hàng.

## Chức năng chính

- Chiến dịch với quy tắc giảm phần trăm, số tiền cố định, quà tặng, combo và theo phương thức thanh toán
- Giới hạn mức giảm, giá trị giỏ tối thiểu, phân khúc khách và khả năng cộng dồn khuyến mãi
- Voucher có mã riêng, giới hạn tổng lượt và lượt dùng mỗi khách
- Flash sale theo suất, giữ suất khi thanh toán và xác nhận hoặc giải phóng suất
- Đánh giá giỏ hàng để trả về các dòng giảm giá, quà tặng và tiền phải trả
- Hành trình chăm sóc, gửi tin, ưu đãi cá nhân và nhắc giỏ hàng

## API

**34 route**, base `/api/v1/orgs/:orgId/marketing` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `campaigns` | 9 | `POST /api/v1/orgs/:orgId/marketing/campaigns` |
| `carts` | 3 | `POST /api/v1/orgs/:orgId/marketing/carts/activity` |
| `evaluate` | 1 | `POST /api/v1/orgs/:orgId/marketing/evaluate` |
| `flash-sales` | 6 | `POST /api/v1/orgs/:orgId/marketing/flash-sales` |
| `journeys` | 4 | `POST /api/v1/orgs/:orgId/marketing/journeys` |
| `messages` | 2 | `POST /api/v1/orgs/:orgId/marketing/messages/dispatch` |
| `personal-offers` | 3 | `POST /api/v1/orgs/:orgId/marketing/personal-offers` |
| `redemptions` | 1 | `GET /api/v1/orgs/:orgId/marketing/redemptions` |
| `vouchers` | 5 | `POST /api/v1/orgs/:orgId/marketing/vouchers` |

<details><summary>Toàn bộ 34 route</summary>

- `POST /api/v1/orgs/:orgId/marketing/campaigns`
- `GET /api/v1/orgs/:orgId/marketing/campaigns`
- `GET /api/v1/orgs/:orgId/marketing/campaigns/:campaignId`
- `PATCH /api/v1/orgs/:orgId/marketing/campaigns/:campaignId`
- `POST /api/v1/orgs/:orgId/marketing/campaigns/:campaignId/activate`
- `POST /api/v1/orgs/:orgId/marketing/campaigns/:campaignId/pause`
- `POST /api/v1/orgs/:orgId/marketing/campaigns/:campaignId/end`
- `POST /api/v1/orgs/:orgId/marketing/vouchers`
- `GET /api/v1/orgs/:orgId/marketing/vouchers`
- `GET /api/v1/orgs/:orgId/marketing/vouchers/:voucherId`
- `POST /api/v1/orgs/:orgId/marketing/vouchers/:voucherId/disable`
- `POST /api/v1/orgs/:orgId/marketing/vouchers/redeem`
- `GET /api/v1/orgs/:orgId/marketing/redemptions`
- `POST /api/v1/orgs/:orgId/marketing/evaluate`
- `POST /api/v1/orgs/:orgId/marketing/flash-sales`
- `GET /api/v1/orgs/:orgId/marketing/flash-sales`
- `GET /api/v1/orgs/:orgId/marketing/flash-sales/:itemId`
- `POST /api/v1/orgs/:orgId/marketing/flash-sales/:itemId/reserve`
- `POST /api/v1/orgs/:orgId/marketing/flash-sales/reservations/:reservationId/confirm`
- `POST /api/v1/orgs/:orgId/marketing/flash-sales/reservations/:reservationId/release`
- `POST /api/v1/orgs/:orgId/marketing/campaigns/record-usage`
- `GET /api/v1/orgs/:orgId/marketing/campaigns/:campaignId/budget-log`
- `POST /api/v1/orgs/:orgId/marketing/carts/activity`
- `GET /api/v1/orgs/:orgId/marketing/carts`
- `POST /api/v1/orgs/:orgId/marketing/carts/run-reminders`
- `POST /api/v1/orgs/:orgId/marketing/journeys`
- `GET /api/v1/orgs/:orgId/marketing/journeys`
- `POST /api/v1/orgs/:orgId/marketing/journeys/trigger`
- `POST /api/v1/orgs/:orgId/marketing/journeys/run-due`
- `POST /api/v1/orgs/:orgId/marketing/messages/dispatch`
- `GET /api/v1/orgs/:orgId/marketing/messages`
- `POST /api/v1/orgs/:orgId/marketing/personal-offers`
- `GET /api/v1/orgs/:orgId/marketing/personal-offers`
- `POST /api/v1/orgs/:orgId/marketing/personal-offers/:offerId/revenue`

</details>

## Phụ thuộc

- Phụ thuộc: [customer-crm](customer-crm.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/marketing-automation/`
- Admin: menu `/modules/marketing-automation/campaigns` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/marketing-automation/`, `tests/frontend-api/modules/marketing-automation/`

[← Mục lục tài liệu](../index.md)
