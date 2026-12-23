"use client";

/**
 * Additional public pages: user guides (index, category, detail),
 * policies & warranty (index, detail), topic tags (index, detail)
 * and saved items. All lists support list/grid view, instant
 * diacritic-free search with suggestions, tag filtering and
 * load-more; detail pages carry TOC, reading progress, share/print,
 * favourites and recently-viewed recording.
 */
import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { matchesSearch, useLanguage } from "./language";
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
	CATEGORIES,
	EXAMPLES,
} from "./content";
import { GUIDE_CATEGORIES, GUIDES, type Guide } from "./guides";
import { POLICIES } from "./policies";
import { FIVERR_PORTFOLIO_URL, PROJECTS } from "./projects";
import { MODULE_ARTICLES } from "./module-articles";
import { faqJsonLd, personJsonLd } from "./jsonld";
import { LeaderChips, LeaderMessage } from "./ui";
import { projectImage, imageFit } from "./images";
import {
	JsonLd,
	articleJsonLd,
	collectionJsonLd,
	creativeWorkJsonLd,
	howToJsonLd,
	webPageJsonLd,
} from "./jsonld";
import { SITE_CONTENT_DATE } from "./seo";
import { PRODUCTS } from "./products";
import { JourneyStrip, RelatedEnd, RelatedInline } from "./RelatedArticles";
import {
	guideJourneyLinks,
	moduleJourneyLinks,
	relatedPlan,
} from "./related-articles";
import { TAGS, tagBySlug, tagsFor } from "./tags";
import { guideImage, lookupImage, policyImage } from "./images";
import {
	ActiveFilters,
	FavoriteButton,
	Highlight,
	LoadMoreBar,
	ReadingProgress,
	RecentlyViewed,
	SearchBox,
	ShareButtons,
	Toc,
	ViewToggle,
	useFavorites,
	useLoadMore,
	useRecordRecent,
	useViewMode,
	type Suggestion,
} from "./explorer";
import { TagChips, TagFilterRow } from "./tag-chips";
import { CompareTray } from "./compare-tray";
import {
	ArticleCard,
	CategoryCard,
	ContactChannels,
	CtaBand,
	ExampleCard,
	PageHero,
	ProjectCard,
	ProductRow,
	SectionHead,
} from "./ui";
import { NotFoundView } from "./not-found-view";

const guideCategoryName = (slug: string, language: "vi" | "en") =>
	GUIDE_CATEGORIES.find((category) => category.slug === slug)?.name[
		language
	] ?? "";

function GuideCard({ guide, query = "" }: { guide: Guide; query?: string }) {
	const { t, pick, language } = useLanguage();
	const image = lookupImage(guideImage, guide.categorySlug);
	return (
		<article className={site.card}>
			<div className={site.cardVisual}>
				<Link href={`/huong-dan/${guide.slug}`} className={site.cardVisualLink} aria-label={pick(guide.title)}>
					<Image
						src={image.src}
						data-fit={imageFit(image.src)}
						alt={t(image.altKey)}
						width={640}
						height={360}
						sizes="(max-width: 640px) 92vw, 380px"
					/>
				</Link>
				<span className={site.cardFav}>
					<FavoriteButton
						item={{
							kind: "guide",
							slug: guide.slug,
							href: `/huong-dan/${guide.slug}`,
							titleVi: guide.title.vi,
							titleEn: guide.title.en,
						}}
					/>
				</span>
			</div>
			<div className={site.cardBody}>
				<p className={site.metaLine}>
					<strong>
						{guideCategoryName(guide.categorySlug, language)}
					</strong>
					<span>
						{t("mer.landing.readingTime", {
							v0: guide.minutes,
						})}
					</span>
				</p>
				<h3>
					<Link href={`/huong-dan/${guide.slug}`}>
						<Highlight text={pick(guide.title)} query={query} />
					</Link>
				</h3>
				<p>
					<Highlight text={pick(guide.excerpt)} query={query} />
				</p>
				<TagChips
					kind="guide"
					slug={guide.slug}
					categorySlug={guide.categorySlug}
				/>
				<div className={site.cardFoot}>
					<Link href={`/huong-dan/${guide.slug}`}>
						{t("mer.landing.readMore")} →
					</Link>
				</div>
			</div>
		</article>
	);
}

