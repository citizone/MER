# Content CMS — CMS nội dung

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `content-cms` | H — MER Platform & Website | core | starter, growth, business, enterprise |

## Nhiệm vụ

CMS headless dùng chung cho mọi website khách: định nghĩa loại nội dung với trường tùy biến rồi biên tập bài theo quy trình duyệt. Nội dung đã xuất bản được frontend khách đọc qua Headless API.

## Chức năng chính

- Định nghĩa loại nội dung (content type) với trường tùy biến text/richtext/number/boolean/date/select/media, trường bắt buộc và lựa chọn cho select
- Tạo, sửa và liệt kê bài nội dung theo loại, slug duy nhất trong tenant + loại + locale
- Quy trình biên tập draft → in_review → published → archived với chuyển trạng thái được kiểm soát
- Validate giá trị bài viết theo đúng schema trường của loại nội dung

## API

**8 route**, base `/api/v1/orgs/:orgId/content-cms` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `entries` | 5 | `POST /api/v1/orgs/:orgId/content-cms/entries` |
| `types` | 3 | `POST /api/v1/orgs/:orgId/content-cms/types` |

<details><summary>Toàn bộ 8 route</summary>

- `POST /api/v1/orgs/:orgId/content-cms/types`
- `GET /api/v1/orgs/:orgId/content-cms/types`
- `GET /api/v1/orgs/:orgId/content-cms/types/:code`
- `POST /api/v1/orgs/:orgId/content-cms/entries`
- `GET /api/v1/orgs/:orgId/content-cms/entries`
- `GET /api/v1/orgs/:orgId/content-cms/entries/:entryId`
- `PATCH /api/v1/orgs/:orgId/content-cms/entries/:entryId`
- `POST /api/v1/orgs/:orgId/content-cms/entries/:entryId/transition`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md)
- Module khác phụ thuộc vào module này: [headless-api](headless-api.md), [website-packs](website-packs.md), [media-publishing](media-publishing.md), [real-estate](real-estate.md), [classifieds](classifieds.md), [mer-platform](mer-platform.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/content-cms/`
- Admin: menu `/modules/content-cms/types` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/content-cms/`, `tests/frontend-api/modules/content-cms/`

[← Mục lục tài liệu](../index.md)
