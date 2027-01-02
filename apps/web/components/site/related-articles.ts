/**
 * Intentional internal linking for MER articles (luong L).
 *
 * One shared pool — pain/base articles, module articles and guides —
 * is scored pair-by-pair with explicit, inspectable weights (same
 * category, adjacent category on the pain -> solution -> module ->
 * price/demo journey, shared tags, shared modules, shared industries,
 * editorial "related" declarations and pins). Nothing is random:
 * ties break on slug, and a coverage penalty spreads incoming links
 * so no article is left with a single incoming link (the Ahrefs
 * finding this fixes: 41/67 module articles had exactly one).
 *
 * MER Platform setting seam (module I, not edited here): every knob
 * an admin would need — slot positions/counts, end-grid counts,
 * weights, pinned articles, adjacent-category map and journey links
 * — lives in RELATED_ARTICLES_CONFIG below as plain data. A future
 * platform setting only has to override this object; the scoring and
 * rendering code stays unchanged.
 */
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
	CATEGORIES,
	type Localized,
} from "./content";
import { GUIDE_CATEGORIES, GUIDES } from "./guides";
import { articleImage, guideImage, lookupImage, productImage } from "./images";
import { MODULE_ARTICLES } from "./module-articles";
import { PROJECTS } from "./projects";
import { tagsFor } from "./tags";
import { MODULE_COUNT } from "./platform-stats";

export type RelatedKind = "article" | "module" | "guide";

export interface RelatedItem {
	/** Stable id: `${kind}:${slug}` — also the pin/config key. */
	id: string;
	kind: RelatedKind;
	slug: string;
	href: string;
	title: Localized;
	excerpt: Localized;
	/** Category/group label shown on the card (anchor context). */
	categoryLabel: Localized;
	categorySlug: string;
	/** Category page this item belongs to (pillar up-link), if any. */
	categoryHref: string | null;
	minutes: number;
	image: string;
	imageAlt: Localized;
	tags: string[];
	moduleSlugs: string[];
	industrySlugs: string[];
	/** Editorially declared relations (module/guide `related` data). */
	explicitIds: string[];
}

export interface RelatedPlan {
	/** Inline "read next" blocks interleaved in the body, in order. */
	inline: RelatedItem[][];
	/** End-of-article grid: same category/group first. */
	endSame: RelatedItem[];
	/** End-of-article grid: adjacent category / next journey step. */
	endNext: RelatedItem[];
}