export function GuidesView({ categorySlug }: { categorySlug?: string }) {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [tag, setTag] = useState("");
	const [sort, setSort] = useState<"name" | "minutes">("name");
	const [view, setView] = useViewMode("huong-dan", "grid");
	const category = GUIDE_CATEGORIES.find(
		(item) => item.slug === categorySlug,
	);
	const results = useMemo(() => {
		const filtered = GUIDES.filter((guide) => {
			if (categorySlug && guide.categorySlug !== categorySlug)
				return false;
			if (
				tag &&
				!tagsFor("guide", guide.slug, guide.categorySlug).includes(
					tag,
				)
			)
				return false;
			return matchesSearch(
				`${guide.title.vi} ${guide.title.en} ${guide.excerpt.vi} ${guide.excerpt.en}`,
				query,
			);
		});
		return [...filtered].sort((a, b) =>
			sort === "minutes"
				? a.minutes - b.minutes
				: pick(a.title).localeCompare(pick(b.title), language),
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [query, tag, sort, categorySlug, language]);
	const { visible, hasMore, loadMore, shown, total } =
		useLoadMore(results);
	const suggestions: Suggestion[] = results.map((guide) => ({
		href: `/huong-dan/${guide.slug}`,
		title: pick(guide.title),
		typeLabel: t("mer.landing.typeGuide"),
	}));
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: category ? category.name.vi : t("mer.landing.guidesTitle"),
					path: category ? `/huong-dan/danh-muc/${category.slug}` : "/huong-dan",
					items: results.map((item) => ({ name: item.title.vi, path: `/huong-dan/${item.slug}` })),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.guidesKicker")}
				title={category ? pick(category.name) : t("mer.landing.guidesTitle")}
				lead={
					category
						? pick(category.description)
						: t("mer.landing.guidesLead")
				}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					...(category
						? [
								{
									href: "/huong-dan",
									label: t("mer.landing.navGuides"),
								},
								{ label: pick(category.name) },
							]
						: [{ label: t("mer.landing.navGuides") }]),
				]}
				visualSlug="huong-dan"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.guideCategories")}
						title={t("mer.landing.guideCategories")}
					/>
					<ul className={site.chipRow}>
						<li>
							<Link
								href="/huong-dan"
								className={`${site.chip} ${!categorySlug ? site.chipActive : ""}`}
							>
								{t("mer.landing.filterAll")}
							</Link>
						</li>
						{GUIDE_CATEGORIES.map((item) => (
							<li key={item.slug}>
								<Link
									href={`/huong-dan/danh-muc/${item.slug}`}
									className={`${site.chip} ${categorySlug === item.slug ? site.chipActive : ""}`}
								>
									{pick(item.name)} (
									{
										GUIDES.filter(
											(guide) =>
												guide.categorySlug ===
												item.slug,
										).length
									}
									)
								</Link>
							</li>
						))}
					</ul>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchGuides")}
							suggestions={suggestions}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.sortLabel")}
							<select
								value={sort}
								onChange={(event) =>
									setSort(
										event.target.value as
											| "name"
											| "minutes",
									)
								}
								aria-label={t("mer.landing.sortLabel")}
								className={site.sortSelect}
							>
								<option value="name">
									{t("mer.landing.sortName")}
								</option>
								<option value="minutes">
									{t("mer.landing.readingTime", {
										v0: "",
									}).trim()}
								</option>
							</select>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>
					<TagFilterRow activeTag={tag} onPick={setTag} />
					<ActiveFilters
						filters={[
							...(query
								? [
										{
											label: query,
											onClear: () => setQuery(""),
										},
									]
								: []),
							...(tag
								? [
										{
											label: `#${pick(tagBySlug(tag)!.name)}`,
											onClear: () => setTag(""),
										},
									]
								: []),
						]}
						onClearAll={() => {
							setQuery("");
							setTag("");
						}}
					/>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.guidesCount", {
								v0: results.length,
							})}
						</h2>
					</div>
					{results.length === 0 ? (
						<div className={site.emptyState}>
							<p>{t("mer.landing.noResults")}</p>
						</div>
					) : (
						<div
							className={
								view === "grid"
									? site.cardGrid
									: site.listView
							}
						>
							{visible.map((guide) => (
								<GuideCard
									key={guide.slug}
									guide={guide}
									query={query}
								/>
							))}
						</div>
					)}
					<LoadMoreBar
						shown={shown}
						total={total}
						hasMore={hasMore}
						onLoadMore={loadMore}
					/>
				</div>
			</section>
			<CtaBand />
		</>
	);
}

export function GuideDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const guide = GUIDES.find((item) => item.slug === slug);
	useRecordRecent({
		kind: "guide",
		slug,
		href: `/huong-dan/${slug}`,
		titleVi: guide?.title.vi ?? slug,
		titleEn: guide?.title.en ?? slug,
	});
	if (!guide) return <NotFoundView />;
	// Scored related plan (luong L): same/adjacent guide category
	// plus cross-links to module/article answers, no repeats.
	const plan = relatedPlan("guide", guide.slug);
	const tocItems = [
		{ id: "muc-tieu", label: t("mer.landing.guideGoal") },
		{ id: "cac-buoc", label: t("mer.landing.guideSteps") },
		{ id: "luu-y", label: t("mer.landing.guideNotes") },
	];
	return (
		<>
			<JsonLd
				data={articleJsonLd({
					headline: guide.title.vi,
					description: guide.excerpt.vi,
					path: `/huong-dan/${guide.slug}`,
					section: guideCategoryName(guide.categorySlug, "vi"),
				})}
			/>
			<JsonLd
				data={howToJsonLd({
					name: guide.title.vi,
					description: guide.excerpt.vi,
					path: `/huong-dan/${guide.slug}`,
					steps: guide.steps.vi,
					minutes: guide.minutes,
				})}
			/>
			<ReadingProgress />
			<PageHero
				kicker={guideCategoryName(guide.categorySlug, language)}
				title={pick(guide.title)}
				lead={pick(guide.excerpt)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{
						href: "/huong-dan",
						label: t("mer.landing.navGuides"),
					},
					{
						href: `/huong-dan/danh-muc/${guide.categorySlug}`,
						label: guideCategoryName(
							guide.categorySlug,
							language,
						),
					},
					{ label: pick(guide.title) },
				]}
				visualSlug={guide.categorySlug}
			/>
			<section className={styles.section}>
				<div className={`${styles.container} ${site.articleLayout}`}>
					<Toc items={tocItems} />
					<div className={site.prose}>
						<p className={site.metaLine}>
							<span>
								{t("mer.landing.publishedOn")}{" "}
								<time dateTime={SITE_CONTENT_DATE}>
									{new Intl.DateTimeFormat(
										language === "vi" ? "vi-VN" : "en-GB",
									).format(new Date(`${SITE_CONTENT_DATE}T00:00:00`))}
								</time>
							</span>
							<span>
								{t("mer.landing.readingTime", {
									v0: guide.minutes,
								})}
							</span>
						</p>
						<TagChips
							kind="guide"
							slug={guide.slug}
							categorySlug={guide.categorySlug}
						/>
						<h2 id="muc-tieu">{t("mer.landing.guideGoal")}</h2>
						<p>{pick(guide.goal)}</p>
						<RelatedInline items={plan.inline[0] ?? []} />
						<h2 id="cac-buoc">{t("mer.landing.guideSteps")}</h2>
						<ol className={site.guideSteps}>
							{guide.steps[language].map((step, index) => (
								<li key={step}>
									<span className={site.stepNum}>
										{index + 1}
									</span>
									<span>{step}</span>
								</li>
							))}
						</ol>
						<RelatedInline items={plan.inline[1] ?? []} />
						<h2 id="luu-y">{t("mer.landing.guideNotes")}</h2>
						<ul>
							{guide.notes[language].map((note) => (
								<li key={note}>{note}</li>
							))}
						</ul>
						<JourneyStrip links={guideJourneyLinks(guide.slug)} />
						<ShareButtons title={pick(guide.title)} />
					</div>
				</div>
			</section>
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<RelatedEnd endSame={plan.endSame} endNext={plan.endNext} />
				</div>
			</section>
			<RecentlyViewed excludeSlug={slug} />
			<CtaBand />
		</>
	);
}

/* ---------------- Policies ---------------- */

