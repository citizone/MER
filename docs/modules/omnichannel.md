# Omnichannel — Omnichannel — Đa kênh

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `omnichannel` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Kết nối website, sàn thương mại điện tử và kênh bán xã hội với cùng tồn kho, doanh thu và hồ sơ khách hàng của cửa hàng.

## Chức năng chính

- Đăng ký kênh bán, kho bán hàng và mức tồn dự phòng riêng từng kênh
- Tính tồn khả dụng theo thời gian thực để tránh bán trùng một sản phẩm
- Nhập đơn từ kênh ngoài, chống xử lý trùng và ghi doanh thu, lịch sử mua
- Đặt trước, giữ hàng và nhận tại cửa hàng bằng mã nhận hàng
- Quản lý giá từng kênh, đồng bộ giá và theo dõi chênh lệch giá
- Nhập bảng phí kênh bán và báo cáo đối soát phí

## API

**22 route**, base `/api/v1/orgs/:orgId/omnichannel` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `channels` | 7 | `POST /api/v1/orgs/:orgId/omnichannel/channels` |
| `orders` | 3 | `POST /api/v1/orgs/:orgId/omnichannel/orders/import` |
| `pre-orders` | 7 | `POST /api/v1/orgs/:orgId/omnichannel/pre-orders` |
| `price-sync` | 5 | `GET /api/v1/orgs/:orgId/omnichannel/price-sync/policy` |

<details><summary>Toàn bộ 22 route</summary>

- `POST /api/v1/orgs/:orgId/omnichannel/channels`
- `GET /api/v1/orgs/:orgId/omnichannel/channels`
- `GET /api/v1/orgs/:orgId/omnichannel/channels/:channelId`
- `PATCH /api/v1/orgs/:orgId/omnichannel/channels/:channelId`
- `GET /api/v1/orgs/:orgId/omnichannel/channels/:channelId/availability`
- `POST /api/v1/orgs/:orgId/omnichannel/orders/import`
- `GET /api/v1/orgs/:orgId/omnichannel/orders`
- `GET /api/v1/orgs/:orgId/omnichannel/orders/:orderId`
- `POST /api/v1/orgs/:orgId/omnichannel/pre-orders`
- `GET /api/v1/orgs/:orgId/omnichannel/pre-orders`
- `POST /api/v1/orgs/:orgId/omnichannel/pre-orders/expire-overdue`
- `GET /api/v1/orgs/:orgId/omnichannel/pre-orders/:preOrderId`
- `POST /api/v1/orgs/:orgId/omnichannel/pre-orders/:preOrderId/reserve`
- `POST /api/v1/orgs/:orgId/omnichannel/pre-orders/:preOrderId/cancel`
- `POST /api/v1/orgs/:orgId/omnichannel/pre-orders/:preOrderId/pickup`
- `POST /api/v1/orgs/:orgId/omnichannel/channels/:channelId/prices`
- `GET /api/v1/orgs/:orgId/omnichannel/channels/:channelId/prices`
- `GET /api/v1/orgs/:orgId/omnichannel/price-sync/policy`
- `POST /api/v1/orgs/:orgId/omnichannel/price-sync/policy`
- `POST /api/v1/orgs/:orgId/omnichannel/price-sync/run`
- `GET /api/v1/orgs/:orgId/omnichannel/price-sync/drift`
- `GET /api/v1/orgs/:orgId/omnichannel/price-sync/change-log`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md), [product-seo](product-seo.md)
- Module khác phụ thuộc vào module này: [logistics-fulfilment](logistics-fulfilment.md), [delivery-cod](delivery-cod.md), [social-live-commerce](social-live-commerce.md), [customer-self-service](customer-self-service.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/omnichannel/`
- Admin: menu `/modules/omnichannel/orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/omnichannel/`, `tests/frontend-api/modules/omnichannel/`

[← Mục lục tài liệu](../index.md)
