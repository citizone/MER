import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:http";
import test from "node:test";
import {
	IndexNowSubmitter,
	isSubmittableUrl,
	publicUrlsForMutation,
	resolveIndexNowConfig,
	type IndexNowConfig,
} from "../../apps/api/src/indexnow";
import { IndexNowInterceptor } from "../../apps/api/src/indexnow.interceptor";

/** rxjs is an apps/api dependency, not a root one: load it from there. */
const { of } = createRequire(join(process.cwd(), "apps/api/package.json"))(
	"rxjs",
) as { of: (value: unknown) => never };

const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
const CONFIG: IndexNowConfig = {
	...resolveIndexNowConfig({ DOMAIN: "mercms.shop" }),
	ownerOrgId: ORG,
	batchWindowMs: 0,
	minIntervalMs: 0,
	retryDelayMs: 1,
};

const urls = (method: string, path: string, data: unknown) =>
	publicUrlsForMutation(CONFIG, { method, path, response: { data } });

test("indexnow: config defaults + MER_INDEXNOW_ENABLED=0 kill switch", () => {
	const config = resolveIndexNowConfig({ DOMAIN: "mercms.shop" });
	assert.equal(config.enabled, true);
	assert.equal(config.host, "mercms.shop");
	assert.equal(
		resolveIndexNowConfig({ MER_INDEXNOW_ENABLED: "0" }).enabled,
		false,
	);
	assert.equal(
		resolveIndexNowConfig({ MER_INDEXNOW_HOST: "https://Example.COM/x" })
			.host,
		"example.com",
	);
	assert.equal(
		resolveIndexNowConfig({ DOMAIN: "not a host" }).host,
		"mercms.shop",
	);
});

test("indexnow: article/food/classified item publish, update, unpublish, delete", () => {
	const base = `/api/v1/orgs/${ORG}/mer-platform/items`;
	assert.deepEqual(
		urls("POST", base, {
			kind: "article",
			slug: "bai-moi",
			status: "published",
		}),
		[
			"https://mercms.shop/bai-viet/bai-moi",
			"https://mercms.shop/bai-viet",
		],
	);
	assert.deepEqual(
		urls("PATCH", `${base}/id1`, {
			kind: "food-item",
			slug: "banh-trang",
			status: "published",
		}),
		[
			"https://mercms.shop/mer-market/an-vat/banh-trang",
			"https://mercms.shop/mer-market/an-vat",
		],
	);
	// Draft never public: not announced.
	assert.deepEqual(
		urls("POST", base, { kind: "article", slug: "nhap", status: "draft" }),
		[],
	);
	// Unpublish (transition to archived) + delete submit the removed URL.
	assert.deepEqual(
		urls("POST", `${base}/id1/transition`, {
			kind: "classified-listing",
			slug: "xe-may-cu",
			status: "archived",
		}),
		[
			"https://mercms.shop/mer-market/rao-vat/xe-may-cu",
			"https://mercms.shop/mer-market/rao-vat",
		],
	);
	assert.deepEqual(
		urls("DELETE", `${base}/id1`, {
			deleted: true,
			id: "id1",
			kind: "article",
			slug: "bai-cu",
			status: "published",
		}),
		["https://mercms.shop/bai-viet/bai-cu", "https://mercms.shop/bai-viet"],
	);
	// Deleting a draft removes nothing public.
	assert.deepEqual(
		urls("DELETE", `${base}/id1`, {
			deleted: true,
			kind: "article",
			slug: "nhap",
			status: "draft",
		}),
		[],
	);
	// Slug rename submits new + old URL.
	assert.deepEqual(
		urls("PATCH", `${base}/id1`, {
			kind: "article",
			slug: "ten-moi",
			previousSlug: "ten-cu",
			status: "published",
		}),
		[
			"https://mercms.shop/bai-viet/ten-moi",
			"https://mercms.shop/bai-viet",
			"https://mercms.shop/bai-viet/ten-cu",
		],
	);
	// Non-public kinds and site publish.
	assert.deepEqual(
		urls("PATCH", `${base}/id1`, {
			kind: "faq",
			slug: "x",
			status: "published",
		}),
		[],
	);
	assert.deepEqual(
		urls("POST", `/api/v1/orgs/${ORG}/mer-platform/settings/publish`, {}),
		["https://mercms.shop/"],
	);
});

