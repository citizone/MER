# Headless Delivery API — API Headless

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `headless-api` | H — MER Platform & Website | core | starter, growth, business, enterprise |

## Nhiệm vụ

Cửa ngõ API công khai để frontend riêng của từng khách đọc nội dung đã xuất bản và theme của site. Truy cập được kiểm soát bằng khóa API theo site, scope và giới hạn tần suất.

## Chức năng chính

- Cấp, liệt kê và thu hồi khóa API theo site, phân môi trường live/test; khóa gốc không lưu trữ, chỉ lưu hash SHA-256 và tiền tố hiển thị
- Scope truy cập content:read và site:read kèm rate limit theo phút cho từng khóa
- API công khai liệt kê nội dung đã xuất bản theo loại nội dung và lấy bài theo slug
- API công khai lấy theme token của site cho frontend khách render đúng giao diện

## API

**6 route**, base `/api/v1/orgs/:orgId/headless-api` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `keys` | 3 | `POST /api/v1/orgs/:orgId/headless-api/keys` |
| `sites` | 3 | `GET /api/v1/public/sites/:siteId/content/:typeCode` |

<details><summary>Toàn bộ 6 route</summary>

- `POST /api/v1/orgs/:orgId/headless-api/keys`
- `GET /api/v1/orgs/:orgId/headless-api/keys`
- `POST /api/v1/orgs/:orgId/headless-api/keys/:keyId/revoke`
- `GET /api/v1/public/sites/:siteId/content/:typeCode`
- `GET /api/v1/public/sites/:siteId/content/:typeCode/:slug`
- `GET /api/v1/public/sites/:siteId/theme`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md), [content-cms](content-cms.md)
- Module khác phụ thuộc vào module này: [website-packs](website-packs.md), [media-publishing](media-publishing.md), [real-estate](real-estate.md), [classifieds](classifieds.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/headless-api/`
- Admin: menu `/modules/headless-api/keys` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/headless-api/`, `tests/frontend-api/modules/headless-api/`

[← Mục lục tài liệu](../index.md)
