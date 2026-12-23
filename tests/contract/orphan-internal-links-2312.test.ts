import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import {
	managedArticlesForStaticPage,
	publishedArticles,
	relatedManagedArticles,
	resolveArticleCategorySlug,
	type MerPlatformArticle,
} from "../../apps/web/components/site/mer-platform";
import {
	articlePageHref,
	articlePageRange,
	articleTotalPages,
} from "../../apps/web/components/site/article-pagination";
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
} from "../../apps/web/components/site/content";

/**
 * ORPHAN-LINKS-2312: live crawl 23/12 found sitemap.xml advertising
 * 4 admin/API articles with 0 incoming dofollow links (listing was
 * client-only, category pages never rendered API articles, the
 * seeded category was free text that matches no category slug, and
 * related strips only knew static articles), while /bai-viet linked
 * just 17 of 111 static articles behind a load-more button. These
 * tests pin the root fixes: same published source server-rendered
 * on listing + category + related, category resolution, seed
 * categorySlug backfill, and crawlable pagination covering every
 * static article exactly once.
 */

const read = (path: string) =>
	readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const API_SLUGS = [
	"chuoi-ban-le-mat-kiem-soat-kho-tien-cong-no",
	"code-tay-theo-figma-khac-gi-wordpress",
	"dat-lich-tu-van-truoc-khi-lam-website",
	"uoc-tinh-chi-phi-website-dung-cach",
];

function apiArticle(
	slug: string,
	categorySlug: string,
	sortOrder = 1,
): MerPlatformArticle {
	return {
		slug,
		locale: "vi",
		title: slug,
		summary: "",
		body: "",
		coverImageUrl: "",
		categorySlug,
		date: "",
		readingMinutes: 0,
		sortOrder,
	};
}

test("API article category resolves from slug, name and legacy label", () => {
	const resolve = (value: string) =>
		resolveArticleCategorySlug(
			{ categorySlug: value },
			ARTICLE_CATEGORIES,
		);
	assert.equal(resolve("van-hanh"), "van-hanh");
	assert.equal(resolve("Vận hành"), "van-hanh");
	assert.equal(resolve("van hanh"), "van-hanh");
	assert.equal(resolve("Operations"), "van-hanh");
	// The exact seeded labels that orphaned the 4 live articles.
	assert.equal(resolve("Kinh nghiệm vận hành"), "van-hanh");
	assert.equal(resolve("Operations notes"), "van-hanh");
	assert.equal(resolve("Thiết kế & Figma"), "thiet-ke-figma");
	assert.equal(resolve("danh-muc-khong-ton-tai"), "");
	assert.equal(resolve(""), "");
});

test("related API articles: same category first, self/static excluded, rotation spreads", () => {
	const articles = API_SLUGS.map((slug, index) =>
		apiArticle(slug, "Kinh nghiệm vận hành", index + 1),
	);
	articles.push(apiArticle("bai-ky-thuat", "ky-thuat-backend", 5));
	const related = relatedManagedArticles(
		articles,
		API_SLUGS[0],
		ARTICLE_CATEGORIES,
		{ count: 3 },
	);
	assert.deepEqual(
		related.map((article) => article.slug),
		API_SLUGS.slice(1),
		"same-category siblings fill the strip before other categories",
	);
	// Every API article is reachable from another API article page.
	for (const slug of API_SLUGS) {
		const incoming = API_SLUGS.filter(
			(other) =>
				other !== slug &&
				relatedManagedArticles(articles, other, ARTICLE_CATEGORIES, {
					count: 3,
				}).some((article) => article.slug === slug),
		);
		assert.ok(incoming.length >= 1, `${slug} linked from a sibling`);
	}
	// Static pages surface same-category API articles only (the 4
	// seeded ones are van-hanh): van-hanh pages link them, other
	// categories do not get a sitewide latest widget.
	const vanHanh = ARTICLES.filter(
		(article) => article.categorySlug === "van-hanh",
	);
	assert.ok(vanHanh.length >= 1);
	for (const article of vanHanh)
		assert.ok(
			managedArticlesForStaticPage(
				articles,
				article.slug,
				article.categorySlug,
				ARTICLE_CATEGORIES,
			).length >= 3,
		);
	assert.deepEqual(
		managedArticlesForStaticPage(
			articles,
			"bai-nen-tang",
			"nen-tang",
			ARTICLE_CATEGORIES,
		),
		[],
		"no same-category API article, no strip",
	);
	// An article with an unresolvable category still surfaces (it
	// has no category hub) until an admin sets categorySlug.
	const orphan = apiArticle("bai-chua-ro-danh-muc", "Chuyen muc la", 9);
	assert.deepEqual(
		managedArticlesForStaticPage(
			[orphan],
			"bai-nen-tang",
			"nen-tang",
			ARTICLE_CATEGORIES,
		).map((article) => article.slug),
		["bai-chua-ro-danh-muc"],
	);
});

