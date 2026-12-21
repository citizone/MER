# Catalog & Inventory — Danh mục sản phẩm

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `catalog` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý dữ liệu gốc sản phẩm theo từng tenant (SKU, tên, trạng thái) làm nền cho storefront/SEO và các module bán hàng tham chiếu theo mã sản phẩm. Đây là bản ghi chuẩn của hàng hóa bán lẻ, gồm thương hiệu, danh mục, thuộc tính và biến thể.

## Chức năng chính

- Tạo, sửa, đóng mềm (soft-close) sản phẩm; chặn trùng SKU trong cùng tenant, tìm kiếm và lọc theo trạng thái có phân trang
- Biến thể sản phẩm có SKU riêng, tổ hợp thuộc tính, giá bán và giá so sánh; SKU biến thể dùng chung không gian SKU với sản phẩm
- Gắn thương hiệu, danh mục và giá trị thuộc tính có cấu trúc cho sản phẩm
- Phân loại hàng mới/hàng đã qua sử dụng, hạng A–D và thời hạn bảo hành riêng cho sản phẩm/biến thể
- Tìm kiếm sản phẩm, bộ lọc facets và quy tắc sinh SKU (sku-rules)
- Báo giá cấu hình (build-quote), kiểm tra khả dụng combo và quy đổi số lượng

## API

**38 route**, base `/api/v1/orgs/:orgId/products` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:productId` | 18 | `GET /api/v1/orgs/:orgId/products/:productId` |
| `(gốc)` | 2 | `GET /api/v1/orgs/:orgId/products` |
| `bootstrap` | 1 | `POST /api/v1/orgs/:orgId/products/bootstrap` |
| `export.csv` | 1 | `GET /api/v1/orgs/:orgId/products/export.csv` |
| `facets` | 1 | `GET /api/v1/orgs/:orgId/products/facets` |
| `import` | 1 | `POST /api/v1/orgs/:orgId/products/import` |
| `options` | 4 | `GET /api/v1/orgs/:orgId/products/options` |
| `reviews` | 3 | `GET /api/v1/orgs/:orgId/products/reviews` |
| `search` | 1 | `GET /api/v1/orgs/:orgId/products/search` |
| `sku-rules` | 2 | `POST /api/v1/orgs/:orgId/products/sku-rules` |
| `taxonomies` | 4 | `GET /api/v1/orgs/:orgId/products/taxonomies/:kind` |

<details><summary>Toàn bộ 38 route</summary>

- `GET /api/v1/orgs/:orgId/products`
- `GET /api/v1/orgs/:orgId/products/:productId`
- `POST /api/v1/orgs/:orgId/products`
- `PATCH /api/v1/orgs/:orgId/products/:productId`
- `DELETE /api/v1/orgs/:orgId/products/:productId`
- `GET /api/v1/orgs/:orgId/products/:productId/variants`
- `POST /api/v1/orgs/:orgId/products/:productId/variants`
- `GET /api/v1/orgs/:orgId/products/:productId/variants/:variantId`
- `PATCH /api/v1/orgs/:orgId/products/:productId/variants/:variantId`
- `DELETE /api/v1/orgs/:orgId/products/:productId/variants/:variantId`
- `POST /api/v1/orgs/:orgId/products/bootstrap`
- `GET /api/v1/orgs/:orgId/products/export.csv`
- `POST /api/v1/orgs/:orgId/products/import`
- `GET /api/v1/orgs/:orgId/products/options`
- `POST /api/v1/orgs/:orgId/products/options`
- `PATCH /api/v1/orgs/:orgId/products/options/:optionId`
- `DELETE /api/v1/orgs/:orgId/products/options/:optionId`
- `GET /api/v1/orgs/:orgId/products/taxonomies/:kind`
- `POST /api/v1/orgs/:orgId/products/taxonomies/:kind`
- `PATCH /api/v1/orgs/:orgId/products/taxonomies/:kind/:itemId`
- `DELETE /api/v1/orgs/:orgId/products/taxonomies/:kind/:itemId`
- `GET /api/v1/orgs/:orgId/products/reviews`
- `PATCH /api/v1/orgs/:orgId/products/reviews/:reviewId`
- `DELETE /api/v1/orgs/:orgId/products/reviews/:reviewId`
- `PUT /api/v1/orgs/:orgId/products/:productId/build-spec`
- `PUT /api/v1/orgs/:orgId/products/:productId/combo-spec`
- `POST /api/v1/orgs/:orgId/products/:productId/duplicate`
- `POST /api/v1/orgs/:orgId/products/:productId/variants/generate`
- `GET /api/v1/orgs/:orgId/products/:productId/reviews`
- `POST /api/v1/orgs/:orgId/products/:productId/reviews`
- `GET /api/v1/orgs/:orgId/products/:productId/rating-summary`
- `GET /api/v1/orgs/:orgId/products/search`
- `GET /api/v1/orgs/:orgId/products/facets`
- `POST /api/v1/orgs/:orgId/products/:productId/build-quote`
- `POST /api/v1/orgs/:orgId/products/sku-rules`
- `GET /api/v1/orgs/:orgId/products/sku-rules`
- `GET /api/v1/orgs/:orgId/products/:productId/combo-availability`
- `POST /api/v1/orgs/:orgId/products/:productId/convert-quantity`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: [product-seo](product-seo.md), [catalog-inventory](catalog-inventory.md), [pos-sales](pos-sales.md), [product-pim](product-pim.md), [commerce-cart](commerce-cart.md), [commerce-shipping-tax](commerce-shipping-tax.md), [commerce-promotions](commerce-promotions.md), [commerce-reviews](commerce-reviews.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/catalog/`
- Admin: menu `/modules/catalog/products` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/catalog/`, `tests/frontend-api/modules/catalog/`

[← Mục lục tài liệu](../index.md)
