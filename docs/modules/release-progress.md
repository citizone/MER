# Release Progress — Tiến độ phát hành

[← Mục lục tài liệu](../index.md) · Nhóm A — Điều hành & chiến lược

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `release-progress` | A — Điều hành & chiến lược | extended | growth, business, enterprise |

## Nhiệm vụ

Theo dõi mỗi đợt phát hành như một đơn vị bàn giao có phiên bản, quyết định bởi các cổng chất lượng (quality gate) có ký xác nhận kèm bằng chứng. Tiến độ là tổng hợp xác định từ trạng thái các cổng.

## Chức năng chính

- Tạo và cập nhật đợt phát hành theo nhãn phiên bản
- Checklist cổng chất lượng từ mẫu chuẩn hoặc cổng tuỳ chỉnh
- Ký xác nhận cổng kèm bằng chứng; lệch số liệu kỳ vọng/thực tế được ghi nhận và chặn đạt
- Xem tiến độ, bảng điểm cổng và ghi chú phát hành/changelog theo module khách dùng
- Ghi nhận thay đổi trong đợt phát hành
- Triển khai canary: theo dõi, thăng cấp (promote) hoặc hoàn nguyên (rollback)

## API

**18 route**, base `/api/v1/orgs/:orgId/release` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `gate-templates` | 1 | `GET /api/v1/orgs/:orgId/release/gate-templates` |
| `releases` | 17 | `POST /api/v1/orgs/:orgId/release/releases` |

<details><summary>Toàn bộ 18 route</summary>

- `GET /api/v1/orgs/:orgId/release/gate-templates`
- `POST /api/v1/orgs/:orgId/release/releases`
- `GET /api/v1/orgs/:orgId/release/releases`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId`
- `PATCH /api/v1/orgs/:orgId/release/releases/:releaseId`
- `POST /api/v1/orgs/:orgId/release/releases/:releaseId/gates`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/gates`
- `POST /api/v1/orgs/:orgId/release/releases/:releaseId/gates/:gateId/sign-off`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/progress`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/notes`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/gates/scorecard`
- `POST /api/v1/orgs/:orgId/release/releases/:releaseId/changes`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/changes`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/changelog`
- `POST /api/v1/orgs/:orgId/release/releases/:releaseId/canary`
- `GET /api/v1/orgs/:orgId/release/releases/:releaseId/canary`
- `POST /api/v1/orgs/:orgId/release/releases/:releaseId/canary/:canaryId/rollback`
- `POST /api/v1/orgs/:orgId/release/releases/:releaseId/canary/:canaryId/promote`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/release-progress/`
- Admin: menu `/modules/release-progress/releases` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/release-progress/`, `tests/frontend-api/modules/release-progress/`

[← Mục lục tài liệu](../index.md)
