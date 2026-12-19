# Commerce Checkout — Commerce Checkout — Thanh toán một bước

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `commerce-checkout` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Thanh toán một bước kiểu Botble: thông tin khách, địa chỉ, vận chuyển và thanh toán trên một trang, đặt hàng chống trùng.

## Chức năng chính

- Phiên thanh toán từ giỏ hàng hoặc mua ngay, hỗ trợ khách vãng lai không cần tài khoản
- Thông tin khách và địa chỉ giao hàng, kiểm tra số điện thoại Việt Nam
- Chọn phương thức vận chuyển và thanh toán: COD, QR ngân hàng, ví, cổng thanh toán, chuyển khoản
- Tổng đơn tính phía máy chủ: tạm tính, giảm giá, phí vận chuyển, thuế
- Đặt hàng idempotent: gửi lại cùng khóa không tạo đơn trùng, tự tạo đơn và dòng giao dịch đầu tiên

## API

**7 route**, base `/api/v1/orgs/:orgId/commerce-checkout` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `admin` | 2 | `GET /api/v1/orgs/:orgId/commerce-checkout/admin/sessions` |
| `sessions` | 5 | `POST /api/v1/orgs/:orgId/commerce-checkout/sessions` |

<details><summary>Toàn bộ 7 route</summary>

- `POST /api/v1/orgs/:orgId/commerce-checkout/sessions`
- `GET /api/v1/orgs/:orgId/commerce-checkout/sessions/:sessionId`
- `PATCH /api/v1/orgs/:orgId/commerce-checkout/sessions/:sessionId`
- `POST /api/v1/orgs/:orgId/commerce-checkout/sessions/:sessionId/place-order`
- `POST /api/v1/orgs/:orgId/commerce-checkout/sessions/:sessionId/cancel`
- `GET /api/v1/orgs/:orgId/commerce-checkout/admin/sessions`
- `GET /api/v1/orgs/:orgId/commerce-checkout/admin/dashboard`

</details>

## Phụ thuộc

- Phụ thuộc: [commerce-cart](commerce-cart.md), [commerce-orders](commerce-orders.md), [commerce-transactions](commerce-transactions.md), [commerce-shipping-tax](commerce-shipping-tax.md), [commerce-promotions](commerce-promotions.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/commerce-checkout/`
- Admin: menu `/modules/commerce-checkout/dashboard` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/commerce-checkout/`, `tests/frontend-api/modules/commerce-checkout/`

[← Mục lục tài liệu](../index.md)
