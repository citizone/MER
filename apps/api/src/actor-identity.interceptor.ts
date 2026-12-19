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
 * This interceptor runs after the guard:
 *  - stamped actor present: `body.actorId` is overwritten with the
 *    session identity, so the body can never impersonate another
 *    account (`actor_id` alias is removed for the same reason);
 *  - no bearer token at all (public/guest route): a guest-supplied
 *    `actorId` is pure attribution spoofing — guest checkout, order
 *    tracking and public forms have no actor — so it is stripped
 *    before the handler runs;
 *  - bearer token but no stamp (legacy account-less API session):
 *    body kept untouched, those routes do not rely on actorId for
 *    authorization (high-risk actions require the stamp via
 *    requireSessionActor) and changing them would break the
 *    pre-existing attribution flow.
 */
@Injectable()
export class ActorIdentityInterceptor implements NestInterceptor {
	intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
		const request = context.switchToHttp().getRequest<{
			headers: Record<string, string | string[] | undefined>;
			body?: unknown;
		}>();
		if (
			request.body !== null &&
			typeof request.body === "object" &&
			!Array.isArray(request.body)
		) {
			const body = request.body as Record<string, unknown>;
			const actorId = request.headers["x-actor-id"];
			if (typeof actorId === "string" && actorId.length > 0) {
				body.actorId = actorId;
				delete body.actor_id;
			} else if (!request.headers.authorization) {
				delete body.actorId;
				delete body.actor_id;
			}
		}
		return next.handle();
	}
}
