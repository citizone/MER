# Site & Theme Engine — Dựng site

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `site-builder` | H — MER Platform & Website | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý các site khách trên cùng một nền tảng: domain, thương hiệu, theme và trạng thái xuất bản. Cung cấp hợp đồng bàn giao Figma để frontend riêng của từng khách bám đúng dữ liệu và giao diện đã chốt.

## Chức năng chính

- Tạo và sửa site với nhiều domain (domain chính, duy nhất toàn hệ thống), locale, múi giờ, branding và danh sách module được bật cho site
- Vòng đời site draft → published → suspended qua thao tác publish/suspend
- Theme token theo site: màu, font, cỡ chữ gốc, bo góc và đơn vị khoảng cách
- Hợp đồng bàn giao Figma gồm breakpoint mobile/tablet/desktop, bản đồ component–dữ liệu và checklist nghiệm thu
- Phân giải site theo domain qua API công khai để frontend khách xác định đúng site

## API

**10 route**, base `/api/v1/orgs/:orgId/site-builder` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `sites` | 10 | `GET /api/v1/orgs/:orgId/site-builder/sites` |

<details><summary>Toàn bộ 10 route</summary>

- `GET /api/v1/orgs/:orgId/site-builder/sites`
- `POST /api/v1/orgs/:orgId/site-builder/sites`
- `GET /api/v1/orgs/:orgId/site-builder/sites/:siteId`
- `PATCH /api/v1/orgs/:orgId/site-builder/sites/:siteId`
- `POST /api/v1/orgs/:orgId/site-builder/sites/:siteId/publish`
- `POST /api/v1/orgs/:orgId/site-builder/sites/:siteId/suspend`
- `GET /api/v1/orgs/:orgId/site-builder/sites/:siteId/theme`
- `PUT /api/v1/orgs/:orgId/site-builder/sites/:siteId/theme`
- `GET /api/v1/orgs/:orgId/site-builder/sites/:siteId/figma-handover`
- `GET /api/v1/public/sites/resolve`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md)
- Module khác phụ thuộc vào module này: [content-cms](content-cms.md), [headless-api](headless-api.md), [website-packs](website-packs.md), [site-operations](site-operations.md), [media-publishing](media-publishing.md), [real-estate](real-estate.md), [classifieds](classifieds.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/site-builder/`
- Admin: menu `/modules/site-builder/sites` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/site-builder/`, `tests/frontend-api/modules/site-builder/`

[← Mục lục tài liệu](../index.md)
