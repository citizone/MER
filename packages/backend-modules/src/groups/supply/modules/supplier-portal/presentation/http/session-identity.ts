/**
 * Resolve the acting portal user.
 *
 * The session guard stamps the authenticated account into
 * `x-actor-id` after deleting any client-supplied value. When that
 * trusted identity exists it always wins over a `userId` sent in the
 * query/body, closing IDOR against another supplier user in the
 * tenant. The service then derives supplierId from that user's
 * linked portal account, never from the client.
 *
 * Legacy fallback: account-less sessions have no stamped actor, so
 * the client-supplied userId is kept to avoid breaking existing
 * flows. That path remains only as compatible as the caller's
 * permission grant; account-bound sessions are fully scoped.
 */
export function resolveSessionUserId(
	actorId: string | undefined,
	clientUserId: string,
): string;
export function resolveSessionUserId(
	actorId: string | undefined,
	clientUserId: string | undefined,
): string | undefined;
export function resolveSessionUserId(
	actorId: string | undefined,
	clientUserId: string | undefined,
): string | undefined {
	const actor = actorId?.trim();
	return actor ? actor : clientUserId;
}
