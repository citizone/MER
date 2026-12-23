import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
	PublicContentCache,
	defaultMerPlatformSettings,
	type MerPlatformItem,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import { fetchMerPlatformContent } from "../../apps/web/components/site/mer-platform";

/**
 * Public content cache contract (content API perf): the web ISR
 * revalidation burst (~13 concurrent GET /content, 2.1–3.2s each in
 * the nginx log) must collapse to ONE compute, repeats must be
 * memory hits, admin writes must invalidate immediately, and the
 * public response shape must not change.
 */

/** Store that counts public-read computes (one of each per compute). */
class CountingStore extends InMemoryMerPlatformStore {
	computes = 0;
	override findPublishedSite(siteKey: string) {
		this.computes += 1;
		return super.findPublishedSite(siteKey);
	}
}

function seededService(options: { now?: () => number } = {}) {
	const store = new CountingStore();
	const svc = new MerPlatformService(store, { now: options.now });
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	store.computes = 0;
	return { store, svc, org };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test("content cache: N concurrent requests = 1 compute, hits are free", async () => {
	const { store, svc } = seededService();

	const results = await Promise.all(
		Array.from({ length: 25 }, () => svc.publicContentAsync("mercms", "vi")),
	);
	assert.equal(store.computes, 1, "25 concurrent misses share one compute");
	for (const result of results) {
		assert.equal(result, results[0], "every waiter gets the same payload");
	}

	// Repeat reads inside the TTL never recompute (sync + async + seo/items).
	const started = performance.now();
	for (let i = 0; i < 100; i += 1) svc.publicContent("mercms", "vi");
	const hitMs = performance.now() - started;
	assert.equal(store.computes, 1, "100 cache hits, still one compute");
	// Generous bound for shared-CPU CI: the counter above is the
	// proof; this only guards against a hit path regressing to
	// per-request compute (the 2.1–3.2s/request nginx symptom).
	assert.ok(hitMs < 500, `100 cache hits took ${hitMs.toFixed(1)}ms`);
	await svc.publicContentAsync("mercms", "vi");
	await svc.publicItemsAsync("mercms", "faq", "vi");
	await svc.publicSeoAsync("mercms", "/", "vi");
	assert.equal(store.computes, 1, "items/seo derive from the cached payload");

	// Locale variants are separate entries, each computed once.
	await svc.publicContentAsync("mercms", "en");
	await svc.publicContentAsync("mercms");
	assert.equal(store.computes, 3);

	// Shape unchanged: cached payload equals a fresh uncached compute
	// over the same store, byte for byte as JSON.
	const fresh = new MerPlatformService(store).publicContent("mercms", "vi");
	assert.deepEqual(
		JSON.parse(JSON.stringify(results[0])),
		JSON.parse(JSON.stringify(fresh)),
	);
	assert.ok(Object.isFrozen(results[0]), "shared payload is frozen");
	assert.ok(Object.isFrozen(results[0]!.items.faq), "nested payload is frozen");
});

test("content cache: admin writes invalidate immediately, drafts stay private", async () => {
	const { store, svc, org } = seededService();
	const before = await svc.publicContentAsync("mercms", "vi");
	assert.equal(store.computes, 1);

	// Draft edit: cache invalidated but public payload still shows
	// the published document (no draft leak through the cache).
	svc.updateSettings(org, { home: { heroTitleVi: "Tiêu đề draft" } });
	let content = await svc.publicContentAsync("mercms", "vi");
	assert.notEqual(content.settings.home.heroTitleVi, "Tiêu đề draft");

	// Publish: visible on the very next read, inside the TTL.
	svc.publishSettings(org, { actorId: "owner-1" });
	content = await svc.publicContentAsync("mercms", "vi");
	assert.equal(content.settings.home.heroTitleVi, "Tiêu đề draft");
	assert.equal(content.version, before.version + 1);

	// Item lifecycle: create (draft, invisible) -> publish -> edit -> delete.
	const item = svc.createItem(org, {
		kind: "article",
		slug: "bai-cache-test",
		locale: "vi",
		title: "Bài cache",
		body: "Nội dung",
		data: { category: "van-hanh" },
	});
	content = await svc.publicContentAsync("mercms", "vi");
	assert.equal(
		content.items.article.some((row) => row.slug === "bai-cache-test"),
		false,
		"draft item not public",
	);
	svc.transitionItem(org, item.id, "published");
	content = await svc.publicContentAsync("mercms", "vi");
	assert.equal(
		content.items.article.find((row) => row.slug === "bai-cache-test")?.title,
		"Bài cache",
	);
	svc.updateItem(org, item.id, { title: "Bài cache đã sửa" });
	content = await svc.publicContentAsync("mercms", "vi");
	assert.equal(
		content.items.article.find((row) => row.slug === "bai-cache-test")?.title,
		"Bài cache đã sửa",
	);
	svc.deleteItem(org, item.id);
	content = await svc.publicContentAsync("mercms", "vi");
	assert.equal(
		content.items.article.some((row) => row.slug === "bai-cache-test"),
		false,
		"deleted item leaves the public payload at once",
	);

	// Unpublish: next read is a 404, not a stale cache hit.
	svc.unpublishSettings(org);
	await assert.rejects(
		() => svc.publicContentAsync("mercms", "vi"),
		/not found/i,
	);
	svc.publishSettings(org);
	content = await svc.publicContentAsync("mercms", "vi");
	assert.equal(content.siteKey, "mercms");
});

test("content cache: errors are not cached and keep their precedence", async () => {
	const { store, svc } = seededService();
	await assert.rejects(() => svc.publicContentAsync("khong-ton-tai", "vi"), /not found/i);
	await assert.rejects(() => svc.publicContentAsync("khong-ton-tai", "vi"), /not found/i);
	assert.equal(store.computes, 2, "404 recomputes every time, never cached");
	await assert.rejects(
		() => svc.publicContentAsync("mercms", "fr"),
		/locale must be vi or en/,
	);
	await assert.rejects(
		() => svc.publicContentAsync("BAD KEY!", "fr"),
		/not found/i,
		"malformed site key still wins over bad locale",
	);
	const ok = await svc.publicContentAsync("mercms", "vi");
	assert.equal(ok.siteKey, "mercms");
});

test("content cache: stale-while-revalidate bounds bypass-write staleness", async () => {
	let now = 1_000_000;
	const { store, svc, org } = seededService({ now: () => now });
	const first = svc.publicContent("mercms", "vi");
	const faq = svc
		.listItems(org, { kind: "faq", status: "published", locale: "vi" })
		.items[0]!;
	assert.ok(first.items.faq.some((row) => row.id === faq.id));

	// Write that bypasses the service (no invalidation): inside the
	// fresh TTL the cached payload is served as-is…
	store.updateItem({ ...faq, title: "FAQ sửa thẳng store" });
	now += 10_000;
	assert.notEqual(
		svc.publicContent("mercms", "vi").items.faq.find((row) => row.id === faq.id)
			?.title,
		"FAQ sửa thẳng store",
	);
	// …past the TTL the stale payload is served once while ONE
	// background refresh recomputes; the next read is fresh.
	now += 25_000;
	const computesBefore = store.computes;
	svc.publicContent("mercms", "vi");
	await tick();
	await tick();
	assert.equal(store.computes, computesBefore + 1, "one background refresh");
	assert.equal(
		svc.publicContent("mercms", "vi").items.faq.find((row) => row.id === faq.id)
			?.title,
		"FAQ sửa thẳng store",
	);
});

test("PublicContentCache: TTL, SWR, expiry dedupe, error retry, invalidate race", async () => {
	let now = 0;
	const cache = new PublicContentCache<number>({
		ttlMs: 1_000,
		staleMs: 5_000,
		now: () => now,
	});
	let computes = 0;
	const compute = () => ++computes;

	assert.equal(await cache.getAsync("k", compute), 1);
	now = 500;
	assert.equal(await cache.getAsync("k", compute), 1, "fresh hit");
	assert.equal(computes, 1);

	now = 1_500; // stale window: serve stale, refresh in background
	assert.equal(await cache.getAsync("k", compute), 1, "stale served");
	await tick();
	assert.equal(computes, 2, "exactly one background refresh");
	assert.equal(await cache.getAsync("k", compute), 2, "refreshed value");

	now = 100_000; // expired: concurrent misses coalesce
	const burst = await Promise.all(
		Array.from({ length: 10 }, () => cache.getAsync("k", compute)),
	);
	assert.deepEqual([...new Set(burst)], [3]);
	assert.equal(computes, 3, "10 concurrent expired misses = 1 compute");

	// Errors reach every waiter and are not cached.
	let failures = 0;
	const failing = () => {
		failures += 1;
		throw new Error("boom");
	};
	now = 200_000;
	await assert.rejects(() => cache.getAsync("k", failing), /boom/);
	assert.equal(await cache.getAsync("k", compute), 4, "next read retries");
	assert.equal(failures, 1);

	// Invalidate during an in-flight compute: the pre-edit compute
	// resolves for its waiter but neither repopulates the cache nor
	// accepts the post-edit reader.
	now = 300_000;
	const preEdit = cache.getAsync("k", compute); // deferred, not yet run
	cache.invalidate();
	const postEdit = cache.getAsync("k", compute);
	assert.equal(await preEdit, 5);
	assert.equal(await postEdit, 6);
	assert.equal(await cache.getAsync("k", compute), 6, "post-edit value cached");
	assert.equal(computes, 6);
});

test("PublicContentCache: failed background refresh keeps serving stale", async () => {
	let now = 0;
	const cache = new PublicContentCache<string>({
		ttlMs: 1_000,
		staleMs: 5_000,
		now: () => now,
	});
	assert.equal(cache.getSync("k", () => "v1"), "v1");
	now = 2_000;
	const failing = (): string => {
		throw new Error("store down");
	};
	assert.equal(cache.getSync("k", failing), "v1", "stale served");
	await tick();
	await tick();
	assert.equal(cache.getSync("k", () => "v2"), "v1", "still stale, no crash");
	await tick();
	await tick();
	assert.equal(cache.getSync("k", () => "v2"), "v2", "refresh eventually lands");
});

test("store fast paths: published-only resolution and pre-clone filtering", () => {
	const store = new InMemoryMerPlatformStore();
	const draft = defaultMerPlatformSettings();
	// Tenant A claims the key in draft only; tenant B published it.
	// First claimant wins (legacy semantics): public read is a 404.
	store.saveSettings({
		tenantId: "tenant-a",
		draft,
		publishedVersion: 0,
		createdAt: 1,
		updatedAt: 1,
	});
	store.saveSettings({
		tenantId: "tenant-b",
		draft,
		published: draft,
		publishedVersion: 3,
		publishedAt: 42,
		createdAt: 1,
		updatedAt: 1,
	});
	assert.equal(store.findPublishedSite(draft.siteKey), undefined);

	const solo = new InMemoryMerPlatformStore();
	solo.saveSettings({
		tenantId: "tenant-b",
		draft,
		published: draft,
		publishedVersion: 3,
		publishedAt: 42,
		createdAt: 1,
		updatedAt: 1,
	});
	const site = solo.findPublishedSite(draft.siteKey);
	assert.equal(site?.tenantId, "tenant-b");
	assert.equal(site?.publishedVersion, 3);
	assert.equal(site?.publishedAt, 42);

	const item = (patch: Partial<MerPlatformItem>): MerPlatformItem =>
		({
			id: randomUUID(),
			tenantId: "tenant-b",
			kind: "faq",
			slug: "x",
			locale: "vi",
			title: "t",
			summary: "",
			body: "",
			data: {},
			sortOrder: 0,
			status: "published",
			version: 1,
			createdAt: 1,
			updatedAt: 1,
			...patch,
		}) as MerPlatformItem;
	solo.insertItem(item({ slug: "pub-vi" }));
	solo.insertItem(item({ slug: "draft-vi", status: "draft" }));
	solo.insertItem(item({ slug: "archived-vi", status: "archived" }));
	solo.insertItem(item({ slug: "pub-en", locale: "en" }));
	assert.deepEqual(
		solo.listPublishedItems("tenant-b", "vi").map((row) => row.slug),
		["pub-vi"],
	);
	assert.equal(solo.listPublishedItems("tenant-b").length, 2);
});

test("web fetch: concurrent renders share one /content request", async () => {
	const originalFetch = globalThis.fetch;
	let calls = 0;
	globalThis.fetch = (async () => {
		calls += 1;
		await new Promise((resolve) => setTimeout(resolve, 20));
		return {
			ok: true,
			json: async () => ({ data: { siteKey: "mercms", settings: {}, items: {} } }),
		};
	}) as unknown as typeof fetch;
	try {
		const results = await Promise.all(
			Array.from({ length: 13 }, () => fetchMerPlatformContent("vi")),
		);
		assert.equal(calls, 1, "13 concurrent renders = 1 API request");
		for (const result of results) assert.equal(result, results[0]);
		await fetchMerPlatformContent("vi");
		assert.equal(calls, 1, "repeat inside the memo window reuses it");
		await fetchMerPlatformContent();
		assert.equal(calls, 2, "all-locale variant is its own request");
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test("web fetch: failure is shared in flight but never memoised", async () => {
	const originalFetch = globalThis.fetch;
	let calls = 0;
	globalThis.fetch = (async () => {
		calls += 1;
		if (calls === 1) return { ok: false, json: async () => ({}) };
		return {
			ok: true,
			json: async () => ({ data: { siteKey: "mercms", settings: {}, items: {} } }),
		};
	}) as unknown as typeof fetch;
	try {
		assert.equal(await fetchMerPlatformContent("en"), null);
		const retry = await fetchMerPlatformContent("en");
		assert.equal(calls, 2, "next render retries after a failure");
		assert.equal(retry?.siteKey, "mercms");
	} finally {
		globalThis.fetch = originalFetch;
	}
});
