# Customization Engine — Động cơ tùy biến

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `customization-engine` | H — MER Platform & Website | extended | starter, growth, business, enterprise |

## Nhiệm vụ

Tùy biến riêng cho từng site bằng cấu hình thay vì fork lõi: trường tùy biến, đối tượng nghiệp vụ riêng và quy tắc điều kiện. Tùy biến được bảo toàn khi nâng cấp CORE/pack.

## Chức năng chính

- Trường tùy biến trên đối tượng chuẩn (gồm trường computed theo công thức), lưu giá trị theo từng bản ghi và tự sinh admin-schema cho form/cột danh sách
- Định nghĩa đối tượng nghiệp vụ riêng với trường, trạng thái workflow và CRUD bản ghi đầy đủ kèm admin-schema
- Quy tắc điều kiện theo trigger trước/sau tạo–sửa: tự gán trường, chặn thao tác hoặc bắt buộc nhập trường
- Xuất/nhập snapshot tùy biến, kiểm tra nguyên vẹn (verifyIntact) và hợp nhất mặc định lõi khi nâng cấp mà không ghi đè tùy biến
- Lịch sử phiên bản cấu hình và rollback về phiên bản trước

## API

**23 route**, base `/api/v1/orgs/:orgId/customization-engine` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `admin-schema` | 1 | `GET /api/v1/orgs/:orgId/customization-engine/admin-schema/:objectType` |
| `export` | 1 | `GET /api/v1/orgs/:orgId/customization-engine/export` |
| `fields` | 3 | `POST /api/v1/orgs/:orgId/customization-engine/fields` |
| `import` | 1 | `POST /api/v1/orgs/:orgId/customization-engine/import` |
| `merge-defaults` | 1 | `POST /api/v1/orgs/:orgId/customization-engine/merge-defaults` |
| `objects` | 9 | `POST /api/v1/orgs/:orgId/customization-engine/objects` |
| `rollback` | 1 | `POST /api/v1/orgs/:orgId/customization-engine/rollback` |
| `rules` | 3 | `POST /api/v1/orgs/:orgId/customization-engine/rules` |
| `values` | 2 | `PUT /api/v1/orgs/:orgId/customization-engine/values/:objectType/:objectId` |
| `versions` | 1 | `GET /api/v1/orgs/:orgId/customization-engine/versions` |

<details><summary>Toàn bộ 23 route</summary>

- `POST /api/v1/orgs/:orgId/customization-engine/fields`
- `GET /api/v1/orgs/:orgId/customization-engine/fields`
- `DELETE /api/v1/orgs/:orgId/customization-engine/fields/:fieldId`
- `PUT /api/v1/orgs/:orgId/customization-engine/values/:objectType/:objectId`
- `GET /api/v1/orgs/:orgId/customization-engine/values/:objectType/:objectId`
- `GET /api/v1/orgs/:orgId/customization-engine/admin-schema/:objectType`
- `GET /api/v1/orgs/:orgId/customization-engine/export`
- `POST /api/v1/orgs/:orgId/customization-engine/merge-defaults`
- `POST /api/v1/orgs/:orgId/customization-engine/objects`
- `GET /api/v1/orgs/:orgId/customization-engine/objects`
- `GET /api/v1/orgs/:orgId/customization-engine/objects/:objectCode`
- `GET /api/v1/orgs/:orgId/customization-engine/objects/:objectCode/admin-schema`
- `POST /api/v1/orgs/:orgId/customization-engine/objects/:objectCode/records`
- `GET /api/v1/orgs/:orgId/customization-engine/objects/:objectCode/records`
- `GET /api/v1/orgs/:orgId/customization-engine/objects/:objectCode/records/:recordId`
- `PATCH /api/v1/orgs/:orgId/customization-engine/objects/:objectCode/records/:recordId`
- `DELETE /api/v1/orgs/:orgId/customization-engine/objects/:objectCode/records/:recordId`
- `POST /api/v1/orgs/:orgId/customization-engine/rules`
- `GET /api/v1/orgs/:orgId/customization-engine/rules`
- `DELETE /api/v1/orgs/:orgId/customization-engine/rules/:ruleId`
- `POST /api/v1/orgs/:orgId/customization-engine/import`
- `GET /api/v1/orgs/:orgId/customization-engine/versions`
- `POST /api/v1/orgs/:orgId/customization-engine/rollback`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md)
- Module khác phụ thuộc vào module này: [site-operations](site-operations.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/customization-engine/`
- Admin: menu `/modules/customization-engine/objects` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/customization-engine/`, `tests/frontend-api/modules/customization-engine/`

[← Mục lục tài liệu](../index.md)
