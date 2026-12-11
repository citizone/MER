# Assets & Maintenance — Tài sản & Bảo trì

[← Mục lục tài liệu](../index.md) · Nhóm F — Vận hành & quản trị nội bộ

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `assets-maintenance` | F — Vận hành & quản trị nội bộ | extended | growth, business, enterprise |

## Nhiệm vụ

Biết doanh nghiệp sở hữu gì, còn giá trị bao nhiêu và khi nào cần chăm sóc: sổ đăng ký tài sản với khấu hao đường thẳng, lịch bảo trì định kỳ báo khi đến hạn, và phiếu việc ghi nhận bảo trì thực tế.

## Chức năng chính

- Sổ tài sản: mã duy nhất, loại, ngày và giá mua, thời gian sử dụng, phòng ban, vị trí
- Khấu hao đường thẳng theo tháng và đề xuất bút toán khấu hao
- Thanh lý tài sản, đóng băng hồ sơ và ghi nhận giá trị còn lại
- Lịch bảo trì định kỳ, kiểm tra đến hạn và nhắc việc
- Phiếu bảo trì theo trạng thái, người phụ trách và chi phí ghi nhận
- Tra cứu tài sản bằng QR, ghi nhận sử dụng, chi phí vòng đời và tài sản nhàn rỗi

## API

**23 route**, base `/api/v1/orgs/:orgId/assets` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:assetId` | 9 | `GET /api/v1/orgs/:orgId/assets/:assetId` |
| `(gốc)` | 2 | `POST /api/v1/orgs/:orgId/assets` |
| `depreciation-journal-proposals` | 1 | `GET /api/v1/orgs/:orgId/assets/depreciation-journal-proposals` |
| `idle` | 1 | `GET /api/v1/orgs/:orgId/assets/idle` |
| `lookup` | 1 | `GET /api/v1/orgs/:orgId/assets/lookup/qr` |
| `maintenance` | 5 | `POST /api/v1/orgs/:orgId/assets/maintenance` |
| `reminders` | 1 | `GET /api/v1/orgs/:orgId/assets/reminders` |
| `schedules` | 3 | `POST /api/v1/orgs/:orgId/assets/schedules` |

<details><summary>Toàn bộ 23 route</summary>

- `POST /api/v1/orgs/:orgId/assets`
- `GET /api/v1/orgs/:orgId/assets`
- `POST /api/v1/orgs/:orgId/assets/schedules`
- `GET /api/v1/orgs/:orgId/assets/schedules`
- `POST /api/v1/orgs/:orgId/assets/schedules/check-due`
- `POST /api/v1/orgs/:orgId/assets/maintenance`
- `GET /api/v1/orgs/:orgId/assets/maintenance`
- `GET /api/v1/orgs/:orgId/assets/maintenance/:ticketId`
- `POST /api/v1/orgs/:orgId/assets/maintenance/:ticketId/start`
- `POST /api/v1/orgs/:orgId/assets/maintenance/:ticketId/complete`
- `GET /api/v1/orgs/:orgId/assets/:assetId`
- `PATCH /api/v1/orgs/:orgId/assets/:assetId`
- `POST /api/v1/orgs/:orgId/assets/:assetId/retire`
- `GET /api/v1/orgs/:orgId/assets/:assetId/depreciation`
- `GET /api/v1/orgs/:orgId/assets/lookup/qr`
- `GET /api/v1/orgs/:orgId/assets/reminders`
- `GET /api/v1/orgs/:orgId/assets/idle`
- `GET /api/v1/orgs/:orgId/assets/depreciation-journal-proposals`
- `GET /api/v1/orgs/:orgId/assets/:assetId/qr`
- `POST /api/v1/orgs/:orgId/assets/:assetId/usage`
- `POST /api/v1/orgs/:orgId/assets/:assetId/usage-plan`
- `GET /api/v1/orgs/:orgId/assets/:assetId/lifecycle-cost`
- `POST /api/v1/orgs/:orgId/assets/:assetId/depreciation-journal-proposal`

</details>

## Phụ thuộc

- Phụ thuộc: [hrm-payroll](hrm-payroll.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/industry/modules/assets-maintenance/`
- Admin: menu `/modules/assets-maintenance/assets` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/assets-maintenance/`, `tests/frontend-api/modules/assets-maintenance/`

[← Mục lục tài liệu](../index.md)
