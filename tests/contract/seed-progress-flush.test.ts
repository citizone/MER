import assert from "node:assert/strict";
import test from "node:test";
import { SeedProgress } from "../../apps/api/src/seed/progress";
import {
	flushPersistentStores,
	initializePersistentStores,
	registerPersistentStore,
	resetPersistentStoreRegistry,
} from "../../packages/backend-platform/src/persistence/store-snapshots";

// ── Seed progress logging ─────────────────────────────────────────────────

test("SeedProgress prints [seed] phase lines with counts and elapsed", () => {
	const lines: string[] = [];
	let clock = 1_000;
	const progress = new SeedProgress({
		label: "extended",
		enabled: true,
		log: (line) => lines.push(line),
		now: () => clock,
	});
	progress.start("profile=large");
	clock += 250;
	progress.phase("user-accounts", { created: 4, skipped: 0 });
	clock += 1_750;
	progress.phase("hrm-payroll", { created: 0, skipped: 12, error: 1 });
	progress.done("errors=1");
	assert.deepEqual(lines, [
		"[seed] extended start profile=large",
		"[seed] extended #1 user-accounts created=4 skipped=0 elapsed=0.3s (+0.3s)",
		"[seed] extended #2 hrm-payroll created=0 skipped=12 error=1 elapsed=2.0s (+1.8s)",
		"[seed] extended done sections=2 errors=1 elapsed=2.0s",
	]);
});

test("SeedProgress is silent when disabled", () => {
	const lines: string[] = [];
	const progress = new SeedProgress({
		label: "extended",
		enabled: false,
		log: (line) => lines.push(line),
	});
	progress.start();
	progress.phase("catalog", { created: 1 });
	progress.done();
	assert.deepEqual(lines, []);
});

// ── Flush: dirty-only writes, bounded parallelism, retry safety ──────────

class FakeStore {
	byTenant = new Map<string, { id: string; status: string }[]>();
}

function makeFakeDb(
	options: { latencyMs?: number; failOnce?: Set<string> } = {},
) {
	const rows = new Map<string, unknown>();
	const writes: string[] = [];
	let inFlight = 0;
	let maxInFlight = 0;
	const failOnce = new Set(options.failOnce ?? []);
	return {
		rows,
		writes,
		get maxInFlight() {
			return maxInFlight;
		},
		async query(sql: string, params?: unknown[]): Promise<unknown> {
			if (sql.startsWith("CREATE TABLE")) return [];
			if (sql.startsWith("SELECT")) {
				return [...rows.entries()].map(([name, state]) => ({
					name,
					state,
				}));
			}
			if (sql.startsWith("INSERT")) {
				const name = params?.[0] as string;
				inFlight += 1;
				maxInFlight = Math.max(maxInFlight, inFlight);
				try {
					if (options.latencyMs) {
						await new Promise((r) =>
							setTimeout(r, options.latencyMs),
						);
					}
					if (failOnce.delete(name)) {
						throw new Error(`simulated write failure for ${name}`);
					}
					rows.set(name, JSON.parse(params?.[1] as string));
					writes.push(name);
					return [];
				} finally {
					inFlight -= 1;
				}
			}
			throw new Error(`unexpected SQL: ${sql}`);
		},
	};
}

test("flush writes only changed stores; unchanged stores are not rewritten", async () => {
	resetPersistentStoreRegistry();
	const db = makeFakeDb();
	const a = registerPersistentStore("test:FlushA", new FakeStore());
	const b = registerPersistentStore("test:FlushB", new FakeStore());
	const c = registerPersistentStore("test:FlushC", new FakeStore());
	a.byTenant.set("org-1", [{ id: "a1", status: "open" }]);
	b.byTenant.set("org-1", [{ id: "b1", status: "open" }]);
	c.byTenant.set("org-1", [{ id: "c1", status: "open" }]);
	await initializePersistentStores(db, { flushIntervalMs: 0 });

	// Checkpoint with no mutation: nothing rewritten.
	assert.equal(await flushPersistentStores(db), 0);
	assert.deepEqual(db.writes, []);

	// In-place record mutation in one store: only that store writes.
	b.byTenant.get("org-1")![0]!.status = "closed";
	assert.equal(await flushPersistentStores(db), 1);
	assert.deepEqual(db.writes, ["test:FlushB"]);

	// Next checkpoint: the written store is clean again.
	assert.equal(await flushPersistentStores(db), 0);
	assert.deepEqual(db.writes, ["test:FlushB"]);
	resetPersistentStoreRegistry();
});

test("flush upserts changed stores with bounded parallelism", async () => {
	resetPersistentStoreRegistry();
	const db = makeFakeDb({ latencyMs: 10 });
	const stores: FakeStore[] = [];
	for (let i = 0; i < 24; i++) {
		const store = registerPersistentStore(`test:Par${i}`, new FakeStore());
		store.byTenant.set("org-1", [{ id: `r${i}`, status: "open" }]);
		stores.push(store);
	}
	await initializePersistentStores(db, { flushIntervalMs: 0 });
	for (const store of stores) {
		store.byTenant.get("org-1")![0]!.status = "closed";
	}
	const progress: [number, number][] = [];
	const written = await flushPersistentStores(db, {
		concurrency: 4,
		onProgress: (done, total) => progress.push([done, total]),
	});
	assert.equal(written, 24);
	assert.equal(db.writes.length, 24);
	assert.ok(
		db.maxInFlight > 1,
		`expected parallelism, maxInFlight=${db.maxInFlight}`,
	);
	assert.ok(
		db.maxInFlight <= 4,
		`concurrency bound exceeded: ${db.maxInFlight}`,
	);
	assert.deepEqual(progress.at(-1), [24, 24]);
	resetPersistentStoreRegistry();
});

test("flush failure: other stores persist, retry writes only the failed store", async () => {
	resetPersistentStoreRegistry();
	const db = makeFakeDb({ failOnce: new Set(["test:RetryB"]) });
	const a = registerPersistentStore("test:RetryA", new FakeStore());
	const b = registerPersistentStore("test:RetryB", new FakeStore());
	const c = registerPersistentStore("test:RetryC", new FakeStore());
	for (const [store, id] of [
		[a, "a1"],
		[b, "b1"],
		[c, "c1"],
	] as const) {
		store.byTenant.set("org-1", [{ id, status: "open" }]);
	}
	await initializePersistentStores(db, { flushIntervalMs: 0 });
	for (const store of [a, b, c]) {
		store.byTenant.get("org-1")![0]!.status = "closed";
	}

	// Interrupt/failure mid-checkpoint: A and C are durable, B is not,
	// and the error still surfaces to the caller.
	await assert.rejects(flushPersistentStores(db), /simulated write failure/);
	assert.deepEqual([...db.writes].sort(), ["test:RetryA", "test:RetryC"]);
	assert.equal(db.rows.has("test:RetryB"), false);

	// Re-run (seed idempotency): only the failed store is retried,
	// already-checkpointed stores are not rewritten.
	assert.equal(await flushPersistentStores(db), 1);
	assert.deepEqual(db.writes.slice(2), ["test:RetryB"]);
	assert.equal(await flushPersistentStores(db), 0);
	resetPersistentStoreRegistry();
});
