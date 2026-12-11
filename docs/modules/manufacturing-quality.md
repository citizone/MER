# Manufacturing & Quality — Sản xuất & chất lượng

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `manufacturing-quality` | E — Sản phẩm, kho & chuỗi cung ứng | extended | growth, business, enterprise |

## Nhiệm vụ

Sản xuất nhẹ trên nền sổ tồn kho: định mức nguyên vật liệu (BOM), lệnh sản xuất xuất nguyên liệu khi bắt đầu và nhập thành phẩm khi hoàn thành, cùng cổng kiểm tra chất lượng giữ lô hàng không đạt khỏi kệ bán.

## Chức năng chính

- Định mức BOM cho từng thành phẩm với lượng nguyên liệu trên một đơn vị, mỗi sản phẩm một BOM đang hiệu lực
- Lệnh sản xuất theo vòng đời đã lên kế hoạch → đang sản xuất → hoàn thành/đã hủy, đánh số theo tenant
- Bắt đầu lệnh xuất nguyên liệu theo BOM qua sổ tồn kho theo nguyên tắc đủ mới xuất, thiếu thì lệnh giữ nguyên trạng thái
- Kiểm tra QC theo từng tiêu chí đạt/không đạt; không đạt đưa lệnh vào giữ chất lượng, xử lý bằng chấp nhận, làm lại hoặc hủy bỏ (scrap)
- Hoàn thành lệnh nhập thành phẩm theo số lượng thực tế và ghi nhận hao hụt
- Phân rã BOM (bom-explosion), lập kế hoạch sản xuất và truy vết lô thành phẩm/nguyên liệu

## API

**17 route**, base `/api/v1/orgs/:orgId/manufacturing` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `bom-explosion` | 1 | `POST /api/v1/orgs/:orgId/manufacturing/bom-explosion` |
| `boms` | 3 | `POST /api/v1/orgs/:orgId/manufacturing/boms` |
| `lot-traces` | 3 | `POST /api/v1/orgs/:orgId/manufacturing/lot-traces` |
| `orders` | 9 | `POST /api/v1/orgs/:orgId/manufacturing/orders` |
| `production-plan` | 1 | `POST /api/v1/orgs/:orgId/manufacturing/production-plan` |

<details><summary>Toàn bộ 17 route</summary>

- `POST /api/v1/orgs/:orgId/manufacturing/boms`
- `GET /api/v1/orgs/:orgId/manufacturing/boms`
- `GET /api/v1/orgs/:orgId/manufacturing/boms/:bomId`
- `POST /api/v1/orgs/:orgId/manufacturing/orders`
- `GET /api/v1/orgs/:orgId/manufacturing/orders`
- `GET /api/v1/orgs/:orgId/manufacturing/orders/:orderId`
- `POST /api/v1/orgs/:orgId/manufacturing/orders/:orderId/start`
- `POST /api/v1/orgs/:orgId/manufacturing/orders/:orderId/qc`
- `GET /api/v1/orgs/:orgId/manufacturing/orders/:orderId/qc`
- `POST /api/v1/orgs/:orgId/manufacturing/orders/:orderId/resolve-hold`
- `POST /api/v1/orgs/:orgId/manufacturing/orders/:orderId/complete`
- `POST /api/v1/orgs/:orgId/manufacturing/orders/:orderId/cancel`
- `POST /api/v1/orgs/:orgId/manufacturing/bom-explosion`
- `POST /api/v1/orgs/:orgId/manufacturing/production-plan`
- `POST /api/v1/orgs/:orgId/manufacturing/lot-traces`
- `GET /api/v1/orgs/:orgId/manufacturing/lot-traces/finished/:finishedLot`
- `GET /api/v1/orgs/:orgId/manufacturing/lot-traces/material/:materialLot`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/industry/modules/manufacturing-quality/`
- Admin: menu `/modules/manufacturing-quality/orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/manufacturing-quality/`, `tests/frontend-api/modules/manufacturing-quality/`

[← Mục lục tài liệu](../index.md)
