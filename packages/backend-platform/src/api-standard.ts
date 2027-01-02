import { randomUUID } from "node:crypto";
import {
	isRecord,
	parsePagination,
	parseParams,
} from "../../i18n/src/core";
import type {
	ParamFieldError,
	ParamSpec,
	ParamSpecMap,
	ParsedParams,
} from "../../i18n/src/core";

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

export interface ApiParamsOptions {
	/** Reject input keys that are not in the spec (default: strip them). */
	strictUnknown?: boolean;
}

// Mirrors VALIDATION_LIMITS.maxFieldErrors / maxArrayLength in
// validation.ts. Duplicated as literals because validation.ts imports
// this module (ValidationError extends ApiError), so the import cannot
// run the other way; keep the values in sync.
const MAX_FIELD_ERRORS = 200;
const MAX_ARRAY_ITEMS = 1_000;
const PARAM_TYPES: ReadonlySet<string> = new Set([
	"string",
	"int",
	"number",
	"money",
	"bool",
	"date",
	"enum",
	"array",
]);
const DANGEROUS_PARAM_KEYS: ReadonlySet<string> = new Set([
	"__proto__",
	"constructor",
	"prototype",
]);

function sanitizeFieldError(error: ParamFieldError): ParamFieldError {
	return {
		field: sanitizeText(error.field, 200) || "field",
		code: sanitizeText(error.code, 64) || "INVALID",
		message: sanitizeText(error.message, 500),
	};
}

function validationApiError(fields: ParamFieldError[]): ApiError {
	const safe = fields.slice(0, MAX_FIELD_ERRORS).map(sanitizeFieldError);
	return new ApiError(
		"VALIDATION_FAILED",
		safe.map((f) => f.message).join("; ") || "The data is invalid",
		400,
		{ fields: safe },
	);
}

/**
 * Spec-driven parameter parsing for API handlers — the throwing twin
 * of core `parseParams`, so services stop hand-parsing field by field.
 * Returns the typed values, or throws one ApiError carrying EVERY
 * field error in the established validation shape clients already
 * read: status 400, code `VALIDATION_FAILED`,
 * `details = { fields: [{ field, code, message }] }` (the same shape
 * `ValidationError`/`assertNonEmptyString` produce; the envelope is
 * unchanged). Prefer this over sequences of assert* calls when a
 * handler takes several params: one round-trip reports all mistakes.
 * For a non-throwing Result instead, call core `parseParams` directly.
 *
 * Platform rules layered on top of core, matching validation.ts:
 * string fields get the DEFAULT_MAX_STRING_LENGTH ceiling unless the
 * spec sets maxLength, control characters in string values are
 * rejected (INVALID_CHARS), and arrays are capped at 1,000 items
 * unless the spec sets a lower maxLength. Unknown input keys are
 * stripped unless `strictUnknown` is set. A null/undefined input is
 * treated as `{}` (required fields then report REQUIRED); any other
 * non-object input is one INVALID_OBJECT error. A malformed spec is
 * a programmer error, not a client error: it throws INVALID_SPEC/500.
 *
 * Example (JSON body):
 *   const { qty, price, status } = parseApiParams(
 *     {
 *       qty: { type: "int", required: true, min: 1 },
 *       price: { type: "money", default: 0 },
 *       status: { type: "enum", values: ["open", "closed"] },
 *     } as const,
 *     input,
 *   );
 *   // qty: number, price: number, status: string | undefined
 *   // bad input -> 400 VALIDATION_FAILED, details.fields lists all
 *   // of qty/status/... problems at once.
 */
export function parseApiParams<S extends ParamSpecMap>(
	spec: S,
	input: unknown,
	options: ApiParamsOptions = {},
): ParsedParams<S> {
	if (!isRecord(spec)) {
		throw new ApiError("INVALID_SPEC", "param spec must be an object", 500);
	}
	const normalized: Record<string, ParamSpec> = {};
	for (const [field, fieldSpec] of Object.entries(spec)) {
		if (
			DANGEROUS_PARAM_KEYS.has(field) ||
			!isRecord(fieldSpec) ||
			!PARAM_TYPES.has(fieldSpec.type as string) ||
			(fieldSpec.type === "enum" && !Array.isArray(fieldSpec.values))
		) {
			throw new ApiError(
				"INVALID_SPEC",
				`param spec for "${field}" is invalid`,
				500,
			);
		}
		normalized[field] =
			fieldSpec.type === "string" && fieldSpec.maxLength === undefined
				? { ...fieldSpec, maxLength: DEFAULT_MAX_STRING_LENGTH }
				: fieldSpec;
	}
	if (input !== null && input !== undefined && !isRecord(input)) {
		throw validationApiError([
			{
				field: "input",
				code: "INVALID_OBJECT",
				message: "input must be an object",
			},
		]);
	}
	const source: Record<string, unknown> = isRecord(input) ? input : {};

	// Platform checks core does not do (control chars, array ceiling),
	// collected up front so they merge with core's field errors instead
	// of failing one field at a time.
	const platformErrors: ParamFieldError[] = [];
	for (const [field, fieldSpec] of Object.entries(normalized)) {
		const raw = source[field];
		if (fieldSpec.type === "string") {
			if (typeof raw === "string" && hasControlChars(raw)) {
				platformErrors.push({
					field,
					code: "INVALID_CHARS",
					message: `${field} contains invalid control characters`,
				});
			}
		} else if (fieldSpec.type === "array") {
			const items = Array.isArray(raw)
				? raw
				: typeof raw === "string"
					? raw.split(",").map((item) => item.trim()).filter(Boolean)
					: null;
			if (!items) continue;
			if (fieldSpec.maxLength === undefined && items.length > MAX_ARRAY_ITEMS) {
				platformErrors.push({
					field,
					code: "TOO_MANY_ITEMS",
					message: `${field} at most ${MAX_ARRAY_ITEMS} items, currently ${items.length}`,
				});
			}
			if ((fieldSpec.items ?? "string") === "string") {
				items.forEach((item, index) => {
					if (typeof item === "string" && hasControlChars(item)) {
						platformErrors.push({
							field: `${field}[${index}]`,
							code: "INVALID_CHARS",
							message: `${field}[${index}] contains invalid control characters`,
						});
					}
				});
			}
		}
	}

	const result = parseParams(normalized, source, {
		strictUnknown: options.strictUnknown,
	});
	if (result.ok && platformErrors.length === 0) {
		return result.value as ParsedParams<S>;
	}
	const coreErrors: ParamFieldError[] =
		!result.ok &&
		isRecord(result.error.details) &&
		Array.isArray(result.error.details.fields)
			? (result.error.details.fields as ParamFieldError[])
			: [];
	// Core wins per field (e.g. TOO_LONG over INVALID_CHARS for one
	// over-long string with control chars — the historical
	// assertNonEmptyString behaviour), then order by spec position so
	// the list reads in declaration order; unknown keys stay first.
	const coreFields = new Set(coreErrors.map((e) => e.field));
	const specOrder = new Map(Object.keys(normalized).map((f, i) => [f, i]));
	const baseField = (field: string): string => field.replace(/\[\d+\]$/, "");
	const merged = [
		...coreErrors,
		...platformErrors.filter((e) => !coreFields.has(e.field)),
	]
		.map((error, index) => ({ error, index }))
		.sort((a, b) => {
			const orderA = specOrder.get(baseField(a.error.field)) ?? -1;
			const orderB = specOrder.get(baseField(b.error.field)) ?? -1;
			return orderA - orderB || a.index - b.index;
		})
		.map(({ error }) => error);
	throw validationApiError(merged);
}

