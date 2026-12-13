import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import {
	resolveMerPlatformContent,
	type MerPlatformFallback,
} from "../../apps/web/components/site/mer-platform";

/**
 * MER Platform module contract: the full setting -> publish -> public
 * API -> frontend loop, draft isolation, validation/attack cases,
 * tenant isolation and the frontend fallback when the API is absent.
 */

const fallback: MerPlatformFallback = {
	heroKicker: "Fallback kicker",
	heroTitle: "Fallback title",
	heroLead: "Fallback lead",
	ctaLabel: "Estimate",
	ctaHref: "/uoc-tinh-chi-phi",
	zaloUrl: "https://zalo.me/0938788091",
	zaloLabel: "Zalo 093.878.8091",
	messengerUrl: "https://m.me/subin.subin.90",
	seoTitle: "Fallback SEO",
	seoDescription: "Fallback description",
	ogImageUrl: "https://mercms.shop/images/mer-poster-backend.svg",
	faq: [{ question: "Fallback Q", answer: "Fallback A" }],
	pricing: [],
};

function service() {
	return new MerPlatformService(new InMemoryMerPlatformStore());
}

test("setting -> publish -> public API -> frontend content changes", () => {
	const svc = service();
	const org = randomUUID();
	const seeded = svc.seedDefaults(org, { actorId: "owner-1" });
	assert.ok(seeded.created >= 20);
	assert.equal(svc.seedDefaults(org).created, 0, "seed is idempotent");

	// Draft edits do not leak to the public site before publish.
	svc.updateSettings(org, {
		home: { heroTitleVi: "Tiêu đề mới từ admin" },
		contact: { zaloPhone: "0901234567", hotline: "090.123.4567", zaloUrl: "https://zalo.me/0901234567" },
		seo: { titleVi: "SEO mới từ admin" },
	});
	let resolved = resolveMerPlatformContent(
		fallback,
		svc.publicContent("mercms", "vi") as never,
		"vi",
	);
	assert.notEqual(resolved.heroTitle, "Tiêu đề mới từ admin");

	svc.publishSettings(org, { actorId: "owner-1" });
	const content = svc.publicContent("mercms", "vi");
	resolved = resolveMerPlatformContent(fallback, content as never, "vi");
	assert.equal(resolved.fromApi, true);
	assert.equal(resolved.heroTitle, "Tiêu đề mới từ admin");
	assert.equal(resolved.zaloUrl, "https://zalo.me/0901234567");
	assert.equal(resolved.zaloLabel, "Zalo 090.123.4567");
	assert.ok(resolved.faq.length >= 4, "seeded FAQ reaches the frontend");
	assert.ok(resolved.pricing.length >= 3, "seeded pricing reaches the frontend");
	assert.ok(resolved.menuItems.length >= 6, "seeded menu reaches the frontend");
	// SEO item for "/" wins over settings defaults.
	assert.match(resolved.seoTitle, /MER Platform/);
	const seo = svc.publicSeo("mercms", "/", "vi");
	assert.equal(seo.path, "/");
	assert.ok(String(seo.title).length > 0);
});

test("seed repairs legacy poster article covers, keeps admin covers", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org);
	const articles = () =>
		svc.listItems(org, { kind: "article", pageSize: 50 }).items;
	const bySlug = (slug: string, locale: string) =>
		articles().find((row) => row.slug === slug && row.locale === locale);
	// Fresh seed already ships wide, text-free covers.
	assert.equal(
		bySlug("chuoi-ban-le-mat-kiem-soat-kho-tien-cong-no", "vi")?.data.coverImageUrl,
		"/images/mer-wide-pain-warehouse-loss.svg",
	);
	// Simulate production records seeded with the old posters (vi + en),
	// plus an admin-chosen cover on another article.
	for (const locale of ["vi", "en"]) {
		const row = bySlug("code-tay-theo-figma-khac-gi-wordpress", locale)!;
		svc.updateItem(org, row.id, {
			data: { ...row.data, coverImageUrl: "/images/mer-poster-backend.svg" },
		});
	}
	const custom = bySlug("uoc-tinh-chi-phi-website-dung-cach", "vi")!;
	svc.updateItem(org, custom.id, {
		data: { ...custom.data, coverImageUrl: "/images/admin-chosen-cover.svg", tags: ["keep-me"] },
	});
	const result = svc.seedDefaults(org);
	assert.equal(result.created, 0);
	assert.equal(result.repaired, 2, "both locales repaired");
	for (const locale of ["vi", "en"]) {
		const row = bySlug("code-tay-theo-figma-khac-gi-wordpress", locale)!;
		assert.equal(row.data.coverImageUrl, "/images/mer-wide-img-figma-code.svg");
		assert.ok(row.data.category, "other data keys preserved");
		assert.equal(row.data.authorLabel, "MER Team");
	}
	const kept = bySlug("uoc-tinh-chi-phi-website-dung-cach", "vi")!;
	assert.equal(kept.data.coverImageUrl, "/images/admin-chosen-cover.svg", "admin cover untouched");
	assert.deepEqual(kept.data.tags, ["keep-me"]);
	assert.equal(svc.seedDefaults(org).repaired, 0, "repair is idempotent");
});

