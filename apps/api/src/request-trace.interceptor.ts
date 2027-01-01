import {
	CallHandler,
	ExecutionContext,
	Injectable,
	NestInterceptor,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
	moduleSlugFromApiPath,
	recordRequestTrace,
} from "@mer/backend-platform";
import { Observable, catchError, tap, throwError } from "rxjs";

interface TraceRequest {
	method?: string;
	url?: string;
	originalUrl?: string;
	params?: Record<string, string | undefined>;
	headers: Record<string, string | string[] | undefined>;
}

interface TraceResponse {
	statusCode?: number;
}

/**
 * Dev Console live tail: records every request that passes through
 * the API (method/path/status/duration) into the in-process ring
 * buffer the platform dev-console reads. Metadata only — no query
 * string, body or headers are ever stored.
 */
@Injectable()
export class RequestTraceInterceptor implements NestInterceptor {
	intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
		const http = context.switchToHttp();
		const req = http.getRequest<TraceRequest>();
		const res = http.getResponse<TraceResponse>();
		const startedAt = Date.now();
		const rawPath = (req.originalUrl ?? req.url ?? "").split("?")[0] ?? "";
		const record = (status: number) => {
			const actorHeader = req.headers["x-actor-id"];
			recordRequestTrace({
				at: Date.now(),
				requestId:
					(typeof req.headers["x-request-id"] === "string" &&
						req.headers["x-request-id"]) ||
					(typeof req.headers["x-correlation-id"] === "string" &&
						req.headers["x-correlation-id"]) ||
					randomUUID(),
				method: (req.method ?? "GET").toUpperCase(),
				path: rawPath,
				module: moduleSlugFromApiPath(rawPath) ?? undefined,
				orgId: req.params?.orgId,
				actorId: typeof actorHeader === "string" ? actorHeader : undefined,
				status,
				durationMs: Date.now() - startedAt,
			});
		};
		return next.handle().pipe(
			tap(() => record(res.statusCode ?? 200)),
			catchError((error: unknown) => {
				const status =
					typeof (error as { status?: unknown })?.status === "number"
						? (error as { status: number }).status
						: typeof (error as { getStatus?: unknown })?.getStatus ===
							  "function"
							? (error as { getStatus: () => number }).getStatus()
							: 500;
				record(status);
				return throwError(() => error);
			}),
		);
	}
}
