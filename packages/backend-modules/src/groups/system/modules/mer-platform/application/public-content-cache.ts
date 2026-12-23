/**
 * In-memory cache for the public MER Platform content payload
 * (GET /public/mer-platform/:siteKey/content).
 *
 * Why: web ISR revalidation fires many page renders at once and each
 * one fetched /content; the nginx log showed ~13 concurrent requests
 * each taking 2.1–3.2s for a ~15KB payload. The compute itself is
 * synchronous CPU (clone + filter + sort every CMS item), so N
 * concurrent requests queued N computes on the single API event
 * loop and the tail request waited for all of them. This cache
 * collapses that burst:
 *
 * - Fresh (age < ttlMs): served from memory, no compute.
 * - Stale (ttlMs <= age < ttlMs + staleMs): stale value served
 *   immediately, ONE background refresh (setImmediate) recomputes;
 *   concurrent stale hits share that refresh.
 * - Missing/expired: async callers coalesce onto ONE in-flight
 *   compute. The compute is deferred one tick (setImmediate) so
 *   requests arriving in the same burst attach to the same promise
 *   instead of each running the synchronous compute in turn.
 * - Errors are never cached: every waiter of a failed compute gets
 *   the error and the next request retries.
 * - invalidate() drops every entry and bumps a generation counter,
 *   so a compute that started before an admin edit can neither
 *   repopulate the cache nor be joined by requests arriving after
 *   the edit. Admin writes call it (see MerPlatformService), so the
 *   TTL only bounds staleness for writes that bypass the service
 *   (direct store edits / another process — the API is the single
 *   writer by design).
 *
 * Values must be treated as immutable by callers (the service
 * deep-freezes the content payload before caching it).
 */
export interface PublicContentCacheOptions {
	/** Fresh window in ms (default 30s). */
	ttlMs?: number;
	/** Extra stale-while-revalidate window in ms (default 120s). */
	staleMs?: number;
	/** Hard bound on cached keys (default 64, oldest evicted). */
	maxEntries?: number;
	/** Clock override for tests; defaults to Date.now. */
	now?: () => number;
}

interface CacheEntry<T> {
	value: T;
	storedAt: number;
}

interface Inflight<T> {
	promise: Promise<T>;
	generation: number;
}

export class PublicContentCache<T> {
	private readonly entries = new Map<string, CacheEntry<T>>();
	private readonly inflight = new Map<string, Inflight<T>>();
	private generation = 0;
	private readonly ttlMs: number;
	private readonly staleMs: number;
	private readonly maxEntries: number;
	private readonly now: () => number;

	constructor(options: PublicContentCacheOptions = {}) {
		this.ttlMs = Math.max(0, options.ttlMs ?? 30_000);
		this.staleMs = Math.max(0, options.staleMs ?? 120_000);
		this.maxEntries = Math.max(1, options.maxEntries ?? 64);
		this.now = options.now ?? Date.now;
	}

	/** Drop every entry; in-flight computes finish for their existing
	 * waiters but neither repopulate the cache nor accept new ones. */
	invalidate(): void {
		this.entries.clear();
		this.generation += 1;
	}

	get size(): number {
		return this.entries.size;
	}

	/**
	 * Synchronous read for internal callers that cannot await.
	 * Fresh/stale hits never compute inline (stale schedules the
	 * shared background refresh); a miss/expired entry computes now.
	 */
	getSync(key: string, compute: () => T): T {
		const hit = this.lookup(key);
		if (hit) {
			if (hit.stale) this.refreshInBackground(key, compute);
			return hit.value;
		}
		const generation = this.generation;
		const value = compute();
		this.store(key, value, generation);
		return value;
	}

	/**
	 * Async read for the HTTP surface: concurrent misses coalesce
	 * onto one deferred compute (see file header).
	 */
	getAsync(key: string, compute: () => T): Promise<T> {
		const hit = this.lookup(key);
		if (hit) {
			if (hit.stale) this.refreshInBackground(key, compute);
			return Promise.resolve(hit.value);
		}
		const pending = this.inflight.get(key);
		if (pending && pending.generation === this.generation) {
			return pending.promise;
		}
		return this.startCompute(key, compute);
	}

	private lookup(key: string): { value: T; stale: boolean } | undefined {
		const entry = this.entries.get(key);
		if (!entry) return undefined;
		const age = this.now() - entry.storedAt;
		if (age >= this.ttlMs + this.staleMs) {
			this.entries.delete(key);
			return undefined;
		}
		// LRU touch: hot keys survive eviction.
		this.entries.delete(key);
		this.entries.set(key, entry);
		return { value: entry.value, stale: age >= this.ttlMs };
	}

	private store(key: string, value: T, generation: number): void {
		if (generation !== this.generation) return;
		this.entries.delete(key);
		this.entries.set(key, { value, storedAt: this.now() });
		while (this.entries.size > this.maxEntries) {
			const oldest = this.entries.keys().next().value;
			if (oldest === undefined) break;
			this.entries.delete(oldest);
		}
	}

	private startCompute(key: string, compute: () => T): Promise<T> {
		const generation = this.generation;
		const promise = new Promise<T>((resolve, reject) => {
			// Defer one tick: requests in the same burst register as
			// waiters on this promise instead of queueing their own
			// synchronous computes behind each other.
			setImmediate(() => {
				try {
					const value = compute();
					this.store(key, value, generation);
					resolve(value);
				} catch (error) {
					reject(error);
				}
			});
		});
		const record: Inflight<T> = { promise, generation };
		this.inflight.set(key, record);
		const settle = () => {
			if (this.inflight.get(key) === record) this.inflight.delete(key);
		};
		promise.then(settle, settle);
		return promise;
	}

	private refreshInBackground(key: string, compute: () => T): void {
		const pending = this.inflight.get(key);
		if (pending && pending.generation === this.generation) return;
		// A failed refresh keeps serving the stale entry until it
		// expires; the error must not become an unhandled rejection.
		void this.startCompute(key, compute).catch(() => undefined);
	}
}