test("frontend fallback is exact when the API content is absent", () => {
	const resolved = resolveMerPlatformContent(fallback, null, "vi");
	assert.equal(resolved.fromApi, false);
	assert.equal(resolved.heroTitle, fallback.heroTitle);
	assert.deepEqual(resolved.faq, fallback.faq);
	assert.equal(resolved.zaloUrl, fallback.zaloUrl);
});

test("items: draft isolation, transitions, search without diacritics", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org);
	const item = svc.createItem(org, {
		kind: "article",
		slug: "bai-viet-moi",
		locale: "vi",
		title: "Bài viết về điện thoại",
		body: "Nội dung bài viết",
		data: { category: "cong-nghe", tags: ["dien-thoai"] },
	});
	assert.equal(item.status, "draft");
	assert.equal(
		svc.publicItems("mercms", "article", "vi").some((row) => row.slug === "bai-viet-moi"),
		false,
		"draft article is not public",
	);
	svc.transitionItem(org, item.id, "published");
	assert.equal(
		svc.publicItems("mercms", "article", "vi").some((row) => row.slug === "bai-viet-moi"),
		true,
	);
	assert.throws(
		() => svc.transitionItem(org, item.id, "published"),
		/INVALID_TRANSITION|Cannot move/,
	);
	const found = svc.listItems(org, { search: "  DIEN   THOAI " });
	assert.ok(found.items.some((row) => row.id === item.id));
	svc.deleteItem(org, item.id);
	assert.throws(() => svc.getItem(org, item.id), /does not exist/);
});

test("validation rejects attacks and bad input with all errors together", () => {
	const svc = service();
	const org = randomUUID();
	assert.throws(
		() =>
			svc.updateSettings(org, {
				siteKey: "Bad Key!",
				theme: { primaryColor: "red; } body{display:none}" },
				contact: {
					zaloPhone: "123",
					email: "not-an-email",
					zaloUrl: "javascript:alert(1)",
				},
				home: { heroTitleVi: "<script>alert(1)</script>" },
				unknownSection: {},
			}),
		(error: unknown) => {
			const fields = (error as { details?: { fields?: { field: string }[] } })
				.details?.fields;
			assert.ok(fields && fields.length >= 5, JSON.stringify(fields));
			return true;
		},
	);
	assert.throws(
		() =>
			svc.createItem(org, {
				kind: "faq",
				slug: "../etc/passwd",
				title: "Q",
				body: "A",
				data: { __proto__: { polluted: true }, href: "javascript:alert(1)" },
			}),
		/VALIDATION_FAILED|slug|not a faq field/,
	);
	assert.equal(
		({} as Record<string, unknown>).polluted,
		undefined,
		"prototype pollution must not happen",
	);
	assert.throws(
		() =>
			svc.createItem(org, {
				kind: "pricing-plan",
				slug: "goi-x",
				title: "X",
				data: { budgetMinMillionVnd: 100, budgetMaxMillionVnd: 10 },
			}),
		/budget/,
	);
});

