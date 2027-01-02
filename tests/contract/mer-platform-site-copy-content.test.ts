import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import {
	SITE_COPY_ARTICLES_DEFAULT_DATA,
	SITE_COPY_CONTENT_DEFAULT_DATA,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-content-default";
import { SITE_COPY_PILLARS_DEFAULT_DATA } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-pillars-default";
import { SITE_COPY_VALUE_DEFAULT_DATA } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-value-default";
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
	CATEGORIES,
	EXAMPLES,
	PAIN_CATEGORIES,
} from "../../apps/web/components/site/content";
import {
	MODULE_COUNT,
	formatRouteCount,
} from "../../apps/web/components/site/platform-stats";
import {
	CLASSIFIED_CATEGORIES,
	CONDITION_LABELS,
	FOOD_CATEGORIES,
	PILLARS,
	PILLAR_NAV_TEXT,
	STOCK_LABELS,
	TECH_CATEGORIES,
} from "../../apps/web/components/site/pillars-data";
import { applySiteCopyOverrides } from "../../apps/web/components/site/site-copy";
import {
	CHECKLIST,
	COMPARE_HEADS,
	COMPARE_ROWS,
	HIDDEN_COSTS,
	INVESTMENT_LEVELS,
	MONEY_FAQ,
	PROOF_CARDS,
	PROOF_STATS,
	VALUE_COPY,
	VALUE_SECTIONS,
} from "../../apps/web/components/site/value-content";

/**
 * MER-010 site-copy wave 2: seedDefaults creates + publishes the
 * content/articles/value/pillars site-copy items (vi + en) with
 * exactly the shipped bilingual text of content.ts,
 * value-content.ts and pillars-data.ts, projected per locale.
 * Identifiers/artwork (slug/icon/href/image/date/id) stay in code.
 * The web merge is fail-closed per field; admin edits are never
 * overwritten; counts stay tokens.
 */

const SLUGS = ["content", "articles", "value", "pillars"] as const;

function service() {
	return new MerPlatformService(new InMemoryMerPlatformStore());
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

function tokenize(value: string, locale: "vi" | "en"): string {
	return value
		.split(formatRouteCount(locale))
		.join("{{routeCount}}")
		.replace(
			new RegExp(`\\b${MODULE_COUNT} (modules?)\\b`, "g"),
			"{{moduleCount}} $1",
		);
}

function expectedCopy(
	groups: Record<string, unknown>,
	locale: "vi" | "en",
): Record<string, unknown> {
	const copy: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(groups)) {
		copy[key] = project(value, locale);
	}
	return copy;
}

const GROUPS: Record<
	(typeof SLUGS)[number],
	{ data: typeof SITE_COPY_CONTENT_DEFAULT_DATA; groups: Record<string, unknown> }
> = {
	content: {
		data: SITE_COPY_CONTENT_DEFAULT_DATA,
		groups: {
			categories: CATEGORIES,
			examples: EXAMPLES,
			articleCategories: ARTICLE_CATEGORIES,
			painCategories: PAIN_CATEGORIES,
		},
	},
	articles: {
		data: SITE_COPY_ARTICLES_DEFAULT_DATA,
		groups: { articles: ARTICLES },
	},
	value: {
		data: SITE_COPY_VALUE_DEFAULT_DATA,
		groups: {
			valueCopy: VALUE_COPY,
			hiddenCosts: HIDDEN_COSTS,
			investmentLevels: INVESTMENT_LEVELS,
			proofStats: PROOF_STATS,
			proofCards: PROOF_CARDS,
			compareRows: COMPARE_ROWS,
			compareHeads: COMPARE_HEADS,
			checklist: CHECKLIST,
			moneyFaq: MONEY_FAQ,
			valueSections: VALUE_SECTIONS,
		},
	},
	pillars: {
		data: SITE_COPY_PILLARS_DEFAULT_DATA,
		groups: {
			techCategories: TECH_CATEGORIES,
			foodCategories: FOOD_CATEGORIES,
			classifiedCategories: CLASSIFIED_CATEGORIES,
			stockLabels: STOCK_LABELS,
			conditionLabels: CONDITION_LABELS,
			pillars: PILLARS,
			pillarNavText: PILLAR_NAV_TEXT,
		},
	},
};

test("backend seed defaults equal the shipped web text (counts as tokens)", () => {
	for (const slug of SLUGS) {
		for (const locale of ["vi", "en"] as const) {
			assert.deepEqual(
				GROUPS[slug].data[locale].copy,
				expectedCopy(GROUPS[slug].groups, locale),
				`${slug} ${locale} seed equals shipped text`,
			);
			const serialized = JSON.stringify(GROUPS[slug].data[locale].copy);
			assert.ok(
				!serialized.includes(formatRouteCount(locale)),
				`${slug} ${locale} no baked route count`,
			);
			assert.ok(
				!new RegExp(`\\b${MODULE_COUNT} modules?\\b`).test(serialized),
				`${slug} ${locale} no baked module count`,
			);
			// Identifiers/artwork never enter the copy tree.
			assert.ok(!serialized.includes('"slug"'), `${slug} no slug field`);
			assert.ok(!serialized.includes('"href"'), `${slug} no href field`);
			assert.ok(!serialized.includes('"icon"'), `${slug} no icon field`);
		}
	}
});

