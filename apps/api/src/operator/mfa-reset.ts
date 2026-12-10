import { NestFactory } from "@nestjs/core";
import {
	DATABASE,
	flushPersistentStores,
	initializePersistentStores,
	stopStorePersistence,
} from "@mer/backend-platform";
import { UserAccountsService } from "@mer/backend-modules";
import { AppModule } from "../app.module";

/**
 * Operator MFA recovery (docs/runbooks/mfa-recovery.md).
 *
 * Disables MFA for one account, server-side, for owners locked out
 * because their TOTP secret was never persisted (enrolled before
 * secretCiphertext existed) or their authenticator is lost. Boots
 * the Nest context, hydrates store snapshots, resets through the
 * domain service (audited as user-account.mfa_reset), flushes
 * snapshots back. The running API must be restarted afterwards to
 * pick up the flushed state.
 *
 * Safety — refuses unless BOTH are set explicitly:
 *   MER_MFA_RESET_EMAIL=<email>          account to reset
 *   MER_MFA_RESET_CONFIRM=reset-mfa      explicit confirmation
 * Optional:
 *   MER_MFA_RESET_ORG_ID=<uuid>          disambiguate same email in
 *                                        several tenants
 * Never prints secrets or passwords. Idempotent: resetting an
 * account whose MFA is already off reports changed=false.
 *
 * Usage (VPS, migrate container pattern like db:seed):
 *   docker compose -f compose.yaml -f compose.prod.yaml run --rm \
 *     -e MER_MFA_RESET_EMAIL=owner@example.com \
 *     -e MER_MFA_RESET_CONFIRM=reset-mfa \
 *     migrate pnpm mfa:reset
 *   bash manage.sh restart api
 */

export function assertMfaResetEnv(env: NodeJS.ProcessEnv): {
	email: string;
	orgId?: string;
} {
	if (!env.DATABASE_URL) {
		throw new Error("Refusing MFA reset: DATABASE_URL is not set.");
	}
	const email = env.MER_MFA_RESET_EMAIL?.trim();
	if (!email) {
		throw new Error(
			"Refusing MFA reset: set MER_MFA_RESET_EMAIL to the locked-out account's email.",
		);
	}
	if (env.MER_MFA_RESET_CONFIRM !== "reset-mfa") {
		throw new Error(
			"Refusing MFA reset: set MER_MFA_RESET_CONFIRM=reset-mfa to confirm disabling MFA for this account.",
		);
	}
	return { email, orgId: env.MER_MFA_RESET_ORG_ID?.trim() || undefined };
}

async function main(): Promise<void> {
	const { email, orgId } = assertMfaResetEnv(process.env);
	const app = await NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
	try {
		const db = await app.get(DATABASE);
		await initializePersistentStores(db, { flushIntervalMs: 0 });
		const result = app
			.get(UserAccountsService)
			.resetMfaByEmail(email, { tenantId: orgId });
		const written = await flushPersistentStores(db);
		console.log(
			result.changed
				? `MFA disabled for ${result.email} (account ${result.accountId}, org ${result.tenantId}); ${written} store snapshots written. Restart the API to apply: bash manage.sh restart api`
				: `MFA was already off for ${result.email} (account ${result.accountId}, org ${result.tenantId}); nothing changed.`,
		);
	} finally {
		await stopStorePersistence().catch(() => undefined);
		await app.close();
	}
}

/** Entry point for database/mfa-reset.ts (pnpm mfa:reset). */
export function runMfaResetMain(): void {
	void main().catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	});
}