test("tenant isolation and site-key ownership", () => {
	const svc = service();
	const orgA = randomUUID();
	const orgB = randomUUID();
	svc.seedDefaults(orgA);
	const item = svc.createItem(orgA, {
		kind: "page",
		slug: "trang-rieng",
		title: "Trang riêng",
		body: "Chỉ org A",
	});
	assert.throws(() => svc.getItem(orgB, item.id), /does not exist/);
	// Org B cannot claim org A's published site key.
	assert.throws(
		() => svc.updateSettings(orgB, { siteKey: "mercms" }),
		/already claimed/,
	);
	// Unpublished site is not public.
	svc.unpublishSettings(orgA);
	assert.throws(() => svc.publicContent("mercms"), /not found/i);
	// History records the changes.
	const history = svc.listHistory(orgA);
	assert.ok(history.some((row) => row.action === "settings.unpublished"));
	assert.ok(history.some((row) => row.action === "seed.defaults"));
	const dashboard = svc.dashboard(orgA);
	assert.equal(dashboard.settingsPublished, false);
	assert.ok((dashboard.itemCounts.faq ?? 0) >= 8);
});

test("three pillars: tech/food/classified items publish to the public API, seed has SEO + menu but no invented records", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org);
	assert.equal(svc.seedDefaults(org).created, 0, "seed stays idempotent");

	const seeded = svc.publicContent("mercms", "vi");
	// Only the SEO/menu shells are seeded — never fake products,
	// dishes, prices, stock or listings.
	assert.equal(seeded.items["tech-product"].length, 0);
	assert.equal(seeded.items["food-item"].length, 0);
	assert.equal(seeded.items["classified-listing"].length, 0);
	const seoPaths = seeded.items.seo.map((row) => row.data.path);
	for (const path of ["/mer-tech", "/mer-market", "/mer-market/an-vat", "/mer-market/rao-vat"]) {
		assert.ok(seoPaths.includes(path), `seeded SEO for ${path}`);
		assert.ok(String(svc.publicSeo("mercms", path, "vi").title).length > 0);
		assert.ok(String(svc.publicSeo("mercms", path, "en").title).length > 0);
	}
	const menuHrefs = seeded.items["menu-item"].map((row) => row.data.href);
	assert.ok(menuHrefs.includes("/mer-tech"));
	assert.ok(menuHrefs.includes("/mer-market"));

	const product = svc.createItem(org, {
		kind: "tech-product",
		slug: "laptop-test",
		locale: "vi",
		title: "Laptop kiểm thử",
		summary: "Máy thật do admin nhập",
		body: "Cấu hình chi tiết",
		data: {
			category: "laptop",
			brand: "MER",
			priceVnd: 15_000_000,
			compareAtPriceVnd: 17_000_000,
			stockStatus: "in-stock",
			condition: "new",
			warranty: "12 tháng",
			tags: ["laptop"],
			featured: true,
		},
	});
	const dish = svc.createItem(org, {
		kind: "food-item",
		slug: "mon-test",
		locale: "vi",
		title: "Món kiểm thử",
		data: { category: "hai-san", priceVnd: 120_000, unit: "phần", available: true, featured: false },
	});
	const listing = svc.createItem(org, {
		kind: "classified-listing",
		slug: "tin-test",
		locale: "vi",
		title: "Tin kiểm thử",
		data: {
			category: "dien-tu",
			priceVnd: 2_000_000,
			area: "Sài Gòn",
			condition: "used",
			sellerLabel: "Người bán kiểm thử",
			contactPhone: "+84 901 234 567",
			featured: false,
		},
	});
	for (const [kind, slug] of [
		["tech-product", "laptop-test"],
		["food-item", "mon-test"],
		["classified-listing", "tin-test"],
	] as const) {
		assert.equal(
			svc.publicItems("mercms", kind, "vi").some((row) => row.slug === slug),
			false,
			`draft ${kind} is not public`,
		);
	}
	for (const item of [product, dish, listing]) {
		svc.transitionItem(org, item.id, "published");
	}
	const publicProduct = svc.publicItems("mercms", "tech-product", "vi")[0];
	assert.equal(publicProduct.slug, "laptop-test");
	assert.equal(publicProduct.data.priceVnd, 15_000_000);
	assert.equal(publicProduct.data.featured, true);
	assert.equal(svc.publicItems("mercms", "food-item", "vi")[0].data.available, true);
	assert.equal(
		svc.publicItems("mercms", "classified-listing", "vi")[0].data.contactPhone,
		"+84 901 234 567",
	);
	const dashboard = svc.dashboard(org);
	assert.equal(dashboard.itemCounts["tech-product"], 1);
	assert.equal(dashboard.itemCounts["food-item"], 1);
	assert.equal(dashboard.itemCounts["classified-listing"], 1);
});

