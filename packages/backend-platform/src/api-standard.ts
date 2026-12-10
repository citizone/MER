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
	const body: ApiErrorBody = { code, message, requestId };
	if (details !== undefined) body.details = details;
	return { error: body };
}

/** Error type carrying a stable machine-readable code for the envelope. */
export class ApiError extends Error {
	constructor(
		readonly code: string,
		message: string,
		readonly status: number = 400,
		readonly details?: unknown,
	) {
		super(message);
		this.name = "ApiError";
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

export function assertNonEmptyString(value: unknown, field: string): string {
	if (typeof value !== "string" || value.trim().length === 0) {
		// A missing/invalid field is a client error (400), never a 500.
		throw new ApiError("VALIDATION_FAILED", `${field} là bắt buộc`, 400, {
			fields: [{ field, code: "REQUIRED", message: `${field} là bắt buộc` }],
		});
	}
	return value.trim();
}

export interface PageQuery {
	page: number;
	pageSize: number;
}

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

function toPositiveInt(value: unknown, fallback: number): number {
	const parsed =
		typeof value === "string"
			? Number.parseInt(value, 10)
			: typeof value === "number"
				? Math.trunc(value)
				: Number.NaN;
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Normalizes raw pagination input; pageSize is clamped to MAX_PAGE_SIZE. */
export function parsePageQuery(input: {
	page?: unknown;
	pageSize?: unknown;
}): PageQuery {
	const page = toPositiveInt(input.page, 1);
	const pageSize = Math.min(
		toPositiveInt(input.pageSize, DEFAULT_PAGE_SIZE),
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
	return {
		items,
		page: query.page,
		pageSize: query.pageSize,
		total,
		totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
	};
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
			"Idempotency-Key hợp lệ (16-128 ký tự) là bắt buộc",
			400,
			{
				fields: [
					{
						field: "Idempotency-Key",
						code: "REQUIRED",
						message: "Idempotency-Key hợp lệ (16-128 ký tự) là bắt buộc",
					},
				],
			},
		);
	}
	return value;
}