test("indexnow: catalog product publish/update/close, draft create skipped", () => {
	const base = `/api/v1/orgs/${ORG}/products`;
	const published = {
		slug: "laptop-abc",
		status: "active",
		storefront: { publishStatus: "published" },
	};
	assert.deepEqual(urls("POST", base, published), [
		"https://mercms.shop/mer-tech/laptop-abc",
		"https://mercms.shop/mer-tech",
	]);
	assert.deepEqual(
		urls("POST", base, {
			...published,
			storefront: { publishStatus: "draft" },
		}),
		[],
	);
	// Editor save (unpublish included) and close submit the URL.
	assert.deepEqual(
		urls("PATCH", `${base}/p1`, {
			...published,
			storefront: { publishStatus: "draft" },
		}),
		[
			"https://mercms.shop/mer-tech/laptop-abc",
			"https://mercms.shop/mer-tech",
		],
	);
	assert.deepEqual(
		urls("DELETE", `${base}/p1`, { ...published, status: "closed" }),
		[
			"https://mercms.shop/mer-tech/laptop-abc",
			"https://mercms.shop/mer-tech",
		],
	);
	// Sub-resources / import do not announce.
	assert.deepEqual(urls("POST", `${base}/p1/variants`, published), []);
	assert.deepEqual(urls("POST", `${base}/import`, published), []);
});

test("indexnow: classified listing approve/edit/hide, pending create skipped", () => {
	const base = `/api/v1/orgs/${ORG}/classifieds/listings`;
	assert.deepEqual(
		urls("POST", base, { slug: "tin-1", status: "pending" }),
		[],
	);
	assert.deepEqual(
		urls("POST", `${base}/l1/approve`, {
			slug: "tin-1",
			status: "approved",
		}),
		[
			"https://mercms.shop/mer-market/rao-vat/tin-1",
			"https://mercms.shop/mer-market/rao-vat",
		],
	);
	assert.deepEqual(
		urls("PATCH", `${base}/l1`, { slug: "tin-1", status: "pending" }),
		[
			"https://mercms.shop/mer-market/rao-vat/tin-1",
			"https://mercms.shop/mer-market/rao-vat",
		],
	);
	assert.deepEqual(
		urls("POST", `${base}/l1/hide`, { slug: "tin-1", status: "hidden" }),
		[
			"https://mercms.shop/mer-market/rao-vat/tin-1",
			"https://mercms.shop/mer-market/rao-vat",
		],
	);
});

test("indexnow: other org, GET, reserved/seed/invalid slugs never submit", () => {
	assert.deepEqual(
		urls("POST", `/api/v1/orgs/${OTHER_ORG}/mer-platform/items`, {
			kind: "article",
			slug: "bai",
			status: "published",
		}),
		[],
	);
	assert.deepEqual(
		urls("GET", `/api/v1/orgs/${ORG}/mer-platform/items`, {
			kind: "article",
			slug: "bai",
			status: "published",
		}),
		[],
	);
	for (const slug of ["gio-hang", "seed-bai", "Bai Viet!", "../etc", ""]) {
		assert.deepEqual(
			urls("POST", `/api/v1/orgs/${ORG}/products`, {
				slug,
				status: "active",
				storefront: { publishStatus: "published" },
			}),
			[],
			slug,
		);
	}
	assert.equal(
		isSubmittableUrl("mercms.shop", "https://mercms.shop/bai-viet/x"),
		true,
	);
	assert.equal(
		isSubmittableUrl("mercms.shop", "http://mercms.shop/x"),
		false,
	);
	assert.equal(
		isSubmittableUrl("mercms.shop", "https://evil.example/x"),
		false,
	);
	assert.equal(
		isSubmittableUrl("mercms.shop", "https://mercms.shop/x?a=1"),
		false,
	);
	assert.equal(
		isSubmittableUrl("mercms.shop", "https://mercms.shop/x#y"),
		false,
	);
});