export function PoliciesView() {
	const { t, pick } = useLanguage();
	const [view, setView] = useViewMode("chinh-sach", "grid");
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.policiesTitle"),
					path: "/chinh-sach",
					items: POLICIES.map((item) => ({ name: item.name.vi, path: `/chinh-sach/${item.slug}` })),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.policiesKicker")}
				title={t("mer.landing.policiesTitle")}
				lead={t("mer.landing.policiesLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navPolicies") },
				]}
				visualSlug="chinh-sach"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<span />
						<ViewToggle view={view} onChange={setView} />
					</div>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.itemsCount", { v0: POLICIES.length })}
						</h2>
					</div>
					<div
						className={
							view === "grid" ? site.cardGrid : site.listView
						}
					>
						{POLICIES.map((policy) => {
							const image = lookupImage(
								policyImage,
								policy.slug,
							);
							return (
								<article key={policy.slug} className={site.card}>
									<div className={site.cardVisual}>
										<Link href={`/chinh-sach/${policy.slug}`} className={site.cardVisualLink} aria-label={pick(policy.name)}>
											<Image
											src={image.src}
											data-fit={imageFit(image.src)}
											alt={t(image.altKey)}
											width={640}
											height={360}
												sizes="(max-width: 640px) 92vw, 380px"
											/>
										</Link>
									</div>
									<div className={site.cardBody}>
										<h3>
											<Link
												href={`/chinh-sach/${policy.slug}`}
											>
												{pick(policy.name)}
											</Link>
										</h3>
										<p>{pick(policy.summary)}</p>
										<TagChips
											kind="policy"
											slug={policy.slug}
										/>
										<div className={site.cardFoot}>
											<span className={site.count}>
												{t(
													"mer.landing.policyUpdated",
													{ v0: policy.updated },
												)}
											</span>
											<Link
												href={`/chinh-sach/${policy.slug}`}
											>
												{t("mer.landing.readMore")} →
											</Link>
										</div>
									</div>
								</article>
							);
						})}
					</div>
				</div>
			</section>
			<CtaBand />
		</>
	);
}

export function PolicyDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const policy = POLICIES.find((item) => item.slug === slug);
	if (!policy) return <NotFoundView />;
	const tocItems = policy.sections.map((section, index) => ({
		id: `muc-${index + 1}`,
		label: pick(section.heading),
	}));
	const related = POLICIES.filter((item) => item.slug !== slug).slice(
		0,
		3,
	);
	return (
		<>
			<JsonLd
				data={webPageJsonLd({
					name: policy.name.vi,
					description: policy.summary.vi,
					path: `/chinh-sach/${policy.slug}`,
				})}
			/>
			<ReadingProgress />
			<PageHero
				kicker={t("mer.landing.policiesKicker")}
				title={pick(policy.name)}
				lead={pick(policy.summary)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{
						href: "/chinh-sach",
						label: t("mer.landing.navPolicies"),
					},
					{ label: pick(policy.name) },
				]}
				visualSlug={policy.slug}
			/>
			<section className={styles.section}>
				<div className={`${styles.container} ${site.articleLayout}`}>
					<Toc items={tocItems} />
					<div className={`${site.prose} ${site.policyBody}`}>
						<p className={site.metaLine}>
							<span>
								{t("mer.landing.policyUpdated", { v0: "" })}
								<time dateTime={policy.updated}>{policy.updated}</time>
							</span>
						</p>
						<TagChips kind="policy" slug={policy.slug} />
						{policy.sections.map((section, index) => (
							<React.Fragment key={section.heading.vi}>
								<h2 id={`muc-${index + 1}`}>
									{pick(section.heading)}
								</h2>
								{section.paragraphs[language].map(
									(paragraph) => (
										<p key={paragraph}>{paragraph}</p>
									),
								)}
								{section.bullets ? (
									<ul>
										{section.bullets[language].map(
											(bullet) => (
												<li key={bullet}>{bullet}</li>
											),
										)}
									</ul>
								) : null}
							</React.Fragment>
						))}
						<ShareButtons title={pick(policy.name)} />
					</div>
				</div>
			</section>
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.navPolicies")}
						title={t("mer.landing.policyRelated")}
					/>
					<ul className={site.recentRow}>
						{related.map((item) => (
							<li key={item.slug}>
								<Link href={`/chinh-sach/${item.slug}`}>
									{pick(item.name)}
								</Link>
							</li>
						))}
					</ul>
				</div>
			</section>
			<CtaBand />
		</>
	);
}

/* ---------------- Tags ---------------- */

function tagCounts() {
	const counts = new Map<string, number>();
	const bump = (slugs: string[]) => {
		for (const slug of slugs)
			counts.set(slug, (counts.get(slug) ?? 0) + 1);
	};
	for (const product of PRODUCTS) bump(tagsFor("product", product.slug));
	for (const category of CATEGORIES)
		bump(tagsFor("category", category.slug));
	for (const example of EXAMPLES)
		bump(tagsFor("example", example.slug, example.categorySlug));
	for (const article of ARTICLES) bump(tagsFor("article", article.slug));
	for (const guide of GUIDES)
		bump(tagsFor("guide", guide.slug, guide.categorySlug));
	for (const policy of POLICIES) bump(tagsFor("policy", policy.slug));
	for (const project of PROJECTS) bump(tagsFor("project", project.slug));
	return counts;
}

export function TagsView() {
	const { t, pick } = useLanguage();
	const [query, setQuery] = useState("");
	const counts = useMemo(tagCounts, []);
	const results = TAGS.filter((def) =>
		matchesSearch(
			`${def.name.vi} ${def.name.en} ${def.description.vi} ${def.description.en}`,
			query,
		),
	);
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.tagsTitle"),
					path: "/tags",
					items: TAGS.map((item) => ({ name: item.name.vi, path: `/tags/${item.slug}` })),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.tagsKicker")}
				title={t("mer.landing.tagsTitle")}
				lead={t("mer.landing.tagsLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navTags") },
				]}
				visualSlug="tags"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t(
								"mer.landing.searchPalettePlaceholder",
							)}
							suggestions={results.map((def) => ({
								href: `/tags/${def.slug}`,
								title: pick(def.name),
								typeLabel: t("mer.landing.navTags"),
							}))}
						/>
					</div>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.itemsCount", { v0: results.length })}
						</h2>
					</div>
					<div className={site.cardGrid}>
						{results.map((def) => (
							<article key={def.slug} className={site.card}>
								<div className={site.cardBody}>
									<h3>
										<Link href={`/tags/${def.slug}`}>
											#{pick(def.name)}
										</Link>
									</h3>
									<p>{pick(def.description)}</p>
									<div className={site.cardFoot}>
										<span className={site.count}>
											{t("mer.landing.tagContents", {
												v0: counts.get(def.slug) ?? 0,
											})}
										</span>
										<Link href={`/tags/${def.slug}`}>
											{t("mer.landing.viewDetail")} →
										</Link>
									</div>
								</div>
							</article>
						))}
					</div>
				</div>
			</section>
			<CtaBand />
		</>
	);
}