export const RELATED_ARTICLES_CONFIG = {
	/** Inline blocks per kind: [after opening, mid-body, before checklist/FAQ]. */
	inlineCounts: {
		article: [2, 2, 2],
		module: [2, 2, 2],
		guide: [2, 2],
	} as Record<RelatedKind, number[]>,
	endSameCount: 3,
	endNextCount: 3,
	weights: {
		sameCategory: 50,
		adjacentCategory: 24,
		sharedTagEach: 12,
		sharedTagCap: 36,
		sharedModuleEach: 16,
		sharedModuleCap: 32,
		sharedIndustryEach: 10,
		sharedIndustryCap: 20,
		explicitRelated: 40,
		/** Reciprocal editorial relation (target also declares source). */
		explicitReciprocal: 15,
		/** Per incoming link already assigned elsewhere in the plan. */
		coveragePenaltyEach: 9,
		coveragePenaltyCap: 180,
		/** Minimum base score: at least one real shared signal. */
		minScore: 12,
	},
	/**
	 * Editorial pins: source id -> target ids forced into the first
	 * inline slot (in order). Admin-setting ready; keep this short —
	 * pins bypass scoring, everything else must earn its place.
	 */
	pinned: {
		"article:crm-la-gi-khi-nao-doanh-nghiep-can-crm": [
			"module:customer-crm",
		],
		"guide:dang-nhap-admin-va-doi-ngon-ngu": ["guide:tim-kiem-khong-dau"],
	} as Record<string, string[]>,
	/**
	 * Adjacent categories = the reader's next logical step
	 * (pain -> root cause/control -> cost/team -> solution), keyed by
	 * category slug across article + guide taxonomies.
	 */
	adjacentCategories: {
		"giai-quyet-noi-lo-khach-hang": [
			"crm-erp-doanh-nghiep",
			"quan-tri-noi-bo-doanh-nghiep",
		],
		"crm-erp-doanh-nghiep": [
			"kiem-soat-van-hanh",
			"xu-huong-2026-2027",
			"nen-tang",
		],
		"quan-tri-noi-bo-doanh-nghiep": [
			"hieu-suat-nhan-vien",
			"bao-mat-du-lieu-doanh-nghiep",
		],
		"kiem-soat-van-hanh": [
			"hieu-suat-nhan-vien",
			"tiet-kiem-chi-phi-hieu-qua",
		],
		"hieu-suat-nhan-vien": [
			"quan-tri-noi-bo-doanh-nghiep",
			"tiet-kiem-chi-phi-hieu-qua",
		],
		"tiet-kiem-chi-phi-hieu-qua": [
			"chon-team-dev-tranh-bay-gia-re",
			"crm-erp-doanh-nghiep",
			"van-hanh",
		],
		"chon-team-dev-tranh-bay-gia-re": [
			"tiet-kiem-chi-phi-hieu-qua",
			"bao-mat-du-lieu-doanh-nghiep",
			"thiet-ke-figma",
		],
		"bao-mat-du-lieu-doanh-nghiep": [
			"quan-tri-noi-bo-doanh-nghiep",
			"chon-team-dev-tranh-bay-gia-re",
			"ky-thuat-backend",
		],
		"xu-huong-2026-2027": [
			"crm-erp-doanh-nghiep",
			"giai-quyet-noi-lo-khach-hang",
		],
		"nen-tang": ["ky-thuat-backend", "thiet-ke-figma"],
		"ky-thuat-backend": ["nen-tang", "van-hanh"],
		"thiet-ke-figma": ["nen-tang", "nganh-nghe"],
		"van-hanh": ["ky-thuat-backend", "nganh-nghe"],
		"cap-nhat-mer": ["nen-tang", "van-hanh"],
		"nganh-nghe": ["van-hanh", "nen-tang"],
		"bat-dau": ["ban-hang-pos", "tai-khoan-phan-quyen"],
		"ban-hang-pos": ["thanh-toan", "khach-hang-crm"],
		"kho-san-pham": ["ban-hang-pos", "bao-cao"],
		"khach-hang-crm": ["ban-hang-pos", "bao-cao"],
		"thanh-toan": ["bao-cao", "ban-hang-pos"],
		"bao-cao": ["kho-san-pham", "khach-hang-crm"],
		"website-noi-dung": ["bat-dau", "bao-cao"],
		"tai-khoan-phan-quyen": ["bat-dau", "website-noi-dung"],
	} as Record<string, string[]>,
	/** Journey end-links: solution -> proof -> price -> demo. */
	journey: [
		{
			href: "/demo-admin",
			label: {
				vi: "Xem demo admin MER thật trước khi quyết định",
				en: "See the real MER admin demo before deciding",
			},
			desc: {
				vi: "Dashboard, danh sách và báo cáo của hệ thống đang chạy thật.",
				en: "Dashboard, lists and reports from the live system.",
			},
		},
		{
			href: "/bang-gia",
			label: {
				vi: "Bảng giá MER Platform theo gói và module",
				en: "MER Platform pricing by package and module",
			},
			desc: {
				vi: "CORE, pack ngành và module chọn thêm — trả đúng phần dùng tới.",
				en: "CORE, industry packs and optional modules — pay for what you use.",
			},
		},
		{
			href: "/uoc-tinh-chi-phi",
			label: {
				vi: "Ước tính chi phí website và hệ thống của bạn",
				en: "Estimate the cost of your website and system",
			},
			desc: {
				vi: "Chọn loại website, ngành và module để có khoảng chi phí tham khảo.",
				en: "Pick website type, industry and modules for a reference range.",
			},
		},
	] as { href: string; label: Localized; desc: Localized }[],
};

/** Base articles/guides carry no moduleSlugs in source data; these
 *  editorial links (real module slugs) connect them to the module
 *  cluster so scoring never has to guess. Setting-ready data. */
