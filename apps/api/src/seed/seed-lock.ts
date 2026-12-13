/**
 * Cross-process seed mutex (Postgres session advisory lock).
 *
 * The demo auto-seed (API bootstrap, background) and a manual
 * `bash manage.sh seed-demo` run in different processes/containers
 * against the same database. The seeder's natural-key checks are
 * read-then-insert, so two concurrent runs can both observe a SKU
 * as missing and one dies on the tenant SKU unique index
 * (observed on production 2026-12-13: auto-seed ERROR
 * `catalog_products_tenant_id_sku_key` while the manual seed was
 * succeeding). An in-process flag cannot see the other container;
 * a Postgres advisory lock can.
 *
 * One lock per target organisation:
 *   - manual seed  -> mode "wait": queue behind a running seed,
 *                     then run (idempotent, creates nothing twice);
 *   - auto-seed    -> mode "try": if a seed is already running,
 *                     skip quietly — the running seed is filling
 *                     the same org, so there is nothing to do and
 *                     certainly nothing to ERROR about.
 *
 * The lock is session-level and held on a dedicated query-runner
 * connection for the whole run; the seed itself keeps using the
 * pool. If the process dies, Postgres drops the session and the
 * lock with it, so a crashed seed can never wedge later runs.
 */

export interface SeedLockQueryRunner {
	connect(): Promise<unknown>;
	query(sql: string, params?: unknown[]): Promise<unknown>;
	release(): Promise<unknown>;
}

/** Structural slice of the TypeORM DataSource (DATABASE token). */
export interface SeedLockDatabase {
	createQueryRunner(): SeedLockQueryRunner;
}

export type SeedLockMode = "wait" | "try";

/** Advisory-lock namespace seed (second hashtextextended argument). */
const SEED_LOCK_NAMESPACE = 790413;

export function seedLockKey(orgKey: string): string {
	return `mer:seed:${orgKey.trim().toLowerCase()}`;
}

function lockAcquired(rows: unknown): boolean {
	if (!Array.isArray(rows) || rows.length === 0) return false;
	const value = (rows[0] as { locked?: unknown })?.locked;
	return value === true || value === "t" || value === 1;
}

/**
 * Run `fn` under the per-org seed lock. Returns `{ skipped: true }`
 * only in "try" mode when another seed already holds the lock;
 * otherwise returns the fn result. Without a database (unit tests,
 * in-memory harnesses) fn runs directly — there is no second
 * process to exclude.
 */
export async function withSeedLock<T>(
	database: SeedLockDatabase | undefined,
	orgKey: string,
	mode: SeedLockMode,
	fn: () => Promise<T>,
): Promise<{ skipped: true } | { skipped: false; result: T }> {
	if (!database) return { skipped: false, result: await fn() };
	const key = seedLockKey(orgKey);
	const runner = database.createQueryRunner();
	await runner.connect();
	let held = false;
	try {
		if (mode === "try") {
			const rows = await runner.query(
				"SELECT pg_try_advisory_lock(hashtextextended($1, $2)) AS locked",
				[key, SEED_LOCK_NAMESPACE],
			);
			if (!lockAcquired(rows)) return { skipped: true };
		} else {
			await runner.query(
				"SELECT pg_advisory_lock(hashtextextended($1, $2)) AS locked",
				[key, SEED_LOCK_NAMESPACE],
			);
		}
		held = true;
		return { skipped: false, result: await fn() };
	} finally {
		if (held) {
			await runner
				.query(
					"SELECT pg_advisory_unlock(hashtextextended($1, $2)) AS locked",
					[key, SEED_LOCK_NAMESPACE],
				)
				.catch(() => undefined);
		}
		await runner.release().catch(() => undefined);
	}
}
