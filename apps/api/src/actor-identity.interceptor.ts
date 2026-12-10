import {
	CallHandler,
	ExecutionContext,
	Injectable,
	NestInterceptor,
} from "@nestjs/common";
import { Observable } from "rxjs";

/**
 * Actor identity hardening.
 *
 * Many module controllers accept an `actorId` in the request body
 * for audit/approval attribution. A body value is client-controlled,
 * so an authenticated user could attribute an action — including an
 * approval — to someone else. The session guard already resolves
 * the real account from the Bearer token and stamps it into the
 * `x-actor-id` header (deleting any client-supplied value first).
 *
 * This interceptor runs after the guard: whenever the guard stamped
 * an actor, it overwrites `body.actorId` with that identity, so the
 * body can never impersonate another account. Requests without a
 * stamped actor (public routes, account-less API sessions) keep
 * their body untouched — those routes do not rely on actorId for
 * authorization, and changing them here would break legitimate
 * pre-auth flows.
 */
@Injectable()
export class ActorIdentityInterceptor implements NestInterceptor {
	intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
		const request = context.switchToHttp().getRequest<{
			headers: Record<string, string | string[] | undefined>;
			body?: unknown;
		}>();
		const actorId = request.headers["x-actor-id"];
		if (
			typeof actorId === "string" &&
			actorId.length > 0 &&
			request.body !== null &&
			typeof request.body === "object" &&
			!Array.isArray(request.body)
		) {
			(request.body as Record<string, unknown>).actorId = actorId;
		}
		return next.handle();
	}
}
