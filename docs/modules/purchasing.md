# Purchasing — Mua hàng

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `purchasing` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Phụ trách phía mua của chuỗi cung ứng: nhà cung cấp, đơn mua hàng và phiếu nhập hàng. Khi nhập hàng, tồn đi vào qua sổ tồn kho và sự kiện nhập hàng để tài chính lập công nợ phải trả; module này không tự sửa sổ kho hay sổ tiền.

## Chức năng chính

- Hồ sơ nhà cung cấp kèm điều khoản thanh toán
- Đơn mua hàng theo vòng đời nháp → đã duyệt → nhập một phần → đã nhập/đã hủy, từng dòng có số lượng, giá mua và VAT đầu vào
- Nhập hàng theo đơn đã duyệt, chặn nhập vượt số lượng đặt trước khi tồn kho thay đổi, xem lịch sử phiếu nhập
- Gợi ý mua hàng và phiếu nhập nháp
- Báo giá nhà cung cấp, so sánh báo giá và cảnh báo biến động giá mua
- Hóa đơn mua hàng và đối chiếu hóa đơn với đơn/phiếu nhập (match)

## API

**26 route**, base `/api/v1/orgs/:orgId/purchasing` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `draft-receipts` | 1 | `GET /api/v1/orgs/:orgId/purchasing/draft-receipts` |
| `invoices` | 4 | `POST /api/v1/orgs/:orgId/purchasing/invoices` |
| `orders` | 8 | `POST /api/v1/orgs/:orgId/purchasing/orders` |
| `price-alerts` | 1 | `GET /api/v1/orgs/:orgId/purchasing/price-alerts` |
| `quotes` | 3 | `POST /api/v1/orgs/:orgId/purchasing/quotes` |
| `receipts` | 2 | `GET /api/v1/orgs/:orgId/purchasing/receipts` |
| `suggestions` | 2 | `GET /api/v1/orgs/:orgId/purchasing/suggestions` |
| `suppliers` | 5 | `POST /api/v1/orgs/:orgId/purchasing/suppliers` |

<details><summary>Toàn bộ 26 route</summary>

- `POST /api/v1/orgs/:orgId/purchasing/suppliers`
- `GET /api/v1/orgs/:orgId/purchasing/suppliers`
- `GET /api/v1/orgs/:orgId/purchasing/suppliers/:supplierId`
- `PATCH /api/v1/orgs/:orgId/purchasing/suppliers/:supplierId`
- `POST /api/v1/orgs/:orgId/purchasing/orders`
- `GET /api/v1/orgs/:orgId/purchasing/orders`
- `GET /api/v1/orgs/:orgId/purchasing/orders/:orderId`
- `POST /api/v1/orgs/:orgId/purchasing/orders/:orderId/approve`
- `POST /api/v1/orgs/:orgId/purchasing/orders/:orderId/cancel`
- `POST /api/v1/orgs/:orgId/purchasing/orders/:orderId/receipts`
- `GET /api/v1/orgs/:orgId/purchasing/receipts`
- `GET /api/v1/orgs/:orgId/purchasing/receipts/:receiptId`
- `GET /api/v1/orgs/:orgId/purchasing/draft-receipts`
- `GET /api/v1/orgs/:orgId/purchasing/suggestions`
- `POST /api/v1/orgs/:orgId/purchasing/suggestions`
- `POST /api/v1/orgs/:orgId/purchasing/quotes`
- `GET /api/v1/orgs/:orgId/purchasing/quotes`
- `GET /api/v1/orgs/:orgId/purchasing/quotes/compare`
- `GET /api/v1/orgs/:orgId/purchasing/price-alerts`
- `POST /api/v1/orgs/:orgId/purchasing/invoices`
- `GET /api/v1/orgs/:orgId/purchasing/invoices`
- `GET /api/v1/orgs/:orgId/purchasing/invoices/:invoiceId`
- `POST /api/v1/orgs/:orgId/purchasing/invoices/:invoiceId/match`
- `DELETE /api/v1/orgs/:orgId/purchasing/suppliers/:supplierId`
- `PATCH /api/v1/orgs/:orgId/purchasing/orders/:orderId`
- `DELETE /api/v1/orgs/:orgId/purchasing/orders/:orderId`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md)
- Module khác phụ thuộc vào module này: [supplier-portal](supplier-portal.md), [ai-copilot](ai-copilot.md), [reporting-alerts](reporting-alerts.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/supply/modules/purchasing/`
- Admin: menu `/modules/purchasing/orders` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/purchasing/`, `tests/frontend-api/modules/purchasing/`

[← Mục lục tài liệu](../index.md)
