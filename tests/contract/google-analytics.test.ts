import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	GA_DEFAULT_MEASUREMENT_ID,
	GTM_DEFAULT_CONTAINER_ID,
	gaMeasurementId,
	googleTagSnippet,
	gtmContainerId,
	gtmHeadSnippet,
	moduleFromPath,
	sanitizeTrackText,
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
	assert.match(snippet, /push\("page_view"/);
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

test("GTM container on public web, usage-area capture, no PII", () => {
	const snippet = googleTagSnippet();
	assert.equal(GTM_DEFAULT_CONTAINER_ID, "GTM-TCJNDT48");
	assert.equal(gtmContainerId(""), GTM_DEFAULT_CONTAINER_ID);
	assert.equal(gtmContainerId("off"), "");
	assert.equal(gtmContainerId("GTM-ABC123"), "GTM-ABC123");
	// 011-017: GTM is a direct SSR <head> tag (Google detector), NOT
	// lazy/dynamic. Layout renders consent+gtm.start inline, then the
	// async gtm.js script tag; the GA snippet must not load GTM again.
	const layout = readFileSync("apps/web/app/layout.tsx", "utf8");
	assert.match(layout, /gtmHeadSnippet\(GTM_ID\)[\s\S]*?src=\{`https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=\$\{GTM_ID\}`\}/);
	assert.doesNotMatch(snippet, /gtm\.js\?id=/);
	assert.doesNotMatch(snippet, /requestIdleCallback[\s\S]*gtm/);
	const head = gtmHeadSnippet();
	assert.ok(head.indexOf('gtag("consent","default"') < head.indexOf('"gtm.start"'));
	for (const host of ["mercms.com","www.mercms.com","admin.mercms.com","api.mercms.com","docs.mercms.com","dev.mercms.com","ws.mercms.com","mercms.shop","ws.mercms.shop"]) {
		assert.ok(hostPattern(snippet).test(host), host);
	}
	// Usage areas: module/region/locale context + interaction events.
	for (const needle of ["mer_page_context","mer_module","mer_region","mer_locale","data-mer-module","data-mer-region","mer_click","mer_outbound_click","mer_form_submit","mer_scroll_depth","[25, 50, 75, 100]"]) {
		assert.ok(snippet.includes(needle), needle);
	}
	// Form capture is identity-only: no field values are read.
	assert.doesNotMatch(snippet, /\.value\b|FormData|querySelectorAll\("input/);
	// Admin console stays GA4-only: no GTM, no usage capture.
	const admin = frontendSnippet();
	assert.doesNotMatch(admin, /gtm\.js|GTM-|mer_click|mer_scroll_depth/);
	// Noscript fallback in public layout + env plumbing.
	assert.match(readFileSync("apps/web/app/layout.tsx","utf8"), /googletagmanager\.com\/ns\.html\?id=/);
	for (const file of [".env.production.example","compose.yaml","compose.prod.yaml","infra/docker/Dockerfile"]) {
		assert.ok(readFileSync(file,"utf8").includes("NEXT_PUBLIC_GTM_ID"), file);
	}
});

test("track text sanitization + module extraction", () => {
	assert.equal(sanitizeTrackText("  Liên hệ  a@b.com  0901 234 567 "), "Liên hệ [email] [phone]");
	assert.equal(moduleFromPath("/"), "home");
	assert.equal(moduleFromPath("/san-pham/abc"), "san-pham");
	assert.ok(sanitizeTrackText("x".repeat(200)).length <= 80);
});
