# BI & Budgeting — BI & Ngân sách

[← Mục lục tài liệu](../index.md) · Nhóm F — Vận hành & quản trị nội bộ

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `bi-budgeting` | F — Vận hành & quản trị nội bộ | extended | growth, business, enterprise |

## Nhiệm vụ

Lớp kế hoạch và chỉ số: ngân sách có phiên bản, từ điển KPI và kịch bản dự báo, trong khi số thực tế luôn đọc trực tiếp từ sổ kế toán và đơn bán hàng. Mỗi giá trị KPI kèm khối chất lượng dữ liệu ngay cạnh con số.

## Chức năng chính

- Ngân sách theo kỳ với dòng ngân sách và phiên bản khi sửa
- Chênh lệch ngân sách so thực tế, gồm chênh lệch theo đơn vị tổ chức
- Từ điển KPI: định nghĩa, giá trị hiện tại và độ tin cậy của KPI
- Kịch bản dự báo với phép chiếu xác định từ ngân sách thật
- Dự báo ba kịch bản doanh thu/dòng tiền
- Widget dashboard theo vai trò cho bề mặt báo cáo

## API

**25 route**, base `/api/v1/orgs/:orgId/bi` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `budgets` | 8 | `POST /api/v1/orgs/:orgId/bi/budgets` |
| `forecasts` | 1 | `POST /api/v1/orgs/:orgId/bi/forecasts/three-scenarios` |
| `kpis` | 6 | `POST /api/v1/orgs/:orgId/bi/kpis` |
| `scenarios` | 6 | `POST /api/v1/orgs/:orgId/bi/scenarios` |
| `widgets` | 4 | `POST /api/v1/orgs/:orgId/bi/widgets` |

<details><summary>Toàn bộ 25 route</summary>

- `POST /api/v1/orgs/:orgId/bi/budgets`
- `GET /api/v1/orgs/:orgId/bi/budgets`
- `GET /api/v1/orgs/:orgId/bi/budgets/:budgetId`
- `PATCH /api/v1/orgs/:orgId/bi/budgets/:budgetId`
- `DELETE /api/v1/orgs/:orgId/bi/budgets/:budgetId`
- `POST /api/v1/orgs/:orgId/bi/budgets/:budgetId/lines`
- `GET /api/v1/orgs/:orgId/bi/budgets/:budgetId/variance`
- `POST /api/v1/orgs/:orgId/bi/scenarios`
- `GET /api/v1/orgs/:orgId/bi/scenarios`
- `GET /api/v1/orgs/:orgId/bi/scenarios/:scenarioId`
- `PATCH /api/v1/orgs/:orgId/bi/scenarios/:scenarioId`
- `DELETE /api/v1/orgs/:orgId/bi/scenarios/:scenarioId`
- `POST /api/v1/orgs/:orgId/bi/scenarios/:scenarioId/project`
- `POST /api/v1/orgs/:orgId/bi/kpis`
- `GET /api/v1/orgs/:orgId/bi/kpis`
- `GET /api/v1/orgs/:orgId/bi/kpis/:key/value`
- `PATCH /api/v1/orgs/:orgId/bi/kpis/:key`
- `DELETE /api/v1/orgs/:orgId/bi/kpis/:key`
- `POST /api/v1/orgs/:orgId/bi/widgets`
- `GET /api/v1/orgs/:orgId/bi/widgets`
- `PATCH /api/v1/orgs/:orgId/bi/widgets/:widgetId`
- `DELETE /api/v1/orgs/:orgId/bi/widgets/:widgetId`
- `POST /api/v1/orgs/:orgId/bi/forecasts/three-scenarios`
- `GET /api/v1/orgs/:orgId/bi/budgets/:budgetId/org-unit-variance`
- `GET /api/v1/orgs/:orgId/bi/kpis/:key/confidence`

</details>

## Phụ thuộc

- Phụ thuộc: [accounting](accounting.md), [pos-sales](pos-sales.md), [catalog-inventory](catalog-inventory.md)
- Module khác phụ thuộc vào module này: [strategy-okr](strategy-okr.md), [executive-workspace](executive-workspace.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/bi-budgeting/`
- Admin: menu `/modules/bi-budgeting/budgets` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/bi-budgeting/`, `tests/frontend-api/modules/bi-budgeting/`

[← Mục lục tài liệu](../index.md)
