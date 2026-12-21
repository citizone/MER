# Executive Workspace — Không gian điều hành

[← Mục lục tài liệu](../index.md) · Nhóm A — Điều hành & chiến lược

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `executive-workspace` | A — Điều hành & chiến lược | extended | growth, business, enterprise |

## Nhiệm vụ

Lớp đọc và điều phối dành cho lãnh đạo, tổng hợp số liệu trực tiếp từ các module sở hữu dữ liệu thay vì tạo nguồn sự thật thứ hai. Mỗi vai trò có không gian làm việc riêng gồm widget, menu và hành động được cấu hình sẵn.

## Chức năng chính

- Tổng quan điều hành và dashboard CEO tổng hợp doanh thu, đơn hàng theo khoảng ngày
- Hộp thư phê duyệt liên module, quyết định được chuyển tới module tài liệu & phê duyệt
- Danh sách việc cần xử lý (action items) và hộp thư ưu tiên
- Bản tin điều hành (briefing) và bản tóm tắt (digest) tự động
- Cấu hình không gian làm việc theo vai trò: widget, menu, hành động hiển thị
- Hỏi đáp dữ liệu điều hành qua endpoint ask

## API

**13 route**, base `/api/v1/orgs/:orgId/executive` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `action-items` | 1 | `GET /api/v1/orgs/:orgId/executive/action-items` |
| `approvals` | 2 | `GET /api/v1/orgs/:orgId/executive/approvals` |
| `ask` | 1 | `POST /api/v1/orgs/:orgId/executive/ask` |
| `briefing` | 1 | `GET /api/v1/orgs/:orgId/executive/briefing` |
| `ceo-dashboard` | 1 | `GET /api/v1/orgs/:orgId/executive/ceo-dashboard` |
| `digest` | 1 | `GET /api/v1/orgs/:orgId/executive/digest` |
| `overview` | 1 | `GET /api/v1/orgs/:orgId/executive/overview` |
| `prioritized-inbox` | 1 | `GET /api/v1/orgs/:orgId/executive/prioritized-inbox` |
| `workspaces` | 4 | `POST /api/v1/orgs/:orgId/executive/workspaces` |

<details><summary>Toàn bộ 13 route</summary>

- `POST /api/v1/orgs/:orgId/executive/workspaces`
- `GET /api/v1/orgs/:orgId/executive/workspaces`
- `GET /api/v1/orgs/:orgId/executive/workspaces/:workspaceId`
- `PATCH /api/v1/orgs/:orgId/executive/workspaces/:workspaceId`
- `GET /api/v1/orgs/:orgId/executive/overview`
- `GET /api/v1/orgs/:orgId/executive/briefing`
- `GET /api/v1/orgs/:orgId/executive/approvals`
- `POST /api/v1/orgs/:orgId/executive/approvals/:workflowId/decide`
- `GET /api/v1/orgs/:orgId/executive/action-items`
- `GET /api/v1/orgs/:orgId/executive/digest`
- `POST /api/v1/orgs/:orgId/executive/ask`
- `GET /api/v1/orgs/:orgId/executive/prioritized-inbox`
- `GET /api/v1/orgs/:orgId/executive/ceo-dashboard`

</details>

## Phụ thuộc

- Phụ thuộc: [reporting-alerts](reporting-alerts.md), [bi-budgeting](bi-budgeting.md), [documents-approvals](documents-approvals.md), [strategy-okr](strategy-okr.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/executive-workspace/`
- Admin: menu `/modules/executive-workspace/overview` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/executive-workspace/`, `tests/frontend-api/modules/executive-workspace/`

[← Mục lục tài liệu](../index.md)
