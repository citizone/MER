# Commerce Shipping & Tax — Commerce Shipping & Tax — Vận chuyển & Thuế

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-shipping-tax` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Cấu hình vận chuyển và thuế kiểu Botble cho checkout: vùng, phương thức tính phí, báo giá giao hàng và lớp thuế theo tỉnh.

## Chức năng chính

- Vùng vận chuyển theo tỉnh/thành, phương thức toàn quốc hoặc theo vùng
- Phí cố định, miễn phí vận chuyển theo ngưỡng đơn, tính theo trọng lượng, theo giá trị đơn
- Báo giá vận chuyển khi thanh toán: phương thức khả dụng kèm phí, rẻ nhất trước
- Lớp thuế với thuế suất mặc định và thuế suất riêng theo tỉnh
- Tính thuế đã gồm trong giá hoặc cộng thêm ngoài giá

## API

**18 route**, base `/api/v1/orgs/:orgId/commerce-shipping-tax` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `dashboard` | 1 | `GET /api/v1/orgs/:orgId/commerce-shipping-tax/dashboard` |
| `methods` | 5 | `POST /api/v1/orgs/:orgId/commerce-shipping-tax/methods` |
| `quote` | 1 | `POST /api/v1/orgs/:orgId/commerce-shipping-tax/quote` |
| `tax` | 1 | `POST /api/v1/orgs/:orgId/commerce-shipping-tax/tax/calculate` |
| `tax-classes` | 5 | `POST /api/v1/orgs/:orgId/commerce-shipping-tax/tax-classes` |
| `zones` | 5 | `POST /api/v1/orgs/:orgId/commerce-shipping-tax/zones` |

<details><summary>Toàn bộ 18 route</summary>

- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/dashboard`
- `POST /api/v1/orgs/:orgId/commerce-shipping-tax/quote`
- `POST /api/v1/orgs/:orgId/commerce-shipping-tax/tax/calculate`
- `POST /api/v1/orgs/:orgId/commerce-shipping-tax/zones`
- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/zones`
- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/zones/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-shipping-tax/zones/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-shipping-tax/zones/:id`
- `POST /api/v1/orgs/:orgId/commerce-shipping-tax/methods`
- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/methods`
- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/methods/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-shipping-tax/methods/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-shipping-tax/methods/:id`
- `POST /api/v1/orgs/:orgId/commerce-shipping-tax/tax-classes`
- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/tax-classes`
- `GET /api/v1/orgs/:orgId/commerce-shipping-tax/tax-classes/:id`
- `PATCH /api/v1/orgs/:orgId/commerce-shipping-tax/tax-classes/:id`
- `DELETE /api/v1/orgs/:orgId/commerce-shipping-tax/tax-classes/:id`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md)
- Module khác phụ thuộc vào module này: [commerce-checkout](commerce-checkout.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-shipping-tax/`
- Admin: menu `/modules/commerce-shipping-tax/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-shipping-tax/`, `tests/frontend-api/modules/commerce-shipping-tax/`

[← Mục lục tài liệu](../index.md)