const ARTICLE_MODULE_LINKS: Record<string, string[]> = {
	"backend-chac-website-nhanh-nghia-la-gi": [
		"platform-core",
		"headless-api",
		"performance",
	],
	"vi-sao-mer-khong-dung-wordpress": [
		"website-packs",
		"site-builder",
		"content-cms",
	],
	"core-pack-nganh-dung-website-khong-xay-lai-admin": [
		"platform-core",
		"industry-packs",
		"platform-admin",
	],
	"tu-figma-den-ngay-ra-mat": [
		"site-builder",
		"customization-engine",
		"website-packs",
	],
	"them-go-module-khong-fork-loi": [
		"extension-sdk",
		"platform-core",
		"industry-packs",
	],
	"song-ngu-viet-anh-va-tim-kiem-khong-dau": [
		"platform-core",
		"content-cms",
		"product-seo",
	],
	"thanh-toan-vi-dien-tu-qr-ngan-hang-doi-soat": [
		"wallet-payments",
		"bank-qr-payments",
		"payment-gateways",
	],
	"bao-tri-dai-han-va-cap-nhat-mer-platform": [
		"release-progress",
		"site-operations",
		"support-warranty",
	],
	"quan-ly-nha-thuoc-lo-han-dung": [
		"catalog-inventory",
		"advanced-warehouse",
		"pos-sales",
	],
	"ban-vat-lieu-xay-dung-cong-no-nha-thau": [
		"b2b-sales",
		"finance-receivables",
		"catalog-inventory",
	],
	"gara-hen-lich-bao-duong-phu-tung": [
		"services-booking",
		"assets-maintenance",
		"customer-crm",
	],
	"me-va-be-giu-khach-theo-do-tuoi": [
		"customer-crm",
		"marketing-automation",
		"omnichannel",
	],
	"salon-dat-lich-goi-lieu-trinh": [
		"services-booking",
		"customer-crm",
		"notifications",
	],
	"dien-may-bao-hanh-seri-tra-gop": [
		"support-warranty",
		"trade-in",
		"pos-sales",
	],
};
const GUIDE_MODULE_LINKS: Record<string, string[]> = {
	"bat-dau": ["platform-core", "platform-admin", "user-accounts"],
	"ban-hang-pos": [
		"pos-sales",
		"omnichannel",
		"catalog-inventory",
		"delivery-cod",
		"customer-crm",
	],
	"kho-san-pham": [
		"catalog-inventory",
		"advanced-warehouse",
		"product-pim",
		"purchasing",
		"logistics-fulfilment",
	],
	"khach-hang-crm": [
		"customer-crm",
		"marketing-automation",
		"services-booking",
	],
	"thanh-toan": [
		"bank-qr-payments",
		"wallet-payments",
		"payment-gateways",
		"delivery-cod",
		"finance-receivables",
		"accounting",
	],
	"bao-cao": ["reporting-alerts", "bi-budgeting", "executive-workspace"],
	"website-noi-dung": ["content-cms", "platform-seo", "site-builder"],
	"tai-khoan-phan-quyen": [
		"user-accounts",
		"platform-admin",
		"audit-activity",
	],
};

const articleCategory = (slug: string) =>
	ARTICLE_CATEGORIES.find((category) => category.slug === slug);
const guideCategory = (slug: string) =>
	GUIDE_CATEGORIES.find((category) => category.slug === slug);

