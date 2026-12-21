# Real Estate — Bất động sản

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `real-estate` | H — MER Platform & Website | industry | starter, growth, business, enterprise |

## Nhiệm vụ

Nghiệp vụ website bất động sản: dự án, bất động sản, tin bán/cho thuê có kiểm duyệt và khách quan tâm (lead). Kèm blueprint gói bất động sản để dựng site cho sàn/môi giới.

## Chức năng chính

- Quản lý dự án bất động sản theo trạng thái mở bán/xây dựng/bàn giao và bất động sản thuộc dự án với loại hình, pháp lý, hướng, diện tích, phòng ngủ/tắm, tọa độ
- Tin đăng bán/cho thuê với vòng đời draft → pending → approved/rejected, ẩn/hiện, gia hạn và hết hạn
- Gói tin nổi bật (featured) theo thời hạn cho tin đã duyệt
- Tìm kiếm tin đã duyệt còn hạn theo tỉnh/thành và khoảng giá, tin nổi bật xếp trước rồi mới nhất
- Thu lead khách quan tâm gắn với tin/bất động sản và theo dõi trạng thái new → contacted → viewing → negotiating → closed/lost
- Blueprint gói website bất động sản đăng ký vào thư viện gói

## API

**23 route**, base `/api/v1/orgs/:orgId/real-estate` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `blueprint` | 1 | `GET /api/v1/orgs/:orgId/real-estate/blueprint` |
| `leads` | 5 | `POST /api/v1/orgs/:orgId/real-estate/leads` |
| `listings` | 11 | `POST /api/v1/orgs/:orgId/real-estate/listings` |
| `projects` | 3 | `POST /api/v1/orgs/:orgId/real-estate/projects` |
| `properties` | 3 | `POST /api/v1/orgs/:orgId/real-estate/properties` |

<details><summary>Toàn bộ 23 route</summary>

- `GET /api/v1/orgs/:orgId/real-estate/blueprint`
- `POST /api/v1/orgs/:orgId/real-estate/projects`
- `GET /api/v1/orgs/:orgId/real-estate/projects`
- `GET /api/v1/orgs/:orgId/real-estate/projects/:code`
- `POST /api/v1/orgs/:orgId/real-estate/properties`
- `GET /api/v1/orgs/:orgId/real-estate/properties`
- `GET /api/v1/orgs/:orgId/real-estate/properties/:code`
- `POST /api/v1/orgs/:orgId/real-estate/listings`
- `GET /api/v1/orgs/:orgId/real-estate/listings`
- `GET /api/v1/orgs/:orgId/real-estate/listings/search`
- `GET /api/v1/orgs/:orgId/real-estate/listings/:id`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/submit`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/approve`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/reject`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/hide`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/unhide`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/renew`
- `POST /api/v1/orgs/:orgId/real-estate/listings/:id/featured`
- `POST /api/v1/orgs/:orgId/real-estate/leads`
- `GET /api/v1/orgs/:orgId/real-estate/leads`
- `GET /api/v1/orgs/:orgId/real-estate/leads/:id`
- `POST /api/v1/orgs/:orgId/real-estate/leads/:id/transition`
- `PATCH /api/v1/orgs/:orgId/real-estate/leads/:id`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md), [content-cms](content-cms.md), [headless-api](headless-api.md), [website-packs](website-packs.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/real-estate/`
- Admin: menu `/modules/real-estate/listings` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/real-estate/`, `tests/frontend-api/modules/real-estate/`

[← Mục lục tài liệu](../index.md)
