import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import {
	SITE_COPY_GUIDES_DEFAULT_DATA,
	SITE_COPY_INDUSTRY_DEFAULT_DATA,
	SITE_COPY_MODULE_ARTICLES_DEFAULT_DATA,
	SITE_COPY_POLICIES_DEFAULT_DATA,
	SITE_COPY_PRICING_DEFAULT_DATA,
	SITE_COPY_PROJECTS_DEFAULT_DATA,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-pages-default";
import { GUIDE_CATEGORIES, GUIDES } from "../../apps/web/components/site/guides";
import { INDUSTRY_HUBS_A } from "../../apps/web/components/site/industry-content-a";
import { INDUSTRY_HUBS_B } from "../../apps/web/components/site/industry-content-b";
import { INDUSTRY_HUBS_C } from "../../apps/web/components/site/industry-content-c";
import {
	fetchMerPlatformArticles,
	fetchMerPlatformContent,
} from "../../apps/web/components/site/mer-platform";
import { MODULE_ARTICLE_GROUP_CONTEXT } from "../../apps/web/components/site/module-articles";
import {
	MODULE_COUNT,
	formatRouteCount,
} from "../../apps/web/components/site/platform-stats";
import { POLICIES } from "../../apps/web/components/site/policies";
import {
	CHEAP_TRAP_COSTS,
	PRICE_FACTORS_DOWN,
	PRICE_FACTORS_UP,
	PRICING_COMPARISON,
	PRICING_COPY,
	PRICING_FAQ,
	PRICING_PACKAGES,
	PRICING_SEGMENTS,
	PRICING_SEGMENTS_COPY,
	QUOTE_PROCESS,
	VALUE_POINTS,
} from "../../apps/web/components/site/pricing";
import { PROJECTS } from "../../apps/web/components/site/projects";
import { applySiteCopyOverrides } from "../../apps/web/components/site/site-copy";

/**
 * MER-010 việc 007: remaining page copy (industry hubs, guides,
 * policies, pricing, projects, module-article templates) seeded
 * as site-copy slugs vi+en, text leaves only; pain articles ride
 * the existing "articles" slug. The web fetches one locale at a
 * time, so the public payload carries half the site-copy bytes.
 */

const SLUGS = [
	"industry",
	"guides",
	"policies",
	"pricing",
	"projects",
	"module-articles",
] as const;

function service() {
	return new MerPlatformService(new InMemoryMerPlatformStore());
}

function tokenize(value: string, locale: "vi" | "en"): string {
	return value
		.split(formatRouteCount(locale))
		.join("{{routeCount}}")
		.replace(
			new RegExp(`\\b${MODULE_COUNT} (modules?)\\b`, "g"),
			"{{moduleCount}} $1",
		);
}

/** Independent text-only projection, mirroring the seed contract. */
function project(value: unknown, locale: "vi" | "en"): unknown {
	if (Array.isArray(value)) {
		const items = value.map((entry) => project(entry, locale));
		return items.some((entry) => entry !== undefined)
			? items.map((entry) => entry ?? {})
			: undefined;
	}
	if (value && typeof value === "object") {
		const record = value as Record<string, unknown>;
		const keys = Object.keys(record);
		if (keys.length === 2 && keys.includes("vi") && keys.includes("en")) {
			const leaf = record[locale];
			if (typeof leaf === "string") return tokenize(leaf, locale);
			if (
				Array.isArray(leaf) &&
				leaf.every((entry) => typeof entry === "string")
			) {
				return leaf.map((entry) => tokenize(entry as string, locale));
			}
			return undefined;
		}
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(record)) {
			const projected = project(entry, locale);
			if (projected !== undefined) out[key] = projected;
		}
		return Object.keys(out).length ? out : undefined;
	}
	return undefined;
}

const GROUPS: Record<
	(typeof SLUGS)[number],
	{
		data: typeof SITE_COPY_INDUSTRY_DEFAULT_DATA;
		groups: Record<string, unknown>;
	}
