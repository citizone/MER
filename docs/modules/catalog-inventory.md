# Catalog Inventory — Tồn kho

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `catalog-inventory` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Là nguồn sự thật duy nhất về tồn kho vật lý: sổ cái biến động tồn theo SKU và kho, chỉ ghi thêm không sửa. Mọi module dịch chuyển hàng (POS, mua hàng, kho nâng cao) đều đi qua đây để quy tắc tồn khả dụng chỉ tồn tại một nơi và mọi biến động đều truy vết được.

## Chức năng chính

- Quản lý kho; nhập kho, xuất kho, điều chỉnh có lý do bắt buộc và chuyển kho nội bộ
- Số dư tồn theo SKU/kho (tồn thực tế, đã giữ chỗ, khả dụng), giữ chỗ và giải phóng giữ chỗ, chặn xuất quá tồn khả dụng
- Sổ biến động tồn kho bất biến để truy vết, ngưỡng tồn thấp và cảnh báo hết hàng
- Tách tồn hàng mới/hàng đã qua sử dụng theo tình trạng SKU trong danh mục sản phẩm
- Quản lý lô hàng, ngưỡng và báo cáo hạn sử dụng, gợi ý xuất FEFO, quét cảnh báo hết hạn
- Mẫu nhãn, lệnh in nhãn, tra cứu mã vạch, tồn theo đơn vị quy đổi và gợi ý bổ sung hàng

## API

**37 route**, base `/api/v1/orgs/:orgId/inventory` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:customerId` | 1 | `PATCH /api/v1/orgs/:orgId/customers/:customerId/consent` |
| `adjustments` | 1 | `POST /api/v1/orgs/:orgId/inventory/adjustments` |
| `at-risk` | 1 | `GET /api/v1/orgs/:orgId/customers/at-risk` |
| `balances` | 3 | `GET /api/v1/orgs/:orgId/inventory/balances` |
| `barcodes` | 1 | `GET /api/v1/orgs/:orgId/inventory/barcodes/:code` |
| `expiry-report` | 1 | `GET /api/v1/orgs/:orgId/inventory/expiry-report` |
| `expiry-scan` | 1 | `POST /api/v1/orgs/:orgId/inventory/expiry-scan` |
| `expiry-thresholds` | 3 | `POST /api/v1/orgs/:orgId/inventory/expiry-thresholds` |
| `fefo-suggestion` | 1 | `GET /api/v1/orgs/:orgId/inventory/fefo-suggestion` |
| `issues` | 1 | `POST /api/v1/orgs/:orgId/inventory/issues` |
| `label-print-jobs` | 4 | `POST /api/v1/orgs/:orgId/inventory/label-print-jobs` |
| `label-templates` | 5 | `POST /api/v1/orgs/:orgId/inventory/label-templates` |
| `lots` | 2 | `POST /api/v1/orgs/:orgId/inventory/lots` |
| `movements` | 1 | `GET /api/v1/orgs/:orgId/inventory/movements` |
| `receipts` | 1 | `POST /api/v1/orgs/:orgId/inventory/receipts` |
| `replenishment-suggestions` | 1 | `GET /api/v1/orgs/:orgId/inventory/replenishment-suggestions` |
| `reservations` | 2 | `POST /api/v1/orgs/:orgId/inventory/reservations` |
| `thresholds` | 1 | `PUT /api/v1/orgs/:orgId/inventory/thresholds` |
| `transfers` | 1 | `POST /api/v1/orgs/:orgId/inventory/transfers` |
| `warehouses` | 5 | `POST /api/v1/orgs/:orgId/inventory/warehouses` |

<details><summary>Toàn bộ 37 route</summary>

- `POST /api/v1/orgs/:orgId/inventory/warehouses`
- `GET /api/v1/orgs/:orgId/inventory/warehouses`
- `GET /api/v1/orgs/:orgId/inventory/warehouses/:warehouseId`
- `PATCH /api/v1/orgs/:orgId/inventory/warehouses/:warehouseId`
- `DELETE /api/v1/orgs/:orgId/inventory/warehouses/:warehouseId`
- `GET /api/v1/orgs/:orgId/inventory/balances`
- `GET /api/v1/orgs/:orgId/inventory/movements`
- `POST /api/v1/orgs/:orgId/inventory/receipts`
- `POST /api/v1/orgs/:orgId/inventory/issues`
- `POST /api/v1/orgs/:orgId/inventory/adjustments`
- `POST /api/v1/orgs/:orgId/inventory/transfers`
- `POST /api/v1/orgs/:orgId/inventory/reservations`
- `POST /api/v1/orgs/:orgId/inventory/reservations/release`
- `PUT /api/v1/orgs/:orgId/inventory/thresholds`
- `GET /api/v1/orgs/:orgId/inventory/balances/by-condition`
- `POST /api/v1/orgs/:orgId/inventory/lots`
- `GET /api/v1/orgs/:orgId/inventory/lots`
- `POST /api/v1/orgs/:orgId/inventory/expiry-thresholds`
- `GET /api/v1/orgs/:orgId/inventory/expiry-thresholds`
- `DELETE /api/v1/orgs/:orgId/inventory/expiry-thresholds/:categoryId`
- `GET /api/v1/orgs/:orgId/inventory/expiry-report`
- `GET /api/v1/orgs/:orgId/inventory/fefo-suggestion`
- `POST /api/v1/orgs/:orgId/inventory/expiry-scan`
- `POST /api/v1/orgs/:orgId/inventory/label-templates`
- `GET /api/v1/orgs/:orgId/inventory/label-templates`
- `GET /api/v1/orgs/:orgId/inventory/label-templates/:templateId`
- `PATCH /api/v1/orgs/:orgId/inventory/label-templates/:templateId`
- `DELETE /api/v1/orgs/:orgId/inventory/label-templates/:templateId`
- `POST /api/v1/orgs/:orgId/inventory/label-print-jobs`
- `GET /api/v1/orgs/:orgId/inventory/label-print-jobs`
- `GET /api/v1/orgs/:orgId/inventory/label-print-jobs/:jobId`
- `POST /api/v1/orgs/:orgId/inventory/label-print-jobs/:jobId/mark-printed`
- `GET /api/v1/orgs/:orgId/inventory/barcodes/:code`
- `GET /api/v1/orgs/:orgId/inventory/balances/in-unit`
- `GET /api/v1/orgs/:orgId/inventory/replenishment-suggestions`
- `PATCH /api/v1/orgs/:orgId/customers/:customerId/consent`
- `GET /api/v1/orgs/:orgId/customers/at-risk`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md)
- Module khác phụ thuộc vào module này: [pos-sales](pos-sales.md), [purchasing](purchasing.md), [advanced-warehouse](advanced-warehouse.md), [logistics-fulfilment](logistics-fulfilment.md), [omnichannel](omnichannel.md), [b2b-sales](b2b-sales.md), [fnb-kitchen](fnb-kitchen.md), [manufacturing-quality](manufacturing-quality.md), [support-warranty](support-warranty.md), [trade-in](trade-in.md), [ai-copilot](ai-copilot.md), [reporting-alerts](reporting-alerts.md), [bi-budgeting](bi-budgeting.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/supply/modules/catalog-inventory/`
- Admin: menu `/modules/catalog-inventory/balances` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/catalog-inventory/`, `tests/frontend-api/modules/catalog-inventory/`

[← Mục lục tài liệu](../index.md)