export function TagDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const def = tagBySlug(slug);
	const [view, setView] = useViewMode("tags", "grid");
	if (!def) return <NotFoundView />;
	const products = PRODUCTS.filter((product) =>
		tagsFor("product", product.slug).includes(slug),
	);
	const categories = CATEGORIES.filter((category) =>
		tagsFor("category", category.slug).includes(slug),
	);
	const examples = EXAMPLES.filter((example) =>
		tagsFor("example", example.slug, example.categorySlug).includes(
			slug,
		),
	);
	const articles = ARTICLES.filter((article) =>
		tagsFor("article", article.slug).includes(slug),
	);
	const guides = GUIDES.filter((guide) =>
		tagsFor("guide", guide.slug, guide.categorySlug).includes(slug),
	);
	const policies = POLICIES.filter((policy) =>
		tagsFor("policy", policy.slug).includes(slug),
	);
	const projects = PROJECTS.filter((project) =>
		tagsFor("project", project.slug).includes(slug),
	);
	const total =
		products.length +
		categories.length +
		examples.length +
		articles.length +
		guides.length +
		policies.length +
		projects.length;
	const gridClass = view === "grid" ? site.cardGrid : site.listView;
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: def.name.vi,
					description: def.description.vi,
					path: `/tags/${def.slug}`,
					items: [
						...products.map((item) => ({
							name: item.nameVi,
							path: `/san-pham/${item.slug}`,
						})),
						...categories.map((item) => ({
							name: item.name.vi,
							path: `/giai-phap/${item.slug}`,
						})),
						...examples.map((item) => ({
							name: item.name.vi,
							path: `/vi-du/${item.slug}`,
						})),
						...articles.map((item) => ({
							name: item.title.vi,
							path: `/bai-viet/${item.slug}`,
						})),
						...guides.map((item) => ({
							name: item.title.vi,
							path: `/huong-dan/${item.slug}`,
						})),
						...projects.map((item) => ({
							name: item.name.vi,
							path: `/du-an/${item.slug}`,
						})),
					],
				})}
			/>
			<PageHero
				kicker={t("mer.landing.tagsKicker")}
				title={`#${pick(def.name)}`}
				lead={pick(def.description)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ href: "/tags", label: t("mer.landing.navTags") },
					{ label: pick(def.name) },
				]}
				visualSlug="tags"
			>
				<p className={site.pageLead}>
					{t("mer.landing.tagContents", { v0: total })}
				</p>
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<TagFilterRow
							activeTag={slug}
							onPick={(next) => {
								if (next && next !== slug)
									window.location.href = `/tags/${next}`;
							}}
						/>
						<ViewToggle view={view} onChange={setView} />
					</div>
					{categories.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typeCategory")}
								title={t("mer.landing.navPacks")}
							/>
							<div className={gridClass}>
								{categories.map((category) => (
									<CategoryCard
										key={category.slug}
										category={category}
										productCount={
											PRODUCTS.filter((product) =>
												product.categories.includes(
													category.slug as never,
												),
											).length
										}
									/>
								))}
							</div>
						</>
					) : null}
					{products.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typeModule")}
								title={t("mer.landing.navProducts")}
							/>
							<div
								className={
									view === "grid"
										? site.cardGrid
										: site.productList
								}
							>
								{products.slice(0, 24).map((product) => (
									<ProductRow
										key={product.slug}
										product={product}
									/>
								))}
							</div>
							<CompareTray />
						</>
					) : null}
					{examples.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typeExample")}
								title={t("mer.landing.navExamples")}
							/>
							<div className={gridClass}>
								{examples.map((example) => (
									<ExampleCard
										key={example.slug}
										example={example}
									/>
								))}
							</div>
						</>
					) : null}
					{articles.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typeArticle")}
								title={t("mer.landing.navArticles")}
							/>
							<div className={gridClass}>
								{articles.map((article) => (
									<ArticleCard
										key={article.slug}
										article={article}
										categoryName={
											ARTICLE_CATEGORIES.find(
												(category) =>
													category.slug ===
													article.categorySlug,
											)?.name[language] ?? ""
										}
									/>
								))}
							</div>
						</>
					) : null}
					{guides.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typeGuide")}
								title={t("mer.landing.navGuides")}
							/>
							<div className={gridClass}>
								{guides.map((guide) => (
									<GuideCard
										key={guide.slug}
										guide={guide}
									/>
								))}
							</div>
						</>
					) : null}
					{projects.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typeProject")}
								title={t("mer.landing.navProjects")}
							/>
							<div className={gridClass}>
								{projects.map((project) => (
									<ProjectCard
										key={project.slug}
										project={project}
									/>
								))}
							</div>
						</>
					) : null}
					{policies.length > 0 ? (
						<>
							<SectionHead
								kicker={t("mer.landing.typePolicy")}
								title={t("mer.landing.navPolicies")}
							/>
							<ul className={site.recentRow}>
								{policies.map((policy) => (
									<li key={policy.slug}>
										<Link
											href={`/chinh-sach/${policy.slug}`}
										>
											{pick(policy.name)}
										</Link>
									</li>
								))}
							</ul>
						</>
					) : null}
				</div>
			</section>
			<CtaBand />
		</>
	);
}

/* ---------------- Saved items ---------------- */

export function SavedView() {
	const { t, language } = useLanguage();
	const items = useFavorites();
	return (
		<>
			<PageHero
				kicker={t("mer.landing.navSaved")}
				title={t("mer.landing.savedTitle")}
				lead={t("mer.landing.savedLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navSaved") },
				]}
				visualSlug="da-luu"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					{items.length === 0 ? (
						<div className={site.emptyState}>
							<p>{t("mer.landing.savedEmpty")}</p>
							<p>{t("mer.landing.savedEmptyHint")}</p>
							<Link href="/san-pham" className={styles.btnGold}>
								{t("mer.landing.navProducts")}
							</Link>
						</div>
					) : (
						<ul className={site.recentRow}>
							{items.map((item) => (
								<li key={`${item.kind}-${item.slug}`}>
									<Link href={item.href}>
										{language === "vi"
											? item.titleVi
											: item.titleEn}
									</Link>{" "}
									<FavoriteButton item={item} />
								</li>
							))}
						</ul>
					)}
				</div>
			</section>
			<RecentlyViewed />
			<CtaBand />
		</>
	);
}

