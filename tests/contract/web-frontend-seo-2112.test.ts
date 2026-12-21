import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pageMetadata, schemaImageUrl } from "../../apps/web/components/site/seo";
import { fetchSitemapSlugs } from "../../apps/web/components/site/storefront-api";

/**
 * Frontend/SEO/perf/a11y pass 2026-12-21 (mercms.shop, apps/web):
 * pins the same-class fixes so they cannot regress silently —
 * JSON-LD script-breakout escaping, honest og:image type/dimensions,
 * raster schema images, a sitemap that cannot 500 on a bogus
 * timestamp, image dimensions/decoding/fetch-priority, and visible
 * keyboard focus + a working skip-link target.
 */

const read = (path: string) =>
	readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("JsonLd escapes script-breakout characters from dynamic titles", () => {
	const source = read("apps/web/components/site/jsonld.tsx");
	assert.ok(source.includes('.replace(/</g, "\\\\u003c")'));
	assert.ok(source.includes('.replace(/>/g, "\\\\u003e")'));
	assert.ok(source.includes('.replace(/&/g, "\\\\u0026")'));
	assert.doesNotMatch(source, /__html: JSON\.stringify\(data\)/);
	// The escape is valid JSON: parsers still read the original value.
	const title = '</script><script>alert(1)</script> & "x"';
	const escaped = JSON.stringify({ name: title })
		.replace(/</g, "\\u003c")
		.replace(/>/g, "\\u003e")
		.replace(/&/g, "\\u0026");
	assert.ok(!escaped.includes("</script>"));
	assert.equal(JSON.parse(escaped).name, title);
});

test("og:image declares real type and no invented dimensions for raster covers", () => {
	const raster = pageMetadata({
		title: "Sản phẩm thật — MER Tech",
		description:
			"Mô tả sản phẩm thật đang đăng tại MER Tech, xem giá, tình trạng và bảo hành trực tiếp với MER tại Sài Gòn.",
		path: "/mer-tech/san-pham-that",
		image: "https://cdn.example.com/cover.jpg",
	});
	const rasterImage = (
		raster.openGraph as { images: Record<string, unknown>[] }
	).images[0];
	assert.equal(rasterImage.type, "image/jpeg");
	assert.equal(rasterImage.width, undefined);
	assert.equal(rasterImage.height, undefined);

	const svg = pageMetadata({
		title: "Sản phẩm thật — MER Tech",
		description:
			"Mô tả sản phẩm thật đang đăng tại MER Tech, xem giá, tình trạng và bảo hành trực tiếp với MER tại Sài Gòn.",
		path: "/mer-tech/san-pham-that",
		image: "/images/mer-wide-img-electronics.svg",
	});
	const cardImage = (svg.openGraph as { images: Record<string, unknown>[] })
		.images[0];
	assert.equal(cardImage.type, "image/png");
	assert.equal(cardImage.width, 1200);
	assert.equal(cardImage.height, 630);
	assert.match(String(cardImage.url), /^https:\/\/mercms\.shop\/og\?/);
});

