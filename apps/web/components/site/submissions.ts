/**
 * Public submission client (module mer-platform).
 *
 * Contact / booking / estimate forms save to the backend first via
 * POST {API}/api/v1/public/mer-platform/:siteKey/submissions and only
 * report success after the API confirms (201 { id, status }). Chat
 * channels (Zalo/Messenger/email) stay as a backup path; a failed
 * save is surfaced to the visitor, never dressed up as success.
 *
 * API base + site key reuse the published-content env logic in
 * mer-platform.ts (MER_API_URL / NEXT_PUBLIC_MER_API_URL,
 * NEXT_PUBLIC_MER_PLATFORM_SITE_KEY, default mercms).
 */
import {
	merPlatformApiBase,
	merPlatformSiteKey,
	type MerPlatformLocale,
} from "./mer-platform";

export type SubmissionKind = "booking" | "contact" | "estimate";
/** Backend channel enum; "form"/"in-person" normalize to web/other. */
export type SubmissionChannel =
	| "web"
	| "form"
	| "zalo"
	| "messenger"
	| "facebook"
	| "phone"
	| "email"
	| "in-person"
	| "other";

export interface SubmissionInput {
	kind: SubmissionKind;
	name: string;
	phone?: string;
	email?: string;
	subject?: string;
	message?: string;
	/** Booking preference, YYYY-MM-DD. */
	preferredDate?: string;
	/** Booking preference, HH:MM. */
	preferredTime?: string;
	channel?: SubmissionChannel | string;
	/** Path the form was submitted from; defaults to location.pathname. */
	sourcePath?: string;
	locale?: MerPlatformLocale;
	/** Structured extras (estimate summary, website type, topic...). */
	payload?: Record<string, unknown>;
	/** Spam honeypot value: real visitors always send "".
	 *  Sent as `website`, the field name the backend checks. */
	honeypot?: string;
}

export type SubmissionResult =
	| { ok: true; id: string; status: string; httpStatus: number }
	| {
			ok: false;
			error: "network" | "timeout" | "http";
			httpStatus?: number;
			message: string;
	  };

const DEFAULT_TIMEOUT_MS = 8000;

function clean(value: string | undefined): string {
	return typeof value === "string" ? value.trim() : "";
}

function truncate(value: string, max: number): string {
	return value.length > max ? value.slice(0, max) : value;
}

/** Backend payload guard: strings at most 1000 chars, shallow JSON. */
function capPayload(value: unknown, depth = 0): unknown {
	if (typeof value === "string") return truncate(value, 1000);
	if (Array.isArray(value)) {
		return depth > 2 ? [] : value.slice(0, 50).map((v) => capPayload(v, depth + 1));
	}
	if (value && typeof value === "object") {
		if (depth > 2) return {};
		return Object.fromEntries(
			Object.entries(value as Record<string, unknown>)
				.slice(0, 30)
				.map(([key, v]) => [key, capPayload(v, depth + 1)]),
		);
	}
	return value;
}

function normalizeChannel(channel: string | undefined): string {
	const value = clean(channel);
	if (!value || value === "form") return "web";
	if (value === "in-person") return "other";
	return ["web", "zalo", "messenger", "facebook", "phone", "email", "other"].includes(value)
		? value
		: "other";
}

/**
 * POST one submission. Never throws: network/timeout/HTTP failures
 * come back as { ok: false } so forms can show the chat fallback.
 */
export async function submitMerSubmission(
	input: SubmissionInput,
	options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<SubmissionResult> {
	const fetchImpl = options.fetchImpl ?? fetch;
	const body: Record<string, unknown> = {
		kind: input.kind,
		name: truncate(clean(input.name), 120),
		// Honeypot field name the backend checks; unknown fields
		// are rejected, so never send a literal `honeypot` key.
		website: input.honeypot ?? "",
		channel: normalizeChannel(input.channel),
		payload: capPayload(input.payload ?? {}),
	};
	// Omit empty optionals: an empty email/phone must not trip
	// backend format validation for a field the visitor skipped.
	const optional: [string, string][] = [
		["phone", clean(input.phone)],
		["email", clean(input.email)],
		["subject", truncate(clean(input.subject), 200)],
		["message", truncate(clean(input.message), 5000)],
		["preferredDate", clean(input.preferredDate)],
		["preferredTime", clean(input.preferredTime)],
		[
			"sourcePath",
			clean(input.sourcePath) ||
				(typeof window !== "undefined" ? window.location.pathname : ""),
		],
		["locale", clean(input.locale)],
	];
	for (const [key, value] of optional) {
		if (value) body[key] = value;
	}

	const controller = new AbortController();
	const timer = setTimeout(
		() => controller.abort(),
		options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
	);
	try {
		const response = await fetchImpl(
			`${merPlatformApiBase()}/public/mer-platform/${encodeURIComponent(merPlatformSiteKey())}/submissions`,
			{
				method: "POST",
				signal: controller.signal,
				headers: {
					"content-type": "application/json",
					accept: "application/json",
				},
				body: JSON.stringify(body),
			},
		);
		let parsed: unknown = null;
		try {
			parsed = await response.json();
		} catch {
			parsed = null;
		}
		if (!response.ok) {
			const message =
				parsed && typeof parsed === "object"
					? clean(
							(parsed as { message?: unknown }).message as
								| string
								| undefined,
						)
					: "";
			return {
				ok: false,
				error: "http",
				httpStatus: response.status,
				message: message || `HTTP ${response.status}`,
			};
		}
		// Accept both { id, status } and the wrapped { data: { ... } }
		// envelope the content API uses.
		const record =
			parsed && typeof parsed === "object"
				? ((parsed as { data?: unknown }).data &&
					typeof (parsed as { data?: unknown }).data === "object"
						? (parsed as { data: Record<string, unknown> }).data
						: (parsed as Record<string, unknown>))
				: {};
		const id = clean(record.id as string | undefined);
		if (!id) {
			// A 2xx without a stored-record id is not a saved
			// submission: never dress it up as success, or the
			// visitor leaves believing MER received the request
			// while the admin inbox stays empty.
			return {
				ok: false,
				error: "http",
				httpStatus: response.status,
				message: "Submission was not stored (missing id)",
			};
		}
		return {
			ok: true,
			id,
			status: clean(record.status as string | undefined) || "received",
			httpStatus: response.status,
		};
	} catch (error) {
		const aborted =
			error instanceof Error &&
			(error.name === "AbortError" || error.name === "TimeoutError");
		return {
			ok: false,
			error: aborted ? "timeout" : "network",
			message: aborted ? "Request timed out" : "Network error",
		};
	} finally {
		clearTimeout(timer);
	}
}
