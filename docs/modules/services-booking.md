# Services & Booking — Dịch vụ & Đặt lịch

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `services-booking` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Bán dịch vụ theo thời gian với lịch hẹn không trùng nhân viên hoặc phòng, và ghi nhận doanh thu khi hoàn thành dịch vụ.

## Chức năng chính

- Danh mục dịch vụ với thời lượng, giá, thuế VAT và trạng thái hoạt động
- Đặt lịch cho nhân viên, khách hàng và phòng/tài nguyên, chặn trùng giờ
- Vòng đời lịch hẹn: đã đặt, xác nhận, hoàn thành, hủy hoặc khách không đến
- Nhắc lịch trước giờ hẹn và ghi doanh thu, lượt sử dụng vào CRM khi hoàn thành
- Link đặt lịch công khai và thẻ liệu trình dùng theo buổi
- Theo dõi hoa hồng dịch vụ và đánh giá sau lịch hẹn

## API

**23 route**, base `/api/v1/orgs/:orgId/services` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `booking-links` | 2 | `POST /api/v1/orgs/:orgId/services/booking-links` |
| `bookings` | 8 | `POST /api/v1/orgs/:orgId/services/bookings` |
| `commissions` | 1 | `GET /api/v1/orgs/:orgId/services/commissions` |
| `offerings` | 4 | `POST /api/v1/orgs/:orgId/services/offerings` |
| `reminders` | 2 | `GET /api/v1/orgs/:orgId/services/reminders` |
| `reports` | 2 | `GET /api/v1/orgs/:orgId/fnb/reports/dish-profit` |
| `reviews` | 1 | `GET /api/v1/orgs/:orgId/services/reviews/summary` |
| `treatment-cards` | 3 | `POST /api/v1/orgs/:orgId/services/treatment-cards` |

<details><summary>Toàn bộ 23 route</summary>

- `POST /api/v1/orgs/:orgId/services/offerings`
- `GET /api/v1/orgs/:orgId/services/offerings`
- `GET /api/v1/orgs/:orgId/services/offerings/:offeringId`
- `PATCH /api/v1/orgs/:orgId/services/offerings/:offeringId`
- `POST /api/v1/orgs/:orgId/services/bookings`
- `GET /api/v1/orgs/:orgId/services/bookings`
- `GET /api/v1/orgs/:orgId/services/bookings/:bookingId`
- `POST /api/v1/orgs/:orgId/services/bookings/:bookingId/confirm`
- `POST /api/v1/orgs/:orgId/services/bookings/:bookingId/complete`
- `POST /api/v1/orgs/:orgId/services/bookings/:bookingId/cancel`
- `POST /api/v1/orgs/:orgId/services/bookings/:bookingId/no-show`
- `GET /api/v1/orgs/:orgId/services/reminders`
- `POST /api/v1/orgs/:orgId/services/reminders/dispatch`
- `GET /api/v1/orgs/:orgId/fnb/reports/dish-profit`
- `GET /api/v1/orgs/:orgId/fnb/reports/table-turnover`
- `POST /api/v1/orgs/:orgId/services/booking-links`
- `POST /api/v1/orgs/:orgId/services/booking-links/:token/book`
- `POST /api/v1/orgs/:orgId/services/treatment-cards`
- `POST /api/v1/orgs/:orgId/services/treatment-cards/:cardId/redeem`
- `GET /api/v1/orgs/:orgId/services/treatment-cards`
- `GET /api/v1/orgs/:orgId/services/commissions`
- `POST /api/v1/orgs/:orgId/services/bookings/:bookingId/review`
- `GET /api/v1/orgs/:orgId/services/reviews/summary`

</details>

## Phụ thuộc

- Phụ thuộc: [hrm-payroll](hrm-payroll.md), [customer-crm](customer-crm.md), [accounting](accounting.md)
- Module khác phụ thuộc vào module này: [customer-self-service](customer-self-service.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/industry/modules/services-booking/`
- Admin: menu `/modules/services-booking/bookings` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/services-booking/`, `tests/frontend-api/modules/services-booking/`

[← Mục lục tài liệu](../index.md)
