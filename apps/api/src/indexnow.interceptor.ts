import {
	CallHandler,
	ExecutionContext,
	Injectable,
	NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";
import {
	IndexNowSubmitter,
	publicUrlsForMutation,
	resolveIndexNowConfig,
	sharedIndexNowSubmitter,
} from "./indexnow";

/**
 * IndexNow auto-submission hook: after a successful admin mutation
 * that changed a public article/product/listing/food item, queue its
 * public URL for IndexNow (see indexnow.ts for the mapping, dedupe,
 * rate limit and retry rules). Fire-and-forget by construction: the
 * response is tapped, never awaited on submission, and any error in
 * the hook is swallowed so it can never fail the admin request.
 * MER_INDEXNOW_ENABLED=0 turns the whole hook off.
 */
@Injectable()
export class IndexNowInterceptor implements NestInterceptor {
	constructor(
		private readonly submitter: IndexNowSubmitter = sharedIndexNowSubmitter(),
		private readonly config = resolveIndexNowConfig(),
	) {}

	intercept(
		context: ExecutionContext,
		next: CallHandler,
	): Observable<unknown> {
		if (!this.config.enabled) return next.handle();
		const request = context.switchToHttp().getRequest<{
			method?: string;
			url?: string;
			originalUrl?: string;
		}>();
		const method = (request.method ?? "").toUpperCase();
		if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
			return next.handle();
		}
		const path = request.originalUrl ?? request.url ?? "";
		return next.handle().pipe(
			tap((response) => {
				try {
					this.submitter.enqueue(
						publicUrlsForMutation(this.config, {
							method,
							path,
							response,
						}),
					);
				} catch (error) {
					console.error(
						`[indexnow] hook failed for ${method} ${path}: ` +
							`${error instanceof Error ? error.message : String(error)}`,
					);
				}
			}),
		);
	}
}
