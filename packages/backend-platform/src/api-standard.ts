import { randomUUID } from "node:crypto";

/**
 * Handler metadata key marking a route as reachable without an API
 * session (value `true`). Reserved for the pre-auth login chain —
 * credential verification, MFA enrolment/challenge and session
 * issuance — which by definition runs before any session exists.
 * The API session guard honours it; every other handler stays guarded.
 */
export const PUBLIC_ROUTE = "mer:public-route";

export const REQUEST_ID_HEADER = "x-request-id";
export const CORRELATION_ID_HEADER = "x-correlation-id";
export const IDEMPOTENCY_KEY_HEADER = "idempotency-key";

const ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;
const SAFE_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;
/** Default ceiling for any single free-text field (configurable per call). */
export const DEFAULT_MAX_STRING_LENGTH = 10_000;
export const MAX_PAGE = 1_000_000;
// C0 controls + DEL, except tab/newline/carriage-return which are
// legitimate in multi-line text. Null bytes are never legitimate.
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

export function hasControlChars(value: string): boolean {
	return CONTROL_CHARS.test(value);
}

/** Strips control characters and truncates — for echoing into envelopes/logs. */
export function sanitizeText(value: unknown, maxLength = 2_000): string {
	if (typeof value !== "string") return "";
	const clean = value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "");
	return clean.length > maxLength ? clean.slice(0, maxLength) : clean;
}

function sanitizeRequestId(value: unknown): string {
	return typeof value === "string" && SAFE_ID_PATTERN.test(value)
		? value
		: createRequestId();
}

function sanitizeErrorCode(value: unknown): string {
	return typeof value === "string" && ERROR_CODE_PATTERN.test(value)
		? value
		: "INTERNAL_ERROR";
}

/** Generates a new request/correlation identifier (UUID v4). */
export function createRequestId(): string {
	return randomUUID();
}

/**
 * Returns the caller-supplied identifier when it is safe to echo back,
 * otherwise generates a fresh one. Never trust unbounded header values.
 */
export function resolveRequestId(
	headerValue: string | string[] | undefined,
): string {
	const candidate = Array.isArray(headerValue) ? headerValue[0] : headerValue;
	return candidate && ID_PATTERN.test(candidate)
		? candidate
		: createRequestId();
}

export interface ApiErrorBody {
	code: string;
	message: string;
	requestId: string;
	details?: unknown;
}

export interface ApiErrorEnvelope {
	error: ApiErrorBody;
}

/** Standard error envelope returned by every API endpoint (ARCH-03). */
export function createErrorEnvelope(
	code: string,
	message: string,
	requestId: string,
	details?: unknown,
): ApiErrorEnvelope {
	const body: ApiErrorBody = {
		code: sanitizeErrorCode(code),
		message: sanitizeText(message) || "An error occurred",
		requestId: sanitizeRequestId(requestId),
	};
	if (details !== undefined) body.details = details;
	return { error: body };
}

export interface ApiSuccessEnvelope<T> {
	data: T;
	requestId?: string;
}

/** Standard success envelope: `{ data }`, requestId echoed only when safe. */
export function createSuccessEnvelope<T>(
	data: T,
	requestId?: string,
): ApiSuccessEnvelope<T> {
	const envelope: ApiSuccessEnvelope<T> = { data };
	if (requestId !== undefined)
		envelope.requestId = sanitizeRequestId(requestId);
	return envelope;
}

/** Error type carrying a stable machine-readable code for the envelope. */
export class ApiError extends Error {
	readonly code: string;
	readonly status: number;

	constructor(
		code: string,
		message: string,
		status: number = 400,
		readonly details?: unknown,
	) {
		super(sanitizeText(message) || "An error occurred");
		this.name = "ApiError";
		this.code = sanitizeErrorCode(code);
		this.status =
			Number.isInteger(status) && status >= 400 && status <= 599
				? status
				: 500;
	}

	toEnvelope(requestId: string): ApiErrorEnvelope {
		return createErrorEnvelope(
			this.code,
			this.message,
			requestId,
			this.details,
		);
	}
}