> = {
	industry: {
		data: SITE_COPY_INDUSTRY_DEFAULT_DATA,
		groups: {
			hubs: { ...INDUSTRY_HUBS_A, ...INDUSTRY_HUBS_B, ...INDUSTRY_HUBS_C },
		},
	},
	guides: {
		data: SITE_COPY_GUIDES_DEFAULT_DATA,
		groups: { categories: GUIDE_CATEGORIES, guides: GUIDES },
	},
	policies: {
		data: SITE_COPY_POLICIES_DEFAULT_DATA,
		groups: { policies: POLICIES },
	},
	pricing: {
		data: SITE_COPY_PRICING_DEFAULT_DATA,
		groups: {
			packages: PRICING_PACKAGES,
			comparison: PRICING_COMPARISON,
			factorsUp: PRICE_FACTORS_UP,
			factorsDown: PRICE_FACTORS_DOWN,
			cheapTrapCosts: CHEAP_TRAP_COSTS,
			valuePoints: VALUE_POINTS,
			quoteProcess: QUOTE_PROCESS,
			faq: PRICING_FAQ,
			copy: PRICING_COPY,
			segments: PRICING_SEGMENTS,
			segmentsCopy: PRICING_SEGMENTS_COPY,
		},
	},
	projects: {
		data: SITE_COPY_PROJECTS_DEFAULT_DATA,
		groups: { projects: PROJECTS },
	},
	"module-articles": {
		data: SITE_COPY_MODULE_ARTICLES_DEFAULT_DATA,
		groups: { groupContext: Object.values(MODULE_ARTICLE_GROUP_CONTEXT) },
	},
};

test("backend seed defaults equal the shipped web text (counts as tokens)", () => {
	for (const slug of SLUGS) {
		for (const locale of ["vi", "en"] as const) {
			const expected: Record<string, unknown> = {};
			for (const [key, value] of Object.entries(GROUPS[slug].groups)) {
				expected[key] = project(value, locale);
			}
			assert.deepEqual(
				GROUPS[slug].data[locale].copy,
				expected,
				`${slug} ${locale} seed equals shipped text`,
			);
			const serialized = JSON.stringify(GROUPS[slug].data[locale].copy);
			assert.ok(
				!serialized.includes(formatRouteCount(locale)),
				`${slug} ${locale} no baked route count`,
			);
			assert.ok(!serialized.includes('"slug"'), `${slug} no slug field`);
			assert.ok(!serialized.includes('"href"'), `${slug} no href field`);
			assert.ok(!serialized.includes('"icon"'), `${slug} no icon field`);
		}
	}
});

test("seedDefaults publishes all six slugs vi+en, idempotent", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	for (const locale of ["vi", "en"] as const) {
		const items = svc.publicContent("mercms", locale).items["site-copy"];
		for (const slug of SLUGS) {
			const item = items.find((entry) => entry.slug === slug);
			assert.ok(item, `${locale} ${slug} published`);
			assert.equal(item.status, "published");
			assert.equal(item.locale, locale, "locale filter holds");
		}
	}
	assert.equal(svc.seedDefaults(org).created, 0, "idempotent re-seed");
});

test("locale-filtered payload carries about half the site-copy bytes", () => {
	const svc = service();
	svc.seedDefaults(randomUUID(), { actorId: "owner-1" });
	const bytes = (locale?: string) =>
		JSON.stringify(svc.publicContent("mercms", locale).items["site-copy"])
			.length;
	const all = bytes();
	const vi = bytes("vi");
	const en = bytes("en");
	assert.ok(vi < all * 0.6, `vi payload ${vi} << all ${all}`);
	assert.ok(en < all * 0.6, `en payload ${en} << all ${all}`);
});