test("three pillars: commerce validation rejects bad category/price/boolean/enum/phone", () => {
	const svc = service();
	const org = randomUUID();
	const bad: [string, Record<string, unknown>][] = [
		["tech-product", { category: "an-vat" }],
		["food-item", { category: "laptop" }],
		["classified-listing", { category: "linh-kien" }],
		["tech-product", {}],
		["tech-product", { category: "laptop", priceVnd: -1 }],
		["tech-product", { category: "laptop", priceVnd: 1.5 }],
		["food-item", { category: "an-vat", priceVnd: "50000" }],
		["food-item", { category: "an-vat", priceVnd: 2_000_000_000_000 }],
		["tech-product", { category: "laptop", priceVnd: 100, compareAtPriceVnd: 50 }],
		["tech-product", { category: "laptop", featured: "yes" }],
		["food-item", { category: "an-vat", available: 1 }],
		["tech-product", { category: "laptop", stockStatus: "con-hang" }],
		["tech-product", { category: "laptop", condition: "cu" }],
		["classified-listing", { category: "xe-co", condition: "like-new" }],
		["classified-listing", { category: "xe-co", contactPhone: "0901-abc-567" }],
		["classified-listing", { category: "xe-co", contactPhone: "123" }],
		["tech-product", { category: "laptop", discountPercent: 10 }],
	];
	bad.forEach(([kind, data], index) => {
		assert.throws(
			() => svc.createItem(org, { kind, slug: `bad-${index}`, locale: "vi", title: "Bad", data }),
			/VALIDATION_FAILED|must be|must contain|is required|is not a/,
			`${kind} ${JSON.stringify(data)} must be rejected`,
		);
	});
	// Omitting data entirely cannot bypass the required category.
	assert.throws(
		() => svc.createItem(org, { kind: "food-item", slug: "no-data", locale: "vi", title: "No data" }),
		/category/,
	);
	// All field errors arrive together.
	assert.throws(
		() =>
			svc.createItem(org, {
				kind: "tech-product",
				slug: "bad-all",
				locale: "vi",
				title: "Bad",
				data: { category: "sai", priceVnd: -5, featured: "yes", stockStatus: "sai" },
			}),
		(error: unknown) => {
			const fields = (error as { details?: { fields?: { field: string }[] } }).details?.fields;
			assert.ok(fields && fields.length >= 4, JSON.stringify(fields));
			return true;
		},
	);
});

test("three pillars: order and listing submissions land in the admin inbox", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org);
	const order = svc.submitPublic("mercms", {
		kind: "order",
		name: "Khách đặt hàng",
		phone: "0901234567",
		subject: "Đặt laptop-test",
		message: "Tôi muốn đặt 1 máy",
		sourcePath: "/mer-tech",
		payload: { itemSlug: "laptop-test", quantity: 1 },
	});
	assert.equal(order.status, "new");
	const listing = svc.submitPublic("mercms", {
		kind: "listing",
		name: "Người đăng tin",
		phone: "0912345678",
		subject: "Đăng tin bán điện thoại",
		message: "Máy còn mới, khu vực Sài Gòn",
		sourcePath: "/mer-market/rao-vat",
		payload: { category: "dien-tu", area: "Sài Gòn" },
	});
	assert.equal(listing.status, "new");
	assert.equal(svc.listSubmissions(org, { kind: "order" }).total, 1);
	assert.equal(svc.listSubmissions(org, { kind: "listing" }).total, 1);
	const dashboard = svc.dashboard(org);
	assert.equal(dashboard.submissionCounts.byKind.order, 1);
	assert.equal(dashboard.submissionCounts.byKind.listing, 1);
	assert.throws(
		() =>
			svc.submitPublic("mercms", {
				kind: "refund",
				name: "Khách lạ",
				phone: "0901234567",
			}),
		/kind must be one of/,
	);
});
