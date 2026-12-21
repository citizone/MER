# Industry Packs — Gói ngành

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `industry-packs` | G — Nền tảng hệ thống & tăng trưởng | extended | growth, business, enterprise |

## Nhiệm vụ

Biến ERP dùng chung thành điểm khởi đầu theo ngành nghề trong một bước, bằng gói mẫu gồm module khuyến nghị, cài đặt vận hành mặc định và bộ dữ liệu seed.

## Chức năng chính

- Danh mục gói ngành có sẵn như bán lẻ điện tử, F&B, dịch vụ và sản xuất
- Áp dụng gói cho tenant, lưu ảnh chụp cài đặt và danh sách module khuyến nghị; áp lại thay thế bản cũ
- So sánh hai gói theo module chỉ có ở một bên/phần chung và khác biệt từng cài đặt
- Xem cấu hình hiệu lực của tenant hợp nhất từ các gói đã áp dụng
- Bộ khởi đầu (starter kit), xem trước nhập dữ liệu rồi mới ghi nhận (import preview/commit)
- Gợi ý nâng cấp gói và quản lý tính năng (feature) của gói ngành

## API

**13 route**, base `/api/v1/orgs/:orgId/industry-packs` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:code` | 2 | `GET /api/v1/orgs/:orgId/industry-packs/:code` |
| `(gốc)` | 1 | `GET /api/v1/orgs/:orgId/industry-packs` |
| `applications` | 1 | `GET /api/v1/orgs/:orgId/industry-packs/applications` |
| `compare` | 1 | `GET /api/v1/orgs/:orgId/industry-packs/compare` |
| `configuration` | 1 | `GET /api/v1/orgs/:orgId/industry-packs/configuration` |
| `features` | 2 | `POST /api/v1/orgs/:orgId/industry-packs/features` |
| `import-preview` | 2 | `POST /api/v1/orgs/:orgId/industry-packs/import-preview` |
| `starter-kit` | 1 | `POST /api/v1/orgs/:orgId/industry-packs/starter-kit/:code` |
| `templates` | 1 | `GET /api/v1/orgs/:orgId/industry-packs/templates/:code` |
| `upgrade-suggestions` | 1 | `POST /api/v1/orgs/:orgId/industry-packs/upgrade-suggestions` |

<details><summary>Toàn bộ 13 route</summary>

- `GET /api/v1/orgs/:orgId/industry-packs`
- `GET /api/v1/orgs/:orgId/industry-packs/compare`
- `GET /api/v1/orgs/:orgId/industry-packs/applications`
- `GET /api/v1/orgs/:orgId/industry-packs/configuration`
- `GET /api/v1/orgs/:orgId/industry-packs/:code`
- `POST /api/v1/orgs/:orgId/industry-packs/:code/apply`
- `POST /api/v1/orgs/:orgId/industry-packs/starter-kit/:code`
- `GET /api/v1/orgs/:orgId/industry-packs/templates/:code`
- `POST /api/v1/orgs/:orgId/industry-packs/import-preview`
- `POST /api/v1/orgs/:orgId/industry-packs/import-preview/:previewId/commit`
- `POST /api/v1/orgs/:orgId/industry-packs/upgrade-suggestions`
- `POST /api/v1/orgs/:orgId/industry-packs/features`
- `GET /api/v1/orgs/:orgId/industry-packs/features`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/industry-packs/`
- Admin: menu `/modules/industry-packs/industry-packs` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/industry-packs/`, `tests/frontend-api/modules/industry-packs/`

[← Mục lục tài liệu](../index.md)
