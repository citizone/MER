# Integrations & Invoicing — Tích hợp & Hoá đơn điện tử

[← Mục lục tài liệu](../index.md) · Nhóm C — Tài chính & kế toán

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `integrations-invoicing` | C — Tài chính & kế toán | extended | growth, business, enterprise |

## Nhiệm vụ

Mô hình hoá những gì diễn ra ngoài quầy thu ngân: giao dịch cổng thanh toán sau mỗi khoản thẻ/QR/ví, đối soát với sao kê nhà cung cấp, và hoá đơn điện tử lập từ chứng từ gốc, phát hành qua bộ chuyển đổi nhà cung cấp.

## Chức năng chính

- Cấu hình nhà cung cấp tích hợp theo doanh nghiệp, duy nhất theo loại và nhà cung cấp
- Sổ giao dịch thanh toán thẻ/QR/ví/chuyển khoản, chống trùng theo mã tham chiếu nhà cung cấp
- Vòng đời giao dịch chờ, thành công, thất bại và hoàn tiền một phần/toàn phần
- Đối soát sao kê nhà cung cấp: khớp, thiếu ở hệ thống, thiếu ở nhà cung cấp, lệch số tiền
- Hoá đơn điện tử: lập nháp từ chứng từ gốc, phát hành, huỷ, thay thế, tra cứu theo số
- Máy tính tiền kết nối thuế: đăng ký máy và lô truyền dữ liệu, thử lại khi lỗi

## API

**25 route**, base `/api/v1/orgs/:orgId/integrations` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `cash-registers` | 8 | `POST /api/v1/orgs/:orgId/integrations/cash-registers` |
| `einvoices` | 7 | `POST /api/v1/orgs/:orgId/integrations/einvoices` |
| `payments` | 7 | `POST /api/v1/orgs/:orgId/integrations/payments` |
| `providers` | 3 | `POST /api/v1/orgs/:orgId/integrations/providers` |

<details><summary>Toàn bộ 25 route</summary>

- `POST /api/v1/orgs/:orgId/integrations/providers`
- `GET /api/v1/orgs/:orgId/integrations/providers`
- `PATCH /api/v1/orgs/:orgId/integrations/providers/:providerId`
- `POST /api/v1/orgs/:orgId/integrations/payments`
- `GET /api/v1/orgs/:orgId/integrations/payments`
- `GET /api/v1/orgs/:orgId/integrations/payments/:transactionId`
- `POST /api/v1/orgs/:orgId/integrations/payments/:transactionId/succeed`
- `POST /api/v1/orgs/:orgId/integrations/payments/:transactionId/fail`
- `POST /api/v1/orgs/:orgId/integrations/payments/:transactionId/refund`
- `POST /api/v1/orgs/:orgId/integrations/payments/reconcile`
- `POST /api/v1/orgs/:orgId/integrations/einvoices`
- `GET /api/v1/orgs/:orgId/integrations/einvoices`
- `GET /api/v1/orgs/:orgId/integrations/einvoices/by-number/:number`
- `GET /api/v1/orgs/:orgId/integrations/einvoices/:einvoiceId`
- `POST /api/v1/orgs/:orgId/integrations/einvoices/:einvoiceId/issue`
- `POST /api/v1/orgs/:orgId/integrations/einvoices/:einvoiceId/cancel`
- `POST /api/v1/orgs/:orgId/integrations/einvoices/:einvoiceId/replace`
- `POST /api/v1/orgs/:orgId/integrations/cash-registers`
- `GET /api/v1/orgs/:orgId/integrations/cash-registers`
- `GET /api/v1/orgs/:orgId/integrations/cash-registers/:registerId`
- `PATCH /api/v1/orgs/:orgId/integrations/cash-registers/:registerId`
- `POST /api/v1/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches`
- `GET /api/v1/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches`
- `GET /api/v1/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches/:batchId`
- `POST /api/v1/orgs/:orgId/integrations/cash-registers/:registerId/transmission-batches/:batchId/retry`

</details>

## Phụ thuộc

- Phụ thuộc: [accounting](accounting.md), [finance-receivables](finance-receivables.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/finance/modules/integrations-invoicing/`
- Admin: menu `/modules/integrations-invoicing/einvoices` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/integrations-invoicing/`, `tests/frontend-api/modules/integrations-invoicing/`

[← Mục lục tài liệu](../index.md)