function mockSubmitter(
	statuses: number[],
	overrides: Partial<IndexNowConfig> = {},
) {
	const calls: { url: string; body: Record<string, unknown> }[] = [];
	const logs: string[] = [];
	const errors: string[] = [];
	let clock = 1_000_000;
	const submitter = new IndexNowSubmitter(
		{ ...CONFIG, endpoint: "https://indexnow.test/indexnow", ...overrides },
		{
			fetchImpl: (async (url: string, init: { body: string }) => {
				calls.push({ url, body: JSON.parse(init.body) });
				const status =
					statuses[Math.min(calls.length - 1, statuses.length - 1)];
				return { status } as Response;
			}) as typeof fetch,
			sleep: async () => {},
			now: () => clock,
			log: (m) => logs.push(m),
			errorLog: (m) => errors.push(m),
		},
	);
	return {
		submitter,
		calls,
		logs,
		errors,
		advance: (ms: number) => (clock += ms),
	};
}

test("indexnow: submitter batches, dedupes and posts the IndexNow payload", async () => {
	const { submitter, calls, logs, advance } = mockSubmitter([200]);
	submitter.enqueue([
		"https://mercms.shop/bai-viet/a",
		"https://mercms.shop/bai-viet/a",
	]);
	submitter.enqueue([
		"https://mercms.shop/bai-viet/b",
		"https://evil.example/x",
	]);
	await submitter.flush();
	assert.equal(calls.length, 1);
	assert.equal(calls[0]!.body.host, "mercms.shop");
	assert.equal(
		calls[0]!.body.keyLocation,
		`https://mercms.shop/${CONFIG.key}.txt`,
	);
	assert.deepEqual(calls[0]!.body.urlList, [
		"https://mercms.shop/bai-viet/a",
		"https://mercms.shop/bai-viet/b",
	]);
	assert.match(logs.join("\n"), /submitted 2 URL\(s\) HTTP 200/);
	// Inside the dedupe window the same URL is not re-sent...
	submitter.enqueue(["https://mercms.shop/bai-viet/a"]);
	await submitter.flush();
	assert.equal(calls.length, 1);
	// ...but after it, a fresh change submits again.
	advance(CONFIG.dedupeWindowMs + 1);
	submitter.enqueue(["https://mercms.shop/bai-viet/a"]);
	await submitter.flush();
	assert.equal(calls.length, 2);
});

test("indexnow: retry/backoff on 429+5xx, no retry on 400, disabled = silent", async () => {
	const retry = mockSubmitter([429, 500, 200]);
	retry.submitter.enqueue(["https://mercms.shop/mer-tech/a"]);
	await retry.submitter.flush();
	assert.equal(retry.calls.length, 3);
	assert.match(retry.logs.join("\n"), /retry 1\/3/);

	const permanent = mockSubmitter([400]);
	permanent.submitter.enqueue(["https://mercms.shop/mer-tech/a"]);
	await permanent.submitter.flush();
	assert.equal(permanent.calls.length, 1);
	assert.match(permanent.errors.join("\n"), /submission failed \(HTTP 400\)/);

	const exhausted = mockSubmitter([503], { maxRetries: 2 });
	exhausted.submitter.enqueue(["https://mercms.shop/mer-tech/a"]);
	await exhausted.submitter.flush();
	assert.equal(exhausted.calls.length, 3);
	assert.match(exhausted.errors.join("\n"), /after 3 attempt\(s\)/);

	const disabled = mockSubmitter([200], { enabled: false });
	disabled.submitter.enqueue(["https://mercms.shop/mer-tech/a"]);
	await disabled.submitter.flush();
	assert.equal(disabled.calls.length, 0);
});

