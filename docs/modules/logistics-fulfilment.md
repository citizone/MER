# Logistics & Fulfilment — Logistics & giao vận

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `logistics-fulfilment` | E — Sản phẩm, kho & chuỗi cung ứng | extended | growth, business, enterprise |

## Nhiệm vụ

Một mô hình vận đơn chung cho mọi hãng vận chuyển: vận đơn tham chiếu đơn bán (POS/đa kênh/thủ công), chọn hãng và dịch vụ qua báo giá cước xác định từ bảng giá, rồi theo hành trình trạng thái chuẩn hóa. Phí vận chuyển báo trước khi gửi và quyết toán sau; tiền COD đối soát theo từng hãng.

## Chức năng chính

- Quản lý hãng vận chuyển, dịch vụ của hãng, bảng giá cước và cam kết thời gian giao (delivery promise)
- Báo giá cước theo khu vực, khoảng cách, khối lượng và hàng cồng kềnh; so sánh hãng theo phí/tốc độ để khuyến nghị lựa chọn
- Tạo vận đơn, gửi hàng hàng loạt, hủy vận đơn và theo dõi hành trình; nhận webhook trạng thái từ hãng vận chuyển
- In nhãn theo lô và gửi hàng kèm in nhãn trong một thao tác
- Quy tắc định tuyến kho xuất hàng và đối soát COD theo hãng, xử lý chênh lệch đối soát
- Dự báo nguy cơ giao trễ và hàng đợi thông báo cho khách hàng

## API

**30 route**, base `/api/v1/orgs/:orgId/logistics` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `carrier-comparison` | 1 | `POST /api/v1/orgs/:orgId/logistics/carrier-comparison` |
| `carriers` | 6 | `POST /api/v1/orgs/:orgId/logistics/carriers` |
| `cod-reconciliations` | 3 | `POST /api/v1/orgs/:orgId/logistics/cod-reconciliations` |
| `customer-notices` | 2 | `GET /api/v1/orgs/:orgId/logistics/customer-notices` |
| `label-batches` | 2 | `POST /api/v1/orgs/:orgId/logistics/label-batches` |
| `late-risk` | 1 | `POST /api/v1/orgs/:orgId/logistics/late-risk` |
| `promises` | 1 | `POST /api/v1/orgs/:orgId/logistics/promises` |
| `rate-quotes` | 1 | `POST /api/v1/orgs/:orgId/logistics/rate-quotes` |
| `rate-tables` | 1 | `POST /api/v1/orgs/:orgId/logistics/rate-tables` |
| `routing-rules` | 4 | `POST /api/v1/orgs/:orgId/logistics/routing-rules` |
| `shipments` | 7 | `POST /api/v1/orgs/:orgId/logistics/shipments` |
| `tracking` | 1 | `POST /api/v1/orgs/:orgId/logistics/tracking/webhooks/:carrierCode` |

<details><summary>Toàn bộ 30 route</summary>

- `POST /api/v1/orgs/:orgId/logistics/carriers`
- `GET /api/v1/orgs/:orgId/logistics/carriers`
- `GET /api/v1/orgs/:orgId/logistics/carriers/:carrierId`
- `PATCH /api/v1/orgs/:orgId/logistics/carriers/:carrierId`
- `DELETE /api/v1/orgs/:orgId/logistics/carriers/:carrierId`
- `POST /api/v1/orgs/:orgId/logistics/carriers/:carrierId/services`
- `POST /api/v1/orgs/:orgId/logistics/rate-tables`
- `POST /api/v1/orgs/:orgId/logistics/promises`
- `POST /api/v1/orgs/:orgId/logistics/rate-quotes`
- `POST /api/v1/orgs/:orgId/logistics/shipments`
- `GET /api/v1/orgs/:orgId/logistics/shipments`
- `GET /api/v1/orgs/:orgId/logistics/shipments/:shipmentId`
- `POST /api/v1/orgs/:orgId/logistics/shipments/bulk-dispatch`
- `POST /api/v1/orgs/:orgId/logistics/shipments/:shipmentId/cancel`
- `GET /api/v1/orgs/:orgId/logistics/shipments/:shipmentId/tracking`
- `POST /api/v1/orgs/:orgId/logistics/tracking/webhooks/:carrierCode`
- `POST /api/v1/orgs/:orgId/logistics/label-batches`
- `GET /api/v1/orgs/:orgId/logistics/label-batches/:batchId`
- `POST /api/v1/orgs/:orgId/logistics/cod-reconciliations`
- `GET /api/v1/orgs/:orgId/logistics/cod-reconciliations`
- `POST /api/v1/orgs/:orgId/logistics/cod-reconciliations/:reconciliationId/resolve`
- `POST /api/v1/orgs/:orgId/logistics/routing-rules`
- `GET /api/v1/orgs/:orgId/logistics/routing-rules`
- `PATCH /api/v1/orgs/:orgId/logistics/routing-rules/:ruleId`
- `DELETE /api/v1/orgs/:orgId/logistics/routing-rules/:ruleId`
- `POST /api/v1/orgs/:orgId/logistics/carrier-comparison`
- `POST /api/v1/orgs/:orgId/logistics/shipments/dispatch-and-label`
- `POST /api/v1/orgs/:orgId/logistics/late-risk`
- `GET /api/v1/orgs/:orgId/logistics/customer-notices`
- `POST /api/v1/orgs/:orgId/logistics/customer-notices/:noticeId/provider-result`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md), [delivery-cod](delivery-cod.md), [omnichannel](omnichannel.md), [finance-receivables](finance-receivables.md)
- Module khác phụ thuộc vào module này: [customer-self-service](customer-self-service.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/supply/modules/logistics-fulfilment/`
- Admin: menu `/modules/logistics-fulfilment/shipments` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/logistics-fulfilment/`, `tests/frontend-api/modules/logistics-fulfilment/`

[← Mục lục tài liệu](../index.md)
