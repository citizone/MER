import {
	ArgumentsHost,
	Catch,
	ExceptionFilter,
	HttpException,
} from "@nestjs/common";
import {
	ApiError,
	REQUEST_ID_HEADER,
	redactText,
	redactValue,
} from "@mer/backend-platform";
import {
	HardeningRequest,
	HardeningResponse,
	applySecurityHeaders,
	requestIdOf,
} from "./http-hardening";

/**
 * ARCH-03 error mapping for the HTTP composition — catches EVERY
 * exception so no failure path can leak Nest's default body, a
 * stack trace or internal detail to the client:
 *
 *   ApiError        domain failure with a stable code/status:
 *                   answered as declared (login 401s included —
 *                   without this, Nest answered them as HTTP 500,
 *                   the 2026-12-09 production login outage).
 *   RangeError      domain input-validation failure: 400.
 *   HttpException   guard 401/403, validation pipe 400, router
 *                   404/405, …: same status, standard envelope,
 *                   generic message (validation messages are kept
 *                   as sanitized details, they describe the
 *                   caller's own input).
 *   body-parser     malformed JSON 400 / oversized body 413
 *   style errors    (defense in depth; the bounded JSON middleware
 *                   normally answers these before routing).
 *   anything else   500 INTERNAL_ERROR with a generic message; the
 *                   real error is logged server-side with the
 *                   request id so it can be traced without being
 *                   disclosed.
 *
 * Every error response carries the request id and the security
 * headers, whether or not the hardening middleware ran first.
 */

const STATUS_CODES: Record<number, string> = {
	400: "VALIDATION_FAILED",
	401: "UNAUTHORIZED",
	403: "FORBIDDEN",
	404: "NOT_FOUND",
	405: "METHOD_NOT_ALLOWED",
	409: "CONFLICT",
	413: "PAYLOAD_TOO_LARGE",
	415: "UNSUPPORTED_MEDIA_TYPE",
	422: "UNPROCESSABLE_ENTITY",
	429: "RATE_LIMITED",
};

const STATUS_MESSAGES: Record<number, string> = {
	400: "The request data is invalid",
	401: "Not signed in or the session has expired",
	403: "Access denied",
	404: "Resource not found",
	405: "The HTTP method is not supported",
	409: "The request conflicts with the current state",
	413: "The request body exceeds the allowed limit",
	415: "The Content-Type is not supported",
	422: "The data could not be processed",
	429: "Too many requests; please try again later",
};

interface MappedError {
	status: number;
	code: string;
	message: string;
	details?: unknown;
	retryAfterSeconds?: number;
	allow?: string;
	logError?: unknown;
}

function sanitizeMessages(value: unknown): string[] | undefined {
	const list = Array.isArray(value) ? value : [value];
	const messages = list
		.filter((item): item is string => typeof item === "string")
		.map((item) => redactText(item.slice(0, 300)))
		.slice(0, 50);
	return messages.length > 0 ? messages : undefined;
}

function mapHttpException(exception: HttpException): MappedError {
	const rawStatus = exception.getStatus();
	const status =
		Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599
			? rawStatus
			: 500;
	if (status >= 500) {
		return {
			status,
			code: "INTERNAL_ERROR",
			message: "An internal error occurred; please try again later",
			logError: exception,
		};
	}
	const response = exception.getResponse();
	const rawMessage =
		typeof response === "string"
			? response
			: (response as { message?: unknown } | null)?.message;
	// Validation-pipe style failures describe the caller's own
	// input, so their messages are safe and useful as details.
	// Everything else (router "Cannot GET …", guard defaults) is
	// replaced by the generic per-status message.
	const details =
		status === 400 || status === 422
			? (() => {
					const messages = sanitizeMessages(rawMessage);
					return messages ? { messages } : undefined;
				})()
			: undefined;
	// The session guard's bilingual permission refusal is written
	// for the end user ("Bạn không có quyền… / You do not have
	// permission…"); keep it instead of the generic 403 text so a
	// viewer/demo write attempt explains itself in the API response.
	const permissionMessage =
		status === 403 &&
		typeof rawMessage === "string" &&
		rawMessage.includes("Bạn không có quyền") &&
		rawMessage.includes("You do not have permission")
			? rawMessage.slice(0, 300)
			: undefined;
	return {
		status,
		code: STATUS_CODES[status] ?? "HTTP_ERROR",
		message:
			permissionMessage ??
			STATUS_MESSAGES[status] ??
			"The request could not be processed",
		details,
	};
}

