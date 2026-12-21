/** Stable idempotency keys for public writes: a double-click or a
 * retry of the same payload within two minutes reuses one key, so
 * the backend replays the original record instead of duplicating
 * leads, listings, food orders or reviews. */
const cache = new Map<string, { key: string; expiresAt: number }>();

function randomKey(): string {
	const bytes = new Uint8Array(16);
	globalThis.crypto.getRandomValues(bytes);
	return `web-${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function idempotencyKeyFor(scope: string, payload: unknown): string {
	const fingerprint = `${scope}:${JSON.stringify(payload)}`;
	const now = Date.now();
	const hit = cache.get(fingerprint);
	if (hit && hit.expiresAt > now) return hit.key;
	const key = randomKey();
	cache.set(fingerprint, { key, expiresAt: now + 120_000 });
	if (cache.size > 50) {
		for (const [k, v] of cache) if (v.expiresAt <= now) cache.delete(k);
	}
	return key;
}
