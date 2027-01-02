import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	GA_DEFAULT_MEASUREMENT_ID,
	gaMeasurementId,
	googleTagSnippet,
} from "../../apps/web/components/site/analytics";
import { googleTagSnippet as frontendSnippet } from "../../frontend/src/lib/mer/analytics";

// Peter's rule: mercms.com is the professional/international face and
// NO domain/subdomain is left untracked — GA4 must load on .com and
// .shop apex + every subdomain, join sessions cross-domain, and stay
// off localhost/preview. All snippet copies stay in sync.

const HOSTS_TRACKED = [
	"mercms.com",
	"www.mercms.com",
	"admin.mercms.com",
	"docs.mercms.com",
	"dev.mercms.com",
	"mercms.shop",
	"www.mercms.shop",
	"admin.mercms.shop",
	"docs.mercms.shop",
	"dev.mercms.shop",
	"api.mercms.shop",
];
const HOSTS_IGNORED = [
	"localhost",
	"127.0.0.1",
	"preview.vercel.app",
	"evilmercms.com",
	"mercms.com.evil.example",
	"mercms.shop.evil.example",
];

function hostPattern(snippet: string): RegExp {
	const match = snippet.match(/\/\(\^\|\\\.\)mercms\\\.\(com\|shop\)\$\//);
	assert.ok(match, "shared host allowlist pattern missing");
	return new RegExp(match[0].slice(1, -1));
}

test("snippet tracks every .com/.shop host, ignores the rest", () => {
	for (const snippet of [googleTagSnippet(), frontendSnippet()]) {
		const pattern = hostPattern(snippet);
		for (const host of HOSTS_TRACKED) {
			assert.ok(pattern.test(host), `${host} must be tracked`);
		}
		for (const host of HOSTS_IGNORED) {
			assert.ok(!pattern.test(host), `${host} must not be tracked`);
		}
	}
});

test("snippet: linker, consent, SPA page_view, default ID", () => {
	const snippet = googleTagSnippet();
	assert.match(snippet, /linker: \{ domains: \["mercms\.com", "mercms\.shop"\] \}/);
	assert.match(snippet, /gtag\("consent", "default"/);
	assert.match(snippet, /analytics_storage: "granted"/);
	assert.match(snippet, /ad_storage: "denied"/);
	assert.match(snippet, /gtag\("event", "page_view"/);
	assert.match(snippet, /pushState/);
	assert.ok(snippet.includes(`gtag("config", "${GA_DEFAULT_MEASUREMENT_ID}"`));
	assert.ok(
		snippet.includes(
			`googletagmanager.com/gtag/js?id=${GA_DEFAULT_MEASUREMENT_ID}`,
		),
	);
});

test("measurement ID from env, invalid/empty keeps default", () => {
	assert.equal(gaMeasurementId("G-ABC123XYZ"), "G-ABC123XYZ");
	assert.equal(gaMeasurementId(""), GA_DEFAULT_MEASUREMENT_ID);
	assert.equal(gaMeasurementId(undefined), GA_DEFAULT_MEASUREMENT_ID);
	assert.equal(gaMeasurementId("not-an-id"), GA_DEFAULT_MEASUREMENT_ID);
	assert.ok(googleTagSnippet("G-ABC123XYZ").includes('"G-ABC123XYZ"'));
	// Env plumbing reaches both builds.
	for (const file of [
		".env.production.example",
		"compose.yaml",
		"compose.prod.yaml",
		"frontend/Dockerfile",
		"infra/docker/Dockerfile",
	]) {
		assert.ok(
			readFileSync(file, "utf8").includes("NEXT_PUBLIC_GA_MEASUREMENT_ID"),
			`${file} must pass NEXT_PUBLIC_GA_MEASUREMENT_ID`,
		);
	}
});

test("no shop-only filter left; docs-site copies in sync", () => {
	const files = [
		"apps/web/app/layout.tsx",
		"apps/web/components/site/analytics.ts",
		"frontend/src/app/layout.tsx",
		"frontend/src/lib/mer/analytics.ts",
		"infra/docs-site/index.html",
		"infra/docs-site/api-reference.html",
		"infra/docs-site/integration-guide.html",
	];
	for (const file of files) {
		const source = readFileSync(file, "utf8");
		assert.doesNotMatch(
			source,
			/host !== "mercms\.shop"/,
			`${file} still filters to .shop only`,
		);
	}
	for (const file of files.slice(4)) {
		const source = readFileSync(file, "utf8");
		assert.ok(hostPattern(source), `${file} host pattern`);
		assert.match(source, /linker: \{ domains: \["mercms\.com", "mercms\.shop"\] \}/);
		assert.match(source, /analytics_storage: "granted"/);
		assert.ok(source.includes(GA_DEFAULT_MEASUREMENT_ID));
	}
	// Both layouts use the shared snippet builder.
	assert.match(
		readFileSync("apps/web/app/layout.tsx", "utf8"),
		/googleTagSnippet\(\)/,
	);
	assert.match(
		readFileSync("frontend/src/app/layout.tsx", "utf8"),
		/googleTagSnippet\(undefined, false\)/,
	);
});

test("lead + purchase events wired without PII", () => {
	const submissions = readFileSync(
		"apps/web/components/site/submissions.ts",
		"utf8",
	);
	assert.match(submissions, /trackGaEvent\("generate_lead"/);
	assert.doesNotMatch(submissions, /trackGaEvent\([^)]*(phone|email|name)/s);
	const techCart = readFileSync(
		"apps/web/components/site/tech-cart.tsx",
		"utf8",
	);
	assert.match(techCart, /trackGaEvent\("purchase"/);
	assert.match(techCart, /currency: "VND"/);
});