function mapUnknown(exception: unknown): MappedError {
	if (exception instanceof ApiError) {
		const status =
			Number.isInteger(exception.status) &&
			exception.status >= 400 &&
			exception.status <= 599
				? exception.status
				: 500;
		if (status >= 500) {
			return {
				status,
				code: "INTERNAL_ERROR",
				message: "An internal error occurred; please try again later",
				logError: exception,
			};
		}
		const details = exception.details as
			{ retryAfterSeconds?: unknown; allow?: unknown } | undefined;
		return {
			status,
			code: exception.code,
			// Domain messages/details can echo caller input (a bad
			// credential, an API key, card digits): redact secrets
			// at the HTTP boundary, keep useful field errors intact.
			message: redactText(exception.message),
			details:
				exception.details === undefined
					? undefined
					: redactValue(exception.details),
			retryAfterSeconds:
				typeof details?.retryAfterSeconds === "number"
					? details.retryAfterSeconds
					: undefined,
			allow:
				typeof details?.allow === "string" ? details.allow : undefined,
		};
	}
	if (exception instanceof RangeError) {
		// Domain RangeErrors are input-validation failures (invalid
		// SKU, missing SEO title, bad tenant id...). The message can
		// echo the offending input, so it is redacted like ApiError.
		const message = redactText(exception.message);
		return {
			status: 400,
			code: "VALIDATION_FAILED",
			message,
			details: {
				fields: [
					{
						field: "input",
						code: "INVALID",
						message,
					},
				],
			},
		};
	}
	if (exception instanceof HttpException) {
		return mapHttpException(exception);
	}
	// body-parser / raw-body style errors carry a `type` discriminator.
	const type = (exception as { type?: unknown } | null)?.type;
	if (type === "entity.too.large") {
		return {
			status: 413,
			code: "PAYLOAD_TOO_LARGE",
			message: STATUS_MESSAGES[413] as string,
		};
	}
	if (
		type === "entity.parse.failed" ||
		type === "entity.verify.failed" ||
		exception instanceof SyntaxError
	) {
		return {
			status: 400,
			code: "INVALID_JSON",
			message: "The JSON body is invalid",
		};
	}
	const pgCode = (exception as { code?: unknown } | null)?.code;
	if (pgCode === "23505") return { status: 409, code: "CONFLICT", message: STATUS_MESSAGES[409] as string };
	if (pgCode === "22P02" || pgCode === "22001" || pgCode === "22003" || pgCode === "23502" || pgCode === "23514") return { status: 400, code: "VALIDATION_FAILED", message: STATUS_MESSAGES[400] as string };
	return {
		status: 500,
		code: "INTERNAL_ERROR",
		message: "An internal error occurred; please try again later",
		logError: exception,
	};
}

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
	catch(exception: unknown, host: ArgumentsHost): void {
		const http = host.switchToHttp();
		const request = http.getRequest<HardeningRequest>();
		const response = http.getResponse<
			HardeningResponse & { end?: () => void }
		>();
		const requestId = requestIdOf(request);
		const mapped = mapUnknown(exception);
		if (mapped.logError !== undefined) {
			// Server-side only: full error + request id for tracing.
			// The client receives the generic envelope below.
			console.error(
				`[api] unhandled error requestId=${requestId} method=${request.method ?? "?"} url=${request.originalUrl ?? request.url ?? "?"}`,
				mapped.logError,
			);
		}
		if (response.headersSent) {
			response.end?.();
			return;
		}
		applySecurityHeaders(request, response);
		response.setHeader(REQUEST_ID_HEADER, requestId);
		if (mapped.retryAfterSeconds !== undefined) {
			response.setHeader(
				"retry-after",
				String(Math.max(1, Math.ceil(mapped.retryAfterSeconds))),
			);
		}
		if (mapped.allow) response.setHeader("allow", mapped.allow);
		response
			.status(mapped.status)
			.json(
				new ApiError(
					mapped.code,
					mapped.message,
					mapped.status,
					mapped.details,
				).toEnvelope(requestId),
			);
	}
}