function buildPool(): RelatedItem[] {
	const articles: RelatedItem[] = ARTICLES.map((article) => ({
		id: `article:${article.slug}`,
		kind: "article",
		slug: article.slug,
		href: `/bai-viet/${article.slug}`,
		title: article.title,
		excerpt: article.excerpt,
		categoryLabel: articleCategory(article.categorySlug)?.name ?? {
			vi: "Bài viết",
			en: "Articles",
		},
		categorySlug: article.categorySlug,
		categoryHref: `/bai-viet/danh-muc/${article.categorySlug}`,
		minutes: article.readingMinutes,
		image: article.image ?? lookupImage(articleImage, article.slug).src,
		imageAlt: article.imageAlt ?? article.title,
		tags: tagsFor("article", article.slug),
		moduleSlugs: article.moduleSlugs?.length
			? article.moduleSlugs
			: (ARTICLE_MODULE_LINKS[article.slug] ?? []),
		industrySlugs: article.industrySlugs ?? [],
		explicitIds: [],
	}));
	const modules: RelatedItem[] = MODULE_ARTICLES.map((article) => {
		const words = article.sections
			.flatMap((section) => section.paragraphs.vi)
			.join(" ")
			.split(/\s+/).length;
		return {
			id: `module:${article.slug}`,
			kind: "module" as const,
			slug: article.slug,
			href: `/bai-viet/module/${article.slug}`,
			// Card anchor without the SEO title suffix.
			title: {
				vi: article.title.vi.replace(/ \| MER Platform$/, ""),
				en: article.title.en.replace(/ \| MER Platform$/, ""),
			},
			excerpt: article.description,
			categoryLabel: {
				vi: article.product.groupVi,
				en: article.product.groupEn,
			},
			// Group letter is the module "category" for same/adjacent logic.
			categorySlug: `module-group-${article.product.groupVi.match(/Nhóm\s+([A-H])/)?.[1]?.toLowerCase() ?? "g"}`,
			categoryHref: "/bai-viet/module",
			minutes: Math.max(3, Math.round(words / 200)),
			image: productImage(article.slug, article.product.groupVi).src,
			imageAlt: article.title,
			tags: tagsFor("product", article.slug),
			moduleSlugs: [article.slug],
			industrySlugs: article.industrySlugs,
			explicitIds: article.relatedSlugs.map((slug) => `module:${slug}`),
		};
	});
	const guides: RelatedItem[] = GUIDES.map((guide) => ({
		id: `guide:${guide.slug}`,
		kind: "guide" as const,
		slug: guide.slug,
		href: `/huong-dan/${guide.slug}`,
		title: guide.title,
		excerpt: guide.excerpt,
		categoryLabel: guideCategory(guide.categorySlug)?.name ?? {
			vi: "Hướng dẫn",
			en: "Guides",
		},
		categorySlug: guide.categorySlug,
		categoryHref: `/huong-dan/danh-muc/${guide.categorySlug}`,
		minutes: guide.minutes,
		image: lookupImage(guideImage, guide.categorySlug).src,
		imageAlt: guide.title,
		tags: tagsFor("guide", guide.slug, guide.categorySlug),
		moduleSlugs: GUIDE_MODULE_LINKS[guide.categorySlug] ?? [],
		industrySlugs: [],
		explicitIds: guide.related.map((slug) => `guide:${slug}`),
	}));
	return [...articles, ...modules, ...guides];
}

export const RELATED_POOL: RelatedItem[] = buildPool();
const byId = new Map(RELATED_POOL.map((item) => [item.id, item]));

const GROUP_ORDER = "abcdefgh";
function isAdjacent(source: RelatedItem, target: RelatedItem): boolean {
	if (
		RELATED_ARTICLES_CONFIG.adjacentCategories[
			source.categorySlug
		]?.includes(target.categorySlug)
	)
		return true;
	// Module groups A-H: neighbouring groups are the next journey step.
	if (source.kind === "module" && target.kind === "module") {
		const a = GROUP_ORDER.indexOf(source.categorySlug.at(-1) ?? "");
		const b = GROUP_ORDER.indexOf(target.categorySlug.at(-1) ?? "");
		return a >= 0 && b >= 0 && Math.abs(a - b) === 1;
	}
	return false;
}

const shared = (a: string[], b: string[]) =>
	a.filter((value) => b.includes(value)).length;

/** Base relevance score; exported for tests/audits, never random. */
export function relatedScore(source: RelatedItem, target: RelatedItem): number {
	const w = RELATED_ARTICLES_CONFIG.weights;
	let score = 0;
	if (source.categorySlug === target.categorySlug) score += w.sameCategory;
	else if (isAdjacent(source, target)) score += w.adjacentCategory;
	score += Math.min(
		shared(source.tags, target.tags) * w.sharedTagEach,
		w.sharedTagCap,
	);
	score += Math.min(
		shared(source.moduleSlugs, target.moduleSlugs) * w.sharedModuleEach,
		w.sharedModuleCap,
	);
	score += Math.min(
		shared(source.industrySlugs, target.industrySlugs) *
			w.sharedIndustryEach,
		w.sharedIndustryCap,
	);
	if (source.explicitIds.includes(target.id)) score += w.explicitRelated;
	if (target.explicitIds.includes(source.id)) score += w.explicitReciprocal;
	return score;
}

type Slot = "opening" | "solution" | "next" | "endSame" | "endNext";

/** Slot intent: opening = same topic, solution = cross-kind answer,
 *  next/endNext = adjacent category, endSame = same category grid. */
