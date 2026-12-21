import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	classifiedToListing,
	fetchSitemapSlugs,
	isSeedSlug,
	isSeedTitle,
	mergeClassifiedListings,
} from "../../apps/web/components/site/storefront-api";
import {
	classifiedListings,
	foodItems,
	isPastSlot,
	localToday,
	matchesPillarSearch,
} from "../../apps/web/components/site/pillars-data";

/**
 * Live audit 2026-12-21 (after 93eca6c): the Tech catalog seed gate
 * was closed on production, but approved seed classifieds with
 * invented prices still rendered on /mer-market/rao-vat, their
 * detail pages and sitemap.xml, and /mer-market disagreed with the
 * board. These contracts pin the frontend defence-in-depth: seed /
 * non-approved rows never render from any source, real listings
 * still do, and booking/food slots cannot be in the past.
 */

const SEED_LISTING = {
	id: "50239a30-eee6-48c2-9b07-5c7ebdc1df2e",
	slug: "tin-dang-seed-hidden-50239a30",
	categoryCode: "seed-ext-dien-tu",
	title: "Tin đăng seed hidden",
	description: "Mô tả tin đăng seed mở rộng",
	priceVnd: 4625807,
	province: "TP. Hồ Chí Minh",
	images: [],
	attributes: { "tinh-trang": "cu" },
	posterName: "",
	posterPhone: "0901777000",
	status: "approved",
};

const REAL_LISTING = {
	id: "real-1",
	slug: "ban-laptop-dell-xps-13",
	categoryCode: "dien-tu",
	title: "Bán laptop Dell XPS 13 còn bảo hành",
	description: "Máy đẹp, pin tốt, giao dịch trực tiếp tại Quận 7.",
	priceVnd: 15000000,
	province: "TP. Hồ Chí Minh",
	images: [],
	attributes: { condition: "used", costPrice: "9000000", stockState: "x" },
	posterName: "Người bán",
	posterPhone: "0901234567",
	status: "approved",
};

test("classifieds: seed fixture never renders, even when approved", () => {
	assert.equal(classifiedToListing(SEED_LISTING), null);
	assert.equal(
		classifiedToListing({ ...REAL_LISTING, slug: "tin-seed-1" }),
		null,
	);
	assert.equal(
		classifiedToListing({ ...REAL_LISTING, categoryCode: "seed-ext-x" }),
		null,
	);
	assert.equal(
		classifiedToListing({
			...REAL_LISTING,
			title: "Tin đăng seed approved",
		}),
		null,
	);
});

test("classifieds: only approved status renders; internal attrs stripped", () => {
	for (const status of ["pending", "hidden", "rejected", "draft"]) {
		assert.equal(classifiedToListing({ ...REAL_LISTING, status }), null);
	}
	const listing = classifiedToListing(REAL_LISTING);
	assert.ok(listing);
	assert.equal(listing.priceVnd, 15000000);
	assert.equal(listing.attributes.costPrice, undefined);
	assert.equal(listing.attributes.stockState, undefined);
	assert.equal(listing.attributes.condition, "used");
});

test("classifieds merge: seed rows dropped from CMS and backend alike", () => {
	const real = classifiedToListing(REAL_LISTING)!;
	const seedCms = {
		...real,
		slug: "tin-dang-seed-approved-6b51cd3d",
		title: "Tin đăng seed approved",
		source: "cms" as const,
	};
	assert.deepEqual(
		mergeClassifiedListings([seedCms], [real]).map((item) => item.slug),
		[real.slug],
	);
	assert.deepEqual(mergeClassifiedListings([seedCms], null), []);
	assert.deepEqual(mergeClassifiedListings([], []), []);
});

test("sitemap slugs: seed/demo slugs excluded, real slugs kept", async () => {
	const fetchImpl = (async () =>
		new Response(
			JSON.stringify({
				data: {
					tech: [{ slug: "laptop-that" }, { slug: "demo-laptop" }],
					food: [{ slug: "mon-seed-1" }, { slug: "ga-ran" }],
					classified: [
						{ slug: "tin-dang-seed-hidden-50239a30" },
						{ slug: "ban-laptop-dell-xps-13" },
					],
					articles: [{ slug: "bai-viet-that" }],
				},
			}),
			{ status: 200, headers: { "content-type": "application/json" } },
		)) as typeof fetch;
	const slugs = await fetchSitemapSlugs(fetchImpl);
	assert.deepEqual(
		slugs.tech.map((row) => row.slug),
		["laptop-that"],
	);
	assert.deepEqual(
		slugs.food.map((row) => row.slug),
		["ga-ran"],
	);
	assert.deepEqual(
		slugs.classified.map((row) => row.slug),
		["ban-laptop-dell-xps-13"],
	);
	assert.deepEqual(
		slugs.articles.map((row) => row.slug),
		["bai-viet-that"],
	);
});

