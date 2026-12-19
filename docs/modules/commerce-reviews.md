# Commerce Reviews — Commerce Reviews — Đánh giá & Yêu thích

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-reviews` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Đánh giá sản phẩm, yêu thích và so sánh kiểu Botble để khách tin tưởng và chọn hàng nhanh hơn.

## Chức năng chính

- Đánh giá sản phẩm 1-5 sao kèm hình ảnh, cờ mua hàng đã xác thực theo đơn
- Kiểm duyệt chờ duyệt/đã duyệt/từ chối và phản hồi của cửa hàng
- Tổng hợp điểm đánh giá theo sản phẩm: trung bình, phân bố sao, số đánh giá đã xác thực
- Danh sách yêu thích theo khách hoặc token khách vãng lai, chuyển sang giỏ hàng
- So sánh tối đa 4 sản phẩm

## API

**17 route**, base `/api/v1/orgs/:orgId/commerce-reviews` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `compare` | 4 | `GET /api/v1/orgs/:orgId/commerce-reviews/compare` |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/commerce-reviews/dashboard` |
| `products` | 1 | `GET /api/v1/orgs/:orgId/commerce-reviews/products/:productId/summary` |
| `reviews` | 7 | `POST /api/v1/orgs/:orgId/commerce-reviews/reviews` |
| `wishlist` | 4 | `GET /api/v1/orgs/:orgId/commerce-reviews/wishlist` |

<details><summary>Toàn bộ 17 route</summary>

- `GET /api/v1/orgs/:orgId/commerce-reviews/dashboard`
- `POST /api/v1/orgs/:orgId/commerce-reviews/reviews`
- `GET /api/v1/orgs/:orgId/commerce-reviews/reviews`
- `GET /api/v1/orgs/:orgId/commerce-reviews/reviews/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-reviews/reviews/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-reviews/reviews/:id`
- `POST /api/v1/orgs/:orgId/commerce-reviews/reviews/:id/moderate`
- `POST /api/v1/orgs/:orgId/commerce-reviews/reviews/:id/reply`
- `GET /api/v1/orgs/:orgId/commerce-reviews/products/:productId/summary`
- `GET /api/v1/orgs/:orgId/commerce-reviews/wishlist`
- `POST /api/v1/orgs/:orgId/commerce-reviews/wishlist`
- `DELETE /api/v1/orgs/:orgId/commerce-reviews/wishlist`
- `POST /api/v1/orgs/:orgId/commerce-reviews/wishlist/move-to-cart`
- `GET /api/v1/orgs/:orgId/commerce-reviews/compare`
- `POST /api/v1/orgs/:orgId/commerce-reviews/compare`
- `DELETE /api/v1/orgs/:orgId/commerce-reviews/compare`
- `POST /api/v1/orgs/:orgId/commerce-reviews/compare/clear`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md), [commerce-orders](commerce-orders.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-reviews/`
- Admin: menu `/modules/commerce-reviews/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-reviews/`, `tests/frontend-api/modules/commerce-reviews/`

[← Mục lục tài liệu](../index.md)
