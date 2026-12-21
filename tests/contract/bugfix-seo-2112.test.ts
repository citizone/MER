import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import test from "node:test";

/**
 * BUGFIX-SEO-2112 gate: SEO/proxy/sitemap/form-checkout-order-listing
 * plumbing. Fails when a proxy rewrite, an api-base parameter or a
 * sitemap entry drifts from the backend route registry, or when a
 * reserved/demo URL leaks into the sitemap.
 */
const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

function loadConfig(
	script: string,
	env: Record<string, string>,
): Record<string, unknown> {
	const out = execFileSync(
		process.execPath,
		["--input-type=module", "-e", script],
		{
			cwd: ROOT,
			encoding: "utf8",
			env: { ...process.env, ...env },
		},
	);
	return JSON.parse(out.trim().split("\n").at(-1) ?? "{}");
}

test("web config bridges API_ORIGIN to SSR base + same-origin proxy", () => {
	const got = loadConfig(
		`import c from "./apps/web/next.config.mjs";
		 console.log(JSON.stringify({env:c.env,mer:process.env.MER_API_URL,rewrites:await c.rewrites()}))`,
		{
			API_ORIGIN: "http://127.0.0.1:4599/api/v1/",
			MER_API_URL: "",
			NEXT_PUBLIC_MER_API_URL: "",
		},
	);
	assert.equal(got.mer, "http://127.0.0.1:4599/api/v1");
	assert.deepEqual(got.env, { NEXT_PUBLIC_MER_API_URL: "/api/v1" });
	assert.deepEqual(got.rewrites, [
		{
			source: "/api/:path*",
			destination: "http://127.0.0.1:4599/api/:path*",
		},
	]);
});

test("web config: explicit NEXT_PUBLIC api url wins, no env override", () => {
	const got = loadConfig(
		`import c from "./apps/web/next.config.mjs";
		 console.log(JSON.stringify({env:c.env,mer:process.env.MER_API_URL,rewrites:await c.rewrites()}))`,
		{
			API_ORIGIN: "",
			MER_API_URL: "",
			NEXT_PUBLIC_MER_API_URL: "http://localhost:13001/api/v1",
		},
	);
	assert.deepEqual(got.env, {});
	assert.equal(got.mer, "http://localhost:13001/api/v1");
});

test("admin config proxies /api and never indexes", () => {
	const got = loadConfig(
		`import { createRequire } from "node:module";
		 const c = createRequire(import.meta.url)("./frontend/next.config.js");
		 console.log(JSON.stringify({env:c.env,rewrites:await c.rewrites(),headers:await c.headers()}))`,
		{ API_ORIGIN: "http://api:3001", NEXT_PUBLIC_MER_API_URL: "" },
	);
	assert.deepEqual(got.env, { NEXT_PUBLIC_MER_API_URL: "/api/v1" });
	assert.deepEqual(got.rewrites, [
		{ source: "/api/:path*", destination: "http://api:3001/api/:path*" },
	]);
	assert.match(JSON.stringify(got.headers), /noindex, nofollow/);
});

test("every public client call maps to a backend public route", () => {
	const controller = read(
		"packages/backend-modules/src/groups/system/modules/mer-platform/presentation/http/mer-platform-public.controller.ts",
	);
	const routes = new Set(
		[...controller.matchAll(/@(Get|Post|Patch|Delete)\("([^"]*)"\)/g)].map(
			(m) => m[2]!.replace(/:[A-Za-z]+/g, ":param"),
		),
	);
	assert.ok(routes.size >= 38, `backend public routes: ${routes.size}`);
	const clients: [string, string][] = [
		["apps/web/components/site/storefront-api.ts", ""],
		["apps/web/components/site/tech-commerce-api.ts", "tech"],
	];
	let checked = 0;
	for (const [file, prefix] of clients) {
		const text = read(file);
		for (const m of text.matchAll(
			/["`](\/(?:catalog|classifieds|orders|food|sitemap-slugs|cart|checkout|products|wishlist|compare)[^"`]*)["`]/g,
		)) {
			const path = m[1]!
				.split("?")[0]!
				.replace(/^\//, "")
				.replace(/\$\{[^}]+\}/g, ":param");
			const route = prefix ? `${prefix}/${path}` : path;
			assert.ok(
				routes.has(route),
				`${file} calls missing route ${route}`,
			);
			checked += 1;
		}
	}
	assert.ok(checked >= 25, `client calls checked: ${checked}`);
	// Form/composer/content endpoints are built from the site base.
	for (const [file, route] of [
		["apps/web/components/site/submissions.ts", "submissions"],
		["apps/web/components/site/solution-composer.tsx", "composer/options"],
		["apps/web/components/site/solution-composer.tsx", "composer/compose"],
		["apps/web/components/site/mer-platform.ts", "content"],
	] as const) {
		assert.ok(read(file).includes(`/${route}`), `${file} -> ${route}`);
		assert.ok(routes.has(route), `backend route ${route}`);
	}
});

