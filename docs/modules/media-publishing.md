# Media Publishing — Tòa soạn điện tử

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `media-publishing` | H — MER Platform & Website | industry | starter, growth, business, enterprise |

## Nhiệm vụ

Nghiệp vụ xuất bản tin tức cho website báo/tạp chí trên nền CMS dùng chung: chuyên mục, tin nóng, bố cục trang chủ và quy trình phân công biên tập. Kèm blueprint gói tin tức tòa soạn để dựng site nhanh.

## Chức năng chính

- Chuyên mục tin dạng cây (chuyên mục cha), thứ tự hiển thị và bật/tắt chuyên mục
- Tin nóng (breaking) theo mức ưu tiên 1–5 kèm thời điểm hết hạn
- Bố cục trang chủ theo vị trí (slot) như hero/top-stories/latest: đặt, gỡ và sắp xếp lại bài trong từng vị trí
- Phân công biên tập cho tác giả/biên tập viên với hạn nộp, lịch hẹn đăng và lịch sử chuyển trạng thái
- Quy trình bài assigned → writing → editing → approved → scheduled/published (hoặc rejected) và đăng tự động các bài đến hẹn
- Đăng ký blueprint gói tin tức tòa soạn vào thư viện gói website

## API

**19 route**, base `/api/v1/orgs/:orgId/media-publishing` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `assignments` | 5 | `POST /api/v1/orgs/:orgId/media-publishing/assignments` |
| `blueprint` | 2 | `GET /api/v1/orgs/:orgId/media-publishing/blueprint` |
| `breaking` | 3 | `POST /api/v1/orgs/:orgId/media-publishing/breaking` |
| `categories` | 4 | `POST /api/v1/orgs/:orgId/media-publishing/categories` |
| `homepage` | 5 | `GET /api/v1/orgs/:orgId/media-publishing/homepage` |

<details><summary>Toàn bộ 19 route</summary>

- `POST /api/v1/orgs/:orgId/media-publishing/categories`
- `GET /api/v1/orgs/:orgId/media-publishing/categories`
- `GET /api/v1/orgs/:orgId/media-publishing/categories/:code`
- `PATCH /api/v1/orgs/:orgId/media-publishing/categories/:code`
- `POST /api/v1/orgs/:orgId/media-publishing/breaking`
- `GET /api/v1/orgs/:orgId/media-publishing/breaking`
- `DELETE /api/v1/orgs/:orgId/media-publishing/breaking/:articleRef`
- `GET /api/v1/orgs/:orgId/media-publishing/homepage`
- `PUT /api/v1/orgs/:orgId/media-publishing/homepage/slots/:slot`
- `POST /api/v1/orgs/:orgId/media-publishing/homepage/slots/:slot/items`
- `DELETE /api/v1/orgs/:orgId/media-publishing/homepage/slots/:slot/items/:articleRef`
- `POST /api/v1/orgs/:orgId/media-publishing/homepage/slots/:slot/move`
- `POST /api/v1/orgs/:orgId/media-publishing/assignments`
- `GET /api/v1/orgs/:orgId/media-publishing/assignments`
- `POST /api/v1/orgs/:orgId/media-publishing/assignments/publish-due`
- `GET /api/v1/orgs/:orgId/media-publishing/assignments/:assignmentId`
- `POST /api/v1/orgs/:orgId/media-publishing/assignments/:assignmentId/transition`
- `GET /api/v1/orgs/:orgId/media-publishing/blueprint`
- `POST /api/v1/orgs/:orgId/media-publishing/blueprint/register`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md), [content-cms](content-cms.md), [headless-api](headless-api.md), [website-packs](website-packs.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/media-publishing/`
- Admin: menu `/modules/media-publishing/homepage` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/media-publishing/`, `tests/frontend-api/modules/media-publishing/`

[← Mục lục tài liệu](../index.md)
