import { createHash } from "node:crypto";

/**
 * Durable store snapshots (persistence foundation).
 *
 * Every module store was originally an in-memory object created in its
 * Nest module factory (`new InMemoryXStore()`), so all module data
 * vanished on API restart and the admin could only show real data
 * until the process bounced. This registry makes those stores durable
 * without rewriting 44 modules into per-table repositories:
 *
 *   registerPersistentStore("pos-sales:InMemoryPosStore", new InMemoryPosStore())
 *
 * records the instance; `initializePersistentStores(db)` (called from
 * apps/api/src/main.ts before listen) hydrates every registered store
 * from the `mer_store_snapshots` JSONB table (migration 008), then a
 * debounced write-through loop serializes each store, hash-diffs it
 * against the last persisted hash and upserts only changed stores.
 * `flushPersistentStores(db)` runs on shutdown.
 *
 * Serialization is a tagged JSON encoding that round-trips the shapes
 * stores actually hold: Maps (incl. nested), Sets, Dates, arrays,
 * plain objects, undefined fields and primitives. Anything that is
 * not data — functions, class instances such as AuditStore's alert
 * sink or OutboxStore's handler registry — is omitted from the
 * snapshot and left untouched on restore, so wiring registered during
 * Nest instantiation (event subscriptions) is never clobbered.
 *
 * Trade-off, deliberately accepted: one JSONB document per store
 * instead of normalized per-entity tables. It guarantees no data loss
 * on restart today and keeps the domain services unchanged; hot
 * modules can graduate to real tables later (catalog already has).
 * Assumes a single API writer process (last-write-wins per store).
 *
 * Persistence only activates when initializePersistentStores is
 * called with a database handle. Direct `new InMemoryXStore()` in
 * contract tests never registers, so tests need no DATABASE_URL.
 */

export interface SnapshotDatabase {
	query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

const TAG = "__mer_snapshot_type__";
const SKIP = Symbol("mer-snapshot-skip");
type Encoded = unknown;

function isPlainObject(value: object): boolean {
	const proto = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}

const MAX_SNAPSHOT_DEPTH = 64;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function setOwn(target: Record<string, unknown>, key: string, value: unknown) {
	Object.defineProperty(target, key, {
		value,
		enumerable: true,
		writable: true,
		configurable: true,
	});
}

function encode(
	value: unknown,
	seen: Set<object>,
	depth = 0,
): Encoded | typeof SKIP {
	if (depth > MAX_SNAPSHOT_DEPTH) return SKIP;
	if (value === undefined) return { [TAG]: "undefined" };
	if (value === null) return null;
	const kind = typeof value;
	if (kind === "string" || kind === "boolean") return value;
	if (kind === "number") {
		return Number.isFinite(value as number)
			? value
			: { [TAG]: "number", value: String(value) };
	}
	if (kind === "bigint") return { [TAG]: "bigint", value: String(value) };
	if (kind !== "object") return SKIP; // function / symbol
	const obj = value as object;
	if (seen.has(obj)) {
		throw new Error(
			"store snapshot: circular reference cannot be serialized",
		);
	}
	if (obj instanceof Date) return { [TAG]: "date", value: obj.toISOString() };
	seen.add(obj);
	try {
		if (obj instanceof Map) {
			const entries: unknown[] = new Array(obj.size);
			let i = 0;
			for (const [k, v] of obj.entries()) {
				const ek = encode(k, seen, depth + 1);
				const ev = encode(v, seen, depth + 1);
				if (ek === SKIP || ev === SKIP) return SKIP;
				entries[i++] = [ek, ev];
			}
			return { [TAG]: "map", entries };
		}
		if (obj instanceof Set) {
			const values: unknown[] = new Array(obj.size);
			let i = 0;
			for (const v of obj.values()) {
				const ev = encode(v, seen, depth + 1);
				if (ev === SKIP) return SKIP;
				values[i++] = ev;
			}
			return { [TAG]: "set", values };
		}
		if (Array.isArray(obj)) {
			const items: unknown[] = new Array(obj.length);
			for (let i = 0; i < obj.length; i++) {
				const ei = encode(obj[i], seen, depth + 1);
				if (ei === SKIP) return SKIP;
				items[i] = ei;
			}
			return items;
		}
		if (isPlainObject(obj)) {
			const props: Record<string, unknown> = {};
			const record = obj as Record<string, unknown>;
			for (const k of Object.keys(record)) {
				const ev = encode(record[k], seen, depth + 1);
				if (ev === SKIP) return SKIP;
				props[k] = ev;
			}
			// A user object that itself carries our tag key must not be
			// mistaken for an encoded value on the way back.
			if (TAG in props) return { [TAG]: "object", props };
			return props;
		}
		return SKIP; // class instance: wiring, not data
	} finally {
		seen.delete(obj);
	}
}

function decode(value: Encoded, depth = 0): unknown {
	if (depth > MAX_SNAPSHOT_DEPTH) return undefined;
	if (value === null || typeof value !== "object") return value;
	if (Array.isArray(value))
		return value.slice(0, 100_000).map((item) => decode(item, depth + 1));
	const record = value as Record<string, unknown>;
	const tag = record[TAG];
	if (tag === "undefined") return undefined;
	if (tag === "number") return Number(record.value);
	if (tag === "bigint") return BigInt(record.value as string);
	if (tag === "date") return new Date(record.value as string);
	if (tag === "map") {
		const entries = Array.isArray(record.entries) ? record.entries : [];
		return new Map(
			entries
				.filter(
					(e): e is [unknown, unknown] =>
						Array.isArray(e) && e.length === 2,
				)
				.map(([k, v]) => [decode(k, depth + 1), decode(v, depth + 1)]),
		);
	}
	if (tag === "set") {
		const values = Array.isArray(record.values) ? record.values : [];
		return new Set(values.map((v) => decode(v, depth + 1)));
	}
	const source =
		tag === "object" &&
		record.props !== null &&
		typeof record.props === "object" &&
		!Array.isArray(record.props)
			? (record.props as Record<string, unknown>)
			: record;
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(source)) {
		// Tampered snapshots must not pollute Object.prototype on restore.
		if (DANGEROUS_KEYS.has(k)) continue;
		setOwn(out, k, decode(v, depth + 1));
	}
	return out;
}