/* ---------------- Projects ---------------- */

function startedValue(project: (typeof PROJECTS)[number]): number {
	const [month, year] = (project.started ?? `01/${project.year}`)
		.split("/")
		.map(Number);
	return (year !== undefined && Number.isFinite(year) ? year : 0) * 100 + (month !== undefined && Number.isFinite(month) ? month : 0);
}

export function ProjectsView() {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [tag, setTag] = useState("");
	const [type, setType] = useState("");
	const [kind, setKind] = useState("");
	const [sort, setSort] = useState<"year" | "name">("year");
	const [view, setView] = useViewMode("du-an", "grid");
	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const loai = params.get("loai") ?? params.get("kind") ?? "";
		if (["website", "app", "figma"].includes(loai)) setKind(loai);
		const tagParam = params.get("tag");
		if (tagParam) setTag(tagParam);
	}, []);
	const types = useMemo(
		() => [...new Set(PROJECTS.map((project) => pick(project.type)))],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[language],
	);
	const results = useMemo(() => {
		const filtered = PROJECTS.filter((project) => {
			if (type && pick(project.type) !== type) return false;
			if (kind && (project.kind ?? "website") !== kind) return false;
			if (tag && !tagsFor("project", project.slug).includes(tag))
				return false;
			return matchesSearch(
				`${project.name.vi} ${project.name.en} ${project.summary.vi} ${project.summary.en} ${project.type.vi} ${project.type.en} ${project.tech.join(" ")}`,
				query,
			);
		});
		return [...filtered].sort((a, b) =>
			sort === "name"
				? pick(a.name).localeCompare(pick(b.name), language)
				: startedValue(b) - startedValue(a),
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [query, tag, type, kind, sort, language]);
	const { visible, hasMore, loadMore, shown, total } =
		useLoadMore(results);
	const suggestions: Suggestion[] = results.map((project) => ({
		href: `/du-an/${project.slug}`,
		title: pick(project.name),
		typeLabel: t("mer.landing.typeProject"),
	}));
	const clearAll = () => {
		setQuery("");
		setTag("");
		setType("");
		setKind("");
	};
	return (
		<div className={site.darkPage}>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.projectsTitle"),
					path: "/du-an",
					items: PROJECTS.map((project) => ({
						name: project.name.vi,
						path: `/du-an/${project.slug}`,
					})),
				})}
			/>
			<PageHero
				compact
				kicker={t("mer.landing.projectsKicker")}
				title={t("mer.landing.projectsTitle")}
				lead={t("mer.landing.projectsLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navProjects") },
				]}
				visualSlug="du-an"
			>
				<p className={site.count}>
					{t("mer.landing.projectsStats", { v0: PROJECTS.length })}
				</p>
				<p>
					{t("mer.landing.fiverrNote")}{" "}
					<a
						href={FIVERR_PORTFOLIO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{t("mer.landing.fiverrPortfolio")} →
					</a>
				</p>
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchProjects")}
							suggestions={suggestions}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.filterAllKinds")}
							<select
								className={site.sortSelect}
								value={kind}
								onChange={(event) => setKind(event.target.value)}
							>
								<option value="">
									{t("mer.landing.filterAllKinds")}
								</option>
								<option value="website">
									{t("mer.landing.filterWebsite")}
								</option>
								<option value="app">
									{t("mer.landing.filterApp")}
								</option>
								<option value="figma">
									{t("mer.landing.filterFigma")}
								</option>
							</select>
						</label>
						<label className={site.searchLabel}>
							{t("mer.landing.filterProjectType")}
							<select
								className={site.sortSelect}
								value={type}
								onChange={(event) => setType(event.target.value)}
							>
								<option value="">
									{t("mer.landing.allProjectTypes")}
								</option>
								{types.map((item) => (
									<option key={item} value={item}>
										{item}
									</option>
								))}
							</select>
						</label>
						<label className={site.searchLabel}>
							{t("mer.landing.sortLabel")}
							<select
								className={site.sortSelect}
								value={sort}
								onChange={(event) =>
									setSort(event.target.value as "year" | "name")
								}
							>
								<option value="year">
									{t("mer.landing.sortYear")}
								</option>
								<option value="name">
									{t("mer.landing.sortName")}
								</option>
							</select>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>
					<TagFilterRow
						available={[...new Set(PROJECTS.flatMap((project) => tagsFor("project", project.slug)))]}
						activeTag={tag}
						onPick={(tagSlug) =>
							setTag(tagSlug === tag ? "" : tagSlug)
						}
					/>
					<ActiveFilters
						filters={[
							...(query
								? [{ label: query, onClear: () => setQuery("") }]
								: []),
							...(type
								? [{ label: type, onClear: () => setType("") }]
								: []),
							...(tag && tagBySlug(tag)
								? [
										{
											label: `#${pick(tagBySlug(tag)!.name)}`,
											onClear: () => setTag(""),
										},
									  ]
								: []),
						]}
						onClearAll={clearAll}
					/>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.projectsCount", {
								v0: results.length,
							})}
						</h2>
					</div>
					{results.length === 0 ? (
						<div className={site.emptyState}>
							<p>{t("mer.landing.noResults")}</p>
							<button type="button" onClick={clearAll}>
								{t("mer.landing.clearAllFilters")}
							</button>
						</div>
					) : (
						<div
							className={
								view === "grid" ? site.cardGrid : site.listView
							}
						>
							{visible.map((project) => (
								<ProjectCard key={project.slug} project={project} />
							))}
						</div>
					)}
					<LoadMoreBar
						shown={shown}
						total={total}
						hasMore={hasMore}
						onLoadMore={loadMore}
					/>
				</div>
			</section>
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.navProjects")}
						title={t("mer.landing.allProjects")}
					/>
					<ul className={site.chipRow}>
						{PROJECTS.map((project) => (
							<li key={project.slug}>
								<Link className={site.chip} href={`/du-an/${project.slug}`}>
									{pick(project.name)}
								</Link>
							</li>
						))}
					</ul>
				</div>
			</section>
			<CtaBand />
		</div>
	);
}