test("pagination covers every static article exactly once, listing + category", () => {
	assert.equal(articlePageHref("/bai-viet", 1), "/bai-viet");
	assert.equal(articlePageHref("/bai-viet", 2), "/bai-viet/trang/2");
	assert.equal(
		articlePageHref("/bai-viet/danh-muc/nganh-nghe", 3),
		"/bai-viet/danh-muc/nganh-nghe/trang/3",
	);
	const cover = (total: number) => {
		const seen: number[] = [];
		for (let page = 1; page <= articleTotalPages(total); page += 1) {
			const range = articlePageRange(total, page);
			for (let index = range.start; index < range.end; index += 1)
				seen.push(index);
		}
		return seen;
	};
	assert.deepEqual(
		cover(ARTICLES.length),
		Array.from({ length: ARTICLES.length }, (_, index) => index),
		"main listing pages partition all articles",
	);
	for (const category of ARTICLE_CATEGORIES) {
		const total = ARTICLES.filter(
			(article) => article.categorySlug === category.slug,
		).length;
		assert.deepEqual(
			cover(total),
			Array.from({ length: total }, (_, index) => index),
			`category ${category.slug} pages partition its articles`,
		);
	}
	assert.ok(articleTotalPages(ARTICLES.length) > 1);
});

test("seed articles carry categorySlug and legacy records are backfilled", () => {
	const svc = new MerPlatformService(new InMemoryMerPlatformStore());
	const org = randomUUID();
	svc.seedDefaults(org);
	const articles = () =>
		svc.listItems(org, { kind: "article", pageSize: 50 }).items;
	for (const slug of API_SLUGS)
		for (const locale of ["vi", "en"])
			assert.equal(
				articles().find(
					(row) => row.slug === slug && row.locale === locale,
				)?.data.categorySlug,
				"van-hanh",
				`${slug} (${locale}) seeded with a real category slug`,
			);
	// Simulate the live records: free-text category, no categorySlug,
	// plus one admin-chosen categorySlug that must survive.
	for (const locale of ["vi", "en"]) {
		const row = articles().find(
			(item) => item.slug === API_SLUGS[0] && item.locale === locale,
		)!;
		const data = { ...row.data };
		delete data.categorySlug;
		svc.updateItem(org, row.id, { data });
	}
	const adminRow = articles().find(
		(item) => item.slug === API_SLUGS[1] && item.locale === "vi",
	)!;
	svc.updateItem(org, adminRow.id, {
		data: { ...adminRow.data, categorySlug: "nen-tang" },
	});
	const result = svc.seedDefaults(org);
	assert.equal(result.created, 0);
	assert.equal(result.repaired, 2, "both locales backfilled");
	for (const locale of ["vi", "en"])
		assert.equal(
			articles().find(
				(row) => row.slug === API_SLUGS[0] && row.locale === locale,
			)?.data.categorySlug,
			"van-hanh",
		);
	assert.equal(
		articles().find(
			(row) => row.slug === API_SLUGS[1] && row.locale === "vi",
		)?.data.categorySlug,
		"nen-tang",
		"admin categorySlug untouched",
	);
	assert.equal(svc.seedDefaults(org).repaired, 0, "backfill idempotent");
});

test("listing, category and detail server-render API articles (same source as sitemap)", () => {
	// publishedArticles is the shared published-source projection.
	const content = {
		items: {
			article: API_SLUGS.map((slug, index) => ({
				kind: "article",
				slug,
				locale: "vi",
				title: slug,
				summary: "",
				body: "",
				sortOrder: index + 1,
				data: { category: "Kinh nghiệm vận hành" },
			})),
		},
	};
	const published = publishedArticles(content as never, "vi");
	assert.deepEqual(
		published.map((article) => article.slug).sort(),
		[...API_SLUGS].sort(),
	);
	for (const article of published)
		assert.equal(
			resolveArticleCategorySlug(article, ARTICLE_CATEGORIES),
			"van-hanh",
			`${article.slug} lands on the van-hanh category hub`,
		);

	const listing = read("apps/web/app/bai-viet/page.tsx");
	assert.match(listing, /fetchMerPlatformContent\(\)/);
	assert.match(listing, /initialArticles=\{publishedArticles\(content, "vi"\)\}/);
	const category = read("apps/web/app/bai-viet/danh-muc/[slug]/page.tsx");
	assert.match(category, /ManagedArticlesSection/);
	assert.match(category, /categorySlug=\{slug\}/);
	const detail = read("apps/web/app/bai-viet/[slug]/page.tsx");
	assert.match(detail, /initialArticles=\{publishedArticles\(content, "vi"\)\}/);
	const managed = read("apps/web/components/site/managed-articles.tsx");
	assert.match(managed, /initialArticles\.length > 0/);
	assert.match(managed, /ManagedRelated/);
	assert.match(managed, /\/bai-viet\/danh-muc\/\$\{category\.slug\}/);
	// Pagination routes exist and "trang" can never be an article slug
	// advertised by the sitemap (the static segment shadows it).
	assert.match(read("apps/web/app/bai-viet/trang/[page]/page.tsx"), /ArticlesView page=/);
	assert.match(
		read("apps/web/app/bai-viet/danh-muc/[slug]/trang/[page]/page.tsx"),
		/ArticlesView categorySlug=\{slug\} page=/,
	);
	assert.match(read("apps/web/app/sitemap.ts"), /"module", "danh-muc", "trang"/);
});
