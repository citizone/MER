import { ArgumentsHost, Catch, ExceptionFilter } from "@nestjs/common";
import {
	ApiError,
	REQUEST_ID_HEADER,
	resolveRequestId,
} from "@mer/backend-platform";

/**
 * ARCH-03 error mapping for the HTTP composition.
 *
 * Domain services signal every expected failure — invalid
 * credentials, account lockouts, business-rule violations — by
 * throwing an ApiError carrying a stable code and the HTTP status
 * to answer with. This filter is the translation layer: registered
 * as APP_FILTER in AppModule (next to the APP_GUARD session
 * guard), it answers an ApiError with its declared status and the
 * standard error envelope, echoing the request id in the header
 * the CORS policy exposes.
 *
 * Without it, Nest's default exception handler treats ApiError as
 * an unknown error and answers HTTP 500 — which is exactly what
 * production did with the USR-09 401 from verify-credentials
 * (login outage, 2026-12-09). HttpExceptions (the guard's 401/403,
 * the validation pipe's 400) are not ApiErrors and keep Nest's
 * standard handling.
 */
@Catch(ApiError, RangeError)
export class ApiErrorFilter implements ExceptionFilter {
	catch(exception: ApiError | RangeError, host: ArgumentsHost): void {
		// Domain RangeErrors are input-validation failures (invalid SKU,
		// missing SEO title, bad tenant id...): answer 400 with the
		// standard envelope instead of Nest's default 500.
		const apiError =
			exception instanceof ApiError
				? exception
				: new ApiError("VALIDATION_FAILED", exception.message, 400, {
						fields: [
							{
								field: "input",
								code: "INVALID",
								message: exception.message,
							},
						],
					});
		const http = host.switchToHttp();
		const request = http.getRequest<{
			headers: Record<string, string | string[] | undefined>;
		}>();
		const response = http.getResponse<{
			setHeader(name: string, value: string): void;
			status(code: number): { json(body: unknown): void };
		}>();
		const requestId = resolveRequestId(request.headers[REQUEST_ID_HEADER]);
		response.setHeader(REQUEST_ID_HEADER, requestId);
		response.status(apiError.status).json(apiError.toEnvelope(requestId));
	}
}