export function ProjectDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const project = PROJECTS.find((item) => item.slug === slug);
	useRecordRecent({
		kind: "project",
		slug,
		href: `/du-an/${slug}`,
		titleVi: project?.name.vi ?? slug,
		titleEn: project?.name.en ?? slug,
	});
	if (!project) return <NotFoundView />;
	const image = lookupImage(projectImage, project.slug);
	// Circular next-six: every project page links onward to six
	// peers, so no project is left with a single incoming link.
	const selfIndex = PROJECTS.findIndex((item) => item.slug === slug);
	const related = Array.from(
		{ length: Math.min(6, PROJECTS.length - 1) },
		(_, offset) => PROJECTS[(selfIndex + offset + 1) % PROJECTS.length]!,
	);
	return (
		<div className={site.darkPage}>
			<JsonLd
				data={creativeWorkJsonLd({
					name: project.name.vi,
					description: project.summary.vi,
					path: `/du-an/${project.slug}`,
					year: project.started ?? project.year,
					sameAs: project.link,
				})}
			/>
			<ReadingProgress />
			<PageHero
				compact
				kicker={`${pick(project.type)} · ${t("mer.landing.projectStarted", { v0: project.started ?? project.year })}`}
				title={pick(project.name)}
				lead={pick(project.summary)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ href: "/du-an", label: t("mer.landing.navProjects") },
					{ label: pick(project.name) },
				]}
				visualSlug={project.slug}
			>
				<div className={site.heroActions}>
					<Link
						href={`/lien-he?du-an=${project.slug}`}
						className={styles.btnGold}
					>
						{t("mer.landing.projectSimilar")}
					</Link>
					{project.storeIos ? (
						<a
							href={project.storeIos}
							target="_blank"
							rel="noopener noreferrer"
							className={styles.btnBrown}
						>
							{t("mer.landing.appStoreIos")} →
						</a>
					) : null}
					{project.storeAndroid ? (
						<a
							href={project.storeAndroid}
							target="_blank"
							rel="noopener noreferrer"
							className={styles.btnBrown}
						>
							{t("mer.landing.appStoreAndroid")} →
						</a>
					) : null}
					{project.link ? (
						<a
							href={project.link}
							target="_blank"
							rel="noopener noreferrer"
							className={styles.btnBrown}
						>
							{t("mer.landing.projectVisit")} →
						</a>
					) : project.linkUnavailable ? (
						<span className={styles.btnBrown} aria-disabled="true">
							{t("mer.landing.projectLinkUnavailable")}
						</span>
					) : null}
					<FavoriteButton
						item={{
							kind: "project",
							slug: project.slug,
							href: `/du-an/${project.slug}`,
							titleVi: project.name.vi,
							titleEn: project.name.en,
						}}
					/>
				</div>
				<TagChips kind="project" slug={project.slug} />
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.projectHeroImg}>
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
						<Image
							src={image.src}
							data-fit={imageFit(image.src)}
							alt={t(image.altKey)}
							width={1180}
							height={590}
							sizes="(max-width: 900px) 92vw, 1180px"
						/>
					</Link>
</div>
					<div className={site.articleLayout}>
						<div className={site.articleBody}>
							<h2 id="muc-1">{t("mer.landing.projectHighlights")}</h2>
							<ul className={site.highlightGrid}>
								{project.highlights[language].map((item) => (
									<li key={item}>{item}</li>
								))}
							</ul>
							<h2 id="muc-2">{t("mer.landing.projectScope")}</h2>
							<ul>
								{project.scope[language].map((item) => (
									<li key={item}>{item}</li>
								))}
							</ul>
							<h2 id="muc-3">{t("mer.landing.projectTech")}</h2>
							<ul className={site.techChips}>
								{project.tech.map((tech) => (
									<li key={tech}>{tech}</li>
								))}
							</ul>
							{project.body[language].map((paragraph, index) => (
								<p key={index}>{paragraph}</p>
							))}
							<ShareButtons title={pick(project.name)} />
						</div>
						<aside className={site.detailSidebar}>
							<Toc
							items={[
								{
									id: "muc-1",
									label: t("mer.landing.projectHighlights"),
								},
								{
									id: "muc-2",
									label: t("mer.landing.projectScope"),
								},
								{
									id: "muc-3",
									label: t("mer.landing.projectTech"),
								},
							]}
						/>
							<div className={site.projectInfoCard}>
								<h2>
									{t("mer.landing.projectFacts")}
								</h2>
								<p>
									<strong>{pick(project.type)}</strong>
									{project.kind === "figma"
										? ""
										: ` · ${t("mer.landing.projectStarted", { v0: project.started ?? project.year })}`}
								</p>
								<p>{project.tech.join(" · ")}</p>
								<Link
									href={`/lien-he?du-an=${project.slug}`}
									className={styles.btnGold}
								>
									{t("mer.landing.projectSimilar")}
								</Link>
								<Link href="/bang-gia" className={styles.btnBrown}>
									{t("mer.landing.seePricing")}
								</Link>
							</div>
						</aside>
					</div>
					<SectionHead
						kicker={t("mer.landing.projectsKicker")}
						title={t("mer.landing.viewAllProjects")}
					/>
					<div className={site.cardGrid}>
						{related.map((item) => (
							<ProjectCard key={item.slug} project={item} />
						))}
					</div>
					<RecentlyViewed excludeSlug={slug} />
				</div>
			</section>
			<CtaBand />
		</div>
	);
}

/* ---------------- Module articles (one per module) ---------------- */

