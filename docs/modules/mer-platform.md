# MER Platform — Quản trị website

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `mer-platform` | H — MER Platform & Website | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản trị toàn bộ những gì frontend công khai và admin MER đang vận hành trong một module: giao diện, text, bài viết, dự án, bảng giá, FAQ, menu/footer, SEO, liên hệ và cấu hình vận hành, để thay đổi đi trọn vòng setting trong admin → API → frontend mà không sửa code.

## Chức năng chính

- Cài đặt giao diện/theme (màu, logo, banner, ảnh hero), thông tin liên hệ Zalo/Messenger/Facebook/email, text trang chủ, chân trang, SEO mặc định và cấu hình vận hành (demo, banner thông báo, bảo trì) theo bản nháp rồi xuất bản
- Mục nội dung theo loại trang tĩnh, bài viết, dự án, gói giá, FAQ, menu/footer và SEO từng trang, song ngữ vi/en, quy trình nháp → xuất bản → lưu trữ, tìm kiếm không dấu
- API công khai chỉ đọc nội dung đã xuất bản theo mã website cho frontend apps/web, kèm fallback nội dung hiện tại khi API chưa sẵn sàng
- Dashboard tổng quan, lịch sử thay đổi và audit cho mọi thao tác, phân quyền mer-platform.read/manage, validate toàn bộ đầu vào và chặn markup script
- Seed nội dung mặc định của MER (FAQ, gói giá, menu, SEO, trang chủ vi/en) idempotent theo slug

## API

