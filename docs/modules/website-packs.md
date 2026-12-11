# Website Packs & Blueprints — Gói website theo ngành

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `website-packs` | H — MER Platform & Website | extended | starter, growth, business, enterprise |

## Nhiệm vụ

Thư viện blueprint gói website theo loại hình thị trường: chọn gói là dựng được site khung gồm CORE bắt buộc, module nghiệp vụ, loại nội dung, theme, dữ liệu mẫu, vai trò và menu mẫu. Phần còn lại là frontend Figma và tùy biến sau bàn giao, không xây lại admin.

## Chức năng chính

- Thư viện gói có sẵn cho tin tức, thương mại điện tử, bất động sản, đăng tin, doanh nghiệp, nhà hàng, spa, phòng khám, giáo dục, khách sạn, sàn đa người bán và nhiều ngành khác
- Mỗi gói khai báo module ngoài CORE, loại nội dung CMS đặc thù ngành, theme mặc định, dữ liệu mẫu tiếng Việt, vai trò mẫu và menu mẫu
- Validate blueprint khi đăng ký: module slug phải tồn tại, content type/dữ liệu mẫu khớp schema, theme hợp lệ, quyền đúng dạng module.hành-động, báo mọi lỗi cùng lúc
- Đăng ký blueprint tùy biến lúc chạy cho khách/đối tác cụ thể
- Dựng site một chạm từ blueprint qua thao tác provision

## API

**3 route**, base `/api/v1/orgs/:orgId/website-packs` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `blueprints` | 2 | `GET /api/v1/orgs/:orgId/website-packs/blueprints` |
| `provision` | 1 | `POST /api/v1/orgs/:orgId/website-packs/provision` |

<details><summary>Toàn bộ 3 route</summary>

- `GET /api/v1/orgs/:orgId/website-packs/blueprints`
- `GET /api/v1/orgs/:orgId/website-packs/blueprints/:code`
- `POST /api/v1/orgs/:orgId/website-packs/provision`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md), [content-cms](content-cms.md), [headless-api](headless-api.md)
- Module khác phụ thuộc vào module này: [site-operations](site-operations.md), [media-publishing](media-publishing.md), [real-estate](real-estate.md), [classifieds](classifieds.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/website-packs/`
- Admin: menu `/modules/website-packs/blueprints` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/website-packs/`, `tests/frontend-api/modules/website-packs/`

[← Mục lục tài liệu](../index.md)
