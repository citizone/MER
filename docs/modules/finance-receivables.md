# Finance Receivables — Công nợ & Tài chính

[← Mục lục tài liệu](../index.md) · Nhóm C — Tài chính & kế toán

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `finance-receivables` | C — Tài chính & kế toán | core | starter, growth, business, enterprise |

## Nhiệm vụ

Sở hữu sổ phụ phải thu/phải trả: ai nợ doanh nghiệp, doanh nghiệp nợ ai, hạn nào và thanh toán tất toán ra sao. Mọi biến động tiền đều được hạch toán sang sổ cái kế toán.

## Chức năng chính

- Chứng từ phải thu/phải trả với vòng đời mở, trả một phần, đã trả
- Thanh toán phân bổ cho nhiều chứng từ, không vượt số dư còn nợ
- Báo cáo tuổi nợ theo các mốc hiện tại, 1–30, 31–60, 61–90, trên 90 ngày
- Đối soát ngân hàng: nhập dòng sao kê, khớp thủ công hoặc tự động theo số tiền và tham chiếu
- Hợp đồng trả góp tiêu dùng: duyệt, sinh kỳ đến hạn thành khoản phải thu, đồng bộ trạng thái
- Dự báo dòng tiền, nhắc nợ tự động và thu hộ qua đối tác đại lý

## API

**37 route**, base `/api/v1/orgs/:orgId/finance` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `agency-collections` | 2 | `POST /api/v1/orgs/:orgId/finance/agency-collections` |
| `agency-partners` | 4 | `POST /api/v1/orgs/:orgId/finance/agency-partners` |
| `agency-settlements` | 2 | `POST /api/v1/orgs/:orgId/finance/agency-settlements` |
| `aging` | 1 | `GET /api/v1/orgs/:orgId/finance/aging` |
| `bank-reconciliation` | 5 | `POST /api/v1/orgs/:orgId/finance/bank-reconciliation/lines` |
| `cashflow-forecast` | 1 | `GET /api/v1/orgs/:orgId/finance/cashflow-forecast` |
| `debt-reminders` | 3 | `POST /api/v1/orgs/:orgId/finance/debt-reminders/rules` |
| `documents` | 1 | `GET /api/v1/orgs/:orgId/finance/documents/:documentId` |
| `fee-statements` | 3 | `POST /api/v1/orgs/:orgId/omnichannel/fee-statements/import` |
| `installments` | 8 | `POST /api/v1/orgs/:orgId/finance/installments/generate-due` |
| `payables` | 2 | `GET /api/v1/orgs/:orgId/finance/payables` |
| `payments` | 3 | `POST /api/v1/orgs/:orgId/finance/payments` |
| `receivables` | 2 | `GET /api/v1/orgs/:orgId/finance/receivables` |

<details><summary>Toàn bộ 37 route</summary>

- `GET /api/v1/orgs/:orgId/finance/receivables`
- `POST /api/v1/orgs/:orgId/finance/receivables`
- `GET /api/v1/orgs/:orgId/finance/payables`
- `POST /api/v1/orgs/:orgId/finance/payables`
- `GET /api/v1/orgs/:orgId/finance/documents/:documentId`
- `POST /api/v1/orgs/:orgId/finance/payments`
- `GET /api/v1/orgs/:orgId/finance/payments`
- `GET /api/v1/orgs/:orgId/finance/payments/:paymentId`
- `GET /api/v1/orgs/:orgId/finance/aging`
- `POST /api/v1/orgs/:orgId/finance/bank-reconciliation/lines`
- `GET /api/v1/orgs/:orgId/finance/bank-reconciliation/lines`
- `GET /api/v1/orgs/:orgId/finance/bank-reconciliation/lines/:lineId`
- `POST /api/v1/orgs/:orgId/finance/bank-reconciliation/auto-match`
- `POST /api/v1/orgs/:orgId/finance/bank-reconciliation/lines/:lineId/match`
- `POST /api/v1/orgs/:orgId/finance/installments/generate-due`
- `POST /api/v1/orgs/:orgId/finance/installments/sync-statuses`
- `POST /api/v1/orgs/:orgId/finance/installments`
- `GET /api/v1/orgs/:orgId/finance/installments`
- `GET /api/v1/orgs/:orgId/finance/installments/:contractId`
- `POST /api/v1/orgs/:orgId/finance/installments/:contractId/approve`
- `POST /api/v1/orgs/:orgId/finance/installments/:contractId/reject`
- `POST /api/v1/orgs/:orgId/finance/installments/:contractId/cancel`
- `POST /api/v1/orgs/:orgId/finance/debt-reminders/rules`
- `POST /api/v1/orgs/:orgId/finance/debt-reminders/run`
- `GET /api/v1/orgs/:orgId/finance/debt-reminders/log`
- `POST /api/v1/orgs/:orgId/finance/agency-partners`
- `GET /api/v1/orgs/:orgId/finance/agency-partners`
- `GET /api/v1/orgs/:orgId/finance/agency-partners/:partnerId`
- `PATCH /api/v1/orgs/:orgId/finance/agency-partners/:partnerId`
- `POST /api/v1/orgs/:orgId/finance/agency-collections`
- `GET /api/v1/orgs/:orgId/finance/agency-collections`
- `POST /api/v1/orgs/:orgId/finance/agency-settlements`
- `GET /api/v1/orgs/:orgId/finance/agency-settlements`
- `GET /api/v1/orgs/:orgId/finance/cashflow-forecast`
- `POST /api/v1/orgs/:orgId/omnichannel/fee-statements/import`
- `GET /api/v1/orgs/:orgId/omnichannel/fee-statements`
- `GET /api/v1/orgs/:orgId/omnichannel/fee-statements/report`

</details>

## Phụ thuộc

- Phụ thuộc: [accounting](accounting.md)
- Module khác phụ thuộc vào module này: [logistics-fulfilment](logistics-fulfilment.md), [supplier-portal](supplier-portal.md), [b2b-sales](b2b-sales.md), [integrations-invoicing](integrations-invoicing.md), [payment-gateways](payment-gateways.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/finance/modules/finance-receivables/`
- Admin: menu `/modules/finance-receivables/receivables` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/finance-receivables/`, `tests/frontend-api/modules/finance-receivables/`

[← Mục lục tài liệu](../index.md)