export function ModuleArticlesView() {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [tag, setTag] = useState("");
	const [sort, setSort] = useState<"name" | "routes">("name");
	const [view, setView] = useViewMode("bai-viet-module", "grid");
	const results = useMemo(() => {
		const filtered = MODULE_ARTICLES.filter((article) => {
			if (tag && !tagsFor("product", article.slug).includes(tag))
				return false;
			return matchesSearch(
				`${article.title.vi} ${article.title.en} ${article.description.vi} ${article.description.en}`,
				query,
			);
		});
		return [...filtered].sort((a, b) =>
			sort === "routes"
				? b.product.routes - a.product.routes
				: pick(a.title).localeCompare(pick(b.title), language),
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [query, tag, sort, language]);
	const { visible, hasMore, loadMore, shown, total } =
		useLoadMore(results);
	const suggestions: Suggestion[] = results.map((article) => ({
		href: `/bai-viet/module/${article.slug}`,
		title: pick(article.title),
		typeLabel: t("mer.landing.typeArticle"),
	}));
	const clearAll = () => {
		setQuery("");
		setTag("");
	};
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.moduleArticlesTitle"),
					path: "/bai-viet/module",
					items: MODULE_ARTICLES.map((article) => ({
						name: article.title.vi,
						path: `/bai-viet/module/${article.slug}`,
					})),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.moduleArticlesKicker")}
				title={t("mer.landing.moduleArticlesTitle")}
				lead={t("mer.landing.moduleArticlesLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ href: "/bai-viet", label: t("mer.landing.navArticles") },
					{ label: t("mer.landing.moduleArticlesKicker") },
				]}
				visualSlug="bai-viet"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchModuleArticles")}
							suggestions={suggestions}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.sortLabel")}
							<select
								className={site.sortSelect}
								value={sort}
								onChange={(event) =>
									setSort(event.target.value as "name" | "routes")
								}
							>
								<option value="name">
									{t("mer.landing.sortName")}
								</option>
								<option value="routes">
									{t("mer.landing.sortRoutes")}
								</option>
							</select>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>
					<TagFilterRow
						activeTag={tag}
						onPick={(tagSlug) =>
							setTag(tagSlug === tag ? "" : tagSlug)
						}
					/>
					<ActiveFilters
						filters={[
							...(query
								? [{ label: query, onClear: () => setQuery("") }]
								: []),
							...(tag && tagBySlug(tag)
								? [
										{
											label: `#${pick(tagBySlug(tag)!.name)}`,
											onClear: () => setTag(""),
										},
									  ]
								: []),
						]}
						onClearAll={clearAll}
					/>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.articlesCount", {
								v0: results.length,
							})}
						</h2>
					</div>
					{results.length === 0 ? (
						<div className={site.emptyState}>
							<p>{t("mer.landing.noResults")}</p>
							<button type="button" onClick={clearAll}>
								{t("mer.landing.clearAllFilters")}
							</button>
						</div>
					) : (
						<div
							className={
								view === "grid" ? site.cardGrid : site.listView
							}
						>
							{visible.map((article) => (
								<article key={article.slug} className={site.card}>
									<div className={site.cardBody}>
										<p className={site.count}>
											{language === "vi"
												? article.product.groupVi
												: article.product.groupEn}
										</p>
										<h3>
											<Link
												href={`/bai-viet/module/${article.slug}`}
											>
												{pick(article.title)}
											</Link>
										</h3>
										<p>{pick(article.description)}</p>
										<TagChips
											kind="product"
											slug={article.slug}
										/>
									</div>
								</article>
							))}
						</div>
					)}
					<LoadMoreBar
						shown={shown}
						total={total}
						hasMore={hasMore}
						onLoadMore={loadMore}
					/>
				</div>
			</section>
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.moduleArticlesKicker")}
						title={t("mer.landing.allModuleArticles")}
					/>
					<ul className={site.chipRow}>
						{MODULE_ARTICLES.map((article) => (
							<li key={article.slug}>
								<Link
									className={site.chip}
									href={`/bai-viet/module/${article.slug}`}
								>
									{language === "vi"
										? article.product.nameVi
										: article.product.nameEn}
								</Link>
							</li>
						))}
					</ul>
				</div>
			</section>
			<CtaBand />
		</>
	);
}

export function ModuleArticleView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const article = MODULE_ARTICLES.find((item) => item.slug === slug);
	useRecordRecent({
		kind: "article",
		slug: `module-${slug}`,
		href: `/bai-viet/module/${slug}`,
		titleVi: article?.title.vi ?? slug,
		titleEn: article?.title.en ?? slug,
	});
	if (!article) return <NotFoundView />;
	const tocItems = article.sections.map((section, index) => ({
		id: `muc-${index + 1}`,
		label: pick(section.heading),
	}));
	// Scored related plan (luong L): same/neighbouring module group,
	// shared industry/tag, plus pain articles and guides that lead
	// into this module — spreads incoming links across all 67.
	const plan = relatedPlan("module", article.slug);
	return (
		<>
			<JsonLd
				data={articleJsonLd({
					headline: article.title.vi,
					description: article.description.vi,
					path: `/bai-viet/module/${article.slug}`,
					section: article.product.groupVi,
				})}
			/>
			<JsonLd
				data={faqJsonLd(
					article.faq.map((item) => ({
						question: item.question.vi,
						answer: item.answer.vi,
					})),
				)}
			/>
			<ReadingProgress />
			<PageHero
				kicker={t("mer.landing.moduleArticlesKicker")}
				title={pick(article.title)}
				lead={pick(article.description)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ href: "/bai-viet", label: t("mer.landing.navArticles") },
					{
						href: "/bai-viet/module",
						label: t("mer.landing.moduleArticlesKicker"),
					},
					{
						label:
							language === "vi"
								? article.product.nameVi
								: article.product.nameEn,
					},
				]}
				visualSlug={article.slug}
			>
				<p className={site.metaLine} style={{ marginTop: 18 }}>
					<span>
						{t("mer.landing.publishedOn")}{" "}
						<time dateTime={SITE_CONTENT_DATE}>
							{new Intl.DateTimeFormat(
								language === "vi" ? "vi-VN" : "en-GB",
							).format(new Date(`${SITE_CONTENT_DATE}T00:00:00`))}
						</time>
					</span>
				</p>
				<div className={site.heroActions}>
					<Link
						href={`/san-pham/${article.slug}`}
						className={styles.btnGold}
					>
						{t("mer.landing.viewModuleDetail")}
					</Link>
					<Link
						href={`/lien-he?san-pham=${article.slug}`}
						className={styles.btnBrown}
					>
						{t("mer.landing.moduleArticleCta")}
					</Link>
					<FavoriteButton
						item={{
							kind: "article",
							slug: `module-${article.slug}`,
							href: `/bai-viet/module/${article.slug}`,
							titleVi: article.title.vi,
							titleEn: article.title.en,
						}}
					/>
				</div>
				<TagChips kind="product" slug={article.slug} />
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.articleLayout}>
						<div className={site.articleBody}>
							{article.sections.map((section, index) => (
								<React.Fragment key={section.heading.vi}>
									<h2 id={`muc-${index + 1}`}>
										{pick(section.heading)}
									</h2>
									{section.paragraphs[language].map(
										(paragraph, pIndex) => (
											<p key={pIndex}>{paragraph}</p>
										),
									)}
									{section.bullets ? (
										<ul>
											{section.bullets[language].map((item) => (
												<li key={item}>{item}</li>
											))}
										</ul>
									) : null}
									{index === 0 ? (
										<RelatedInline items={plan.inline[0] ?? []} />
									) : null}
									{index === 1 ? (
										<RelatedInline items={plan.inline[1] ?? []} />
									) : null}
								</React.Fragment>
							))}
							<RelatedInline items={plan.inline[2] ?? []} />
							<h2 id="faq">{t("mer.landing.moduleFaq")}</h2>
							{article.faq.map((item) => (
								<React.Fragment key={item.question.vi}>
									<h3>{pick(item.question)}</h3>
									<p>{pick(item.answer)}</p>
								</React.Fragment>
							))}
							<p>
								<Link href={`/san-pham/${article.slug}`}>
									{t("mer.landing.viewModuleDetail")} →
								</Link>
							</p>
							<JourneyStrip links={moduleJourneyLinks(article.slug)} />
							<ShareButtons title={pick(article.title)} />
						</div>
						<Toc items={tocItems} />
					</div>
					<RelatedEnd endSame={plan.endSame} endNext={plan.endNext} />
					<RecentlyViewed excludeSlug={`module-${slug}`} />
				</div>
			</section>
			<CtaBand />
		</>
	);
}