test("indexnow: interceptor queues after success and never breaks the response", async () => {
	const { submitter, calls } = mockSubmitter([200]);
	const interceptor = new IndexNowInterceptor(submitter, CONFIG);
	const context = {
		switchToHttp: () => ({
			getRequest: () => ({
				method: "POST",
				originalUrl: `/api/v1/orgs/${ORG}/mer-platform/items`,
			}),
		}),
	} as never;
	const response = {
		data: { kind: "article", slug: "bai-moi", status: "published" },
	};
	const seen: unknown[] = [];
	await new Promise<void>((resolve, reject) => {
		interceptor
			.intercept(context, { handle: () => of(response) })
			.subscribe({
				next: (v) => seen.push(v),
				error: reject,
				complete: resolve,
			});
	});
	assert.deepEqual(seen, [response]);
	await submitter.flush();
	assert.deepEqual(calls[0]!.body.urlList, [
		"https://mercms.shop/bai-viet/bai-moi",
		"https://mercms.shop/bai-viet",
	]);

	// A throwing submitter still lets the admin response through.
	const broken = new IndexNowInterceptor(
		{
			enqueue: () => {
				throw new Error("boom");
			},
		} as never,
		CONFIG,
	);
	const seen2: unknown[] = [];
	await new Promise<void>((resolve, reject) => {
		broken
			.intercept(context, { handle: () => of(response) })
			.subscribe({
				next: (v) => seen2.push(v),
				error: reject,
				complete: resolve,
			});
	});
	assert.deepEqual(seen2, [response]);
});

test("indexnow: manage.sh deploy/update auto-submits soft after health", () => {
	const manage = readFileSync(
		join(process.cwd(), "scripts/manage.sh"),
		"utf8",
	);
	assert.match(manage, /submit_indexnow_soft\(\) \{/);
	assert.match(manage, /node scripts\/indexnow-submit\.mjs --soft/);
	assert.match(manage, /\[\[ "\$enabled" == "0" \]\]/);
	// deploy + single-service update + already-latest + full update
	assert.equal(manage.match(/^\s+submit_indexnow_soft$/gm)?.length, 4);
	const appModule = readFileSync(
		join(process.cwd(), "apps/api/src/app.module.ts"),
		"utf8",
	);
	assert.match(appModule, /new IndexNowInterceptor\(\)/);
});

test("indexnow: submit script posts to a mock endpoint, honours disable + URL gate", async () => {
	const received: Record<string, unknown>[] = [];
	const server = createServer((req, res) => {
		let body = "";
		req.on("data", (chunk) => (body += chunk));
		req.on("end", () => {
			received.push(JSON.parse(body));
			res.writeHead(200).end();
		});
	});
	await new Promise<void>((resolve) =>
		server.listen(0, "127.0.0.1", resolve),
	);
	const { port } = server.address() as { port: number };
	const run = (env: Record<string, string>, args: string[]) =>
		new Promise<{ code: number | null; out: string }>((resolve) => {
			const child = spawn(
				process.execPath,
				["scripts/indexnow-submit.mjs", ...args],
				{
					cwd: process.cwd(),
					env: {
						...process.env,
						MER_INDEXNOW_ENDPOINT: `http://127.0.0.1:${port}/indexnow`,
						MER_INDEXNOW_RETRIES: "0",
						...env,
					},
				},
			);
			let out = "";
			child.stdout.on("data", (chunk) => (out += chunk));
			child.stderr.on("data", (chunk) => (out += chunk));
			child.on("close", (code) => resolve({ code, out }));
		});
	try {
		const ok = await run({}, [
			"/bai-viet/bai-moi",
			"/bai-viet/bai-moi",
			"https://evil.example/x",
			"/bai-viet/x?utm=1",
			"--soft",
		]);
		assert.equal(ok.code, 0, ok.out);
		assert.equal(received.length, 1);
		assert.deepEqual(received[0]!.urlList, [
			"https://mercms.shop/bai-viet/bai-moi",
		]);

		const disabled = await run({ MER_INDEXNOW_ENABLED: "0" }, [
			"/bai-viet/khac",
			"--soft",
		]);
		assert.equal(disabled.code, 0, disabled.out);
		assert.equal(received.length, 1);
	} finally {
		server.close();
	}
});
