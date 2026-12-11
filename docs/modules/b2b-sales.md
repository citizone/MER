# B2B Sales — Bán sỉ B2B

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `b2b-sales` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý bán hàng doanh nghiệp theo thỏa thuận, từ báo giá, giao hàng đến hóa đơn công nợ và theo dõi thanh toán.

## Chức năng chính

- Bảng giá theo phân khúc khách hàng và giá mặc định từng SKU
- Báo giá gửi khách, khách xác nhận và yêu cầu ký xác nhận
- Tạo đơn từ báo giá đã chấp nhận và giao hàng xuất kho đủ số lượng
- Xuất hóa đơn bán chịu, tạo khoản phải thu và theo dõi đến khi thanh toán đủ
- Thiết lập điều khoản, hạn mức tín dụng và xem tình trạng tín dụng khách hàng
- Danh mục và đặt hàng dành cho đại lý

## API

**21 route**, base `/api/v1/orgs/:orgId/b2b` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `customers` | 2 | `POST /api/v1/orgs/:orgId/b2b/customers/:customerId/credit-terms` |
| `dealer` | 3 | `GET /api/v1/orgs/:orgId/b2b/dealer/catalog` |
| `invoices` | 2 | `GET /api/v1/orgs/:orgId/b2b/invoices` |
| `orders` | 4 | `GET /api/v1/orgs/:orgId/b2b/orders` |
| `price-list` | 2 | `POST /api/v1/orgs/:orgId/b2b/price-list` |
| `quotations` | 8 | `POST /api/v1/orgs/:orgId/b2b/quotations` |

<details><summary>Toàn bộ 21 route</summary>

- `POST /api/v1/orgs/:orgId/b2b/price-list`
- `GET /api/v1/orgs/:orgId/b2b/price-list`
- `POST /api/v1/orgs/:orgId/b2b/quotations`
- `GET /api/v1/orgs/:orgId/b2b/quotations`
- `GET /api/v1/orgs/:orgId/b2b/quotations/:quotationId`
- `POST /api/v1/orgs/:orgId/b2b/quotations/:quotationId/send`
- `POST /api/v1/orgs/:orgId/b2b/quotations/:quotationId/accept`
- `POST /api/v1/orgs/:orgId/b2b/quotations/:quotationId/orders`
- `GET /api/v1/orgs/:orgId/b2b/orders`
- `GET /api/v1/orgs/:orgId/b2b/orders/:orderId`
- `POST /api/v1/orgs/:orgId/b2b/orders/:orderId/deliver`
- `POST /api/v1/orgs/:orgId/b2b/orders/:orderId/invoices`
- `GET /api/v1/orgs/:orgId/b2b/invoices`
- `GET /api/v1/orgs/:orgId/b2b/invoices/:invoiceId`
- `POST /api/v1/orgs/:orgId/b2b/quotations/:quotationId/customer-decision`
- `POST /api/v1/orgs/:orgId/b2b/quotations/:quotationId/signature-request`
- `POST /api/v1/orgs/:orgId/b2b/customers/:customerId/credit-terms`
- `GET /api/v1/orgs/:orgId/b2b/customers/:customerId/credit`
- `GET /api/v1/orgs/:orgId/b2b/dealer/catalog`
- `POST /api/v1/orgs/:orgId/b2b/dealer/orders`
- `GET /api/v1/orgs/:orgId/b2b/dealer/orders`

</details>

## Phụ thuộc

- Phụ thuộc: [customer-crm](customer-crm.md), [catalog-inventory](catalog-inventory.md), [finance-receivables](finance-receivables.md), [accounting](accounting.md)
- Module khác phụ thuộc vào module này: [delivery-cod](delivery-cod.md), [customer-self-service](customer-self-service.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/b2b-sales/`
- Admin: menu `/modules/b2b-sales/quotations` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/b2b-sales/`, `tests/frontend-api/modules/b2b-sales/`

[← Mục lục tài liệu](../index.md)
