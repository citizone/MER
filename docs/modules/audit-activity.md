# Audit & Activity — Nhật ký & Audit

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `audit-activity` | G — Nền tảng hệ thống & tăng trưởng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Lưu vết kiểm toán chỉ-ghi-thêm (append-only) cho MER: ai làm gì, trên đối tượng nào, khi nào, kèm diff trước/sau và chuỗi hash chống sửa đổi.

## Chức năng chính

- Truy vấn nhật ký audit theo người thực hiện, hành động, đối tượng và khoảng thời gian, mới nhất trước
- Xem dòng thời gian hành vi của từng người dùng trong tenant
- Chuỗi hash SHA-256 theo tenant để phát hiện sửa, chèn hoặc xoá sự kiện
- Che dữ liệu nhạy cảm trong diff và cảnh báo hành động nhạy cảm như xuất dữ liệu, đổi quyền, xoá, đăng nhập thất bại
- Quét và liệt kê bất thường (anomaly) trong nhật ký, xuất gói truy vết (trace package)
- Phân tầng lưu trữ nóng/lạnh theo chính sách retention mà không xoá cứng sự kiện

## API

**9 route**, base `/api/v1/orgs/:orgId/audit-logs` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:eventId` | 1 | `GET /api/v1/orgs/:orgId/audit-logs/:eventId` |
| `(gốc)` | 1 | `GET /api/v1/orgs/:orgId/audit-logs` |
| `alerts` | 2 | `GET /api/v1/orgs/:orgId/audit-logs/alerts` |
| `anomalies` | 2 | `POST /api/v1/orgs/:orgId/audit-logs/anomalies/scan` |
| `export.csv` | 1 | `GET /api/v1/orgs/:orgId/audit-logs/export.csv` |
| `timeline` | 1 | `GET /api/v1/orgs/:orgId/audit-logs/timeline/:userId` |
| `trace-package` | 1 | `POST /api/v1/orgs/:orgId/audit-logs/trace-package` |

<details><summary>Toàn bộ 9 route</summary>

- `GET /api/v1/orgs/:orgId/audit-logs`
- `GET /api/v1/orgs/:orgId/audit-logs/alerts`
- `GET /api/v1/orgs/:orgId/audit-logs/timeline/:userId`
- `GET /api/v1/orgs/:orgId/audit-logs/:eventId`
- `GET /api/v1/orgs/:orgId/audit-logs/alerts/feed`
- `POST /api/v1/orgs/:orgId/audit-logs/trace-package`
- `POST /api/v1/orgs/:orgId/audit-logs/anomalies/scan`
- `GET /api/v1/orgs/:orgId/audit-logs/anomalies`
- `GET /api/v1/orgs/:orgId/audit-logs/export.csv`

</details>

## Phụ thuộc

- Phụ thuộc: [architecture-operations](architecture-operations.md)
- Module khác phụ thuộc vào module này: [user-accounts](user-accounts.md), [automation-api](automation-api.md), [platform-admin](platform-admin.md), [platform-seo](platform-seo.md), [growth-ai](growth-ai.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/audit-activity/`
- Admin: menu `/modules/audit-activity/audit-logs` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/audit-activity/`, `tests/frontend-api/modules/audit-activity/`

[← Mục lục tài liệu](../index.md)