export function assertNonEmptyString(
	value: unknown,
	field: string,
	options: { maxLength?: number } = {},
): string {
	const fail = (code: string, message: string): never => {
		throw new ApiError("VALIDATION_FAILED", message, 400, {
			fields: [{ field, code, message }],
		});
	};
	if (typeof value !== "string" || value.trim().length === 0) {
		// A missing/invalid field is a client error (400), never a 500.
		fail("REQUIRED", `${field} is required`);
	}
	const trimmed = (value as string).trim();
	const maxLength = options.maxLength ?? DEFAULT_MAX_STRING_LENGTH;
	if (trimmed.length > maxLength) {
		fail(
			"TOO_LONG",
			`${field} at most ${maxLength} characters, currently ${trimmed.length}`,
		);
	}
	if (hasControlChars(trimmed)) {
		fail("INVALID_CHARS", `${field} contains invalid control characters`);
	}
	return trimmed;
}

export interface PageQuery {
	page: number;
	pageSize: number;
}

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

function toPositiveInt(value: unknown, fallback: number): number {
	// Strict: "3abc", "3.9", " 3 ", "0x10", "+3" are garbage, not page 3.
	// Plain digit strings and finite numbers normalize; everything else
	// falls back so a hostile query can never produce a wild offset.
	const parsed =
		typeof value === "string"
			? /^\d{1,15}$/.test(value)
				? Number.parseInt(value, 10)
				: Number.NaN
			: typeof value === "number" && Number.isFinite(value)
				? Math.trunc(value)
				: Number.NaN;
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/** Normalizes raw pagination input; pageSize is clamped to MAX_PAGE_SIZE. */
export function parsePageQuery(input: {
	page?: unknown;
	pageSize?: unknown;
}): PageQuery {
	const page = Math.min(toPositiveInt(input?.page, 1), MAX_PAGE);
	const pageSize = Math.min(
		toPositiveInt(input?.pageSize, DEFAULT_PAGE_SIZE),
		MAX_PAGE_SIZE,
	);
	return { page, pageSize };
}

export interface PaginatedResult<T> {
	items: T[];
	page: number;
	pageSize: number;
	total: number;
	totalPages: number;
}

export function paginate<T>(
	items: T[],
	total: number,
	query: PageQuery,
): PaginatedResult<T> {
	const page = Math.min(toPositiveInt(query?.page, 1), MAX_PAGE);
	const pageSize = Math.min(
		toPositiveInt(query?.pageSize, DEFAULT_PAGE_SIZE),
		MAX_PAGE_SIZE,
	);
	const safeTotal =
		typeof total === "number" && Number.isFinite(total) && total > 0
			? Math.min(Math.trunc(total), Number.MAX_SAFE_INTEGER)
			: 0;
	return {
		// Never echo more than one page, even if the caller passed all rows.
		items: Array.isArray(items) ? items.slice(0, pageSize) : [],
		page,
		pageSize,
		total: safeTotal,
		totalPages: Math.max(1, Math.ceil(safeTotal / pageSize)),
	};
}

/**
 * BUGFIX-2112: several list handlers ignored the page/pageSize query
 * the admin client always sends, returning the whole array while the
 * client rendered it as page 1 of 1. Handlers that return a plain
 * array wrap it here: no pagination params keeps the legacy array
 * shape (existing consumers/tests), page/pageSize present returns the
 * standard PaginatedResult the client's toPage/merPage already reads.
 */
export function paginateListIfRequested<T>(
	items: T[],
	page?: unknown,
	pageSize?: unknown,
): T[] | PaginatedResult<T> {
	if (page === undefined && pageSize === undefined) return items;
	const query = parsePageQuery({ page, pageSize });
	const start = (query.page - 1) * query.pageSize;
	return paginate(
		items.slice(start, start + query.pageSize),
		items.length,
		query,
	);
}

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,128}$/;

export function isValidIdempotencyKey(value: unknown): value is string {
	return typeof value === "string" && IDEMPOTENCY_KEY_PATTERN.test(value);
}

/**
 * Idempotency keys are required on write endpoints that can be retried
 * (payments, order creation, imports) so a retry never duplicates a record.
 */
export function requireIdempotencyKey(value: unknown): string {
	if (!isValidIdempotencyKey(value)) {
		throw new ApiError(
			"VALIDATION_FAILED",
			"A valid Idempotency-Key (16-128 characters) is required",
			400,
			{
				fields: [
					{
						field: "Idempotency-Key",
						code: "REQUIRED",
						message:
							"A valid Idempotency-Key (16-128 characters) is required",
					},
				],
			},
		);
	}
	return value;
}
