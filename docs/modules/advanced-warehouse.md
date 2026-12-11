# Advanced Warehouse — Kho vận nâng cao (WMS)

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `advanced-warehouse` | E — Sản phẩm, kho & chuỗi cung ứng | extended | growth, business, enterprise |

## Nhiệm vụ

Vận hành kho vật lý: hàng nằm ở đâu (khu vực → ô chứa), việc sàn kho còn nợ (cất hàng, lấy hàng) và tồn sổ sách có khớp thực tế không (kiểm kê). Module không giữ số lượng tồn riêng mà đọc trực tiếp sổ tồn kho và xử lý chênh lệch qua sổ đó.

## Chức năng chính

- Bố trí kho theo khu vực (zone), ô chứa (bin) và gán SKU vào ô chứa
- Gợi ý cất hàng sinh từ sự kiện nhập kho của sổ tồn kho
- Nhiệm vụ lấy hàng cho đơn POS/đa kênh, chỉ tạo khi tồn khả dụng đủ; xác nhận/hủy nhiệm vụ lấy hàng
- Đợt lấy hàng theo sóng (pick wave) kèm quét xác nhận và khuyến mãi FEFO
- Phiên kiểm kê: chụp tồn kỳ vọng từ sổ kho, ghi số đếm thực tế, đóng phiên và xử lý chênh lệch thành điều chỉnh tồn có lý do
- Kiểm kê theo vị trí (cycle count by location)

## API

**27 route**, base `/api/v1/orgs/:orgId/warehouse` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `assignments` | 2 | `PUT /api/v1/orgs/:orgId/warehouse/assignments` |
| `bins` | 5 | `POST /api/v1/orgs/:orgId/warehouse/bins` |
| `count-sessions` | 5 | `POST /api/v1/orgs/:orgId/warehouse/count-sessions` |
| `cycle-counts` | 1 | `POST /api/v1/orgs/:orgId/warehouse/cycle-counts/by-location` |
| `fefo-promotions` | 1 | `GET /api/v1/orgs/:orgId/warehouse/fefo-promotions` |
| `pick-tasks` | 5 | `POST /api/v1/orgs/:orgId/warehouse/pick-tasks` |
| `pick-waves` | 2 | `POST /api/v1/orgs/:orgId/warehouse/pick-waves` |
| `putaway-suggestions` | 1 | `GET /api/v1/orgs/:orgId/warehouse/putaway-suggestions` |
| `zones` | 5 | `POST /api/v1/orgs/:orgId/warehouse/zones` |

<details><summary>Toàn bộ 27 route</summary>

- `POST /api/v1/orgs/:orgId/warehouse/zones`
- `GET /api/v1/orgs/:orgId/warehouse/zones`
- `GET /api/v1/orgs/:orgId/warehouse/zones/:zoneId`
- `POST /api/v1/orgs/:orgId/warehouse/bins`
- `GET /api/v1/orgs/:orgId/warehouse/bins`
- `GET /api/v1/orgs/:orgId/warehouse/bins/:binId`
- `PUT /api/v1/orgs/:orgId/warehouse/assignments`
- `GET /api/v1/orgs/:orgId/warehouse/assignments`
- `GET /api/v1/orgs/:orgId/warehouse/putaway-suggestions`
- `POST /api/v1/orgs/:orgId/warehouse/pick-tasks`
- `GET /api/v1/orgs/:orgId/warehouse/pick-tasks`
- `GET /api/v1/orgs/:orgId/warehouse/pick-tasks/:taskId`
- `POST /api/v1/orgs/:orgId/warehouse/pick-tasks/:taskId/confirm`
- `POST /api/v1/orgs/:orgId/warehouse/pick-tasks/:taskId/cancel`
- `POST /api/v1/orgs/:orgId/warehouse/count-sessions`
- `GET /api/v1/orgs/:orgId/warehouse/count-sessions`
- `GET /api/v1/orgs/:orgId/warehouse/count-sessions/:sessionId`
- `POST /api/v1/orgs/:orgId/warehouse/count-sessions/:sessionId/counts`
- `POST /api/v1/orgs/:orgId/warehouse/count-sessions/:sessionId/close`
- `POST /api/v1/orgs/:orgId/warehouse/pick-waves`
- `POST /api/v1/orgs/:orgId/warehouse/pick-waves/:waveId/scan`
- `GET /api/v1/orgs/:orgId/warehouse/fefo-promotions`
- `POST /api/v1/orgs/:orgId/warehouse/cycle-counts/by-location`
- `PATCH /api/v1/orgs/:orgId/warehouse/zones/:zoneId`
- `DELETE /api/v1/orgs/:orgId/warehouse/zones/:zoneId`
- `PATCH /api/v1/orgs/:orgId/warehouse/bins/:binId`
- `DELETE /api/v1/orgs/:orgId/warehouse/bins/:binId`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/supply/modules/advanced-warehouse/`
- Admin: menu `/modules/advanced-warehouse/pick-tasks` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/advanced-warehouse/`, `tests/frontend-api/modules/advanced-warehouse/`

[← Mục lục tài liệu](../index.md)
