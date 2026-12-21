# Architecture & Operations — Vận hành kiến trúc

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `architecture-operations` | G — Nền tảng hệ thống & tăng trưởng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Chuẩn hoá kiến trúc, hợp đồng REST API, bảo mật và vận hành cho toàn bộ MER, đồng thời cung cấp bề mặt tra cứu vận hành theo từng tenant.

## Chức năng chính

- Tra cứu trace theo correlation ID và danh sách trace theo khoảng thời gian, gồm các bước API/outbox/worker
- Xem ảnh chụp chỉ số vận hành (metrics) và sức khoẻ hệ thống theo tenant
- Xem danh mục module trong registry kèm phân loại và thư mục code
- Đồng bộ offline theo lô và theo dõi/hoàn tất từng thao tác đồng bộ
- Lập lịch sao lưu, chạy các lịch đến hạn và ghi nhận diễn tập khôi phục (backup drill)

## API

**13 route**, base `/api/v1/orgs/:orgId/traces` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:correlationId` | 1 | `GET /api/v1/orgs/:orgId/traces/:correlationId` |
| `(gốc)` | 1 | `GET /api/v1/orgs/:orgId/traces` |
| `backup-drills` | 2 | `GET /api/v1/orgs/:orgId/operations/backup-drills` |
| `backup-schedules` | 3 | `POST /api/v1/orgs/:orgId/operations/backup-schedules` |
| `health` | 1 | `GET /api/v1/orgs/:orgId/operations/health` |
| `metrics` | 1 | `GET /api/v1/orgs/:orgId/operations/metrics` |
| `modules` | 1 | `GET /api/v1/orgs/:orgId/operations/modules` |
| `offline-sync` | 3 | `POST /api/v1/orgs/:orgId/operations/offline-sync/batch` |

<details><summary>Toàn bộ 13 route</summary>

- `GET /api/v1/orgs/:orgId/traces`
- `GET /api/v1/orgs/:orgId/traces/:correlationId`
- `GET /api/v1/orgs/:orgId/operations/metrics`
- `GET /api/v1/orgs/:orgId/operations/modules`
- `POST /api/v1/orgs/:orgId/operations/offline-sync/batch`
- `GET /api/v1/orgs/:orgId/operations/offline-sync/operations`
- `POST /api/v1/orgs/:orgId/operations/offline-sync/operations/:clientOpId/complete`
- `GET /api/v1/orgs/:orgId/operations/health`
- `POST /api/v1/orgs/:orgId/operations/backup-schedules`
- `GET /api/v1/orgs/:orgId/operations/backup-schedules`
- `POST /api/v1/orgs/:orgId/operations/backup-schedules/run-due`
- `GET /api/v1/orgs/:orgId/operations/backup-drills`
- `POST /api/v1/orgs/:orgId/operations/backup-drills/:drillId/complete`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: [audit-activity](audit-activity.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/architecture-operations/`
- Admin: menu `/modules/architecture-operations/operations` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/architecture-operations/`, `tests/frontend-api/modules/architecture-operations/`

[← Mục lục tài liệu](../index.md)
