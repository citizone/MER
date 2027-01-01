/**
 * Process-wide actor identity view for audit context: display name,
 * roles and assigned branch scope per (tenant, account).
 *
 * The API session row freezes tenant/account/permissions at issuance
 * but carries no name, roles or branch, so audit events could only
 * record actorId + permissions. The user-accounts module is the only
 * writer (session issuance registers name/roles, data-scope changes
 * register branchIds — the same writer/reader split as
 * TenantStatusRegistry); the session guard reads it to stamp trusted
 * x-actor-* headers and the audit interceptor turns those into the
 * ambient context. Entries are frozen-at-issuance like permissions:
 * a rename or role change lands on the next session, which is exactly
 * the identity the session acted under. After a process restart the
 * registry is empty until accounts sign in again — events then carry
 * actorId/permissions only, never a guessed name.
 */
export interface ActorIdentity {
	actorName?: string;
	actorRoles?: string[];
	/** Assigned branch scope (data-scope branchIds); empty = unscoped. */
	branchIds?: string[];
}

const MAX_ENTRIES = 50_000;
const BRANCH_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

function cleanName(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim().slice(0, 200);
	return trimmed.length > 0 ? trimmed : undefined;
}

function cleanList(value: unknown, pattern?: RegExp): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const cleaned = [
		...new Set(
			value
				.filter(
					(entry): entry is string =>
						typeof entry === "string" && entry.trim().length > 0,
				)
				.map((entry) => entry.trim().slice(0, 128))
				.filter((entry) => !pattern || pattern.test(entry)),
		),
	].slice(0, 200);
	return cleaned;
}

export class ActorIdentityRegistry {
	private readonly identities = new Map<string, ActorIdentity>();

	private key(tenantId: string, accountId: string): string | undefined {
		if (typeof tenantId !== "string" || typeof accountId !== "string")
			return undefined;
		const tenant = tenantId.trim().toLowerCase();
		const account = accountId.trim().toLowerCase();
		if (!tenant || !account) return undefined;
		return `${tenant}\n${account}`;
	}

	/**
	 * Merges identity fields for one account: defined fields replace,
	 * undefined fields keep the previous value, so session issuance
	 * (name/roles) and data-scope changes (branchIds) can register
	 * independently without wiping each other.
	 */
	register(
		tenantId: string,
		accountId: string,
		identity: ActorIdentity,
	): void {
		const key = this.key(tenantId, accountId);
		if (!key) return;
		const previous = this.identities.get(key) ?? {};
		const next: ActorIdentity = {
			actorName: cleanName(identity.actorName) ?? previous.actorName,
			actorRoles: cleanList(identity.actorRoles) ?? previous.actorRoles,
			branchIds:
				cleanList(identity.branchIds, BRANCH_ID_PATTERN) ??
				previous.branchIds,
		};
		// Refresh insertion order so the cap evicts the stalest entry.
		this.identities.delete(key);
		this.identities.set(key, next);
		while (this.identities.size > MAX_ENTRIES) {
			const oldest = this.identities.keys().next().value;
			if (oldest === undefined) break;
			this.identities.delete(oldest);
		}
	}

	get(tenantId: string, accountId: string): ActorIdentity | undefined {
		const key = this.key(tenantId, accountId);
		if (!key) return undefined;
		const identity = this.identities.get(key);
		if (!identity) return undefined;
		return {
			actorName: identity.actorName,
			actorRoles: identity.actorRoles
				? [...identity.actorRoles]
				: undefined,
			branchIds: identity.branchIds ? [...identity.branchIds] : undefined,
		};
	}

	clear(tenantId: string, accountId: string): void {
		const key = this.key(tenantId, accountId);
		if (key) this.identities.delete(key);
	}
}

/** The shared registry user-accounts writes and the guard reads. */
export const sharedActorIdentityRegistry = new ActorIdentityRegistry();