test("web merge applies admin edits per slug, keeps identifiers", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	const listed = svc.listItems(org, { kind: "site-copy" } as never) as {
		items?: { id: string; slug: string; locale: string }[];
	};
	const edit = (slug: string, mutate: (copy: never) => void) => {
		const item = (listed.items ?? []).find(
			(entry) => entry.slug === slug && entry.locale === "vi",
		);
		assert.ok(item, `${slug} vi item listed`);
		const data = structuredClone(
			GROUPS[slug as (typeof SLUGS)[number]].data.vi,
		) as { version: number; copy: never };
		mutate(data.copy);
		svc.updateItem(org, item.id, { data } as never, { actorId: "owner-1" });
	};
	edit("industry", (copy: { hubs: Record<string, { heroNote: string }> }) => {
		copy.hubs["bat-dong-san"].heroNote = "Hero ngành admin sửa";
	});
	edit("guides", (copy: { guides: { title: string }[] }) => {
		copy.guides[0].title = "Hướng dẫn admin sửa";
	});
	edit("policies", (copy: { policies: { name: string }[] }) => {
		copy.policies[0].name = "Chính sách admin sửa";
	});
	edit("pricing", (copy: { faq: { question: string }[] }) => {
		copy.faq[0].question = "Câu hỏi giá admin sửa?";
	});
	edit("projects", (copy: { projects: { summary: string }[] }) => {
		copy.projects[0].summary = "Tóm tắt dự án admin sửa";
	});
	edit(
		"module-articles",
		(copy: { groupContext: { problem: string }[] }) => {
			copy.groupContext[0].problem = "Vấn đề nhóm admin sửa";
		},
	);
	// Re-seed must not overwrite the admin edits.
	svc.seedDefaults(org, { actorId: "mer-platform-bootstrap" });

	const applied = applySiteCopyOverrides(
		svc.publicContent("mercms", "vi") as never,
	);
	assert.ok(applied > 500, `many leaves applied (${applied})`);
	assert.equal(
		INDUSTRY_HUBS_A["bat-dong-san"].heroNote.vi,
		"Hero ngành admin sửa",
	);
	assert.equal(GUIDES[0].title.vi, "Hướng dẫn admin sửa");
	assert.equal(POLICIES[0].name.vi, "Chính sách admin sửa");
	assert.equal(PRICING_FAQ[0].question.vi, "Câu hỏi giá admin sửa?");
	assert.equal(PROJECTS[0].summary.vi, "Tóm tắt dự án admin sửa");
	assert.equal(
		Object.values(MODULE_ARTICLE_GROUP_CONTEXT)[0].problem.vi,
		"Vấn đề nhóm admin sửa",
	);
	// Identifiers stay in code.
	assert.equal(GUIDES[0].slug, "dang-nhap-admin-va-doi-ngon-ngu");
	assert.equal(PROJECTS[0].slug, "sencibio");
});

test("web fetches one locale at a time; articles fetch items only", async () => {
	const urls: string[] = [];
	const fakeFetch = (async (url: string) => {
		urls.push(String(url));
		return {
			ok: true,
			json: async () => ({
				data: String(url).includes("/items/")
					? []
					: { settings: {}, items: {} },
			}),
		};
	}) as unknown as typeof fetch;
	await fetchMerPlatformContent("vi", fakeFetch);
	await fetchMerPlatformContent("en", fakeFetch);
	await fetchMerPlatformArticles(fakeFetch);
	assert.ok(urls[0].endsWith("/content?locale=vi"), urls[0]);
	assert.ok(urls[1].endsWith("/content?locale=en"), urls[1]);
	assert.ok(urls[2].endsWith("/items/article"), urls[2]);

	const language = readFileSync(
		new URL("../../apps/web/components/site/language.tsx", import.meta.url),
		"utf8",
	);
	assert.ok(
		language.includes("fetchMerPlatformContent(language)"),
		"provider fetches the active locale",
	);
	assert.ok(
		language.includes("[hydrated, language]"),
		"provider refetches on language switch",
	);
});
