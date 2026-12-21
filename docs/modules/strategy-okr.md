# Strategy & OKR — Chiến lược & OKR

[← Mục lục tài liệu](../index.md) · Nhóm A — Điều hành & chiến lược

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `strategy-okr` | A — Điều hành & chiến lược | extended | growth, business, enterprise |

## Nhiệm vụ

Quản trị mục tiêu chiến lược theo chu kỳ: mục tiêu, kết quả then chốt (KR) và sáng kiến liên kết, với tiến độ tính từ giá trị gốc, mục tiêu và giá trị hiện tại. Module cũng lưu nhật ký quyết định điều hành để rà soát kết quả sau này.

## Chức năng chính

- Tạo, sửa, xoá mục tiêu theo chu kỳ kế hoạch, kèm phân bổ xuống cấp dưới
- Quản lý KR với mục tiêu có phiên bản, check-in kèm bằng chứng và lịch sử check-in
- Gắn sáng kiến vào mục tiêu, tham chiếu dự án/công việc/chiến dịch theo mã
- Bảng điểm chu kỳ (scorecard) tổng hợp tiến độ KR theo trọng số
- Đồng bộ KPI và mô phỏng kịch bản dự báo
- Nhật ký quyết định: ghi quyết định, rà soát kết quả và bảng kiểm chứng

## API

**19 route**, base `/api/v1/orgs/:orgId/okr` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `cycles` | 1 | `GET /api/v1/orgs/:orgId/okr/cycles/:cycleId/scorecard` |
| `decisions` | 4 | `POST /api/v1/orgs/:orgId/okr/decisions` |
| `key-results` | 3 | `PATCH /api/v1/orgs/:orgId/okr/key-results/:keyResultId` |
| `kpi-sync` | 1 | `POST /api/v1/orgs/:orgId/okr/kpi-sync` |
| `objectives` | 9 | `POST /api/v1/orgs/:orgId/okr/objectives` |
| `scenarios` | 1 | `POST /api/v1/orgs/:orgId/okr/scenarios/simulate` |

<details><summary>Toàn bộ 19 route</summary>

- `POST /api/v1/orgs/:orgId/okr/objectives`
- `GET /api/v1/orgs/:orgId/okr/objectives`
- `GET /api/v1/orgs/:orgId/okr/objectives/:objectiveId`
- `PATCH /api/v1/orgs/:orgId/okr/objectives/:objectiveId`
- `DELETE /api/v1/orgs/:orgId/okr/objectives/:objectiveId`
- `POST /api/v1/orgs/:orgId/okr/objectives/:objectiveId/key-results`
- `GET /api/v1/orgs/:orgId/okr/objectives/:objectiveId/key-results`
- `PATCH /api/v1/orgs/:orgId/okr/key-results/:keyResultId`
- `POST /api/v1/orgs/:orgId/okr/key-results/:keyResultId/check-ins`
- `GET /api/v1/orgs/:orgId/okr/key-results/:keyResultId/check-ins`
- `GET /api/v1/orgs/:orgId/okr/cycles/:cycleId/scorecard`
- `POST /api/v1/orgs/:orgId/okr/objectives/:objectiveId/initiatives`
- `GET /api/v1/orgs/:orgId/okr/objectives/:objectiveId/initiatives`
- `POST /api/v1/orgs/:orgId/okr/decisions`
- `GET /api/v1/orgs/:orgId/okr/decisions`
- `POST /api/v1/orgs/:orgId/okr/decisions/:decisionId/review`
- `POST /api/v1/orgs/:orgId/okr/kpi-sync`
- `POST /api/v1/orgs/:orgId/okr/scenarios/simulate`
- `GET /api/v1/orgs/:orgId/okr/decisions/verification-board`

</details>

## Phụ thuộc

- Phụ thuộc: [bi-budgeting](bi-budgeting.md)
- Module khác phụ thuộc vào module này: [executive-workspace](executive-workspace.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/strategy-okr/`
- Admin: menu `/modules/strategy-okr/objectives` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/strategy-okr/`, `tests/frontend-api/modules/strategy-okr/`

[← Mục lục tài liệu](../index.md)