/* ---------------- Personal portfolio ---------------- */

const JOURNEY: { year: string; key: string }[] = [
	{ year: "2020", key: "mer.landing.journey1" },
	{ year: "2021-2022", key: "mer.landing.journey2" },
	{ year: "2023-2024", key: "mer.landing.journey3" },
	{ year: "2025-2026", key: "mer.landing.journey4" },
];

const SKILLS = [
	"React / Next.js",
	"Node.js",
	"Laravel / PHP",
	"MySQL / MongoDB",
	"Tailwind / Bootstrap",
	"Figma / Adobe XD",
	"REST API",
	"ERP / POS / CRM",
	"SEO",
];

export function PortfolioView() {
	const { t, pick } = useLanguage();
	const featured = PROJECTS.filter((project) =>
		[
			"mer-erp-platform",
			"weconstruction",
			"sencibio",
			"wifiprovn",
			"noi-that-tam-dan",
			"trang-sakia",
		].includes(project.slug),
	);
	const steps = [
		t("mer.landing.processStep1"),
		t("mer.landing.processStep2"),
		t("mer.landing.processStep3"),
		t("mer.landing.processStep4"),
		t("mer.landing.processStep5"),
		t("mer.landing.processStep6"),
	];
	const faq = [1, 2, 3, 4, 5].map((index) => ({
		question: t(`mer.landing.faqHireQ${index}` as never),
		answer: t(`mer.landing.faqHireA${index}` as never),
	}));
	return (
		<>
			<JsonLd data={personJsonLd} />
			<JsonLd data={faqJsonLd(faq)} />
			<PageHero
				kicker={t("mer.landing.portfolioKicker")}
				title={t("mer.landing.portfolioTitle")}
				lead={t("mer.landing.portfolioLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navPortfolio") },
				]}
				visualSlug="portfolio"
			>
				<p className={site.count}>{t("mer.landing.portfolioStats")}</p>
				<LeaderChips />
				<div className={site.heroActions}>
					<Link href="/lien-he" className={styles.btnGold}>
						{t("mer.landing.inboxNow")}
					</Link>
					<a
						href={FIVERR_PORTFOLIO_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={styles.btnBrown}
					>
						{t("mer.landing.fiverrPortfolio")} →
					</a>
				</div>
				<ContactChannels />
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.portfolioGrid}>
						<figure className={site.portfolioPhoto}>
<Link href="/lien-he" className={site.imgLink} aria-label={t("mer.landing.leaderName")}>
							<Image
								src="/images/mer-leader-illustration.svg"
								data-fit={imageFit("/images/mer-leader-illustration.svg")}
								alt={t("mer.landing.imgAltTeamLeader")}
								width={720}
								height={900}
								sizes="(max-width: 820px) 92vw, 420px"
								priority
							/>
						</Link>
</figure>
						<div>
							<LeaderMessage />
							<SectionHead
								kicker={t("mer.landing.portfolioStrengths")}
								title={t("mer.landing.portfolioSkills")}
							/>
							<ul className={site.leaderChips}>
								{SKILLS.map((skill) => (
									<li key={skill}>{skill}</li>
								))}
							</ul>
						</div>
					</div>
					<SectionHead
						kicker={t("mer.landing.portfolioJourney")}
						title={t("mer.landing.portfolioJourney")}
					/>
					<ol className={site.journeyList}>
						{JOURNEY.map((item) => (
							<li key={item.year}>
								<strong>{item.year}</strong>
								<p>{t(item.key as never)}</p>
							</li>
						))}
					</ol>
					<SectionHead
						kicker={t("mer.landing.projectsKicker")}
						title={t("mer.landing.portfolioFeatured")}
					/>
					<div className={site.cardGrid}>
						{featured.map((project) => (
							<ProjectCard key={project.slug} project={project} />
						))}
					</div>
					<p>
						<Link href="/du-an" className={styles.btnBrown}>
							{t("mer.landing.viewAllProjects")} →
						</Link>
					</p>
					<SectionHead
						kicker={t("mer.landing.portfolioProcess")}
						title={t("mer.landing.portfolioProcess")}
					/>
					<ol className={site.journeyList}>
						{steps.map((step, index) => (
							<li key={step}>
								<strong>{index + 1}</strong>
								<p>{step}</p>
							</li>
						))}
					</ol>
					<figure className={site.portfolioLife}>
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
						<Image
							src="/images/mer-team-workspace.svg"
							data-fit={imageFit("/images/mer-team-workspace.svg")}
							alt={t("mer.landing.portfolioLifeCaption")}
							width={800}
							height={600}
							sizes="(max-width: 820px) 92vw, 720px"
						/>
						<figcaption>
							{t("mer.landing.portfolioLifeCaption")}
						</figcaption>
					</Link>
</figure>
					<SectionHead
						kicker={t("mer.landing.portfolioFaq")}
						title={t("mer.landing.portfolioFaq")}
					/>
					{faq.map((item) => (
						<React.Fragment key={item.question}>
							<h3>{item.question}</h3>
							<p>{item.answer}</p>
						</React.Fragment>
					))}
				</div>
			</section>
			<CtaBand />
		</>
	);
}
