import type { AccountSession, UserAccount } from "../domain/account";

/**
 * In-memory account store. The interface mirrors what a persistent
 * (PostgreSQL) implementation must honour: lookups by id are tenant-blind
 * at this layer and the service always re-checks the tenant before acting,
 * so one tenant can never observe another tenant's accounts.
 */
export class InMemoryAccountStore {
	private readonly accounts = new Map<string, UserAccount>();
	private readonly sessions = new Map<string, AccountSession>();

	saveAccount(account: UserAccount): UserAccount {
		this.accounts.set(account.id, account);
		return account;
	}

	getAccountById(accountId: string): UserAccount | undefined {
		return this.accounts.get(accountId);
	}

	findAccountByEmail(
		tenantId: string,
		email: string,
	): UserAccount | undefined {
		const normalizedTenant = tenantId.toLowerCase();
		const normalizedEmail = email.trim().toLowerCase();
		for (const account of this.accounts.values()) {
			if (
				account.tenantId === normalizedTenant &&
				account.email === normalizedEmail &&
				account.status !== "closed"
			) {
				return account;
			}
		}
		return undefined;
	}

	/** All non-closed accounts with this email, any tenant (operator MFA reset). */
	findAccountsByEmail(email: string): UserAccount[] {
		const normalizedEmail = email.trim().toLowerCase();
		return [...this.accounts.values()].filter(
			(account) =>
				account.email === normalizedEmail && account.status !== "closed",
		);
	}

	findAccountByInviteTokenHash(
		tenantId: string,
		tokenHash: string,
	): UserAccount | undefined {
		return this.findByTokenHash(tenantId, tokenHash, "inviteTokenHash");
	}

	findAccountByVerificationTokenHash(
		tenantId: string,
		tokenHash: string,
	): UserAccount | undefined {
		return this.findByTokenHash(
			tenantId,
			tokenHash,
			"verificationTokenHash",
		);
	}

	findAccountByPasswordResetTokenHash(
		tenantId: string,
		tokenHash: string,
	): UserAccount | undefined {
		return this.findByTokenHash(
			tenantId,
			tokenHash,
			"passwordResetTokenHash",
		);
	}

	private findByTokenHash(
		tenantId: string,
		tokenHash: string,
		field:
			| "inviteTokenHash"
			| "verificationTokenHash"
			| "passwordResetTokenHash",
	): UserAccount | undefined {
		const normalizedTenant = tenantId.toLowerCase();
		for (const account of this.accounts.values()) {
			if (
				account.tenantId === normalizedTenant &&
				account[field] === tokenHash
			)
				return account;
		}
		return undefined;
	}

	listAccountsByTenant(tenantId: string): UserAccount[] {
		const normalizedTenant = tenantId.toLowerCase();
		return [...this.accounts.values()].filter(
			(account) => account.tenantId === normalizedTenant,
		);
	}

	saveSession(session: AccountSession): AccountSession {
		this.sessions.set(session.id, session);
		return session;
	}

	getSession(sessionId: string): AccountSession | undefined {
		return this.sessions.get(sessionId);
	}

	listSessions(tenantId: string, accountId: string): AccountSession[] {
		const normalizedTenant = tenantId.toLowerCase();
		return [...this.sessions.values()]
			.filter(
				(session) =>
					session.tenantId === normalizedTenant &&
					session.accountId === accountId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}
}
