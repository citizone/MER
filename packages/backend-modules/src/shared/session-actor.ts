import { ApiError } from "@mer/backend-platform";

/**
 * Trusted actor identity for high-risk actions (approvals, signing,
 * payroll posting/payment, purchase approval, payments).
 *
 * The API session guard deletes any client-supplied `x-actor-id`
 * header and stamps the authenticated account from the session row.
 * The actor-identity interceptor additionally overwrites
 * `body.actorId` when that stamp exists — but legacy account-less
 * sessions carry no stamp, so a body-supplied actorId would still be
 * trusted on those sessions and could impersonate a named approver.
 *
 * For these actions there is deliberately no legacy fallback: the
 * stamped header is required and the body value is ignored. A
 * session without an account must sign in again (401).
 */
export function requireSessionActor(actorHeader: string | undefined): string {
	const actor = actorHeader?.trim();
	if (!actor) {
		throw new ApiError(
			"ACTOR_REQUIRED",
			"Hành động này yêu cầu phiên đăng nhập gắn tài khoản; vui lòng đăng nhập lại",
			401,
		);
	}
	return actor;
}
