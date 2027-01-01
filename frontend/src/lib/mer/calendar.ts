import { merGet } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// Calendar feed API surface for the template_admin FullCalendar
// component (dayGridMonth/Week/Day, listWeek). Events arrive in the
// exact FullCalendar shape — point the component's event source at
// these helpers and it renders real records, no client reshaping.
// Ranges are [from, to); a date-only `to` is inclusive of that day.
// ─────────────────────────────────────────────────────────────────────────────

export interface CalendarEvent {
  id: string;
  title: string;
  /** ISO datetime, or yyyy-mm-dd when allDay. */
  start: string;
  /** Exclusive end (FullCalendar semantics). */
  end?: string;
  allDay: boolean;
  category: string;
  className: string;
  description?: string;
  location?: string;
  extendedProps: Record<string, string | number | boolean | undefined>;
}

export interface CalendarFeed {
  range: { from: number; to: number };
  events: CalendarEvent[];
}

export interface CalendarQuery {
  /** yyyy-mm-dd (to inclusive), ISO datetime, or epoch ms. */
  from?: string;
  to?: string;
}

/** Project spans + milestone/task due dates as all-day events. */
export async function getProjectCalendarEvents(
  orgId: string,
  query: CalendarQuery & {
    category?: ("project" | "milestone" | "task")[];
    projectId?: string;
    assigneeId?: string;
    status?: string;
  } = {}
): Promise<CalendarFeed> {
  return merGet<CalendarFeed>(`/orgs/${orgId}/projects/calendar/events`, {
    params: { ...query, category: query.category?.join(",") },
  });
}

/** Service bookings as timed events. */
export async function getBookingCalendarEvents(
  orgId: string,
  query: CalendarQuery & {
    employeeId?: string;
    serviceId?: string;
    resourceId?: string;
    status?: string;
  } = {}
): Promise<CalendarFeed> {
  return merGet<CalendarFeed>(`/orgs/${orgId}/services/calendar/events`, {
    params: { ...query },
  });
}
