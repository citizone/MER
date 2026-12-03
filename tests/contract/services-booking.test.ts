import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { HrmPayrollService } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll.service";
import { InMemoryHrmPayrollStore } from "../../packages/backend-modules/src/groups/people/modules/hrm-payroll/application/hrm-payroll-store";
import { ServicesBookingService } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";
import { InMemoryServicesBookingStore } from "../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const HOUR = 3_600_000;
const T0 = 1_800_000_000_000;

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const accounting = new AccountingService(new InMemoryAccountingStore(), {
        audit,
        outbox,
    });
    const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
        audit,
        outbox,
    });
    const hrm = new HrmPayrollService(new InMemoryHrmPayrollStore(), {
        audit,
        outbox,
        accounting,
    });
    const svc = new ServicesBookingService(new InMemoryServicesBookingStore(), {
        audit,
        outbox,
        hrm,
        crm,
        accounting,
    });
    return { audit, outbox, accounting, crm, hrm, svc };
}

function makeProvider(stack: ReturnType<typeof makeStack>, code = "NV-001") {
    return stack.hrm.createEmployee(TENANT_A, {
        code,
        fullName: `Provider ${code}`,
    });
}

test("offerings: create, update price, deactivate blocks new bookings", () => {
    const s = makeStack();
    const employee = makeProvider(s);
    const offering = s.svc.createOffering(TENANT_A, {
        name: "Massage",
        durationMinutes: 60,
        price: 500_000,
    });
    assert.equal(offering.active, true);
    assert.equal(offering.vatRate, 0.1);
    const updated = s.svc.updateOffering(TENANT_A, offering.id, {
        price: 600_000,
    });
    assert.equal(updated.price, 600_000);
    s.svc.updateOffering(TENANT_A, offering.id, { active: false });
    throwsCode(
        () =>
            s.svc.createBooking(TENANT_A, {
                serviceId: offering.id,
                employeeId: employee.id,
                startsAt: T0,
            }),
        "OFFERING_INACTIVE",
    );
    throwsCode(
        () => s.svc.getOffering(TENANT_B, offering.id),
        "OFFERING_NOT_FOUND",
    );
});

test("bookings: slot conflict per provider and per resource, cancel frees the slot", () => {
    const s = makeStack();
    const employee = makeProvider(s);
    const other = makeProvider(s, "NV-002");
    const offering = s.svc.createOffering(TENANT_A, {
        name: "Facial",
        durationMinutes: 60,
        price: 300_000,
    });
    const first = s.svc.createBooking(TENANT_A, {
        serviceId: offering.id,
        employeeId: employee.id,
        resourceId: "ROOM-1",
        startsAt: T0,
    });
    assert.equal(first.number, "BK-0001");
    assert.equal(first.endsAt, T0 + HOUR);
    // Same provider, overlapping slot.
    throwsCode(
        () =>
            s.svc.createBooking(TENANT_A, {
                serviceId: offering.id,
                employeeId: employee.id,
                startsAt: T0 + HOUR / 2,
            }),
        "BOOKING_CONFLICT",
    );
    // Same resource, different provider, overlapping slot.
    throwsCode(
        () =>
            s.svc.createBooking(TENANT_A, {
                serviceId: offering.id,
                employeeId: other.id,
                resourceId: "ROOM-1",
                startsAt: T0 + HOUR / 2,
            }),
        "BOOKING_CONFLICT",
    );
    // Back-to-back is fine.
    const next = s.svc.createBooking(TENANT_A, {
        serviceId: offering.id,
        employeeId: employee.id,
        startsAt: T0 + HOUR,
    });
    assert.equal(next.status, "booked");
    // Cancelling frees the slot again.
    s.svc.cancelBooking(TENANT_A, first.id);
    const rebooked = s.svc.createBooking(TENANT_A, {
        serviceId: offering.id,
        employeeId: employee.id,
        startsAt: T0,
    });
    assert.equal(rebooked.status, "booked");
});

