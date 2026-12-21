# HRM & Payroll — Nhân sự & Lương

[← Mục lục tài liệu](../index.md) · Nhóm B — Nhân sự

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `hrm-payroll` | B — Nhân sự | core | starter, growth, business, enterprise |

## Nhiệm vụ

Sở hữu dữ liệu gốc nhân sự và bảng lương hàng tháng: phòng ban, chức danh, nhân viên, hợp đồng, chấm công, nghỉ phép. Kỳ lương tạo phiếu lương cho từng nhân viên và hạch toán chi phí vào sổ kế toán.

## Chức năng chính

- Quản lý phòng ban, chức danh, hồ sơ nhân viên và hợp đồng lao động
- Tuyển dụng: tin tuyển dụng, ứng viên theo giai đoạn, chuyển ứng viên thành nhân viên
- Chấm công check-in/check-out, điểm chấm công QR và ca làm việc
- Đơn nghỉ phép: tạo, duyệt/từ chối, phân biệt nghỉ có lương/không lương
- Kỳ lương: phiếu lương, tính bảo hiểm và thuế TNCN, gộp hoa hồng, giải thích phiếu lương
- Hạch toán và chi trả kỳ lương sang module kế toán

## API

**49 route**, base `/api/v1/orgs/:orgId/hrm` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `attendance` | 9 | `POST /api/v1/orgs/:orgId/hrm/attendance/check-in` |
| `candidates` | 5 | `POST /api/v1/orgs/:orgId/hrm/candidates` |
| `contracts` | 4 | `POST /api/v1/orgs/:orgId/hrm/contracts` |
| `departments` | 4 | `POST /api/v1/orgs/:orgId/hrm/departments` |
| `employees` | 5 | `POST /api/v1/orgs/:orgId/hrm/employees` |
| `job-postings` | 4 | `POST /api/v1/orgs/:orgId/hrm/job-postings` |
| `leave-requests` | 4 | `POST /api/v1/orgs/:orgId/hrm/leave-requests` |
| `payroll-runs` | 9 | `POST /api/v1/orgs/:orgId/hrm/payroll-runs` |
| `positions` | 3 | `POST /api/v1/orgs/:orgId/hrm/positions` |
| `store-org-config` | 2 | `GET /api/v1/orgs/:orgId/hrm/store-org-config` |

<details><summary>Toàn bộ 49 route</summary>

- `POST /api/v1/orgs/:orgId/hrm/departments`
- `GET /api/v1/orgs/:orgId/hrm/departments`
- `GET /api/v1/orgs/:orgId/hrm/departments/:departmentId`
- `PATCH /api/v1/orgs/:orgId/hrm/departments/:departmentId`
- `POST /api/v1/orgs/:orgId/hrm/positions`
- `GET /api/v1/orgs/:orgId/hrm/positions`
- `GET /api/v1/orgs/:orgId/hrm/positions/:positionId`
- `POST /api/v1/orgs/:orgId/hrm/employees`
- `GET /api/v1/orgs/:orgId/hrm/employees`
- `GET /api/v1/orgs/:orgId/hrm/employees/:employeeId`
- `PATCH /api/v1/orgs/:orgId/hrm/employees/:employeeId`
- `POST /api/v1/orgs/:orgId/hrm/contracts`
- `GET /api/v1/orgs/:orgId/hrm/contracts`
- `GET /api/v1/orgs/:orgId/hrm/contracts/:contractId`
- `POST /api/v1/orgs/:orgId/hrm/contracts/:contractId/end`
- `POST /api/v1/orgs/:orgId/hrm/attendance/check-in`
- `POST /api/v1/orgs/:orgId/hrm/attendance/check-out`
- `GET /api/v1/orgs/:orgId/hrm/attendance`
- `POST /api/v1/orgs/:orgId/hrm/leave-requests`
- `GET /api/v1/orgs/:orgId/hrm/leave-requests`
- `GET /api/v1/orgs/:orgId/hrm/leave-requests/:leaveId`
- `POST /api/v1/orgs/:orgId/hrm/leave-requests/:leaveId/decide`
- `POST /api/v1/orgs/:orgId/hrm/payroll-runs`
- `GET /api/v1/orgs/:orgId/hrm/payroll-runs`
- `GET /api/v1/orgs/:orgId/hrm/payroll-runs/:runId`
- `GET /api/v1/orgs/:orgId/hrm/payroll-runs/:runId/payslips`
- `POST /api/v1/orgs/:orgId/hrm/payroll-runs/:runId/post`
- `POST /api/v1/orgs/:orgId/hrm/payroll-runs/:runId/pay`
- `GET /api/v1/orgs/:orgId/hrm/employees/:employeeId/shift-eligibility`
- `POST /api/v1/orgs/:orgId/hrm/payroll-runs/:runId/include-commissions`
- `GET /api/v1/orgs/:orgId/hrm/store-org-config`
- `PUT /api/v1/orgs/:orgId/hrm/store-org-config`
- `POST /api/v1/orgs/:orgId/hrm/job-postings`
- `GET /api/v1/orgs/:orgId/hrm/job-postings`
- `GET /api/v1/orgs/:orgId/hrm/job-postings/:postingId`
- `PATCH /api/v1/orgs/:orgId/hrm/job-postings/:postingId`
- `POST /api/v1/orgs/:orgId/hrm/candidates`
- `GET /api/v1/orgs/:orgId/hrm/candidates`
- `GET /api/v1/orgs/:orgId/hrm/candidates/:candidateId`
- `POST /api/v1/orgs/:orgId/hrm/candidates/:candidateId/stage`
- `POST /api/v1/orgs/:orgId/hrm/candidates/:candidateId/convert-to-employee`
- `POST /api/v1/orgs/:orgId/hrm/attendance/sites`
- `GET /api/v1/orgs/:orgId/hrm/attendance/sites`
- `GET /api/v1/orgs/:orgId/hrm/attendance/sites/:siteId/qr-token`
- `POST /api/v1/orgs/:orgId/hrm/attendance/punch`
- `POST /api/v1/orgs/:orgId/hrm/attendance/face-punches/:punchId/provider-result`
- `POST /api/v1/orgs/:orgId/hrm/attendance/shift-day`
- `GET /api/v1/orgs/:orgId/hrm/payroll-runs/:runId/payslips/:employeeId/explanation`
- `GET /api/v1/orgs/:orgId/hrm/payroll-runs/:runId/flow`

</details>

## Phụ thuộc

- Phụ thuộc: [user-accounts](user-accounts.md)
- Module khác phụ thuộc vào module này: [pos-sales](pos-sales.md), [performance](performance.md), [projects-tasks](projects-tasks.md), [services-booking](services-booking.md), [assets-maintenance](assets-maintenance.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/people/modules/hrm-payroll/`
- Admin: menu `/modules/hrm-payroll/employees` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/hrm-payroll/`, `tests/frontend-api/modules/hrm-payroll/`

[← Mục lục tài liệu](../index.md)
