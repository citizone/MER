# Commerce Cart — Commerce Cart — Giỏ hàng

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-cart` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Giỏ hàng kiểu Botble cho khách vãng lai và khách hàng: thêm/sửa/xóa dòng, coupon, gộp giỏ khi đăng nhập, giỏ bỏ quên và khôi phục.

## Chức năng chính

- Giỏ khách vãng lai bằng token và giỏ khách hàng, gộp giỏ guest vào customer khi đăng nhập
- Thêm, cập nhật số lượng, xóa dòng, xóa toàn bộ giỏ; gộp dòng trùng sản phẩm/biến thể
- Tổng tiền tính phía máy chủ, áp/gỡ mã giảm giá với mức giảm xem trước
- Đánh dấu giỏ bỏ quên sau thời gian chờ, token khôi phục giỏ, danh sách giỏ bỏ quên cho admin
- Dashboard giỏ hàng: tổng, đang hoạt động, bỏ quên, đã chuyển thành đơn, giá trị trung bình

## API

**15 route**, base `/api/v1/orgs/:orgId/commerce-cart` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `admin` | 5 | `GET /api/v1/orgs/:orgId/commerce-cart/admin/carts` |
| `carts` | 10 | `POST /api/v1/orgs/:orgId/commerce-cart/carts` |

<details><summary>Toàn bộ 15 route</summary>

- `POST /api/v1/orgs/:orgId/commerce-cart/carts`
- `GET /api/v1/orgs/:orgId/commerce-cart/carts/:cartId`
- `POST /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/items`
- `PATCH /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/items/:itemId`
- `DELETE /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/items/:itemId`
- `POST /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/clear`
- `POST /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/coupon`
- `DELETE /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/coupon`
- `POST /api/v1/orgs/:orgId/commerce-cart/carts/:cartId/merge`
- `POST /api/v1/orgs/:orgId/commerce-cart/carts/recover`
- `GET /api/v1/orgs/:orgId/commerce-cart/admin/carts`
- `GET /api/v1/orgs/:orgId/commerce-cart/admin/carts/:cartId`
- `GET /api/v1/orgs/:orgId/commerce-cart/admin/abandoned`
- `GET /api/v1/orgs/:orgId/commerce-cart/admin/dashboard`
- `POST /api/v1/orgs/:orgId/commerce-cart/admin/sweep-abandoned`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md)
- Module khác phụ thuộc vào module này: [commerce-checkout](commerce-checkout.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-cart/`
- Admin: menu `/modules/commerce-cart/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-cart/`, `tests/frontend-api/modules/commerce-cart/`

[← Mục lục tài liệu](../index.md)