function slotBonus(
	slot: Slot,
	source: RelatedItem,
	target: RelatedItem,
): number {
	const sameCategory = source.categorySlug === target.categorySlug;
	const adjacent = isAdjacent(source, target);
	switch (slot) {
		case "opening":
			return (
				(sameCategory ? 30 : 0) + (source.kind === target.kind ? 10 : 0)
			);
		case "solution":
			return source.kind !== target.kind ? 18 : 0;
		case "next":
			return (adjacent ? 22 : 0) + (source.kind !== target.kind ? 6 : 0);
		case "endSame":
			return sameCategory ? 45 : source.kind === target.kind ? 8 : 0;
		case "endNext":
			return (adjacent ? 45 : 0) + (source.kind !== target.kind ? 8 : 0);
	}
}

function buildPlans(): Map<string, RelatedPlan> {
	const config = RELATED_ARTICLES_CONFIG;
	const incoming = new Map<string, number>();
	const plans = new Map<string, RelatedPlan>();
	// Deterministic source order so the coverage penalty is stable
	// across builds (same input data -> same internal-link graph).
	const sources = [...RELATED_POOL].sort((a, b) => a.id.localeCompare(b.id));
	for (const source of sources) {
		const used = new Set<string>([source.id]);
		const pick = (slot: Slot, count: number): RelatedItem[] => {
			const ranked = RELATED_POOL.filter((target) => !used.has(target.id))
				.map((target) => ({
					target,
					base: relatedScore(source, target),
					score:
						relatedScore(source, target) +
						slotBonus(slot, source, target) -
						Math.min(
							(incoming.get(target.id) ?? 0) *
								config.weights.coveragePenaltyEach,
							config.weights.coveragePenaltyCap,
						),
				}))
				.sort(
					(a, b) =>
						b.score - a.score ||
						a.target.id.localeCompare(b.target.id),
				);
			// Relevance floor: never link a zero-signal article while
			// a genuinely related one exists (no random filler).
			const relevant = ranked.filter(
				(entry) => entry.base >= config.weights.minScore,
			);
			const chosen = (relevant.length >= count ? relevant : ranked)
				.slice(0, count)
				.map((entry) => entry.target);
			for (const item of chosen) {
				used.add(item.id);
				incoming.set(item.id, (incoming.get(item.id) ?? 0) + 1);
			}
			return chosen;
		};
		const inline: RelatedItem[][] = [];
		const slotNames: Slot[] = ["opening", "solution", "next"];
		config.inlineCounts[source.kind].forEach((count, index) => {
			if (index === 0) {
				const pins = (config.pinned[source.id] ?? [])
					.map((id) => byId.get(id))
					.filter(
						(item): item is RelatedItem =>
							Boolean(item) && !used.has(item!.id),
					)
					.slice(0, count);
				for (const item of pins) {
					used.add(item.id);
					incoming.set(item.id, (incoming.get(item.id) ?? 0) + 1);
				}
				inline.push([...pins, ...pick("opening", count - pins.length)]);
			} else {
				inline.push(pick(slotNames[index] ?? "next", count));
			}
		});
		plans.set(source.id, {
			inline,
			endSame: pick("endSame", config.endSameCount),
			endNext: pick("endNext", config.endNextCount),
		});
	}
	return plans;
}

const PLANS = buildPlans();

export function relatedPlan(kind: RelatedKind, slug: string): RelatedPlan {
	return (
		PLANS.get(`${kind}:${slug}`) ?? { inline: [], endSame: [], endNext: [] }
	);
}

/** Pillar articles of a category: most-linked cluster members first,
 *  so category pages link down to their strongest pillar content. */
export function pillarArticles(categorySlug: string, count = 3): RelatedItem[] {
	const incoming = new Map<string, number>();
	for (const plan of PLANS.values())
		for (const item of [
			...plan.inline.flat(),
			...plan.endSame,
			...plan.endNext,
		])
			incoming.set(item.id, (incoming.get(item.id) ?? 0) + 1);
	return RELATED_POOL.filter(
		(item) => item.kind === "article" && item.categorySlug === categorySlug,
	)
		.sort(
			(a, b) =>
				(incoming.get(b.id) ?? 0) - (incoming.get(a.id) ?? 0) ||
				a.id.localeCompare(b.id),
		)
		.slice(0, count);
}

/** Adjacent article categories (pillar <-> pillar sideways links). */
export function adjacentArticleCategories(categorySlug: string) {
	return (RELATED_ARTICLES_CONFIG.adjacentCategories[categorySlug] ?? [])
		.map((slug) => articleCategory(slug))
		.filter(Boolean) as NonNullable<ReturnType<typeof articleCategory>>[];
}