/** Serialize a store instance's own data fields into a JSON-safe document. */
export function serializeStoreState(instance: object): Record<string, unknown> {
	const state: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(instance)) {
		if (DANGEROUS_KEYS.has(key)) continue;
		const encoded = encode(value, new Set());
		if (encoded !== SKIP) setOwn(state, key, encoded);
	}
	return state;
}

/**
 * Restore a serialized document into a live store instance. Fields
 * absent from the snapshot (new code defaults, wiring such as event
 * handlers) keep their current values.
 */
export function restoreStoreState(
	instance: object,
	state: Record<string, unknown>,
): void {
	if (!instance || typeof instance !== "object") return;
	if (!state || typeof state !== "object" || Array.isArray(state)) return;
	const target = instance as Record<string, unknown>;
	for (const [key, value] of Object.entries(state)) {
		if (DANGEROUS_KEYS.has(key)) continue;
		target[key] = decode(value);
	}
}

function hashJson(json: string): string {
	return createHash("sha256").update(json).digest("hex");
}

/**
 * Serialize + stringify + hash in one pass. The JSON text is reused
 * as the upsert parameter, so a changed store is stringified once
 * per flush instead of twice (hash, then parameter).
 */
function snapshotJson(instance: object): { json: string; hash: string } {
	const json = JSON.stringify(serializeStoreState(instance));
	return { json, hash: hashJson(json) };
}

interface RegisteredStore {
	instance: object;
	lastHash: string | null;
}

const registry = new Map<string, RegisteredStore>();
let flushTimer: ReturnType<typeof setInterval> | null = null;
let activeDb: SnapshotDatabase | null = null;
let flushInFlight: Promise<number> | null = null;

/**
 * Register a module store for snapshot persistence and return it
 * unchanged, so module factories stay one-liners. Registering the
 * same name twice with a different instance is a wiring bug (two
 * stores would fight over one snapshot row) and throws.
 */
export function registerPersistentStore<T extends object>(
	name: string,
	instance: T,
): T {
	if (
		typeof name !== "string" ||
		!/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(name) ||
		!instance ||
		typeof instance !== "object"
	) {
		throw new Error("persistent store name/instance is invalid");
	}
	const existing = registry.get(name);
	if (existing && existing.instance !== instance) {
		throw new Error(
			`persistent store "${name}" registered twice with different instances`,
		);
	}
	registry.set(name, { instance, lastHash: existing?.lastHash ?? null });
	return instance;
}

export function registeredPersistentStoreNames(): string[] {
	return [...registry.keys()].sort();
}

/** Test/seed helper: forget all registrations and stop the flush loop. */
export function resetPersistentStoreRegistry(): void {
	if (flushTimer) clearInterval(flushTimer);
	flushTimer = null;
	activeDb = null;
	registry.clear();
}

const CREATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS mer_store_snapshots (
	name text PRIMARY KEY,
	state jsonb NOT NULL,
	updated_at timestamptz NOT NULL DEFAULT now()
)`;

/**
 * Hydrate every registered store from the database, then start the
 * debounced write-through loop. Call once, after Nest has created
 * all providers and before the API starts listening. The table is
 * created if migration 008 has not run yet, so a deploy that forgets
 * `pnpm migrate` still persists instead of losing data.
 */
export async function initializePersistentStores(
	db: SnapshotDatabase,
	options: { flushIntervalMs?: number } = {},
): Promise<{ registered: number; hydrated: number }> {
	await db.query(CREATE_TABLE_SQL);
	const rows = (await db.query(
		"SELECT name, state FROM mer_store_snapshots",
	)) as { name: string; state: Record<string, unknown> }[];
	let hydrated = 0;
	for (const row of rows) {
		const entry = registry.get(row.name);
		if (!entry) continue; // store removed/renamed in code; row kept as-is
		const state =
			typeof row.state === "string" ? JSON.parse(row.state) : row.state;
		restoreStoreState(entry.instance, state);
		hydrated += 1;
	}
	for (const entry of registry.values()) {
		entry.lastHash = snapshotJson(entry.instance).hash;
	}
	activeDb = db;
	const intervalMs =
		options.flushIntervalMs ??
		Number(process.env.MER_STORE_FLUSH_MS ?? 2000);
	if (flushTimer) clearInterval(flushTimer);
	if (intervalMs > 0) {
		flushTimer = setInterval(() => {
			void flushPersistentStores(db).catch((error) => {
				console.error("store snapshot flush failed:", error);
			});
		}, intervalMs);
		flushTimer.unref?.();
	}
	return { registered: registry.size, hydrated };
}

export interface FlushPersistentStoresOptions {
	/**
	 * Max upserts in flight at once (default 8). Stores are
	 * independent rows, so bounded parallelism turns a checkpoint's
	 * ~90 sequential round-trips into ~12 waves without flooding
	 * the connection pool.
	 */
	concurrency?: number;
	/** Called after each store is durably written (seed progress). */
	onProgress?: (written: number, total: number, name: string) => void;
}

const UPSERT_SQL = `INSERT INTO mer_store_snapshots (name, state, updated_at)
	 VALUES ($1, $2::jsonb, now())
	 ON CONFLICT (name) DO UPDATE
	 SET state = EXCLUDED.state, updated_at = now()`;

/**
 * Write every store whose serialized hash changed since the last
 * flush; unchanged stores are not rewritten. Returns how many
 * stores were written. Safe to call concurrently; overlapping
 * calls share one pass.
 *
 * Cost note: detecting "changed" still serializes + hashes every
 * registered store on every flush — stores are plain Maps/objects
 * mutated in place by services, so there is no sound cheaper dirty
 * signal (a size-only fingerprint would miss in-place record
 * updates and lose data). What is optimized: each store is
 * stringified once (hash and upsert share the text) and changed
 * stores are upserted with bounded parallelism instead of one
 * sequential round-trip each.
 *
 * Interrupt-safety: each upsert is atomic and a store's hash is
 * only recorded after its own write succeeds. If a write fails,
 * the remaining stores are still attempted, then the first error
 * is thrown; the failed store keeps its old hash so the next
 * flush (or a seed re-run) retries exactly it. Data checkpointed
 * by an earlier flush is already durable in Postgres.
 */
export function flushPersistentStores(
	db: SnapshotDatabase,
	options: FlushPersistentStoresOptions = {},
): Promise<number> {
	if (flushInFlight) return flushInFlight;
	flushInFlight = (async () => {
		const dirty: {
			name: string;
			entry: RegisteredStore;
			json: string;
			hash: string;
		}[] = [];
		for (const [name, entry] of registry.entries()) {
			const { json, hash } = snapshotJson(entry.instance);
			if (hash !== entry.lastHash)
				dirty.push({ name, entry, json, hash });
		}
		let written = 0;
		let cursor = 0;
		const errors: unknown[] = [];
		const concurrency = Math.max(
			1,
			Math.min(options.concurrency ?? 8, dirty.length || 1),
		);
		const worker = async (): Promise<void> => {
			while (cursor < dirty.length) {
				const item = dirty[cursor++]!;
				try {
					await db.query(UPSERT_SQL, [item.name, item.json]);
					item.entry.lastHash = item.hash;
					written += 1;
					options.onProgress?.(written, dirty.length, item.name);
				} catch (error) {
					errors.push(error);
				}
			}
		};
		await Promise.all(Array.from({ length: concurrency }, () => worker()));
		if (errors.length > 0) throw errors[0];
		return written;
	})().finally(() => {
		flushInFlight = null;
	});
	return flushInFlight;
}

/** Stop the write-through loop and flush once (shutdown path). */
export async function stopStorePersistence(): Promise<void> {
	if (flushTimer) clearInterval(flushTimer);
	flushTimer = null;
	if (activeDb) await flushPersistentStores(activeDb);
}
