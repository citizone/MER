# Commerce Promotions — Commerce Promotions — Khuyến mãi

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-promotions` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Khuyến mãi bán hàng kiểu Botble: coupon, khuyến mãi tự động và flash sale có kiểm soát lượt dùng, không bán vượt số lượng.

## Chức năng chính

- Mã giảm giá phần trăm hoặc số tiền, đơn tối thiểu, giảm tối đa, giới hạn lượt dùng tổng và mỗi khách
- Kiểm tra mã khi thanh toán và ghi nhận lượt dùng idempotent theo đơn hàng
- Khuyến mãi tự động theo ngưỡng đơn: giảm phần trăm/số tiền hoặc miễn phí vận chuyển
- Flash sale theo sản phẩm với giá sale, số lượng giới hạn, chặn bán vượt và hoàn số lượng khi hủy đơn

## API

**22 route**, base `/api/v1/orgs/:orgId/commerce-promotions` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `coupons` | 8 | `POST /api/v1/orgs/:orgId/commerce-promotions/coupons/validate` |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/commerce-promotions/dashboard` |
| `flash-sales` | 7 | `POST /api/v1/orgs/:orgId/commerce-promotions/flash-sales` |
| `promotions` | 6 | `POST /api/v1/orgs/:orgId/commerce-promotions/promotions/evaluate` |

<details><summary>Toàn bộ 22 route</summary>

- `GET /api/v1/orgs/:orgId/commerce-promotions/dashboard`
- `POST /api/v1/orgs/:orgId/commerce-promotions/coupons/validate`
- `POST /api/v1/orgs/:orgId/commerce-promotions/coupons/redeem`
- `GET /api/v1/orgs/:orgId/commerce-promotions/coupons/redemptions`
- `POST /api/v1/orgs/:orgId/commerce-promotions/coupons`
- `GET /api/v1/orgs/:orgId/commerce-promotions/coupons`
- `GET /api/v1/orgs/:orgId/commerce-promotions/coupons/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-promotions/coupons/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-promotions/coupons/:id`
- `POST /api/v1/orgs/:orgId/commerce-promotions/promotions/evaluate`
- `POST /api/v1/orgs/:orgId/commerce-promotions/promotions`
- `GET /api/v1/orgs/:orgId/commerce-promotions/promotions`
- `GET /api/v1/orgs/:orgId/commerce-promotions/promotions/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-promotions/promotions/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-promotions/promotions/:id`
- `POST /api/v1/orgs/:orgId/commerce-promotions/flash-sales`
- `GET /api/v1/orgs/:orgId/commerce-promotions/flash-sales`
- `GET /api/v1/orgs/:orgId/commerce-promotions/flash-sales/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-promotions/flash-sales/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-promotions/flash-sales/:id`
- `POST /api/v1/orgs/:orgId/commerce-promotions/flash-sales/:id/claim`
- `POST /api/v1/orgs/:orgId/commerce-promotions/flash-sales/:id/release`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md)
- Module khác phụ thuộc vào module này: [commerce-checkout](commerce-checkout.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-promotions/`
- Admin: menu `/modules/commerce-promotions/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-promotions/`, `tests/frontend-api/modules/commerce-promotions/`

[← Mục lục tài liệu](../index.md)
