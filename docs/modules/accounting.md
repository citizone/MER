# Accounting — Kế toán

[← Mục lục tài liệu](../index.md) · Nhóm C — Tài chính & kế toán

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `accounting` | C — Tài chính & kế toán | core | starter, growth, business, enterprise |

## Nhiệm vụ

Sổ cái kép nơi mọi dòng tiền hội tụ: các module nguồn phát sự kiện, kế toán ghi bút toán chuẩn hoá, cân đối nợ/có và truy vết về chứng từ gốc. Đây là sổ sách chính thức cho các module tài chính và báo cáo.

## Chức năng chính

- Hệ thống tài khoản kế toán Việt Nam rút gọn, mở rộng theo doanh nghiệp
- Bút toán nhật ký với quy tắc cứng tổng nợ bằng tổng có, chống ghi trùng theo chứng từ gốc
- Sổ cái theo tài khoản/kỳ với số dư luỹ kế
- Bảng cân đối thử (trial balance)
- Khoá kỳ kế toán và kiểm tra sức khoẻ sổ sách
- Kiểm tra hoá đơn đầu vào (input invoice validate)

## API

**11 route**, base `/api/v1/orgs/:orgId/accounting` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `accounts` | 3 | `GET /api/v1/orgs/:orgId/accounting/accounts` |
| `health-check` | 1 | `GET /api/v1/orgs/:orgId/accounting/health-check` |
| `input-invoices` | 1 | `POST /api/v1/orgs/:orgId/accounting/input-invoices/validate` |
| `journal-entries` | 3 | `GET /api/v1/orgs/:orgId/accounting/journal-entries` |
| `ledger` | 1 | `GET /api/v1/orgs/:orgId/accounting/ledger/:accountCode` |
| `periods` | 1 | `POST /api/v1/orgs/:orgId/accounting/periods/:period/lock` |
| `trial-balance` | 1 | `GET /api/v1/orgs/:orgId/accounting/trial-balance` |

<details><summary>Toàn bộ 11 route</summary>

- `GET /api/v1/orgs/:orgId/accounting/accounts`
- `POST /api/v1/orgs/:orgId/accounting/accounts`
- `GET /api/v1/orgs/:orgId/accounting/accounts/:accountCode`
- `GET /api/v1/orgs/:orgId/accounting/journal-entries`
- `POST /api/v1/orgs/:orgId/accounting/journal-entries`
- `GET /api/v1/orgs/:orgId/accounting/journal-entries/:entryId`
- `GET /api/v1/orgs/:orgId/accounting/ledger/:accountCode`
- `GET /api/v1/orgs/:orgId/accounting/trial-balance`
- `POST /api/v1/orgs/:orgId/accounting/periods/:period/lock`
- `POST /api/v1/orgs/:orgId/accounting/input-invoices/validate`
- `GET /api/v1/orgs/:orgId/accounting/health-check`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: [pos-sales](pos-sales.md), [finance-receivables](finance-receivables.md), [b2b-sales](b2b-sales.md), [multi-company](multi-company.md), [services-booking](services-booking.md), [integrations-invoicing](integrations-invoicing.md), [ai-copilot](ai-copilot.md), [reporting-alerts](reporting-alerts.md), [bi-budgeting](bi-budgeting.md), [payment-gateways](payment-gateways.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/finance/modules/accounting/`
- Admin: menu `/modules/accounting/journal-entries` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/accounting/`, `tests/frontend-api/modules/accounting/`

[← Mục lục tài liệu](../index.md)
