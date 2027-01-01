import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import {
	flushPersistentStore,
	initializePersistentStores,
	registerPersistentStore,
	resetPersistentStoreRegistry,
} from "../../packages/backend-platform/src/persistence/store-snapshots";
import { createAuditEventsSink } from "../../packages/backend-modules/src/groups/system/modules/audit-activity/audit-activity.module";

/**
 * Muse 006 work 003: the audit_events mirror retries with backoff
 * instead of disabling itself on first failure, overflow/alerts are
 * never silent, and one store can checkpoint immediately.
 */

const silent = { error: () => undefined, info: () => undefined };

function makeEvent(store: AuditStore, tenant: string, action = "x.y") {
	return store.append({
		tenantId: tenant,
		actorId: "actor-1",
		action,
		objectType: "thing",
		objectId: randomUUID(),
	});
}

test("sink: outage queues, backoff retries, recovery backfills in order + alerts once", async () => {
	const store = new AuditStore();
	const tenant = randomUUID();
	let down = true;
	const written: string[] = [];
	const failures: string[] = [];
	let recovered = 0;
	let clock = 1_000_000;
	const sink = createAuditEventsSink(
		{
			query: async (_sql: string, params?: unknown[]) => {
				if (down) throw new Error("db down");
				written.push(String(params?.[0]));
				return [];
			},
		},
		{
			baseRetryMs: 100,
			maxRetryMs: 400,
			now: () => clock,
			logger: silent,
			onFailure: (_health, event) => failures.push(event.id),
			onRecovered: () => {
				recovered += 1;
			},
		},
	)!;

	const first = makeEvent(store, tenant);
	const second = makeEvent(store, tenant);
	await sink(first);
	await sink(second);
	assert.equal(sink.health().state, "degraded");
	assert.equal(sink.health().queued, 2);
	assert.equal(failures.length, 1, "one alert per outage");

	// Cooldown: no retry before nextRetryAt.
	clock += 50;
	await sink.flush();
	assert.equal(written.length, 0, "still down, flush retries and fails");
	assert.equal(sink.health().consecutiveFailures, 2);
	assert.equal(failures.length, 1, "no alert spam during outage");

	down = false;
	clock += 10_000;
	await sink.flush();
	assert.deepEqual(written, [first.id, second.id], "FIFO backfill");
	assert.equal(sink.health().state, "ok");
	assert.equal(sink.health().queued, 0);
	assert.equal(sink.health().dropped, 0);
	assert.equal(recovered, 1);
});

test("sink: bounded queue drops newest, counts and alerts the loss", async () => {
	const store = new AuditStore();
	const tenant = randomUUID();
	let alerts = 0;
	const sink = createAuditEventsSink(
		{
			query: async () => {
				throw new Error("db down");
			},
		},
		{
			maxQueue: 2,
			logger: silent,
			onFailure: () => {
				alerts += 1;
			},
		},
	)!;
	await sink(makeEvent(store, tenant));
	await sink(makeEvent(store, tenant));
	await sink(makeEvent(store, tenant));
	const health = sink.health();
	assert.equal(health.queued, 2);
	assert.equal(health.dropped, 1);
	assert.ok(alerts >= 2, "outage alert + overflow alert");
});

test("flushPersistentStore checkpoints one store immediately, no-op when unchanged/unwired", async () => {
	resetPersistentStoreRegistry();
	assert.equal(await flushPersistentStore("audit-activity:AuditStore"), false);

	const upserts: string[] = [];
	const db = {
		query: async (sql: string, params?: unknown[]) => {
			if (sql.startsWith("INSERT INTO mer_store_snapshots")) {
				upserts.push(String(params?.[0]));
			}
			return [];
		},
	};
	const store = registerPersistentStore(
		"audit-activity:AuditStore",
		new AuditStore(),
	);
	await initializePersistentStores(db, { flushIntervalMs: 0 });
	assert.equal(await flushPersistentStore("audit-activity:AuditStore"), false);

	makeEvent(store, randomUUID(), "permission.change");
	assert.equal(await flushPersistentStore("audit-activity:AuditStore"), true);
	assert.deepEqual(upserts, ["audit-activity:AuditStore"]);
	assert.equal(
		await flushPersistentStore("audit-activity:AuditStore"),
		false,
		"unchanged store is not rewritten",
	);
	resetPersistentStoreRegistry();
});