export interface JourneyLink {
	href: string;
	label: Localized;
	desc: Localized;
}

/**
 * Two-way pillar/cluster journey for an article: up to its category,
 * sideways to its modules + module articles, industry solution and a
 * real project in that industry, then demo/price/estimate. Every
 * target is real existing data; missing pieces are simply omitted.
 */
export function articleJourneyLinks(articleSlug: string): JourneyLink[] {
	const article = ARTICLES.find((item) => item.slug === articleSlug);
	if (!article) return RELATED_ARTICLES_CONFIG.journey;
	const links: JourneyLink[] = [];
	const category = articleCategory(article.categorySlug);
	if (category)
		links.push({
			href: `/bai-viet/danh-muc/${category.slug}`,
			label: {
				vi: `Tất cả bài về ${category.name.vi.toLowerCase()}`,
				en: `All articles on ${category.name.en.toLowerCase()}`,
			},
			desc: category.description,
		});
	for (const moduleSlug of (article.moduleSlugs ?? []).slice(0, 2)) {
		const moduleArticle = byId.get(`module:${moduleSlug}`);
		if (moduleArticle)
			links.push({
				href: moduleArticle.href,
				label: moduleArticle.title,
				desc: moduleArticle.excerpt,
			});
	}
	const industry = CATEGORIES.find((item) =>
		(article.industrySlugs ?? []).includes(item.slug),
	);
	if (industry) {
		links.push({
			href: `/giai-phap/${industry.slug}`,
			label: {
				vi: `Giải pháp MER cho ${industry.name.vi.toLowerCase()}`,
				en: `MER solution for ${industry.name.en.toLowerCase()}`,
			},
			desc: industry.description,
		});
		const project = PROJECTS.find(
			(item) => item.industrySlug === industry.slug,
		);
		if (project)
			links.push({
				href: `/du-an/${project.slug}`,
				label: {
					vi: `Dự án thật: ${project.name.vi}`,
					en: `Real project: ${project.name.en}`,
				},
				desc: project.summary,
			});
	}
	return [...links, ...RELATED_ARTICLES_CONFIG.journey];
}

/** Journey for module/guide pages: product page + demo/price/estimate. */
export function moduleJourneyLinks(moduleSlug: string): JourneyLink[] {
	const item = byId.get(`module:${moduleSlug}`);
	const links: JourneyLink[] = [
		{
			href: `/san-pham/${moduleSlug}`,
			label: {
				vi: `Chi tiết module ${item?.title.vi.replace(/ là gì\?.*$/, "") ?? moduleSlug} và các module đi kèm`,
				en: `Module details and companion modules`,
			},
			desc: item?.excerpt ?? { vi: "", en: "" },
		},
		{
			href: "/bai-viet/module",
			label: {
				vi: `Tất cả ${MODULE_COUNT} bài viết module MER Platform`,
				en: `All ${MODULE_COUNT} MER Platform module articles`,
			},
			desc: {
				vi: "Mỗi module một bài: vấn đề, cách giải quyết, triển khai và FAQ.",
				en: "One article per module: problem, solution, rollout and FAQ.",
			},
		},
	];
	return [...links, ...RELATED_ARTICLES_CONFIG.journey];
}

/** Journey for guide pages: up to guide category, then demo/price. */
export function guideJourneyLinks(guideSlug: string): JourneyLink[] {
	const guide = GUIDES.find((item) => item.slug === guideSlug);
	const links: JourneyLink[] = [];
	const category = guide ? guideCategory(guide.categorySlug) : undefined;
	if (category)
		links.push({
			href: `/huong-dan/danh-muc/${category.slug}`,
			label: {
				vi: `Tất cả hướng dẫn ${category.name.vi.toLowerCase()}`,
				en: `All ${category.name.en.toLowerCase()} guides`,
			},
			desc: category.description,
		});
	links.push({
		href: "/huong-dan",
		label: {
			vi: "Tất cả hướng dẫn sử dụng MER Platform",
			en: "All MER Platform user guides",
		},
		desc: {
			vi: "Bắt đầu, bán hàng POS, kho, khách hàng, thanh toán và báo cáo.",
			en: "Getting started, POS sales, inventory, customers, payments and reports.",
		},
	});
	return [...links, ...RELATED_ARTICLES_CONFIG.journey];
}