test("CMS pillar parsers: seed food/classified items dropped, real kept", () => {
	const content = {
		items: {
			"food-item": [
				{
					slug: "mon-seed-1",
					locale: "vi",
					title: "Món seed",
					summary: "",
					body: "",
					sortOrder: 0,
					data: { category: "do-an", priceVnd: 1000 },
				},
				{
					slug: "ga-ran-gion",
					locale: "vi",
					title: "Gà rán giòn",
					summary: "",
					body: "",
					sortOrder: 0,
					data: { category: "do-an", priceVnd: 45000 },
				},
			],
			"classified-listing": [
				{
					slug: "tin-dang-seed-approved-6b51cd3d",
					locale: "vi",
					title: "Tin đăng seed approved",
					summary: "",
					body: "",
					sortOrder: 0,
					data: { category: "seed-ext-dien-tu", priceVnd: 5212696 },
				},
			],
		},
	} as never;
	assert.deepEqual(
		foodItems(content).map((item) => item.slug),
		["ga-ran-gion"],
	);
	assert.deepEqual(classifiedListings(content), []);
});

test("seed markers: whole segment only, real words stay publishable", () => {
	assert.equal(isSeedSlug("tin-dang-seed-hidden"), true);
	assert.equal(isSeedSlug("seed-ext-dien-tu"), true);
	assert.equal(isSeedSlug("hat-seedless-nho"), false);
	assert.equal(isSeedSlug("ban-laptop-dell"), false);
	assert.equal(isSeedTitle("Tin đăng seed approved"), true);
	assert.equal(isSeedTitle("Bán hạt seedless nhập khẩu"), false);
});

test("booking/food slots: local date, past slot rejected", () => {
	const now = new Date(2026, 11, 21, 0, 30); // 00:30 local, 21/12
	assert.equal(localToday(now), "2026-12-21");
	assert.equal(isPastSlot("2026-12-20", "23:59", now), true);
	assert.equal(isPastSlot("2026-12-21", "00:30", now), true);
	assert.equal(isPastSlot("2026-12-21", "09:00", now), false);
	assert.equal(isPastSlot("2026-12-22", "00:00", now), false);
	assert.equal(isPastSlot("", "09:00", now), false);
	assert.equal(isPastSlot("2026-12-21", "", now), false);
});

test("pillar search: accent/space/case-insensitive", () => {
	assert.equal(matchesPillarSearch("Điện thoại Samsung", "dien thoai"), true);
	assert.equal(matchesPillarSearch("Laptop  Dell", "  LAPTOP   dell "), true);
	assert.equal(matchesPillarSearch("Gà rán", "ga ran"), true);
	assert.equal(matchesPillarSearch("Gà rán", "hai san"), false);
});

/**
 * Live audit 2026-12-21 (cont.): the three pillar list pages read
 * searchParams on the server, which forced dynamic
 * `private, no-store` HTML (TTFB tied to the API, ~1.1-3.5s live)
 * while every other sitemap page was cacheable; the home page also
 * imported HomePillarsSection from the 5,200-line pillars.tsx,
 * pulling the Tech/Market cart/forms/detail bundle into the home
 * chunk. Pin the fix:
 * ISR list/detail pages, ?danh-muc applied client-side, and the
 * home section in its own module.
 */
const repoFile = (path: string) =>
	readFileSync(join(process.cwd(), path), "utf8");

test("pillar pages: ISR-cacheable, no server searchParams", () => {
	for (const path of [
		"apps/web/app/mer-tech/page.tsx",
		"apps/web/app/mer-market/page.tsx",
		"apps/web/app/mer-market/an-vat/page.tsx",
		"apps/web/app/mer-market/rao-vat/page.tsx",
		"apps/web/app/mer-tech/[slug]/page.tsx",
		"apps/web/app/mer-market/an-vat/[slug]/page.tsx",
		"apps/web/app/mer-market/rao-vat/[slug]/page.tsx",
	]) {
		const source = repoFile(path);
		assert.match(source, /export const revalidate = 60;/, path);
		assert.doesNotMatch(source, /searchParams/, path);
	}
	const pillars = repoFile("apps/web/components/site/pillars.tsx");
	assert.match(pillars, /URLSearchParams\(window\.location\.search\)/);
	assert.match(pillars, /get\("danh-muc"\)/);
});

test("home: pillars section split out of the Tech/Market bundle", () => {
	const landing = repoFile("apps/web/components/landing/LandingPage.tsx");
	assert.match(landing, /from "\.\.\/site\/home-pillars"/);
	assert.doesNotMatch(landing, /from "\.\.\/site\/pillars"/);
	const pillars = repoFile("apps/web/components/site/pillars.tsx");
	assert.doesNotMatch(pillars, /HomePillarsSection/);
	const home = repoFile("apps/web/components/site/home-pillars.tsx");
	assert.match(home, /export function HomePillarsSection/);
	assert.doesNotMatch(home, /tech-cart|food-cart|pillar-forms|tech-lists/);
});