/**
 * Query-string variant of {@link parseApiParams}: accepts a raw query
 * string (leading "?" tolerated), a URLSearchParams, or an already
 * parsed query record (`{ page: "2", tag: ["a", "b"] }`). Repeated
 * keys become arrays, so `{ type: "array" }` fields collect them and
 * a repeated scalar key fails validation instead of silently picking
 * one value. Empty values (`?q=`) count as missing, so defaults and
 * REQUIRED behave as if the key were absent.
 *
 * Example:
 *   const { q, status, tag } = parseApiQueryParams(
 *     {
 *       q: { type: "string", default: "" },
 *       status: { type: "enum", values: ["open", "closed"] },
 *       tag: { type: "array", items: "string" },
 *     } as const,
 *     requestUrl.searchParams,
 *   );
 */
export function parseApiQueryParams<S extends ParamSpecMap>(
	spec: S,
	input:
		| string
		| URLSearchParams
		| Record<string, unknown>
		| null
		| undefined,
	options: ApiParamsOptions = {},
): ParsedParams<S> {
	if (typeof input === "string" || input instanceof URLSearchParams) {
		const params =
			typeof input === "string"
				? new URLSearchParams(input.replace(/^\?/, ""))
				: input;
		const record: Record<string, unknown> = {};
		for (const key of new Set(params.keys())) {
			const values = params.getAll(key);
			record[key] = values.length === 1 ? values[0] : values;
		}
		return parseApiParams(spec, record, options);
	}
	return parseApiParams(spec, input ?? {}, options);
}

export function assertNonEmptyString(
	value: unknown,
	field: string,
	options: { maxLength?: number } = {},
): string {
	const maxLength = options.maxLength ?? DEFAULT_MAX_STRING_LENGTH;
	try {
		// Dogfoods parseApiParams; the catch below remaps core codes
		// back to this helper's historical codes/messages so existing
		// clients see no change.
		const parsed = parseApiParams(
			{ [field]: { type: "string", required: true, maxLength } },
			{ [field]: value },
		);
		return parsed[field] as string;
	} catch (error) {
		if (!(error instanceof ApiError) || !isRecord(error.details)) throw error;
		const fields = (
			Array.isArray(error.details.fields)
				? (error.details.fields as ParamFieldError[])
				: []
		).map((fieldError) => {
			// A missing/invalid field is a client error (400), never a 500.
			if (fieldError.message === `${field} must be text`) {
				return { field, code: "REQUIRED", message: `${field} is required` };
			}
			if (fieldError.message === `${field} must have at most ${maxLength} characters`) {
				const current =
					typeof value === "string" ? value.trim().length : 0;
				return {
					field,
					code: "TOO_LONG",
					message: `${field} at most ${maxLength} characters, currently ${current}`,
				};
			}
			return fieldError;
		});
		throw validationApiError(fields);
	}
}

export interface PageQuery {
	page: number;
	pageSize: number;
}

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

/**
 * Normalizes raw pagination input; pageSize is clamped to MAX_PAGE_SIZE.
 * Deliberately NOT parseApiParams: pagination clamps garbage to
 * defaults ("3abc" -> page 1, pageSize 5000 -> 200) where spec parsing
 * rejects it, and list endpoints must keep the clamping behaviour.
 */
export function parsePageQuery(input: {
	page?: unknown;
	pageSize?: unknown;
}): PageQuery {
	const { page, pageSize } = parsePagination(input, {
		defaultPageSize: DEFAULT_PAGE_SIZE,
		maxPageSize: MAX_PAGE_SIZE,
		maxPage: MAX_PAGE,
	});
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
	const { page, pageSize } = parsePagination(query, {
		defaultPageSize: DEFAULT_PAGE_SIZE,
		maxPageSize: MAX_PAGE_SIZE,
		maxPage: MAX_PAGE,
	});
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
