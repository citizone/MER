# Product SEO — SEO sản phẩm

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `product-seo` | E — Sản phẩm, kho & chuỗi cung ứng | extended | growth, business, enterprise |

## Nhiệm vụ

Vận hành pipeline SEO cho storefront công khai: từ một bản ghi sản phẩm đã xuất bản sinh trang index được, dữ liệu có cấu trúc, feed và sitemap luôn đồng bộ. Bao phủ sản phẩm, danh mục, thẻ, thương hiệu và trang thu cũ đổi mới theo chuẩn Google.

## Chức năng chính

- Xuất bản/gỡ xuất bản hồ sơ sản phẩm công khai, quản lý slug tiếng Việt không dấu, duy nhất theo tenant, đổi slug tự tạo chuyển hướng 301 một bước
- Trang danh mục dạng cây, thẻ (tags) và thương hiệu; thẻ chỉ index khi có từ 3 sản phẩm đã xuất bản, dưới ngưỡng thì noindex
- Sinh metadata, canonical, hreflang và JSON-LD (Product, BreadcrumbList, ItemList, Organization, WebSite)
- Sitemap index và sitemap con theo loại, robots.txt và feed Google Merchant Center kèm báo lỗi từng mục
- Kiểm toán SEO theo điểm (thiếu/trùng tiêu đề, ảnh/alt, GTIN/MPN, danh mục rỗng, thẻ mỏng)
- Đăng ký storefront theo tenant, sửa metadata hàng loạt, cảnh báo lưu lượng và tự sửa lỗi feed

## API

**26 route**, base `/api/v1/orgs/:orgId/product-seo` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:storefront` | 9 | `GET /api/v1/public/:storefront/products/:slug` |
| `audit` | 1 | `GET /api/v1/orgs/:orgId/product-seo/audit` |
| `brands` | 2 | `POST /api/v1/orgs/:orgId/product-seo/brands` |
| `bulk-metadata` | 1 | `POST /api/v1/orgs/:orgId/product-seo/bulk-metadata` |
| `categories` | 2 | `GET /api/v1/orgs/:orgId/product-seo/categories` |
| `feed-auto-fix` | 1 | `POST /api/v1/orgs/:orgId/product-seo/feed-auto-fix` |
| `products` | 4 | `POST /api/v1/orgs/:orgId/product-seo/products/:productId/publish` |
| `storefronts` | 2 | `POST /api/v1/orgs/:orgId/product-seo/storefronts` |
| `tags` | 1 | `GET /api/v1/orgs/:orgId/product-seo/tags` |
| `trade-in` | 2 | `PUT /api/v1/orgs/:orgId/product-seo/trade-in/config` |
| `traffic-alerts` | 1 | `POST /api/v1/orgs/:orgId/product-seo/traffic-alerts` |

<details><summary>Toàn bộ 26 route</summary>

- `POST /api/v1/orgs/:orgId/product-seo/products/:productId/publish`
- `POST /api/v1/orgs/:orgId/product-seo/products/:productId/unpublish`
- `PUT /api/v1/orgs/:orgId/product-seo/products/:productId/slug`
- `GET /api/v1/orgs/:orgId/product-seo/audit`
- `GET /api/v1/orgs/:orgId/product-seo/products`
- `GET /api/v1/orgs/:orgId/product-seo/categories`
- `GET /api/v1/orgs/:orgId/product-seo/tags`
- `POST /api/v1/orgs/:orgId/product-seo/storefronts`
- `GET /api/v1/orgs/:orgId/product-seo/storefronts/:slug`
- `GET /api/v1/orgs/:orgId/product-seo/categories/:categoryId/sitelink-fitness`
- `POST /api/v1/orgs/:orgId/product-seo/brands`
- `GET /api/v1/orgs/:orgId/product-seo/brands`
- `PUT /api/v1/orgs/:orgId/product-seo/trade-in/config`
- `GET /api/v1/orgs/:orgId/product-seo/trade-in/config`
- `GET /api/v1/public/:storefront/products/:slug`
- `GET /api/v1/public/:storefront/categories/:slug`
- `GET /api/v1/public/:storefront/tags/:slug`
- `GET /api/v1/public/:storefront/brands/:slug`
- `GET /api/v1/public/:storefront/trade-in`
- `GET /api/v1/public/:storefront/sitemap.xml`
- `GET /api/v1/public/:storefront/sitemaps/:fileName`
- `GET /api/v1/public/:storefront/robots.txt`
- `GET /api/v1/public/:storefront/feeds/google-merchant.xml`
- `POST /api/v1/orgs/:orgId/product-seo/bulk-metadata`
- `POST /api/v1/orgs/:orgId/product-seo/traffic-alerts`
- `POST /api/v1/orgs/:orgId/product-seo/feed-auto-fix`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md)
- Module khác phụ thuộc vào module này: [omnichannel](omnichannel.md), [platform-seo](platform-seo.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/product-seo/`
- Admin: menu `/modules/product-seo/root` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/product-seo/`, `tests/frontend-api/modules/product-seo/`

[← Mục lục tài liệu](../index.md)
