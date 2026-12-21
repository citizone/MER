# Projects & Tasks — Dự án & Công việc

[← Mục lục tài liệu](../index.md) · Nhóm F — Vận hành & quản trị nội bộ

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `projects-tasks` | F — Vận hành & quản trị nội bộ | core | starter, growth, business, enterprise |

## Nhiệm vụ

Triển khai công việc theo dự án: dự án có ngân sách và cột mốc, công việc giao cho nhân viên với trạng thái, hạn và độ ưu tiên. Nhật ký thời gian biến giờ làm thành chi phí dự án đối chiếu với ngân sách.

## Chức năng chính

- Dự án với mã duy nhất, ngân sách, trạng thái và cột mốc
- Công việc theo trạng thái, người phụ trách, hạn, ưu tiên; tự động phân công
- Mẫu dự án và khởi tạo dự án từ mẫu
- Bấm giờ và nhật ký thời gian theo công việc, tính chi phí theo đơn giá giờ
- Báo cáo tiến độ: phần trăm việc xong, giờ đã dùng, chi phí so ngân sách
- Dự báo và phân tích lợi nhuận dự án

## API

**25 route**, base `/api/v1/orgs/:orgId/projects` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:projectId` | 11 | `GET /api/v1/orgs/:orgId/projects/:projectId` |
| `(gốc)` | 2 | `POST /api/v1/orgs/:orgId/projects` |
| `tasks` | 6 | `GET /api/v1/orgs/:orgId/projects/tasks` |
| `templates` | 4 | `POST /api/v1/orgs/:orgId/projects/templates` |
| `timers` | 2 | `POST /api/v1/orgs/:orgId/projects/timers/:timerId/stop` |

<details><summary>Toàn bộ 25 route</summary>

- `POST /api/v1/orgs/:orgId/projects`
- `GET /api/v1/orgs/:orgId/projects`
- `GET /api/v1/orgs/:orgId/projects/tasks`
- `GET /api/v1/orgs/:orgId/projects/tasks/:taskId`
- `POST /api/v1/orgs/:orgId/projects/tasks/:taskId/status`
- `POST /api/v1/orgs/:orgId/projects/tasks/:taskId/time-logs`
- `GET /api/v1/orgs/:orgId/projects/tasks/:taskId/time-logs`
- `GET /api/v1/orgs/:orgId/projects/:projectId`
- `PATCH /api/v1/orgs/:orgId/projects/:projectId`
- `POST /api/v1/orgs/:orgId/projects/:projectId/complete`
- `GET /api/v1/orgs/:orgId/projects/:projectId/report`
- `POST /api/v1/orgs/:orgId/projects/:projectId/milestones`
- `GET /api/v1/orgs/:orgId/projects/:projectId/milestones`
- `POST /api/v1/orgs/:orgId/projects/:projectId/milestones/:milestoneId/complete`
- `POST /api/v1/orgs/:orgId/projects/:projectId/tasks`
- `POST /api/v1/orgs/:orgId/projects/templates`
- `GET /api/v1/orgs/:orgId/projects/templates`
- `GET /api/v1/orgs/:orgId/projects/templates/:templateId`
- `POST /api/v1/orgs/:orgId/projects/templates/:templateId/instantiate`
- `POST /api/v1/orgs/:orgId/projects/tasks/:taskId/timer/start`
- `POST /api/v1/orgs/:orgId/projects/timers/:timerId/stop`
- `GET /api/v1/orgs/:orgId/projects/timers/active`
- `POST /api/v1/orgs/:orgId/projects/:projectId/auto-assign`
- `GET /api/v1/orgs/:orgId/projects/:projectId/forecast`
- `GET /api/v1/orgs/:orgId/projects/:projectId/profitability`

</details>

## Phụ thuộc

- Phụ thuộc: [hrm-payroll](hrm-payroll.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/projects-tasks/`
- Admin: menu `/modules/projects-tasks/projects` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/projects-tasks/`, `tests/frontend-api/modules/projects-tasks/`

[← Mục lục tài liệu](../index.md)