**74 route**, base `/api/v1/orgs/:orgId/mer-platform` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/mer-platform/dashboard` |
| `delivery-zones` | 4 | `GET /api/v1/orgs/:orgId/mer-platform/delivery-zones` |
| `food-orders` | 3 | `GET /api/v1/orgs/:orgId/mer-platform/food-orders` |
| `history` | 1 | `GET /api/v1/orgs/:orgId/mer-platform/history` |
| `items` | 6 | `POST /api/v1/orgs/:orgId/mer-platform/items` |
| `media` | 4 | `POST /api/v1/orgs/:orgId/mer-platform/media` |
| `mer-platform` | 45 | `GET /api/v1/public/mer-platform/:siteKey/content` |
| `seed-defaults` | 1 | `POST /api/v1/orgs/:orgId/mer-platform/seed-defaults` |
| `settings` | 4 | `GET /api/v1/orgs/:orgId/mer-platform/settings` |
| `submissions` | 4 | `GET /api/v1/orgs/:orgId/mer-platform/submissions` |
| `tech-products` | 1 | `POST /api/v1/orgs/:orgId/mer-platform/tech-products/migrate` |

<details><summary>Toàn bộ 74 route</summary>

- `GET /api/v1/orgs/:orgId/mer-platform/dashboard`
- `GET /api/v1/orgs/:orgId/mer-platform/settings`
- `PUT /api/v1/orgs/:orgId/mer-platform/settings`
- `POST /api/v1/orgs/:orgId/mer-platform/settings/publish`
- `POST /api/v1/orgs/:orgId/mer-platform/settings/unpublish`
- `POST /api/v1/orgs/:orgId/mer-platform/items`
- `GET /api/v1/orgs/:orgId/mer-platform/items`
- `GET /api/v1/orgs/:orgId/mer-platform/items/:itemId`
- `PATCH /api/v1/orgs/:orgId/mer-platform/items/:itemId`
- `DELETE /api/v1/orgs/:orgId/mer-platform/items/:itemId`
- `POST /api/v1/orgs/:orgId/mer-platform/items/:itemId/transition`
- `GET /api/v1/orgs/:orgId/mer-platform/submissions`
- `GET /api/v1/orgs/:orgId/mer-platform/submissions/export.csv`
- `GET /api/v1/orgs/:orgId/mer-platform/submissions/:submissionId`
- `PATCH /api/v1/orgs/:orgId/mer-platform/submissions/:submissionId`
- `POST /api/v1/orgs/:orgId/mer-platform/media`
- `GET /api/v1/orgs/:orgId/mer-platform/media`
- `GET /api/v1/orgs/:orgId/mer-platform/media/:mediaId`
- `DELETE /api/v1/orgs/:orgId/mer-platform/media/:mediaId`
- `GET /api/v1/orgs/:orgId/mer-platform/history`
- `POST /api/v1/orgs/:orgId/mer-platform/seed-defaults`
- `POST /api/v1/orgs/:orgId/mer-platform/tech-products/migrate`
- `GET /api/v1/orgs/:orgId/mer-platform/food-orders`
- `GET /api/v1/orgs/:orgId/mer-platform/food-orders/:orderId`
- `POST /api/v1/orgs/:orgId/mer-platform/food-orders/:orderId/transition`
- `GET /api/v1/orgs/:orgId/mer-platform/delivery-zones`
- `POST /api/v1/orgs/:orgId/mer-platform/delivery-zones`
- `PATCH /api/v1/orgs/:orgId/mer-platform/delivery-zones/:zoneId`
- `DELETE /api/v1/orgs/:orgId/mer-platform/delivery-zones/:zoneId`
- `GET /api/v1/public/mer-platform/:siteKey/content`
- `GET /api/v1/public/mer-platform/:siteKey/items/:kind`
- `POST /api/v1/public/mer-platform/:siteKey/submissions`
- `GET /api/v1/public/mer-platform/:siteKey/media/:mediaId`
- `GET /api/v1/public/mer-platform/:siteKey/seo`
- `GET /api/v1/public/mer-platform/:siteKey/composer/options`
- `POST /api/v1/public/mer-platform/:siteKey/composer/compose`
- `GET /api/v1/public/mer-platform/:siteKey/catalog/products`
- `GET /api/v1/public/mer-platform/:siteKey/catalog/products/:slug`
- `GET /api/v1/public/mer-platform/:siteKey/catalog/taxonomy`
- `GET /api/v1/public/mer-platform/:siteKey/classifieds/categories`
- `GET /api/v1/public/mer-platform/:siteKey/classifieds/listings`
- `GET /api/v1/public/mer-platform/:siteKey/classifieds/listings/:slug`
- `POST /api/v1/public/mer-platform/:siteKey/classifieds/listings`
- `POST /api/v1/public/mer-platform/:siteKey/classifieds/listings/:slug/report`
- `POST /api/v1/public/mer-platform/:siteKey/orders/track`
- `GET /api/v1/public/mer-platform/:siteKey/sitemap-slugs`
- `POST /api/v1/public/mer-platform/:siteKey/tech/cart`
- `GET /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId`
- `POST /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId/items`
- `PATCH /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId/items/:itemId`
- `DELETE /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId/items/:itemId`
- `POST /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId/clear`
- `POST /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId/coupon`
- `DELETE /api/v1/public/mer-platform/:siteKey/tech/cart/:cartId/coupon`
- `POST /api/v1/public/mer-platform/:siteKey/tech/checkout/quote`
- `POST /api/v1/public/mer-platform/:siteKey/tech/checkout`
- `GET /api/v1/public/mer-platform/:siteKey/tech/checkout/:sessionId`
- `PATCH /api/v1/public/mer-platform/:siteKey/tech/checkout/:sessionId`
- `POST /api/v1/public/mer-platform/:siteKey/tech/checkout/:sessionId/place-order`
- `POST /api/v1/public/mer-platform/:siteKey/tech/checkout/:sessionId/cancel`
- `GET /api/v1/public/mer-platform/:siteKey/tech/products/:slug/reviews`
- `POST /api/v1/public/mer-platform/:siteKey/tech/products/:slug/reviews`
- `GET /api/v1/public/mer-platform/:siteKey/tech/wishlist`
- `POST /api/v1/public/mer-platform/:siteKey/tech/wishlist`
- `POST /api/v1/public/mer-platform/:siteKey/tech/wishlist/remove`
- `POST /api/v1/public/mer-platform/:siteKey/tech/wishlist/move-to-cart`
- `GET /api/v1/public/mer-platform/:siteKey/tech/compare`
- `POST /api/v1/public/mer-platform/:siteKey/tech/compare`
- `POST /api/v1/public/mer-platform/:siteKey/tech/compare/remove`
- `POST /api/v1/public/mer-platform/:siteKey/tech/compare/clear`
- `GET /api/v1/public/mer-platform/:siteKey/food/delivery-zones`
- `POST /api/v1/public/mer-platform/:siteKey/food/quote`
- `POST /api/v1/public/mer-platform/:siteKey/food/orders`
- `POST /api/v1/public/mer-platform/:siteKey/food/orders/track`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [content-cms](content-cms.md), [platform-seo](platform-seo.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/mer-platform/`
- Admin: menu `/modules/mer-platform/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/mer-platform/`, `tests/frontend-api/modules/mer-platform/`

[← Mục lục tài liệu](../index.md)
