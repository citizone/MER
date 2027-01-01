import { ApiError } from "@mer/backend-platform";

/**
 * Shared calendar feed contract for the template_admin FullCalendar
 * component (dayGridMonth / dayGridWeek / dayGridDay / listWeek).
 *
 * The template ships the calendar UI with seeded demo events and no
 * API; modules with real dated records (project/task/milestone due
 * dates, service bookings, …) expose `GET calendar/events` returning
 * this exact event shape, so the component renders real data by
 * pointing its event source at the endpoint — no reshaping client-side.
 *
 * Ranges are [from, to). A date-only `to` (YYYY-MM-DD) is inclusive
 * of that whole day, the way FullCalendar's visible-range end and a
 * date-range picker user both mean it. Default range is the current
 * UTC month; the span is capped so one request stays bounded.
 */

export interface CalendarEvent {
	/** Namespaced id, unique across categories: "task:<id>". */
	id: string;
	title: string;
	/** ISO datetime, or YYYY-MM-DD when allDay. */
	start: string;
	/** Exclusive end (FullCalendar semantics); absent for point events. */
	end?: string;
	allDay: boolean;
	/** Owning record kind, e.g. project | milestone | task | booking. */
	category: string;
	/** Velzon/Bootstrap background class the template styles events with. */
	className: string;
	description?: string;
	location?: string;
	/** IDs and fields the detail view needs, without a second fetch. */
	extendedProps: Record<string, string | number | boolean | undefined>;
}

export interface CalendarFeed {
	range: { from: number; to: number };
	events: CalendarEvent[];
}

const DAY_MS = 86_400_000;
const MAX_RANGE_MS = 366 * DAY_MS;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function parseBound(value: unknown, field: "from" | "to"): number | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	if (typeof value === "number") {
		if (!Number.isFinite(value) || value < 0) throw invalidDate(field);
		return Math.trunc(value);
	}
	if (typeof value !== "string") throw invalidDate(field);
	const text = value.trim();
	if (/^\d+$/.test(text)) return Number(text);
	if (DATE_ONLY.test(text)) {
		const ms = Date.parse(`${text}T00:00:00.000Z`);
		if (
			!Number.isFinite(ms) ||
			new Date(ms).toISOString().slice(0, 10) !== text
		) {
			throw invalidDate(field);
		}
		return field === "to" ? ms + DAY_MS : ms;
	}
	const ms = Date.parse(text);
	if (!Number.isFinite(ms)) throw invalidDate(field);
	return ms;
}

function invalidDate(field: string): ApiError {
	return new ApiError(
		"INVALID_DATE",
		`${field} must be a YYYY-MM-DD date, an ISO datetime, or epoch milliseconds`,
		400,
	);
}

/** Resolve and validate the [from, to) calendar window. */
export function resolveCalendarRange(input: {
	from?: unknown;
	to?: unknown;
	now?: number;
}): { from: number; to: number } {
	const now = input.now ?? Date.now();
	const monthStart = Date.UTC(
		new Date(now).getUTCFullYear(),
		new Date(now).getUTCMonth(),
		1,
	);
	const from = parseBound(input.from, "from") ?? monthStart;
	const to =
		parseBound(input.to, "to") ??
		Date.UTC(
			new Date(now).getUTCFullYear(),
			new Date(now).getUTCMonth() + 1,
			1,
		);
	if (from >= to) {
		throw new ApiError("INVALID_RANGE", "from must be before to", 400);
	}
	if (to - from > MAX_RANGE_MS) {
		throw new ApiError(
			"INVALID_RANGE",
			"calendar range must not exceed 366 days",
			400,
		);
	}
	return { from, to };
}

/** True when [start, end) intersects the window; point events use start. */
export function calendarOverlaps(
	start: number,
	end: number | undefined,
	range: { from: number; to: number },
): boolean {
	const effectiveEnd = end !== undefined && end > start ? end : start + 1;
	return start < range.to && effectiveEnd > range.from;
}

/** YYYY-MM-DD (UTC) for all-day events. */
export function calendarDayKey(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

/** All-day end is the next UTC day, exclusive (FullCalendar rule). */
export function calendarNextDayKey(ms: number): string {
	return calendarDayKey(ms + DAY_MS);
}

/** Sort by start, then title — stable rendering across refetches. */
export function sortCalendarEvents(events: CalendarEvent[]): CalendarEvent[] {
	return events.sort(
		(a, b) =>
			a.start.localeCompare(b.start) || a.title.localeCompare(b.title),
	);
}
