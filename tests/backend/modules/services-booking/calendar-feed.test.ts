import assert from "node:assert/strict";
import test from "node:test";
import { ServicesBookingService } from "../../../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";
import { InMemoryServicesBookingStore } from "../../../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking-store";
import type { ServicesBookingServiceDeps } from "../../../../packages/backend-modules/src/groups/industry/modules/services-booking/application/services-booking.service";

/**
 * FullCalendar feed: real bookings as timed events titled with the
 * offering name + booking number, filtered by employee/status.
 */

const T = "org-booking-calendar";
const at = (iso: string) => Date.parse(iso);

function makeService(): ServicesBookingService {
	const store = new InMemoryServicesBookingStore();
	store.insertOffering({
		id: "svc-1",
		tenantId: T,
		name: "Haircut",
		durationMinutes: 60,
		price: 200_000,
		vatRate: 0.1,
		active: true,
		createdAt: at("2026-01-01T00:00:00.000Z"),
		updatedAt: at("2026-01-01T00:00:00.000Z"),
	});
	store.insertBooking({
		id: "b1",
		tenantId: T,
		number: "BK-0001",
		serviceId: "svc-1",
		employeeId: "emp-1",
		customerId: "cus-1",
		startsAt: at("2026-01-10T09:00:00.000Z"),
		endsAt: at("2026-01-10T10:00:00.000Z"),
		status: "confirmed",
		price: 200_000,
		vatRate: 0.1,
		createdAt: at("2026-01-01T00:00:00.000Z"),
		updatedAt: at("2026-01-01T00:00:00.000Z"),
	});
	store.insertBooking({
		id: "b2",
		tenantId: T,
		number: "BK-0002",
		serviceId: "svc-1",
		employeeId: "emp-2",
		startsAt: at("2026-02-10T09:00:00.000Z"),
		endsAt: at("2026-02-10T10:00:00.000Z"),
		status: "cancelled",
		price: 200_000,
		vatRate: 0.1,
		createdAt: at("2026-01-01T00:00:00.000Z"),
		updatedAt: at("2026-01-01T00:00:00.000Z"),
	});
	return new ServicesBookingService(
		store,
		{} as unknown as ServicesBookingServiceDeps,
	);
}

test("booking calendar feed returns timed events in window", () => {
	const feed = makeService().getCalendarEvents(T, {
		from: "2026-01-01",
		to: "2026-01-31",
	});
	assert.equal(feed.events.length, 1);
	const [event] = feed.events;
	assert.equal(event.id, "booking:b1");
	assert.equal(event.title, "Haircut · BK-0001");
	assert.equal(event.start, "2026-01-10T09:00:00.000Z");
	assert.equal(event.end, "2026-01-10T10:00:00.000Z");
	assert.equal(event.allDay, false);
	assert.equal(event.className, "bg-primary");
	assert.equal(event.extendedProps.employeeId, "emp-1");
});

test("booking calendar feed filters and validates", () => {
	const service = makeService();
	assert.equal(
		service.getCalendarEvents(T, {
			from: "2026-01-01",
			to: "2026-12-31",
			employeeId: "emp-2",
		}).events[0]?.className,
		"bg-secondary",
	);
	assert.equal(
		service.getCalendarEvents(T, {
			from: "2026-01-01",
			to: "2026-12-31",
			status: "done",
		}).events.length,
		0,
	);
	assert.throws(
		() => service.getCalendarEvents(T, { status: "bogus" }),
		(error: unknown) => {
			assert.equal((error as { status?: number }).status, 400);
			return true;
		},
	);
});
