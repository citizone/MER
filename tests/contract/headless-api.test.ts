import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { HeadlessApiService } from "../../packages/backend-modules/src/groups/system/modules/headless-api/application/headless-api.service";
import { InMemoryHeadlessApiStore } from "../../packages/backend-modules/src/groups/system/modules/headless-api/application/headless-api-store";
import { hashApiKey } from "../../packages/backend-modules/src/groups/system/modules/headless-api/domain/headless-api";

const TENANT = "11111111-1111-4111-8111-111111111111";
const SITE = "site-news-1";
const OTHER_SITE = "site-shop-2";

function throwsCode(fn: () => unknown, code: string, status?: number) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error &&
			(error as ApiError).code === code &&
			(status === undefined || (error as ApiError).status === status),
	);
}

function makeStack(options: { wired?: boolean; now?: () => number } = {}) {
	const audit = new AuditStore();
	const store = new InMemoryHeadlessApiStore();
	const published = [
		{ slug: "bai-1", title: "Bài 1", status: "published" },
		{ slug: "bai-2", title: "Bài 2", status: "published" },
	];
	const headless = new HeadlessApiService(store, {
		audit,
		now: options.now,
		...(options.wired === false
			? {}
			: {
					content: {
						listPublished: (tenantId: string, typeCode: string) =>
							tenantId === TENANT && typeCode === "article"
								? published
								: [],
						getPublishedBySlug: (
							tenantId: string,
							typeCode: string,
							slug: string,
						) =>
							tenantId === TENANT && typeCode === "article"
								? (published.find((entry) => entry.slug === slug) ??
									null)
								: null,
					},
					sites: {
						getSite: (tenantId: string, siteId: string) =>
							tenantId === TENANT && siteId === SITE
								? { id: SITE, theme: { primaryColor: "#0a5cff" } }
								: null,
					},
				}),
	});
	return { audit, store, headless };
}

test("HEAD-02: raw key is returned once, only hash + prefix are stored", () => {
	const { headless, store } = makeStack();
	const created = headless.createKey(TENANT, {
		siteId: SITE,
		name: "Frontend tin tức",
		actorId: "owner-1",
	});
	assert.ok(created.rawKey.startsWith("mer_live_"));
	assert.equal(created.key.environment, "live");
	assert.deepEqual(created.key.scopes, ["content:read"]);
	assert.equal(created.key.rateLimitPerMinute, 120);
	assert.ok(created.rawKey.startsWith(created.key.prefix));

	const stored = store.getKey(created.key.id);
	assert.ok(stored);
	assert.equal(stored.keyHash, hashApiKey(created.rawKey));
	assert.notEqual(stored.keyHash, created.rawKey);

	const listed = headless.listKeys(TENANT, SITE);
	assert.equal(listed.length, 1);
	const serialized = JSON.stringify(listed);
	assert.ok(!serialized.includes(created.rawKey));
	assert.ok(!serialized.includes(stored.keyHash));
	assert.ok(!("keyHash" in listed[0]!));

	const testKey = headless.createKey(TENANT, {
		siteId: SITE,
		environment: "test",
		scopes: ["content:read", "site:read"],
		rateLimitPerMinute: 5,
	});
	assert.ok(testKey.rawKey.startsWith("mer_test_"));
	assert.deepEqual(testKey.key.scopes, ["content:read", "site:read"]);
});

test("HEAD-02: invalid create input reports every field at once", () => {
	const { headless } = makeStack();
	assert.throws(
		() =>
			headless.createKey(TENANT, {
				environment: "prod",
				scopes: ["content:write"],
				rateLimitPerMinute: 0,
			}),
		(error: unknown) => {
			const fields = (
				error as ApiError & {
					details: { fields: { field: string }[] };
				}
			).details.fields.map((f) => f.field);
			return (
				(error as ApiError).code === "VALIDATION_FAILED" &&
				fields.includes("siteId") &&
				fields.includes("environment") &&
				fields.includes("scopes") &&
				fields.includes("rateLimitPerMinute")
			);
		},
	);
});

