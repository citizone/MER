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
