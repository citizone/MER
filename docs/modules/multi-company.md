# Multi-Company — Đa công ty

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `multi-company` | G — Nền tảng hệ thống & tăng trưởng | extended | growth, business, enterprise |

## Nhiệm vụ

Quản trị cấu trúc tập đoàn trong một tenant: danh mục công ty con/chi nhánh, quan hệ sở hữu, giao dịch nội bộ và báo cáo hợp nhất rút gọn.

## Chức năng chính

- Đăng ký công ty với mã, tên, mã số thuế, trạng thái và liên kết công ty mẹ — công ty con
- Ghi nhận giao dịch nội bộ giữa các công ty và đối chiếu (matching) giao dịch nội bộ
- Hợp nhất bảng cân đối thử của các công ty, gồm bản hợp nhất thời gian thực
- Quyết toán điểm (points settlement) giữa các công ty trong nhóm
- Cấp/thu hồi quyền cho kế toán viên và xem danh mục công ty kế toán viên phụ trách

## API

**15 route**, base `/api/v1/orgs/:orgId/companies` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:companyId` | 3 | `GET /api/v1/orgs/:orgId/companies/:companyId` |
| `(gốc)` | 2 | `POST /api/v1/orgs/:orgId/companies` |
| `accountant-grants` | 3 | `POST /api/v1/orgs/:orgId/companies/accountant-grants` |
| `accountant-portfolio` | 1 | `GET /api/v1/orgs/:orgId/companies/accountant-portfolio` |
| `consolidated-realtime` | 1 | `POST /api/v1/orgs/:orgId/companies/consolidated-realtime` |
| `consolidation` | 1 | `POST /api/v1/orgs/:orgId/companies/consolidation` |
| `intercompany-matching` | 1 | `GET /api/v1/orgs/:orgId/companies/intercompany-matching` |
| `intercompany-transactions` | 2 | `POST /api/v1/orgs/:orgId/companies/intercompany-transactions` |
| `points-settlements` | 1 | `POST /api/v1/orgs/:orgId/companies/points-settlements` |

<details><summary>Toàn bộ 15 route</summary>

- `POST /api/v1/orgs/:orgId/companies`
- `GET /api/v1/orgs/:orgId/companies`
- `POST /api/v1/orgs/:orgId/companies/intercompany-transactions`
- `GET /api/v1/orgs/:orgId/companies/intercompany-transactions`
- `POST /api/v1/orgs/:orgId/companies/consolidation`
- `GET /api/v1/orgs/:orgId/companies/:companyId`
- `PATCH /api/v1/orgs/:orgId/companies/:companyId`
- `GET /api/v1/orgs/:orgId/companies/:companyId/subsidiaries`
- `POST /api/v1/orgs/:orgId/companies/points-settlements`
- `POST /api/v1/orgs/:orgId/companies/consolidated-realtime`
- `GET /api/v1/orgs/:orgId/companies/intercompany-matching`
- `POST /api/v1/orgs/:orgId/companies/accountant-grants`
- `GET /api/v1/orgs/:orgId/companies/accountant-grants`
- `POST /api/v1/orgs/:orgId/companies/accountant-grants/:grantId/revoke`
- `GET /api/v1/orgs/:orgId/companies/accountant-portfolio`

</details>

## Phụ thuộc

- Phụ thuộc: [accounting](accounting.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/multi-company/`
- Admin: menu `/modules/multi-company/companies` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/multi-company/`, `tests/frontend-api/modules/multi-company/`

[← Mục lục tài liệu](../index.md)