test("sitemap drops reserved/noindex dynamic slugs, keeps real ones", async () => {
	const rows = {
		tech: [
			{ slug: "gio-hang" },
			{ slug: "thanh-toan" },
			{ slug: "tra-cuu-don" },
			{ slug: "yeu-thich" },
			{ slug: "so-sanh" },
			{ slug: "demo-laptop" },
			{ slug: "laptop-that-1", updatedAt: Date.UTC(2026, 11, 1) },
		],
		food: [{ slug: "tra-cuu-don" }, { slug: "banh-trang-tron" }],
		classified: [{ slug: "tin-that-1" }],
		articles: [
			{ slug: "module" },
			{ slug: "danh-muc" },
			{ slug: "bai-that-1" },
		],
	};
	const server = createServer((_req, res) => {
		res.setHeader("content-type", "application/json");
		res.end(JSON.stringify({ data: rows }));
	});
	await new Promise<void>((resolve) =>
		server.listen(0, "127.0.0.1", resolve),
	);
	const address = server.address();
	assert.ok(address && typeof address === "object");
	const previous = process.env.MER_API_URL;
	process.env.MER_API_URL = `http://127.0.0.1:${address.port}/api/v1`;
	try {
		const mod = (await import("../../apps/web/app/sitemap")) as {
			default: () => Promise<{ url: string }[]>;
		};
		const entries = await mod.default();
		const urls = entries.map((e) => e.url);
		assert.equal(urls.length, new Set(urls).size, "no duplicate urls");
		for (const banned of [
			"/mer-tech/gio-hang",
			"/mer-tech/thanh-toan",
			"/mer-tech/tra-cuu-don",
			"/mer-tech/yeu-thich",
			"/mer-tech/so-sanh",
			"/mer-tech/demo-laptop",
			"/mer-market/an-vat/tra-cuu-don",
			"/bai-viet/danh-muc",
			"/da-luu",
		]) {
			assert.ok(
				!urls.some((u) => u.endsWith(banned)),
				`sitemap must not contain ${banned}`,
			);
		}
		for (const kept of [
			"/mer-tech/laptop-that-1",
			"/mer-market/an-vat/banh-trang-tron",
			"/mer-market/rao-vat/tin-that-1",
			"/bai-viet/bai-that-1",
			"/cau-hinh-giai-phap",
		]) {
			assert.ok(
				urls.some((u) => u.endsWith(kept)),
				`sitemap keeps ${kept}`,
			);
		}
		assert.ok(
			urls.every((u) => !u.endsWith("/") || u === "https://mercms.shop"),
		);
	} finally {
		if (previous === undefined) delete process.env.MER_API_URL;
		else process.env.MER_API_URL = previous;
		server.close();
	}
});

test("robots disallows the api proxy, keeps pages crawlable", async () => {
	const mod = (await import("../../apps/web/app/robots")) as {
		default: () => { rules: { disallow?: string }[]; sitemap?: string };
	};
	const robots = mod.default();
	assert.ok(robots.rules.every((r) => r.disallow === "/api/"));
	assert.equal(robots.sitemap, "https://mercms.shop/sitemap.xml");
});

test("admin middleware: exact public paths, safe next, real matcher", async () => {
	// next/server resolves through the frontend install.
	const { NextRequest } =
		(await import("../../frontend/node_modules/next/server.js")) as typeof import("next/server");
	const { middleware, config } =
		(await import("../../frontend/middleware")) as typeof import("../../frontend/middleware");
	const cookie =
		"authUser=" +
		encodeURIComponent(
			JSON.stringify({ token: "t", accountId: "a", orgId: "o" }),
		);
	const authed = (url: string) =>
		middleware(new NextRequest(url, { headers: { cookie } }));
	assert.equal(
		authed("http://admin.example/login?next=/modules/catalog").headers.get(
			"location",
		),
		"http://admin.example/modules/catalog",
	);
	assert.equal(
		authed("http://admin.example/login?next=//evil.example").headers.get(
			"location",
		),
		"http://admin.example/dashboard",
	);
	assert.equal(authed("http://admin.example/login?demo=1").status, 200);
	assert.equal(authed("http://admin.example/forgot-password").status, 200);
	const anon = middleware(
		new NextRequest("http://admin.example/modules/catalog?tab=1"),
	);
	assert.match(
		anon.headers.get("location") ?? "",
		/\/login\?next=%2Fmodules%2Fcatalog%3Ftab%3D1$/,
	);
	assert.deepEqual(config.matcher, [
		"/login",
		"/register",
		"/forgot-password",
		"/reset-password",
		"/dashboard/:path*",
		"/mer/:path*",
		"/modules/:path*",
		"/profile/:path*",
	]);
});
