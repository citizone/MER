# Reporting & Alerts — Báo cáo & Cảnh báo

[← Mục lục tài liệu](../index.md) · Nhóm F — Vận hành & quản trị nội bộ

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `reporting-alerts` | F — Vận hành & quản trị nội bộ | extended | growth, business, enterprise |

## Nhiệm vụ

Định nghĩa và chạy báo cáo trên số liệu tính trực tiếp từ module sở hữu dữ liệu, kèm lịch gửi tự động. Quy tắc cảnh báo theo dõi chỉ số và mở cảnh báo có vòng đời xử lý rõ ràng.

## Chức năng chính

- Định nghĩa báo cáo, chạy báo cáo và xem lịch sử lần chạy
- Chỉ số vận hành và chuỗi thời gian doanh thu/bán hàng
- Lịch báo cáo tự động: tạo lịch, chạy khi đến hạn, sửa và xoá lịch
- Quy tắc cảnh báo và cảnh báo phát sinh: xác nhận, leo thang, giao việc, xử lý xong
- Gợi ý mua hàng kèm phản hồi và đo chất lượng gợi ý
- Bản tóm tắt tự động, việc từ cảnh báo và phân tích nguyên nhân gốc doanh thu

## API

**33 route**, base `/api/v1/orgs/:orgId/reporting` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `alert-rules` | 4 | `POST /api/v1/orgs/:orgId/reporting/alert-rules` |
| `alert-tasks` | 2 | `GET /api/v1/orgs/:orgId/reporting/alert-tasks` |
| `alerts` | 6 | `POST /api/v1/orgs/:orgId/reporting/alerts/evaluate` |
| `definitions` | 5 | `POST /api/v1/orgs/:orgId/reporting/definitions` |
| `digests` | 2 | `POST /api/v1/orgs/:orgId/reporting/digests/run` |
| `metrics` | 2 | `GET /api/v1/orgs/:orgId/reporting/metrics` |
| `purchase-suggestions` | 2 | `GET /api/v1/orgs/:orgId/reporting/purchase-suggestions` |
| `reports` | 1 | `POST /api/v1/orgs/:orgId/reporting/reports/:definitionId/run` |
| `revenue` | 1 | `GET /api/v1/orgs/:orgId/reporting/revenue/root-cause` |
| `runs` | 2 | `GET /api/v1/orgs/:orgId/reporting/runs` |
| `schedules` | 5 | `POST /api/v1/orgs/:orgId/reporting/schedules` |
| `suggestion-quality` | 1 | `GET /api/v1/orgs/:orgId/reporting/suggestion-quality` |

<details><summary>Toàn bộ 33 route</summary>

- `POST /api/v1/orgs/:orgId/reporting/definitions`
- `GET /api/v1/orgs/:orgId/reporting/definitions`
- `GET /api/v1/orgs/:orgId/reporting/definitions/:definitionId`
- `PATCH /api/v1/orgs/:orgId/reporting/definitions/:definitionId`
- `DELETE /api/v1/orgs/:orgId/reporting/definitions/:definitionId`
- `POST /api/v1/orgs/:orgId/reporting/reports/:definitionId/run`
- `GET /api/v1/orgs/:orgId/reporting/runs`
- `GET /api/v1/orgs/:orgId/reporting/runs/:runId`
- `GET /api/v1/orgs/:orgId/reporting/metrics`
- `GET /api/v1/orgs/:orgId/reporting/metrics/time-series`
- `POST /api/v1/orgs/:orgId/reporting/schedules`
- `GET /api/v1/orgs/:orgId/reporting/schedules`
- `POST /api/v1/orgs/:orgId/reporting/schedules/run-due`
- `PATCH /api/v1/orgs/:orgId/reporting/schedules/:scheduleId`
- `DELETE /api/v1/orgs/:orgId/reporting/schedules/:scheduleId`
- `POST /api/v1/orgs/:orgId/reporting/alert-rules`
- `GET /api/v1/orgs/:orgId/reporting/alert-rules`
- `PATCH /api/v1/orgs/:orgId/reporting/alert-rules/:ruleId`
- `DELETE /api/v1/orgs/:orgId/reporting/alert-rules/:ruleId`
- `POST /api/v1/orgs/:orgId/reporting/alerts/evaluate`
- `GET /api/v1/orgs/:orgId/reporting/alerts/instances`
- `POST /api/v1/orgs/:orgId/reporting/alerts/instances/:instanceId/acknowledge`
- `POST /api/v1/orgs/:orgId/reporting/alerts/instances/:instanceId/escalate`
- `POST /api/v1/orgs/:orgId/reporting/alerts/instances/:instanceId/resolve`
- `GET /api/v1/orgs/:orgId/reporting/purchase-suggestions`
- `POST /api/v1/orgs/:orgId/reporting/purchase-suggestions/:suggestionId/feedback`
- `GET /api/v1/orgs/:orgId/reporting/suggestion-quality`
- `POST /api/v1/orgs/:orgId/reporting/digests/run`
- `GET /api/v1/orgs/:orgId/reporting/digests`
- `POST /api/v1/orgs/:orgId/reporting/alerts/instances/:instanceId/assign`
- `GET /api/v1/orgs/:orgId/reporting/alert-tasks`
- `POST /api/v1/orgs/:orgId/reporting/alert-tasks/:taskId/complete`
- `GET /api/v1/orgs/:orgId/reporting/revenue/root-cause`

</details>

## Phụ thuộc

- Phụ thuộc: [pos-sales](pos-sales.md), [catalog-inventory](catalog-inventory.md), [purchasing](purchasing.md), [accounting](accounting.md)
- Module khác phụ thuộc vào module này: [executive-workspace](executive-workspace.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/reporting-alerts/`
- Admin: menu `/modules/reporting-alerts/reports` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/reporting-alerts/`, `tests/frontend-api/modules/reporting-alerts/`

[← Mục lục tài liệu](../index.md)
