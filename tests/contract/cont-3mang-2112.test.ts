import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * CONT-3MANG-2112 flow wiring: the three pillars' public journeys are
 * connected end to end — Platform composer -> lead/booking/pricing/
 * demo, Tech cart/checkout/wishlist/compare/reviews/track, Market
 * food cart/kitchen tracking + classifieds — with honest empty/error
 * states, vi/en copy and no invented data.
 */
const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

test("platform composer page: SEO, sitemap, nav, lead -> CRM submission", () => {
	assert.ok(
		existsSync(join(ROOT, "apps/web/app/cau-hinh-giai-phap/page.tsx")),
	);
	const page = read("apps/web/app/cau-hinh-giai-phap/page.tsx");
	assert.ok(page.includes('path: "/cau-hinh-giai-phap"'));
	assert.ok(page.includes("breadcrumbJsonLd"));
	assert.ok(
		read("apps/web/app/sitemap.ts").includes('"/cau-hinh-giai-phap"'),
	);
	const shell = read("apps/web/components/site/SiteShell.tsx");
	assert.ok(shell.includes('href: "/cau-hinh-giai-phap"'));
	assert.ok(shell.includes('href="/cau-hinh-giai-phap"'), "footer link");

	const composer = read("apps/web/components/site/solution-composer.tsx");
	assert.ok(composer.includes("/composer/options"));
	assert.ok(composer.includes("/composer/compose"));
	assert.ok(composer.includes('kind: "estimate"'), "lead submission kind");
	assert.ok(composer.includes('source: "solution-composer"'));
	assert.ok(
		composer.includes("/dat-lich-tu-van?chu-de="),
		"booking carries summary",
	);
	assert.ok(composer.includes('href="/bang-gia"'));
	assert.ok(composer.includes('href="/demo-admin"'));
	// Honest failure: retry + no sample configuration.
	assert.ok(composer.includes("optionsFailed"));
	assert.ok(composer.includes("Thử tải lại"));
	assert.ok(
		!composer.includes('retail-electronics",'),
		"no hardcoded pack list",
	);
	// vi/en pairs throughout.
	assert.ok((composer.match(/en: "/g) ?? []).length >= 25);
});

test("estimator booking carries the estimate summary and links the composer", () => {
	const premium = read("apps/web/components/site/premium.tsx");
	assert.ok(
		premium.includes(
			"/dat-lich-tu-van?chu-de=${encodeURIComponent(summary)}",
		),
	);
	assert.ok(premium.includes('href="/cau-hinh-giai-phap"'));
});

test("market food tracking has a dedicated noIndex page wired in nav", () => {
	assert.ok(
		existsSync(
			join(ROOT, "apps/web/app/mer-market/an-vat/tra-cuu-don/page.tsx"),
		),
	);
	const page = read("apps/web/app/mer-market/an-vat/tra-cuu-don/page.tsx");
	assert.ok(page.includes("noIndex: true"));
	const shell = read("apps/web/components/site/SiteShell.tsx");
	assert.ok(shell.includes('href: "/mer-market/an-vat/tra-cuu-don"'));
	const cart = read("apps/web/components/site/food-cart.tsx");
	assert.ok(cart.includes("export function FoodTrackForm"));
	assert.ok(
		cart.includes("/mer-market/an-vat/tra-cuu-don?ma="),
		"success links to track page",
	);
	// Track page is personal: never in the sitemap.
	assert.ok(!read("apps/web/app/sitemap.ts").includes("an-vat/tra-cuu-don"));
});

test("tech lists/reviews failures offer retry instead of reload-only", () => {
	const lists = read("apps/web/components/site/tech-lists.tsx");
	assert.ok((lists.match(/Thử tải lại/g) ?? []).length >= 3);
	assert.ok(lists.includes("void load()"));
});

test("tech flow pages stay noIndex and cross-linked from nav", () => {
	for (const path of [
		"apps/web/app/mer-tech/gio-hang/page.tsx",
		"apps/web/app/mer-tech/thanh-toan/page.tsx",
		"apps/web/app/mer-tech/yeu-thich/page.tsx",
		"apps/web/app/mer-tech/so-sanh/page.tsx",
		"apps/web/app/mer-tech/tra-cuu-don/page.tsx",
	]) {
		assert.ok(read(path).includes("noIndex: true"), path);
	}
	const shell = read("apps/web/components/site/SiteShell.tsx");
	for (const href of [
		"/mer-tech/gio-hang",
		"/mer-tech/yeu-thich",
		"/mer-tech/so-sanh",
		"/mer-tech/tra-cuu-don",
	]) {
		assert.ok(shell.includes(`href: "${href}"`), href);
	}
});