test("seedDefaults publishes all four slugs vi+en, idempotent", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	for (const locale of ["vi", "en"] as const) {
		const content = svc.publicContent("mercms", locale);
		const items = content.items["site-copy"];
		for (const slug of SLUGS) {
			const item = items.find((entry) => entry.slug === slug);
			assert.ok(item, `${locale} ${slug} published`);
			assert.equal(item.status, "published");
			assert.deepEqual(
				(item.data as { copy: unknown }).copy,
				GROUPS[slug].data[locale].copy,
				`${locale} ${slug} public copy equals seed`,
			);
		}
	}
	assert.equal(svc.seedDefaults(org).created, 0, "idempotent re-seed");
});

test("web merge applies DB text, resolves tokens, keeps identifiers", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	const before = structuredClone({
		category: CATEGORIES[0],
		article: ARTICLES[0],
		valueTitle: VALUE_COPY.heroTitle,
		tech: TECH_CATEGORIES[0],
	});
	// Admin edits one leaf per slug (vi) through the real service.
	const listed = svc.listItems(org, { kind: "site-copy" } as never) as {
		items?: { id: string; slug: string; locale: string }[];
	};
	const edit = (slug: string, mutate: (copy: never) => void) => {
		const item = (listed.items ?? []).find(
			(entry) => entry.slug === slug && entry.locale === "vi",
		);
		assert.ok(item, `${slug} vi item listed`);
		const data = structuredClone(GROUPS[slug as (typeof SLUGS)[number]].data.vi) as {
			version: number;
			copy: never;
		};
		mutate(data.copy);
		svc.updateItem(org, item.id, { data } as never, { actorId: "owner-1" });
	};
	edit("content", (copy: { categories: { name: string }[] }) => {
		copy.categories[0].name = "Tên admin sửa {{moduleCount}} module";
	});
	edit("articles", (copy: { articles: { title: string }[] }) => {
		copy.articles[0].title = "Tiêu đề bài admin sửa";
	});
	edit("value", (copy: { valueCopy: { heroTitle: string } }) => {
		copy.valueCopy.heroTitle = "Hero giá trị admin sửa";
	});
	edit("pillars", (copy: { techCategories: { label: string }[] }) => {
		copy.techCategories[0].label = "Danh mục tech admin sửa";
	});
	// Re-seed must not overwrite the admin edits.
	svc.seedDefaults(org, { actorId: "mer-platform-bootstrap" });

	const applied = applySiteCopyOverrides(
		svc.publicContent("mercms") as never,
	);
	assert.ok(applied > 1_000, `many leaves applied (${applied})`);
	assert.equal(
		CATEGORIES[0].name.vi,
		`Tên admin sửa ${MODULE_COUNT} module`,
		"token resolved at apply time",
	);
	assert.equal(ARTICLES[0].title.vi, "Tiêu đề bài admin sửa");
	assert.equal(VALUE_COPY.heroTitle.vi, "Hero giá trị admin sửa");
	assert.equal(TECH_CATEGORIES[0].label.vi, "Danh mục tech admin sửa");
	// Untouched leaves and identifiers are exactly as shipped.
	assert.equal(CATEGORIES[0].name.en, before.category.name.en);
	assert.equal(CATEGORIES[0].slug, before.category.slug);
	assert.equal(CATEGORIES[0].icon, before.category.icon);
	assert.equal(ARTICLES[0].slug, before.article.slug);
	assert.equal(ARTICLES[0].date, before.article.date);
	assert.equal(VALUE_COPY.heroTitle.en, before.valueTitle.en);
	assert.equal(TECH_CATEGORIES[0].slug, before.tech.slug);
});

test("fallback: missing/invalid content leaves built-in copy untouched", () => {
	assert.equal(applySiteCopyOverrides(null), 0);
	assert.equal(applySiteCopyOverrides(undefined), 0);
	const snapshot = structuredClone({
		category: CATEGORIES[1],
		article: ARTICLES[1],
	});
	const invalid = {
		items: {
			"site-copy": [
				{
					slug: "content",
					locale: "vi",
					data: {
						copy: {
							categories: "not-an-array",
							examples: [{ name: 42, summary: "", evil: "x" }],
							unknownGroup: { name: "không được hiện" },
						},
					},
				},
				{
					slug: "articles",
					locale: "vi",
					data: { copy: { articles: [{ title: "sai độ dài mảng" }] } },
				},
				{ slug: "value", locale: "vi", data: { copy: null } },
				{ slug: "pillars", locale: "xx", data: { copy: {} } },
			],
		},
	};
	assert.equal(applySiteCopyOverrides(invalid as never), 0);
	assert.deepEqual(CATEGORIES[1], snapshot.category);
	assert.deepEqual(ARTICLES[1], snapshot.article);
});