test("schemaImageUrl keeps raster covers and swaps SVG for the PNG card", () => {
	assert.equal(
		schemaImageUrl("Món thật", "https://cdn.example.com/mon.webp"),
		"https://cdn.example.com/mon.webp",
	);
	assert.equal(
		schemaImageUrl("Món thật", "/uploads/mon.png"),
		"https://mercms.shop/uploads/mon.png",
	);
	assert.match(
		schemaImageUrl("Món thật", "/images/mer-wide-img-cafe-fnb.svg"),
		/^https:\/\/mercms\.shop\/og\?/,
	);
	// The three dynamic detail pages must use it for Product schema.
	for (const page of [
		"apps/web/app/mer-tech/[slug]/page.tsx",
		"apps/web/app/mer-market/an-vat/[slug]/page.tsx",
		"apps/web/app/mer-market/rao-vat/[slug]/page.tsx",
	]) {
		assert.match(read(page), /image: (?:imageUrl|schemaImageUrl\()/);
		assert.match(read(page), /schemaImageUrl\(/);
	}
});

test("fetchSitemapSlugs drops bogus timestamps instead of 500ing the sitemap", async () => {
	const fetchImpl = (async () =>
		new Response(
			JSON.stringify({
				data: {
					tech: [
						{ slug: "san-pham-that", updatedAt: Date.UTC(2026, 11, 20) },
						{ slug: "nan-time", updatedAt: Number.NaN },
						{ slug: "epoch-zero", updatedAt: 0 },
						{ slug: "far-future", updatedAt: Date.UTC(2999, 0, 1) },
						{ slug: "string-time", updatedAt: "2026-12-20" },
					],
					food: [],
					classified: [],
					articles: [],
				},
			}),
			{ status: 200, headers: { "content-type": "application/json" } },
		)) as typeof fetch;
	const slugs = await fetchSitemapSlugs(fetchImpl);
	assert.equal(slugs.tech.length, 5);
	assert.equal(slugs.tech[0].updatedAt, Date.UTC(2026, 11, 20));
	for (const row of slugs.tech.slice(1)) {
		assert.equal(row.updatedAt, undefined, row.slug);
		// sitemap.ts converts with toISOString(): never throws now.
		assert.doesNotThrow(() =>
			new Date(row.updatedAt ?? Date.UTC(2026, 11, 12)).toISOString(),
		);
	}
});

test("plain <img> render sites carry dimensions, decoding and LCP priority", () => {
	for (const file of [
		"apps/web/components/site/pillars.tsx",
		"apps/web/components/site/managed-articles.tsx",
		"apps/web/components/site/tech-cart.tsx",
		"apps/web/components/site/tech-lists.tsx",
		"apps/web/components/site/SiteShell.tsx",
	]) {
		const source = read(file);
		for (const tag of source.match(/<img\b[^>]*?\/>/gs) ?? []) {
			assert.match(tag, /alt=/, `${file}: img without alt`);
			assert.match(tag, /width=/, `${file}: img without width: ${tag}`);
			assert.match(tag, /height=/, `${file}: img without height: ${tag}`);
			assert.match(
				tag,
				/decoding="async"/,
				`${file}: img without decoding: ${tag}`,
			);
			assert.match(
				tag,
				/loading="lazy"|fetchPriority="high"|mer-logo-gold/,
				`${file}: img neither lazy nor LCP-prioritised: ${tag}`,
			);
		}
	}
	// Home hero/intro declared size matches the real SVG viewBox.
	const landing = read("apps/web/components/landing/LandingPage.tsx");
	assert.doesNotMatch(landing, /width=\{900\}\s+height=\{1125\}/);
	assert.match(landing, /heroImage\.src[\s\S]{0,200}width=\{1024\}/);
});

test("keyboard focus floor and skip-link target are in place", () => {
	const globals = read("apps/web/app/globals.css");
	assert.match(globals, /a:focus-visible,\s*button:focus-visible/);
	assert.match(globals, /main:focus \{\s*outline: none;/);
	const shell = read("apps/web/components/site/SiteShell.tsx");
	assert.match(shell, /<main id="noi-dung-chinh" tabIndex=\{-1\}>/);
	const siteCss = read("apps/web/components/site/site.module.css");
	assert.doesNotMatch(siteCss, /navMoreBtn:focus-visible \{[^}]*outline: none/);
	assert.doesNotMatch(siteCss, /navMoreMenu a:focus-visible \{[^}]*outline: none/);
});

test("next.config caches optimized images and sets baseline headers", () => {
	const config = read("apps/web/next.config.mjs");
	assert.match(config, /minimumCacheTTL: 86400/);
	assert.match(config, /X-Content-Type-Options/);
	assert.match(config, /Referrer-Policy/);
	assert.match(config, /Permissions-Policy/);
});
