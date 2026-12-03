# modules-services-booking (SVC)

**Group:** industry · **Notion:** modules-services-booking · **REST base:** `/api/v1/orgs/:orgId/services`

## Mission

Sell time, not stock: service offerings with a duration and a fee, an
appointment book that can never double-book a provider or a room, and
a completion flow that turns a finished appointment into revenue and
a CRM visit — the service-business counterpart of a POS sale.

## Notion scope mapping

- Core scope (SVC cards): offerings (name, duration, price, VAT rate,
  active flag); bookings against an HRM employee with an optional CRM
  customer and an optional physical resource; the slot-conflict guard
  (overlapping active bookings for the same provider or the same
  resource are rejected with `BOOKING_CONFLICT`, back-to-back is
  allowed, cancelling frees the slot); lifecycle booked → confirmed →
  done / cancelled / no-show; reminder records scheduled before the
  appointment (default 60 minutes) with a dispatch action that marks
  due reminders sent exactly once; completion that posts revenue via
  ACC (`postSalesRevenue`, reference = booking id) and records the
  visit in CRM when a customer is attached.
- NC01–NC04: covered by this implementation (data model + API design,
  main flows, exception handling, contract tests in
  `tests/contract/services-booking.test.ts` and
  `tests/contract/batch4a-integration.test.ts`).
- NC05 (pilot rollout & measurement): still open — an operations step,
  not code.

## Linkage

| Direction | Partner | Mechanism |
| --- | --- | --- |
| Validates provider via | modules-hrm-payroll | `getEmployee` at booking time |
| Resolves customer via | modules-customer-crm | `resolveCustomer` at booking time; `recordPurchase` on completion (points on the visit total) |
| Posts revenue via | modules-accounting | `postSalesRevenue` with the booking id as reference — idempotent, so a retried completion never double-posts |
| Emits events | — | `svc.booking-completed` |
| Audits to | modules-audit-activity | offering, booking, completion and reminder actions |

## Remaining work

- Persistent (PostgreSQL) ServicesBookingStore behind the existing interface.
- Real reminder transports (SMS/Zalo/email) on top of the reminder records.
- Recurring bookings and multi-provider services; deposits and cancellation fees.
