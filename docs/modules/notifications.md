# Notifications — Thông báo

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `notifications` | G — Nền tảng hệ thống & tăng trưởng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Module CORE dùng chung ERP + Platform cho mọi thông báo trong ứng dụng: hộp thư cá nhân theo tenant, cảnh báo và tin nhắn nghiệp vụ, cập nhật gần thời gian thực cho dropdown và trang quản trị.

## Chức năng chính

- Hộp thư thông báo theo người nhận và tenant: tab All/Messages/Alerts, lọc trạng thái/danh mục, tìm kiếm không dấu, phân trang mới nhất trước
- Dropdown Velzon với badge chưa đọc thật, checkbox chọn hàng loạt, đánh dấu đã đọc/lưu trữ/xoá và điều hướng actionUrl nội bộ an toàn
- Cập nhật mới nhất qua endpoint changes/since để frontend polling hiệu quả, kèm summary unread/messages/alerts
- Soạn thông báo cho user/role/toàn tenant (chỉ owner/admin), dedupe theo dedupeKey không nhân đôi
- Tuỳ chọn nhận thông báo theo danh mục và kênh in-app/email/push
- Dashboard/List/Compose/Settings trong admin, seed dữ liệu thật idempotent cho owner/admin

## API

**12 route**, base `/api/v1/orgs/:orgId/notifications` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:id` | 3 | `GET /api/v1/orgs/:orgId/notifications/:id` |
| `(gốc)` | 2 | `GET /api/v1/orgs/:orgId/notifications` |
| `bulk` | 1 | `POST /api/v1/orgs/:orgId/notifications/bulk` |
| `changes` | 1 | `GET /api/v1/orgs/:orgId/notifications/changes` |
| `export.csv` | 1 | `GET /api/v1/orgs/:orgId/notifications/export.csv` |
| `mark-all-read` | 1 | `POST /api/v1/orgs/:orgId/notifications/mark-all-read` |
| `preferences` | 2 | `GET /api/v1/orgs/:orgId/notifications/preferences` |
| `summary` | 1 | `GET /api/v1/orgs/:orgId/notifications/summary` |

<details><summary>Toàn bộ 12 route</summary>

- `GET /api/v1/orgs/:orgId/notifications`
- `GET /api/v1/orgs/:orgId/notifications/summary`
- `GET /api/v1/orgs/:orgId/notifications/changes`
- `GET /api/v1/orgs/:orgId/notifications/preferences`
- `PATCH /api/v1/orgs/:orgId/notifications/preferences`
- `POST /api/v1/orgs/:orgId/notifications/bulk`
- `POST /api/v1/orgs/:orgId/notifications/mark-all-read`
- `POST /api/v1/orgs/:orgId/notifications`
- `GET /api/v1/orgs/:orgId/notifications/:id`
- `PATCH /api/v1/orgs/:orgId/notifications/:id`
- `DELETE /api/v1/orgs/:orgId/notifications/:id`
- `GET /api/v1/orgs/:orgId/notifications/export.csv`

</details>

## Phụ thuộc

- Phụ thuộc: [user-accounts](user-accounts.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/notifications/`
- Admin: menu `/modules/notifications/notifications` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/notifications/`, `tests/frontend-api/modules/notifications/`

[← Mục lục tài liệu](../index.md)