test("completion posts revenue once and records the CRM visit once", () => {
    const s = makeStack();
    const employee = makeProvider(s);
    const customer = s.crm.createCustomer(TENANT_A, {
        type: "individual",
        name: "Khach A",
    });
    const offering = s.svc.createOffering(TENANT_A, {
        name: "Haircut",
        durationMinutes: 30,
        price: 500_000,
    });
    const booking = s.svc.createBooking(TENANT_A, {
        serviceId: offering.id,
        employeeId: employee.id,
        customerId: customer.id,
        startsAt: T0,
    });
    s.svc.confirmBooking(TENANT_A, booking.id);
    const done = s.svc.completeBooking(TENANT_A, booking.id, {
        paymentMethod: "cash",
    });
    assert.equal(done.status, "done");
    assert.ok(done.journalEntryId);
    const entries = s.accounting.listEntries(TENANT_A, {
        referenceId: booking.id,
    });
    assert.equal(entries.total, 1);
    assert.equal(entries.items[0]?.totalDebit, 550_000);
    assert.equal(entries.items[0]?.totalCredit, 550_000);
    // 550.000 VND total -> 55 loyalty points.
    assert.equal(s.crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 55);
    // Second completion is a no-op: no new journal, no new points.
    const again = s.svc.completeBooking(TENANT_A, booking.id, {});
    assert.equal(again.status, "done");
    assert.equal(
        s.accounting.listEntries(TENANT_A, { referenceId: booking.id }).total,
        1,
    );
    assert.equal(s.crm.getCustomer(TENANT_A, customer.id).loyaltyPoints, 55);
    // The completion event was appended exactly once.
    assert.equal(
        s.outbox.list(TENANT_A, { type: "svc.booking-completed" }).length,
        1,
    );
});

test("booking lifecycle guards and reminders dispatch", () => {
    const s = makeStack();
    const employee = makeProvider(s);
    const offering = s.svc.createOffering(TENANT_A, {
        name: "Consult",
        durationMinutes: 45,
        price: 200_000,
    });
    const booking = s.svc.createBooking(TENANT_A, {
        serviceId: offering.id,
        employeeId: employee.id,
        startsAt: T0,
    });
    // Reminder is scheduled one hour before the appointment by default.
    const reminders = s.svc.listReminders(TENANT_A, { bookingId: booking.id });
    assert.equal(reminders.total, 1);
    assert.equal(reminders.items[0]?.scheduledFor, T0 - HOUR);
    assert.equal(reminders.items[0]?.status, "scheduled");
    // Not due yet, then due.
    assert.equal(
        s.svc.dispatchReminders(TENANT_A, { at: T0 - 2 * HOUR }).length,
        0,
    );
    const sent = s.svc.dispatchReminders(TENANT_A, { at: T0 - HOUR });
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.status, "sent");
    assert.equal(s.svc.dispatchReminders(TENANT_A, { at: T0 }).length, 0);
    // No-show is terminal: completion afterwards is rejected.
    s.svc.markNoShow(TENANT_A, booking.id);
    throwsCode(
        () => s.svc.completeBooking(TENANT_A, booking.id, {}),
        "BOOKING_NOT_COMPLETABLE",
    );
    throwsCode(
        () => s.svc.confirmBooking(TENANT_A, booking.id),
        "BOOKING_NOT_CONFIRMABLE",
    );
});

test("cross-tenant isolation for offerings, bookings and reminders", () => {
    const s = makeStack();
    const employee = makeProvider(s);
    const offering = s.svc.createOffering(TENANT_A, {
        name: "Spa",
        durationMinutes: 90,
        price: 800_000,
    });
    const booking = s.svc.createBooking(TENANT_A, {
        serviceId: offering.id,
        employeeId: employee.id,
        startsAt: T0,
    });
    assert.equal(s.svc.listOfferings(TENANT_B).total, 0);
    assert.equal(s.svc.listBookings(TENANT_B).total, 0);
    assert.equal(s.svc.listReminders(TENANT_B).total, 0);
    throwsCode(
        () => s.svc.getBooking(TENANT_B, booking.id),
        "BOOKING_NOT_FOUND",
    );
    // A provider id from tenant A does not resolve under tenant B.
    throwsCode(
        () =>
            s.svc.createBooking(TENANT_B, {
                serviceId: offering.id,
                employeeId: employee.id,
                startsAt: T0,
            }),
        "OFFERING_NOT_FOUND",
    );
});
