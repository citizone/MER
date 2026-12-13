import assert from "node:assert/strict";
import test from "node:test";
import {
	seedLockKey,
	withSeedLock,
	type SeedLockDatabase,
} from "../../apps/api/src/seed/seed-lock";
import {
	deterministicSeedOrgId,
	seedDemoData,
	type SeedData,
	type SeedServices,
} from "../../apps/api/src/seed/seed-demo-data";

/**
 * Fake Postgres advisory-lock surface shared by every "process"
 * (query runner) in a test: session locks keyed by the lock name,
 * try-mode returns locked=false while held, wait-mode queues FIFO
 * until unlock — the exact semantics pg_try_advisory_lock /
 * pg_advisory_lock give the real seeder across containers.
 */
function makeFakeLockDatabase() {
	const held = new Set<string>();
	const waiters = new Map<string, (() => void)[]>();
	const queries: string[] = [];
	const database: SeedLockDatabase = {
		createQueryRunner() {
			return {
				async connect() {
					return undefined;
				},
				async query(sql: string, params?: unknown[]) {
					queries.push(sql);
					const key = String(params?.[0]);
					if (sql.includes("pg_try_advisory_lock")) {
						if (held.has(key)) return [{ locked: false }];
						held.add(key);
						return [{ locked: true }];
					}
					if (sql.includes("pg_advisory_unlock")) {
						held.delete(key);
						const queue = waiters.get(key) ?? [];
						const next = queue.shift();
						if (next) {
							held.add(key);
							next();
						}
						return [{ locked: true }];
					}
					if (sql.includes("pg_advisory_lock")) {
						if (!held.has(key)) {
							held.add(key);
							return [{ locked: true }];
						}
						await new Promise<void>((resolve) => {
							const queue = waiters.get(key) ?? [];
							queue.push(resolve);
							waiters.set(key, queue);
						});
						return [{ locked: true }];
					}
					throw new Error(`unexpected SQL: ${sql}`);
				},
				async release() {
					return undefined;
				},
			};
		},
	};
	return { database, held, queries };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

test("try mode skips quietly while another seed holds the org lock", async () => {
	const { database, held } = makeFakeLockDatabase();
	let releaseFirst!: () => void;
	const first = withSeedLock(database, "org-1", "wait", async () => {
		await new Promise<void>((resolve) => {
			releaseFirst = resolve;
		});
		return "first";
	});
	await tick();
	let ran = false;
	const skipped = await withSeedLock(database, "org-1", "try", async () => {
		ran = true;
		return "second";
	});
	assert.deepEqual(skipped, { skipped: true });
	assert.equal(ran, false);
	releaseFirst();
	assert.deepEqual(await first, { skipped: false, result: "first" });
	assert.equal(held.size, 0, "lock released after run");
});

test("two concurrent wait-mode seeds serialise, never overlap", async () => {
	const { database } = makeFakeLockDatabase();
	const events: string[] = [];
	const run = (name: string) =>
		withSeedLock(database, "org-1", "wait", async () => {
			events.push(`${name}:start`);
			await tick();
			events.push(`${name}:end`);
			return name;
		});
	const [a, b] = await Promise.all([run("manual"), run("auto")]);
	assert.deepEqual(a, { skipped: false, result: "manual" });
	assert.deepEqual(b, { skipped: false, result: "auto" });
	assert.deepEqual(events, [
		"manual:start",
		"manual:end",
		"auto:start",
		"auto:end",
	]);
});

test("different orgs lock independently; same org key is stable", async () => {
	const { database } = makeFakeLockDatabase();
	assert.equal(seedLockKey(" Org-1 "), seedLockKey("org-1"));
	let releaseFirst!: () => void;
	const first = withSeedLock(database, "org-1", "wait", async () => {
		await new Promise<void>((resolve) => {
			releaseFirst = resolve;
		});
	});
	await tick();
	const other = await withSeedLock(
		database,
		"org-2",
		"try",
		async () => "ok",
	);
	assert.deepEqual(other, { skipped: false, result: "ok" });
	releaseFirst();
	await first;
});

test("lock is released when the seed throws", async () => {
	const { database, held } = makeFakeLockDatabase();
	await assert.rejects(
		withSeedLock(database, "org-1", "wait", async () => {
			throw new Error("seed boom");
		}),
		/seed boom/,
	);
	assert.equal(held.size, 0);
	const retry = await withSeedLock(
		database,
		"org-1",
		"try",
		async () => "ok",
	);
	assert.deepEqual(retry, { skipped: false, result: "ok" });
});

test("auto-seed (try mode) returns lockSkipped without touching services", async () => {
	const { database } = makeFakeLockDatabase();
	const orgId = deterministicSeedOrgId("mer-demo");
	// Manual seed-demo already running for the demo org.
	let releaseManual!: () => void;
	const manual = withSeedLock(database, orgId, "wait", async () => {
		await new Promise<void>((resolve) => {
			releaseManual = resolve;
		});
	});
	await tick();
	const explodingServices = new Proxy(
		{},
		{
			get() {
				throw new Error(
					"services must not be touched when lock-skipped",
				);
			},
		},
	) as SeedServices;
	const summary = await seedDemoData(explodingServices, {} as SeedData, {
		orgSlug: "mer-demo",
		profile: "large",
		log: false,
		lockDatabase: database,
		lockMode: "try",
	});
	assert.equal(summary.lockSkipped, true);
	assert.equal(summary.orgId, orgId);
	assert.deepEqual(summary.created, {});
	releaseManual();
	await manual;
});