test("HEAD-01: delivery serves published content and theme with a valid key", () => {
	const { headless } = makeStack();
	const { rawKey, key } = headless.createKey(TENANT, {
		siteId: SITE,
		scopes: ["content:read", "site:read"],
	});
	const list = headless.listContent(SITE, "article", rawKey);
	assert.equal(list.items.length, 2);
	const one = headless.getContent(SITE, "article", "bai-1", rawKey);
	assert.equal((one.item as { title: string }).title, "Bài 1");
	const theme = headless.getTheme(SITE, rawKey);
	assert.deepEqual(theme.theme, { primaryColor: "#0a5cff" });
	throwsCode(
		() => headless.getContent(SITE, "article", "khong-co", rawKey),
		"CONTENT_NOT_FOUND",
		404,
	);
	const after = headless.listKeys(TENANT, SITE)[0]!;
	assert.equal(after.id, key.id);
	assert.ok(after.lastUsedAt !== undefined);
});

test("HEAD-01: missing, wrong, wrong-site and under-scoped keys are refused", () => {
	const { headless } = makeStack();
	const contentOnly = headless.createKey(TENANT, { siteId: SITE });
	throwsCode(
		() => headless.listContent(SITE, "article", undefined),
		"API_KEY_REQUIRED",
		401,
	);
	throwsCode(
		() => headless.listContent(SITE, "article", "mer_live_sai-key"),
		"API_KEY_INVALID",
		401,
	);
	throwsCode(
		() => headless.listContent(OTHER_SITE, "article", contentOnly.rawKey),
		"API_KEY_SITE_MISMATCH",
		403,
	);
	throwsCode(
		() => headless.getTheme(SITE, contentOnly.rawKey),
		"API_KEY_SCOPE_DENIED",
		403,
	);
});

test("HEAD-02: revoked keys stop working and revoke is tenant-scoped", () => {
	const { headless } = makeStack();
	const { rawKey, key } = headless.createKey(TENANT, { siteId: SITE });
	assert.equal(headless.listContent(SITE, "article", rawKey).items.length, 2);
	const revoked = headless.revokeKey(TENANT, key.id, { actorId: "owner-1" });
	assert.ok(revoked.revokedAt !== undefined);
	throwsCode(
		() => headless.listContent(SITE, "article", rawKey),
		"API_KEY_REVOKED",
		401,
	);
	// Idempotent, and another tenant cannot revoke or see the key.
	assert.ok(headless.revokeKey(TENANT, key.id).revokedAt !== undefined);
	throwsCode(
		() =>
			headless.revokeKey(
				"22222222-2222-4222-8222-222222222222",
				key.id,
			),
		"API_KEY_NOT_FOUND",
		404,
	);
});

test("HEAD-01: per-key rate limit answers 429 with retryAfterSeconds", () => {
	let now = 1_700_000_000_000;
	const { headless } = makeStack({ now: () => now });
	const { rawKey } = headless.createKey(TENANT, {
		siteId: SITE,
		rateLimitPerMinute: 2,
	});
	headless.listContent(SITE, "article", rawKey);
	headless.listContent(SITE, "article", rawKey);
	assert.throws(
		() => headless.listContent(SITE, "article", rawKey),
		(error: unknown) => {
			const apiError = error as ApiError & {
				details: { retryAfterSeconds: number; limit: number };
			};
			return (
				apiError.code === "RATE_LIMITED" &&
				apiError.status === 429 &&
				apiError.details.limit === 2 &&
				apiError.details.retryAfterSeconds >= 1 &&
				apiError.details.retryAfterSeconds <= 60
			);
		},
	);
	now += 61_000;
	assert.equal(headless.listContent(SITE, "article", rawKey).items.length, 2);
});

test("HEAD-01: unwired ports answer 503 instead of invented data", () => {
	const { headless } = makeStack({ wired: false });
	const { rawKey } = headless.createKey(TENANT, {
		siteId: SITE,
		scopes: ["content:read", "site:read"],
	});
	throwsCode(
		() => headless.listContent(SITE, "article", rawKey),
		"HEADLESS_NOT_WIRED",
		503,
	);
	throwsCode(() => headless.getTheme(SITE, rawKey), "HEADLESS_NOT_WIRED", 503);
});
