# Platform Admin — Quản trị nền tảng

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `platform-admin` | G — Nền tảng hệ thống & tăng trưởng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Bề mặt của nhà vận hành nền tảng, không gắn theo một tenant: tạo tenant, quản trị vòng đời tenant và thương hiệu hiển thị của từng tenant.

## Chức năng chính

- Cấp phát tenant mới kèm tài khoản chủ đầu tiên và cấu hình mặc định, chống tạo trùng bằng khoá idempotency
- Tạo tenant từ mẫu ngành và xem danh sách mẫu ngành
- Tạm ngưng/kích hoạt tenant, tenant bị tạm ngưng bị chặn toàn bộ lưu lượng org
- Quản lý branding từng tenant: tên ứng dụng, logo, màu sắc, múi giờ và ngôn ngữ
- Theo dõi sức khoẻ và ảnh chụp mức sử dụng (usage snapshot) của tenant
- Phiên hỗ trợ (support session) cần tenant đồng ý, có thể từ chối hoặc thu hồi

## API

**23 route**, base `/api/v1/orgs/:orgId/branding` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:sessionId` | 3 | `POST /api/v1/orgs/:orgId/support-sessions/:sessionId/consent` |
| `(gốc)` | 1 | `GET /api/v1/orgs/:orgId/branding` |
| `tenants` | 19 | `POST /api/v1/platform/tenants` |

<details><summary>Toàn bộ 23 route</summary>

- `POST /api/v1/platform/tenants`
- `GET /api/v1/platform/tenants`
- `GET /api/v1/platform/tenants/:tenantId`
- `POST /api/v1/platform/tenants/:tenantId/suspend`
- `POST /api/v1/platform/tenants/:tenantId/activate`
- `GET /api/v1/platform/tenants/:tenantId/branding`
- `PUT /api/v1/platform/tenants/:tenantId/branding`
- `GET /api/v1/orgs/:orgId/branding`
- `GET /api/v1/platform/tenants/industry-templates`
- `POST /api/v1/platform/tenants/from-template`
- `GET /api/v1/platform/tenants/health`
- `GET /api/v1/platform/tenants/:tenantId/health`
- `POST /api/v1/platform/tenants/:tenantId/usage-snapshots`
- `GET /api/v1/platform/tenants/:tenantId/usage-snapshots`
- `POST /api/v1/platform/tenants/:tenantId/support-sessions`
- `GET /api/v1/platform/tenants/:tenantId/support-sessions`
- `GET /api/v1/platform/tenants/:tenantId/support-sessions/:sessionId`
- `POST /api/v1/platform/tenants/:tenantId/support-sessions/:sessionId/start`
- `POST /api/v1/platform/tenants/:tenantId/support-sessions/:sessionId/end`
- `POST /api/v1/orgs/:orgId/support-sessions/:sessionId/consent`
- `POST /api/v1/orgs/:orgId/support-sessions/:sessionId/decline`
- `POST /api/v1/orgs/:orgId/support-sessions/:sessionId/revoke`
- `PATCH /api/v1/platform/tenants/:tenantId/package-tier`

</details>

## Phụ thuộc

- Phụ thuộc: [user-accounts](user-accounts.md), [audit-activity](audit-activity.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/platform-admin/`
- Admin: menu `/modules/platform-admin/root` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/platform-admin/`, `tests/frontend-api/modules/platform-admin/`

[← Mục lục tài liệu](../index.md)
