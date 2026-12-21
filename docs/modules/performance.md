# Performance — Hiệu suất & Hoa hồng

[← Mục lục tài liệu](../index.md) · Nhóm B — Nhân sự

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `performance` | B — Nhân sự | extended | growth, business, enterprise |

## Nhiệm vụ

Vận hành nhịp đánh giá hiệu suất của doanh nghiệp: chu kỳ đánh giá, mục tiêu/KPI theo nhân viên, tự đánh giá và đánh giá của quản lý. Điểm cuối có trọng số kèm xếp loại và lịch sử đánh giá từng nhân viên.

## Chức năng chính

- Chu kỳ đánh giá theo quý/năm với vòng đời nháp, mở, đóng
- Mục tiêu/KPI cá nhân có trọng số gắn với nhân viên HRM
- Tự đánh giá, đánh giá của quản lý, chốt điểm cuối và xếp loại
- Quy tắc hoa hồng và khoản trích hoa hồng (commission accruals)
- KPI nhân viên bán hàng, bảng KPI nhân viên và cảnh báo hiệu suất
- Đánh giá nhanh và kế hoạch cải thiện (improvement plan) kèm check-in

## API

**33 route**, base `/api/v1/orgs/:orgId/performance` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `alerts` | 1 | `GET /api/v1/orgs/:orgId/performance/alerts` |
| `commission-accruals` | 1 | `GET /api/v1/orgs/:orgId/performance/commission-accruals` |
| `commission-rules` | 5 | `POST /api/v1/orgs/:orgId/performance/commission-rules` |
| `cycles` | 5 | `POST /api/v1/orgs/:orgId/performance/cycles` |
| `employees` | 1 | `GET /api/v1/orgs/:orgId/performance/employees/:employeeId/history` |
| `goals` | 3 | `POST /api/v1/orgs/:orgId/performance/goals` |
| `improvement-plans` | 6 | `POST /api/v1/orgs/:orgId/performance/improvement-plans` |
| `kpi` | 2 | `GET /api/v1/orgs/:orgId/performance/kpi/employees` |
| `quick-assessments` | 2 | `POST /api/v1/orgs/:orgId/performance/quick-assessments` |
| `reviews` | 6 | `POST /api/v1/orgs/:orgId/performance/reviews` |
| `salespeople` | 1 | `GET /api/v1/orgs/:orgId/performance/salespeople/:employeeId/sales-kpi` |

<details><summary>Toàn bộ 33 route</summary>

- `POST /api/v1/orgs/:orgId/performance/cycles`
- `GET /api/v1/orgs/:orgId/performance/cycles`
- `GET /api/v1/orgs/:orgId/performance/cycles/:cycleId`
- `POST /api/v1/orgs/:orgId/performance/cycles/:cycleId/open`
- `POST /api/v1/orgs/:orgId/performance/cycles/:cycleId/close`
- `POST /api/v1/orgs/:orgId/performance/goals`
- `GET /api/v1/orgs/:orgId/performance/goals`
- `GET /api/v1/orgs/:orgId/performance/goals/:goalId`
- `POST /api/v1/orgs/:orgId/performance/reviews`
- `GET /api/v1/orgs/:orgId/performance/reviews`
- `GET /api/v1/orgs/:orgId/performance/reviews/:reviewId`
- `POST /api/v1/orgs/:orgId/performance/reviews/:reviewId/self-assessment`
- `POST /api/v1/orgs/:orgId/performance/reviews/:reviewId/manager-review`
- `POST /api/v1/orgs/:orgId/performance/reviews/:reviewId/complete`
- `GET /api/v1/orgs/:orgId/performance/employees/:employeeId/history`
- `POST /api/v1/orgs/:orgId/performance/commission-rules`
- `GET /api/v1/orgs/:orgId/performance/commission-rules`
- `GET /api/v1/orgs/:orgId/performance/commission-rules/:ruleId`
- `PATCH /api/v1/orgs/:orgId/performance/commission-rules/:ruleId`
- `DELETE /api/v1/orgs/:orgId/performance/commission-rules/:ruleId`
- `GET /api/v1/orgs/:orgId/performance/commission-accruals`
- `GET /api/v1/orgs/:orgId/performance/salespeople/:employeeId/sales-kpi`
- `GET /api/v1/orgs/:orgId/performance/kpi/employees`
- `GET /api/v1/orgs/:orgId/performance/kpi/employees/:employeeId`
- `GET /api/v1/orgs/:orgId/performance/alerts`
- `POST /api/v1/orgs/:orgId/performance/quick-assessments`
- `GET /api/v1/orgs/:orgId/performance/quick-assessments`
- `POST /api/v1/orgs/:orgId/performance/improvement-plans`
- `GET /api/v1/orgs/:orgId/performance/improvement-plans`
- `GET /api/v1/orgs/:orgId/performance/improvement-plans/:planId`
- `POST /api/v1/orgs/:orgId/performance/improvement-plans/:planId/check-ins`
- `POST /api/v1/orgs/:orgId/performance/improvement-plans/:planId/complete`
- `POST /api/v1/orgs/:orgId/performance/improvement-plans/:planId/cancel`

</details>

## Phụ thuộc

- Phụ thuộc: [hrm-payroll](hrm-payroll.md)
- Module khác phụ thuộc vào module này: [pos-sales](pos-sales.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/people/modules/performance/`
- Admin: menu `/modules/performance/cycles` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/performance/`, `tests/frontend-api/modules/performance/`

[← Mục lục tài liệu](../index.md)
