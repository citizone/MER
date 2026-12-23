"use client";

/**
 * Page views for the public MER Platform site: about/story,
 * solution categories + detail, product list (filter + diacritic-
 * free search + sort) + detail, example blueprints + detail,
 * articles + article categories + detail, contact with query
 * prefill, and the friendly 404. Data comes from ./content and
 * ./products (67 real modules from docs/modules); UI strings from
 * the landing dictionary.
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
import {
	ALL_SITE_IMAGES,
	articleImage,
	articleInlineImage,
	categoryImage,
	categorySecondaryImage,
	contactImage,
	imageBackendServer,
	imageDesignFigma,
	imageErpDashboard,
	imageHandover,
	imageRealEstate,
	lookupImage,
	moduleImageSrc,
	productImage,
	imageFit,
} from "./images";
import { PRODUCTS, type SiteProduct } from "./products";
import { IndustryHubSection } from "./industry-hub";
import { PROJECTS } from "./projects";
import {
	JsonLd,
	articleJsonLd,
	collectionJsonLd,
	faqJsonLd,
	itemListJsonLd,
	productJsonLd,
	serviceJsonLd,
	PROJECT_BUDGET_VND,
} from "./jsonld";
import { tagBySlug, tagsFor } from "./tags";
import {
	ActiveFilters,
	FavoriteButton,
	LoadMoreBar,
	ReadingProgress,
	RecentlyViewed,
	SearchBox,
	ShareButtons,
	Toc,
	ViewToggle,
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
	LeaderMessage,
	PageHero,
	ProductRow,
	SectionHead,
	productName,
	tierLabelKey,
	ZALO_URL,
} from "./ui";
import ContactForm, { type ContactPrefill } from "./ContactForm";
import { NotFoundView } from "./not-found-view";
import {
	CategoryPillar,
	JourneyStrip,
	RelatedEnd,
	RelatedInline,
} from "./RelatedArticles";
import {
	adjacentArticleCategories,
	articleJourneyLinks,
	pillarArticles,
	relatedPlan,
} from "./related-articles";
import { DemoEnterButton } from "./demo-enter";
import {
	articlePageHref,
	articlePageRange,
} from "./article-pagination";
import { CONTACT_EMAIL } from "./SiteShell";

const categoryBySlug = (slug: string) =>
	CATEGORIES.find((category) => category.slug === slug);
const productsInCategory = (slug: string) =>
	PRODUCTS.filter((product) =>
		product.categories.includes(slug as SiteProduct["categories"][number]),
	);
const articleCategoryName = (slug: string, language: "vi" | "en") =>
	ARTICLE_CATEGORIES.find((category) => category.slug === slug)?.name[
		language
	] ?? "";

/**
 * Read a query parameter after mount instead of useSearchParams, so
 * pages still prerender full static HTML for crawlers (no CSR
 * bailout emptying /san-pham and /lien-he).
 */
function queryParam(name: string): string {
	return new URLSearchParams(window.location.search).get(name) ?? "";
}

/* ---------------- About / story ---------------- */

export function AboutView() {
	const { t } = useLanguage();
	const rows = [
		{
			title: t("mer.landing.aboutGoal1Title"),
			text: t("mer.landing.aboutGoal1Text"),
			img: imageErpDashboard,
			flip: false,
		},
		{
			title: t("mer.landing.aboutGoal2Title"),
			text: t("mer.landing.aboutGoal2Text"),
			img: imageDesignFigma,
			flip: true,
		},
		{
			title: t("mer.landing.aboutTeamTitle"),
			text: t("mer.landing.aboutTeamText"),
			img: imageHandover,
			flip: false,
		},
		{
			title: t("mer.landing.aboutSaigonTitle"),
			text: t("mer.landing.aboutSaigonText"),
			img: imageRealEstate,
			flip: true,
		},
		{
			title: t("mer.landing.aboutSupportTitle"),
			text: t("mer.landing.aboutSupportText"),
			img: imageBackendServer,
			flip: false,
		},
	];
	return (
		<>
			<PageHero
				kicker={t("mer.landing.aboutKicker")}
				title={t("mer.landing.aboutTitle")}
				lead={t("mer.landing.aboutLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navAbout") },
				]}
				visualSlug="gioi-thieu"
			>
				<div className={site.heroActions}>
					<Link href="/giai-phap" className={styles.btnGold}>
						{t("mer.landing.navPacks")}
					</Link>
					<Link href="/lien-he" className={styles.btnBrown}>
						{t("mer.landing.inboxNow")}
					</Link>
				</div>
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<LeaderMessage />
					{rows.map((row) => (
						<article
							key={row.title}
							className={`${site.storyRow} ${row.flip ? site.storyFlip : ""}`}
						>
							<figure>
<Link href="/portfolio" className={site.imgLink} aria-label={row.title}>
								<Image
									src={row.img.src}
									data-fit={imageFit(row.img.src)}
									alt={t(row.img.altKey)}
									width={800}
									height={600}
									sizes="(max-width: 820px) 92vw, 560px"
								/>
							</Link>
</figure>
							<div>
								<h2>{row.title}</h2>
								<p>{row.text}</p>
							</div>
						</article>
					))}
				</div>
			</section>
			<CtaBand
				titleKey="mer.landing.aboutCtaTitle"
				textKey="mer.landing.contactLead"
			/>
		</>
	);
}

/* ---------------- Solution categories ---------------- */

export function SolutionsView() {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [tag, setTag] = useState("");
	const [sort, setSort] = useState<"name" | "count">("name");
	const [view, setView] = useViewMode("giai-phap", "grid");
	const results = useMemo(() => {
		const filtered = CATEGORIES.filter((category) => {
			if (tag && !tagsFor("category", category.slug).includes(tag))
				return false;
			return matchesSearch(
				`${category.name.vi} ${category.name.en} ${category.tagline.vi} ${category.tagline.en} ${category.description.vi}`,
				query,
			);
		});
		return [...filtered].sort((a, b) =>
			sort === "count"
				? productsInCategory(b.slug).length -
					productsInCategory(a.slug).length
				: pick(a.name).localeCompare(pick(b.name), language),
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [query, tag, sort, language]);
	const { visible, hasMore, loadMore, shown, total } =
		useLoadMore(results);
	const suggestions: Suggestion[] = results.map((category) => ({
		href: `/giai-phap/${category.slug}`,
		title: pick(category.name),
		typeLabel: t("mer.landing.typeCategory"),
	}));
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.solutionsTitle"),
					path: "/giai-phap",
					items: CATEGORIES.map((item) => ({
						name: item.name.vi,
						path: `/giai-phap/${item.slug}`,
					})),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.solutionsKicker")}
				title={t("mer.landing.solutionsTitle")}
				lead={t("mer.landing.solutionsLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navPacks") },
				]}
				visualSlug="giai-phap"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchCategories")}
							suggestions={suggestions}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.sortLabel")}
							<select
								value={sort}
								onChange={(event) =>
									setSort(
										event.target.value as "name" | "count",
									)
								}
								aria-label={t("mer.landing.sortLabel")}
								className={site.sortSelect}
							>
								<option value="name">
									{t("mer.landing.sortName")}
								</option>
								<option value="count">
									{t("mer.landing.productsCount", {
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
								? [{ label: query, onClear: () => setQuery("") }]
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
							{t("mer.landing.resultsCount", {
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
								view === "grid" ? site.cardGrid : site.listView
							}
						>
							{visible.map((category) => (
								<CategoryCard
									key={category.slug}
									category={category}
									productCount={
										productsInCategory(category.slug).length
									}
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

export function CategoryDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const [view, setView] = useViewMode("danh-muc-module", "grid");
	const category = categoryBySlug(slug);
	if (!category) return <NotFoundView />;
	const products = productsInCategory(slug);
	const examples = EXAMPLES.filter(
		(example) => example.categorySlug === slug,
	);
	const categoryTags = tagsFor("category", slug);
	const articles = ARTICLES.filter((article) =>
		tagsFor("article", article.slug).some((entry) =>
			categoryTags.includes(entry),
		),
	)
		.concat(ARTICLES)
		.filter(
			(article, index, all) =>
				all.findIndex((item) => item.slug === article.slug) ===
				index,
		)
		.slice(0, 3);
	return (
		<>
			<JsonLd
				data={serviceJsonLd({
					name: category.name.vi,
					description: category.description.vi,
					path: `/giai-phap/${category.slug}`,
				})}
			/>
			<JsonLd
				data={itemListJsonLd(
					`Module MER cho ${category.name.vi}`,
					products.map((product) => ({
						name: product.nameVi,
						path: `/san-pham/${product.slug}`,
					})),
				)}
			/>
			<PageHero
				kicker={t("mer.landing.solutionsKicker")}
				title={pick(category.name)}
				lead={pick(category.description)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{
						href: "/giai-phap",
						label: t("mer.landing.navPacks"),
					},
					{ label: pick(category.name) },
				]}
				visualSlug={category.slug}
			>
				<div className={site.heroActions}>
					<Link
						href={`/lien-he?danh-muc=${category.slug}`}
						className={styles.btnGold}
					>
						{t("mer.landing.talkNow")}
					</Link>
					<Link
						href={`/san-pham?danh-muc=${category.slug}`}
						className={styles.btnBrown}
					>
						{t("mer.landing.productsCount", {
							v0: products.length,
						})}
					</Link>
				</div>
			</PageHero>
			<IndustryHubSection slug={category.slug} industryName={pick(category.name)} />
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.featuresTitle")}
						title={pick(category.tagline)}
					/>
					<ul className={site.featureList}>
						{category.highlights[language].map(
							(highlight, index) => (
								<li key={highlight}>
									<span className={site.dot}>
										{index + 1}
									</span>
									<span>{highlight}</span>
								</li>
							),
						)}
					</ul>
					<div className={site.articleHeroImg}>
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
						<Image
							src={
								lookupImage(categorySecondaryImage, category.slug)
									.src
							}
							data-fit={imageFit(
								lookupImage(categorySecondaryImage, category.slug).src,
							)}
							alt={t(
								lookupImage(categorySecondaryImage, category.slug)
									.altKey,
							)}
							width={1180}
							height={590}
							sizes="(max-width: 900px) 92vw, 1180px"
						/>
					</Link>
</div>
				</div>
			</section>
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.navProducts")}
						title={t("mer.landing.categoryProducts")}
						action={
							<Link
								href={`/san-pham?danh-muc=${category.slug}`}
								className={styles.btnBrown}
							>
								{t("mer.landing.viewAll")}
							</Link>
						}
					/>
					<div className={site.toolbarRow}>
						<TagChips kind="category" slug={category.slug} />
						<ViewToggle view={view} onChange={setView} />
					</div>
					<div
						className={
							view === "grid" ? site.cardGrid : site.productList
						}
					>
						{products.slice(0, 12).map((product) => (
							<ProductRow key={product.slug} product={product} />
						))}
					</div>
					<CompareTray />
				</div>
			</section>
			{examples.length > 0 ? (
				<section className={styles.section}>
					<div className={styles.container}>
						<SectionHead
							kicker={t("mer.landing.navExamples")}
							title={t("mer.landing.categoryExamples")}
						/>
						<div className={site.cardGrid}>
							{examples.map((example) => (
								<ExampleCard
									key={example.slug}
									example={example}
								/>
							))}
						</div>
					</div>
				</section>
			) : null}
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.navArticles")}
						title={t("mer.landing.categoryArticles")}
						action={
							<Link href="/bai-viet" className={styles.btnBrown}>
								{t("mer.landing.viewAll")}
							</Link>
						}
					/>
					<div className={site.cardGrid}>
						{articles.map((article) => (
							<ArticleCard
								key={article.slug}
								article={article}
								categoryName={articleCategoryName(
									article.categorySlug,
									language,
								)}
							/>
						))}
					</div>
				</div>
			</section>
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.moduleArticlesKicker")}
						title={t("mer.landing.categoryModuleArticles")}
						action={
							<Link href="/bai-viet/module" className={styles.btnBrown}>
								{t("mer.landing.viewAll")}
							</Link>
						}
					/>
					<ul className={site.chipRow}>
						{products.map((product) => (
							<li key={product.slug}>
								<Link
									className={site.chip}
									href={`/bai-viet/module/${product.slug}`}
								>
									{language === "vi" ? product.nameVi : product.nameEn}
								</Link>
							</li>
						))}
					</ul>
				</div>
			</section>
			<CtaBand href={`/lien-he?danh-muc=${category.slug}`} />
		</>
	);
}

/* ---------------- Products ---------------- */

type SortMode = "name" | "routes" | "group";

export function ProductsView() {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [categorySlug, setCategorySlug] = useState("");
	const [sort, setSort] = useState<SortMode>("name");
	const [tier, setTier] = useState("");
	const [tag, setTag] = useState("");
	const [group, setGroup] = useState("");
	const [view, setView] = useViewMode("san-pham", "grid");
	useEffect(() => {
		const category = queryParam("danh-muc");
		if (categoryBySlug(category)) setCategorySlug(category);
		setQuery(queryParam("q"));
		setTag(queryParam("tag"));
		const nhom = queryParam("nhom").toLowerCase();
		if (/^[a-h]$/.test(nhom)) setGroup(nhom);
	}, []);

	const results = useMemo(() => {
		const filtered = PRODUCTS.filter((product) => {
			if (
				categorySlug &&
				!product.categories.includes(
					categorySlug as SiteProduct["categories"][number],
				)
			)
				return false;
			if (tier && product.tier !== tier) return false;
			if (
				group &&
				!product.groupEn.toLowerCase().startsWith(`group ${group} `)
			)
				return false;
			if (tag && !tagsFor("product", product.slug).includes(tag))
				return false;
			const haystack = [
				product.nameVi,
				product.nameEn,
				product.descVi,
				product.descEn,
				product.groupVi,
				product.groupEn,
				product.slug.replace(/-/g, " "),
				...product.featuresVi,
				...product.featuresEn,
			].join(" ");
			return matchesSearch(haystack, query);
		});
		const sorted = [...filtered];
		if (sort === "name") {
			sorted.sort((a, b) =>
				productName(a, language).localeCompare(
					productName(b, language),
					language === "vi" ? "vi" : "en",
				),
			);
		} else if (sort === "routes") {
			sorted.sort((a, b) => b.routes - a.routes);
		} else {
			sorted.sort((a, b) =>
				(language === "vi" ? a.groupVi : a.groupEn).localeCompare(
					language === "vi" ? b.groupVi : b.groupEn,
				),
			);
		}
		return sorted;
	}, [query, categorySlug, sort, tier, tag, group, language]);
	const { visible, hasMore, loadMore, shown, total } =
		useLoadMore(results);
	const suggestions: Suggestion[] = results.map((product) => ({
		href: `/san-pham/${product.slug}`,
		title: productName(product, language),
		typeLabel: t("mer.landing.typeModule"),
	}));

	const syncCategory = (slug: string) => {
		setCategorySlug(slug);
		const url = new URL(window.location.href);
		if (slug) url.searchParams.set("danh-muc", slug);
		else url.searchParams.delete("danh-muc");
		window.history.replaceState(null, "", url.toString());
	};
	const syncGroup = (letter: string) => {
		setGroup(letter);
		const url = new URL(window.location.href);
		if (letter) url.searchParams.set("nhom", letter);
		else url.searchParams.delete("nhom");
		window.history.replaceState(null, "", url.toString());
	};
	const clearAll = () => {
		setQuery("");
		setTier("");
		setTag("");
		syncGroup("");
		syncCategory("");
	};

	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.productsTitle"),
					path: "/san-pham",
					items: PRODUCTS.map((item) => ({ name: item.nameVi, path: `/san-pham/${item.slug}` })),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.productsKicker")}
				title={t("mer.landing.productsTitle")}
				lead={t("mer.landing.productsLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navProducts") },
				]}
				visualSlug="san-pham"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchProducts")}
							suggestions={suggestions}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.filterCategory")}
							<select
								value={categorySlug}
								onChange={(event) =>
									syncCategory(event.target.value)
								}
								aria-label={t("mer.landing.filterCategory")}
								className={site.sortSelect}
							>
								<option value="">
									{t("mer.landing.filterAll")}
								</option>
								{CATEGORIES.map((category) => (
									<option
										key={category.slug}
										value={category.slug}
									>
										{pick(category.name)} (
										{
											productsInCategory(category.slug)
												.length
										}
										)
									</option>
								))}
							</select>
						</label>
						<label className={site.searchLabel}>
							{t("mer.landing.filterTier")}
							<select
								value={tier}
								onChange={(event) =>
									setTier(event.target.value)
								}
								aria-label={t("mer.landing.filterTier")}
								className={site.sortSelect}
							>
								<option value="">
									{t("mer.landing.tierAll")}
								</option>
								<option value="core">
									{t("mer.landing.tierCore")}
								</option>
								<option value="extended">
									{t("mer.landing.tierExtended")}
								</option>
								<option value="industry">
									{t("mer.landing.tierIndustry")}
								</option>
							</select>
						</label>
						<label className={site.searchLabel}>
							{t("mer.landing.filterGroup")}
							<select
								value={group}
								onChange={(event) => syncGroup(event.target.value)}
								aria-label={t("mer.landing.filterGroup")}
								className={site.sortSelect}
							>
								<option value="">{t("mer.landing.groupAll")}</option>
								{["a", "b", "c", "d", "e", "f", "g", "h"].map((letter) => {
									const sample = PRODUCTS.find((product) =>
										product.groupEn.toLowerCase().startsWith(`group ${letter} `),
									);
									return (
										<option key={letter} value={letter}>
											{language === "vi" ? sample?.groupVi : sample?.groupEn}
										</option>
									);
								})}
							</select>
						</label>
						<label className={site.searchLabel}>
							{t("mer.landing.sortLabel")}
							<select
								value={sort}
								onChange={(event) =>
									setSort(event.target.value as SortMode)
								}
								aria-label={t("mer.landing.sortLabel")}
								className={site.sortSelect}
							>
								<option value="name">
									{t("mer.landing.sortName")}
								</option>
								<option value="routes">
									{t("mer.landing.sortRoutes")}
								</option>
								<option value="group">
									{t("mer.landing.sortGroup")}
								</option>
							</select>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>
					<ul className={site.chipRow}>
						<li>
							<button
								type="button"
								className={`${site.chip} ${categorySlug === "" ? site.chipActive : ""}`}
								onClick={() => syncCategory("")}
							>
								{t("mer.landing.filterAll")}
							</button>
						</li>
						{CATEGORIES.map((category) => (
							<li key={category.slug}>
								<button
									type="button"
									className={`${site.chip} ${categorySlug === category.slug ? site.chipActive : ""}`}
									onClick={() => syncCategory(category.slug)}
									aria-pressed={
										categorySlug === category.slug
									}
								>
									{pick(category.name)}
								</button>
							</li>
						))}
					</ul>
					<TagFilterRow activeTag={tag} onPick={setTag} />
					<ActiveFilters
						filters={[
							...(query
								? [{ label: query, onClear: () => setQuery("") }]
								: []),
							...(categorySlug
								? [
										{
											label: pick(
												categoryBySlug(categorySlug)!
													.name,
											),
											onClear: () => syncCategory(""),
										},
									]
								: []),
							...(tier
								? [
										{
											label: t(
												tier === "core"
													? "mer.landing.tierCore"
													: tier === "industry"
														? "mer.landing.tierIndustry"
														: "mer.landing.tierExtended",
											),
											onClear: () => setTier(""),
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
						onClearAll={clearAll}
					/>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.resultsCount", {
								v0: results.length,
							})}
						</h2>
					</div>
					{results.length === 0 ? (
						<div className={site.emptyState}>
							<p>{t("mer.landing.noResults")}</p>
							<button
								type="button"
								className={styles.btnGold}
								onClick={clearAll}
							>
								{t("mer.landing.clearAllFilters")}
							</button>
						</div>
					) : (
						<div
							className={
								view === "grid"
									? site.cardGrid
									: site.productList
							}
						>
							{visible.map((product) => (
								<ProductRow
									key={product.slug}
									product={product}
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
					<CompareTray />
				</div>
			</section>
			<CtaBand />
		</>
	);
}

export function ProductDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const product = PRODUCTS.find((item) => item.slug === slug);
	useRecordRecent({
		kind: "product",
		slug,
		href: `/san-pham/${slug}`,
		titleVi: product?.nameVi ?? slug,
		titleEn: product?.nameEn ?? slug,
	});
	if (!product) return <NotFoundView />;
	const name = productName(product, language);
	const related = PRODUCTS.filter(
		(item) =>
			item.slug !== product.slug &&
			item.categories.some((category) =>
				product.categories.includes(category),
			),
	).slice(0, 4);
	const gallery = [
		productImage(product.slug, product.groupVi),
		lookupImage(categoryImage, product.categories[0] ?? ""),
		lookupImage(categorySecondaryImage, product.categories[0] ?? ""),
		...ALL_SITE_IMAGES,
	]
		.filter(
			(image, index, all) =>
				all.findIndex((item) => item.src === image.src) === index,
		)
		.slice(0, 3);
	return (
		<>
			<JsonLd
				data={productJsonLd({
					name: product.nameVi,
					description: product.descVi,
					path: `/san-pham/${product.slug}`,
					sku: product.slug,
					category: product.groupVi,
					features: product.featuresVi,
				})}
			/>
			<PageHero
				kicker={language === "vi" ? product.groupVi : product.groupEn}
				title={name}
				lead={language === "vi" ? product.descVi : product.descEn}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{
						href: "/san-pham",
						label: t("mer.landing.navProducts"),
					},
					{ label: name },
				]}
				visualSlug={product.slug}
				visualSrc={moduleImageSrc(product.slug)}
				visualAlt={language === "vi" ? `Hình minh họa chức năng ${product.nameVi}: ${product.descVi}` : `Illustration of ${product.nameEn}: ${product.descEn}`}
			>
				<div className={site.heroActions}>
					<Link
						href={`/lien-he?san-pham=${product.slug}`}
						className={styles.btnGold}
					>
						{t("mer.landing.talkAboutProduct")}
					</Link>
					<Link
						href={`/bai-viet/module/${product.slug}`}
						className={styles.btnBrown}
					>
						{t("mer.landing.articleAboutModule")}
					</Link>
					<FavoriteButton
						item={{
							kind: "product",
							slug: product.slug,
							href: `/san-pham/${product.slug}`,
							titleVi: product.nameVi,
							titleEn: product.nameEn,
						}}
					/>
				</div>
				<TagChips kind="product" slug={product.slug} />
			</PageHero>
			<section className={styles.section}>
				<div className={`${styles.container} ${site.detailGrid}`}>
					<div>
						<SectionHead title={t("mer.landing.featuresTitle")} />
						<ul className={site.featureList}>
							{(language === "vi"
								? product.featuresVi
								: product.featuresEn
							).map((feature, index) => (
								<li key={feature}>
									<span className={site.dot}>
										{index + 1}
									</span>
									<span>{feature}</span>
								</li>
							))}
						</ul>
						<div className={site.galleryStrip}>
							{gallery.map((image) => (
								<figure key={image.src}>
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
									<Image
										src={image.src}
										data-fit={imageFit(image.src)}
										alt={t(image.altKey)}
										width={440}
										height={330}
										sizes="(max-width: 640px) 46vw, 300px"
									/>
								</Link>
</figure>
							))}
						</div>
						<SectionHead title={t("mer.landing.infoCategories")} />
						<ul className={site.chipRow}>
							{product.categories.map((categorySlug) => {
								const category = categoryBySlug(categorySlug);
								if (!category) return null;
								return (
									<li key={categorySlug}>
										<Link
											className={site.chip}
											href={`/giai-phap/${categorySlug}`}
										>
											{pick(category.name)}
										</Link>
									</li>
								);
							})}
						</ul>
					</div>
					<aside className={site.infoBlock}>
						<h2>{t("mer.landing.productInfo")}</h2>
						<dl className={site.infoRows}>
							<div>
								<dt>{t("mer.landing.infoGroup")}</dt>
								<dd>
									{language === "vi"
										? product.groupVi
										: product.groupEn}
								</dd>
							</div>
							<div>
								<dt>{t("mer.landing.infoTier")}</dt>
								<dd>
									<span className={site.tierBadge}>
										{t(tierLabelKey(product.tier))}
									</span>
								</dd>
							</div>
							<div>
								<dt>{t("mer.landing.infoRoutes")}</dt>
								<dd>{product.routes}</dd>
							</div>
							<div>
								<dt>{t("mer.landing.infoStatus")}</dt>
								<dd>{t("mer.landing.statusLive")}</dd>
							</div>
							<div>
								<dt>{t("mer.landing.infoBudget")}</dt>
								<dd>
									<Link href="/bang-gia">
										{language === "vi"
											? `${PROJECT_BUDGET_VND.low / 1_000_000} triệu – ${PROJECT_BUDGET_VND.high / 1_000_000_000} tỷ đồng tùy quy mô dự án`
											: `VND ${PROJECT_BUDGET_VND.low / 1_000_000} million – ${PROJECT_BUDGET_VND.high / 1_000_000_000} billion depending on project scale`}
									</Link>
								</dd>
							</div>
						</dl>
						<Link
							href={`/lien-he?san-pham=${product.slug}`}
							className={`${styles.btnGold} ${site.fullBtn}`}
						>
							{t("mer.landing.talkAboutProduct")}
						</Link>
					</aside>
				</div>
			</section>
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.navProducts")}
						title={t("mer.landing.relatedProducts")}
						action={
							<Link href="/san-pham" className={styles.btnBrown}>
								{t("mer.landing.viewAll")}
							</Link>
						}
					/>
					<div className={site.productList}>
						{related.map((item) => (
							<ProductRow key={item.slug} product={item} />
						))}
					</div>
				</div>
			</section>
			<CtaBand href={`/lien-he?san-pham=${product.slug}`} />
		</>
	);
}

/* ---------------- Examples ---------------- */

export function ExamplesView() {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [tag, setTag] = useState("");
	const [categorySlug, setCategorySlug] = useState("");
	const [view, setView] = useViewMode("vi-du", "grid");
	const results = useMemo(() => {
		return EXAMPLES.filter((example) => {
			if (categorySlug && example.categorySlug !== categorySlug)
				return false;
			if (
				tag &&
				!tagsFor("example", example.slug, example.categorySlug).includes(tag)
			)
				return false;
			return matchesSearch(
				`${example.name.vi} ${example.name.en} ${example.summary.vi} ${example.summary.en}`,
				query,
			);
		}).sort((a, b) =>
			pick(a.name).localeCompare(pick(b.name), language),
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [query, tag, categorySlug, language]);
	const { visible, hasMore, loadMore, shown, total } =
		useLoadMore(results);
	return (
		<>
			<JsonLd
				data={collectionJsonLd({
					name: t("mer.landing.examplesTitle"),
					path: "/vi-du",
					items: EXAMPLES.map((item) => ({ name: item.name.vi, path: `/vi-du/${item.slug}` })),
				})}
			/>
			<PageHero
				kicker={t("mer.landing.examplesKicker")}
				title={t("mer.landing.examplesTitle")}
				lead={t("mer.landing.examplesLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navExamples") },
				]}
				visualSlug="vi-du"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<p className={styles.lead}>
						{t("mer.landing.blueprintNote")}
					</p>
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchExamples")}
							suggestions={results.map((example) => ({
								href: `/vi-du/${example.slug}`,
								title: pick(example.name),
								typeLabel: t("mer.landing.typeExample"),
							}))}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.filterCategory")}
							<select
								value={categorySlug}
								onChange={(event) =>
									setCategorySlug(event.target.value)
								}
								aria-label={t("mer.landing.filterCategory")}
								className={site.sortSelect}
							>
								<option value="">
									{t("mer.landing.filterAll")}
								</option>
								{CATEGORIES.map((category) => (
									<option
										key={category.slug}
										value={category.slug}
									>
										{pick(category.name)}
									</option>
								))}
							</select>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>
					<TagFilterRow activeTag={tag} onPick={setTag} />
					<ActiveFilters
						filters={[
							...(query
								? [{ label: query, onClear: () => setQuery("") }]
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
							setCategorySlug("");
						}}
					/>
					<div className={site.resultLine}>
						<h2 role="status">
							{t("mer.landing.resultsCount", {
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
								view === "grid" ? site.cardGrid : site.listView
							}
						>
							{visible.map((example) => (
								<ExampleCard
									key={example.slug}
									example={example}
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

export function ExampleDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const example = EXAMPLES.find((item) => item.slug === slug);
	useRecordRecent({
		kind: "example",
		slug,
		href: `/vi-du/${slug}`,
		titleVi: example?.name.vi ?? slug,
		titleEn: example?.name.en ?? slug,
	});
	if (!example) return <NotFoundView />;
	const category = categoryBySlug(example.categorySlug);
	const modules = example.modules
		.map((moduleSlug) =>
			PRODUCTS.find((product) => product.slug === moduleSlug),
		)
		.filter((product): product is SiteProduct => Boolean(product));
	const related = EXAMPLES.filter((item) => item.slug !== example.slug).slice(
		0,
		3,
	);
	const image = lookupImage(categoryImage, example.categorySlug);
	return (
		<>
			<JsonLd
				data={serviceJsonLd({
					name: example.name.vi,
					description: example.summary.vi,
					path: `/vi-du/${example.slug}`,
				})}
			/>
			<JsonLd
				data={itemListJsonLd(
					`Module MER trong ${example.name.vi}`,
					modules.map((product) => ({
						name: product.nameVi,
						path: `/san-pham/${product.slug}`,
					})),
				)}
			/>
			<PageHero
				kicker={
					category
						? pick(category.name)
						: t("mer.landing.navExamples")
				}
				title={pick(example.name)}
				lead={pick(example.summary)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ href: "/vi-du", label: t("mer.landing.navExamples") },
					{ label: pick(example.name) },
				]}
				visualSlug={example.slug}
			>
				<div className={site.heroActions}>
					<Link
						href={`/lien-he?vi-du=${example.slug}`}
						className={styles.btnGold}
					>
						{t("mer.landing.buildLikeThis")}
					</Link>
				</div>
			</PageHero>
			<section className={styles.section}>
				<div className={`${styles.container} ${site.detailGrid}`}>
					<div className={site.prose}>
						<p>
							<strong>{t("mer.landing.blueprintNote")}</strong>
						</p>
						{example.body[language].map((paragraph) => (
							<p key={paragraph.slice(0, 40)}>{paragraph}</p>
						))}
						<div className={site.articleHeroImg}>
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
							<Image
								src={image.src}
								data-fit={imageFit(image.src)}
								alt={t(image.altKey)}
								width={1100}
								height={550}
								sizes="(max-width: 900px) 92vw, 760px"
							/>
						</Link>
</div>
						<h2>{t("mer.landing.exampleHighlights")}</h2>
						<ul className={site.featureList}>
							{example.highlights[language].map(
								(highlight, index) => (
									<li key={highlight}>
										<span className={site.dot}>
											{index + 1}
										</span>
										<span>{highlight}</span>
									</li>
								),
							)}
						</ul>
					</div>
					<aside className={site.infoBlock}>
						<h2>{t("mer.landing.packUsed")}</h2>
						<p>{pick(example.pack)}</p>
						<h3>{t("mer.landing.modulesUsed")}</h3>
						<dl className={site.infoRows}>
							{modules.map((product) => (
								<div key={product.slug}>
									<dt>
										<Link
											href={`/san-pham/${product.slug}`}
										>
											{productName(product, language)}
										</Link>
									</dt>
									<dd>{product.routes}</dd>
								</div>
							))}
						</dl>
						<Link
							href={`/lien-he?vi-du=${example.slug}`}
							className={`${styles.btnGold} ${site.fullBtn}`}
						>
							{t("mer.landing.buildLikeThis")}
						</Link>
					</aside>
				</div>
			</section>
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.navExamples")}
						title={t("mer.landing.relatedExamples")}
						action={
							<Link href="/vi-du" className={styles.btnBrown}>
								{t("mer.landing.viewAll")}
							</Link>
						}
					/>
					<div className={site.cardGrid}>
						{related.map((item) => (
							<ExampleCard key={item.slug} example={item} />
						))}
					</div>
				</div>
			</section>
			<CtaBand href={`/lien-he?vi-du=${example.slug}`} />
		</>
	);
}

/* ---------------- Articles ---------------- */

export function ArticlesView({
	categorySlug,
	page = 1,
}: {
	categorySlug?: string;
	/** Crawlable pagination page (1 = the listing itself). */
	page?: number;
}) {
	const { t, pick, language } = useLanguage();
	const [query, setQuery] = useState("");
	const [tag, setTag] = useState("");
	const [sort, setSort] = useState<"newest" | "oldest" | "name">(
		"newest",
	);
	const [view, setView] = useViewMode("bai-viet", "grid");
	const activeCategory = categorySlug
		? ARTICLE_CATEGORIES.find((category) => category.slug === categorySlug)
		: undefined;
	const articles = ARTICLES.filter((article) => {
		if (categorySlug && article.categorySlug !== categorySlug) return false;
		if (tag && !tagsFor("article", article.slug).includes(tag))
			return false;
		const haystack = [
			article.title.vi,
			article.title.en,
			article.excerpt.vi,
			article.excerpt.en,
		].join(" ");
		return matchesSearch(haystack, query);
	}).sort((a, b) =>
		sort === "oldest"
			? a.date.localeCompare(b.date)
			: sort === "name"
				? pick(a.title).localeCompare(pick(b.title), language)
				: b.date.localeCompare(a.date),
	);
	// Unfiltered newest-first browsing uses real pagination URLs
	// (/bai-viet/trang/2, category .../trang/2) so every article is
	// linked from a listing page in SSR HTML; the old load-more
	// button hid all but the first screen from crawlers. Search /
	// tag / re-sort stay client-side with load-more over the
	// filtered set. Page 1 leads with a featured block (1 large +
	// 4 compact rows, per the redesign sample) inside its slice.
	const paginated = !query && !tag && sort === "newest";
	const range = articlePageRange(articles.length, page);
	const pageArticles = paginated
		? articles.slice(range.start, range.end)
		: articles;
	const showFeatured =
		paginated && range.page === 1 && view === "grid" && articles.length > 5;
	const featuredArticles = showFeatured ? pageArticles.slice(0, 5) : [];
	const gridArticles = showFeatured ? pageArticles.slice(5) : pageArticles;
	const {
		visible: loadMoreArticlesVisible,
		hasMore: articlesHasMore,
		loadMore: loadMoreArticles,
		shown: articlesShown,
		total: articlesTotal,
	} = useLoadMore(gridArticles);
	const visibleArticles = paginated
		? gridArticles
		: loadMoreArticlesVisible;
	const paginationBase = categorySlug
		? `/bai-viet/danh-muc/${categorySlug}`
		: "/bai-viet";
	return (
		<div className={site.darkPage}>
			<JsonLd
				data={collectionJsonLd({
					name: activeCategory ? activeCategory.name.vi : t("mer.landing.articlesTitle2"),
					path: activeCategory ? `/bai-viet/danh-muc/${activeCategory.slug}` : "/bai-viet",
					items: articles.map((item) => ({ name: item.title.vi, path: `/bai-viet/${item.slug}` })),
				})}
			/>
			<PageHero
				compact
				kicker={t("mer.landing.articlesKicker2")}
				title={
					activeCategory
						? pick(activeCategory.name)
						: t("mer.landing.articlesTitle2")
				}
				lead={
					activeCategory
						? pick(activeCategory.description)
						: t("mer.landing.articlesLead")
				}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					...(activeCategory
						? [
								{
									href: "/bai-viet",
									label: t("mer.landing.navArticles"),
								},
								{ label: pick(activeCategory.name) },
							]
						: [{ label: t("mer.landing.navArticles") }]),
				]}
				visualSlug={categorySlug ?? "bai-viet"}
				visualSrc={activeCategory?.image}
				visualAlt={
					activeCategory?.imageAlt
						? pick(activeCategory.imageAlt)
						: undefined
				}
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<SectionHead
						kicker={t("mer.landing.articleCategories")}
						title={t("mer.landing.articlesCount", {
							v0: articles.length,
						})}
					/>
					<ul className={site.chipRow}>
						<li>
							<Link
								href="/bai-viet"
								className={`${site.chip} ${!categorySlug ? site.chipActive : ""}`}
							>
								{t("mer.landing.allArticles")}
							</Link>
						</li>
						<li>
							<Link href="/bai-viet/module" className={site.chip}>
								{t("mer.landing.moduleArticlesKicker")} ({PRODUCTS.length})
							</Link>
						</li>
						{ARTICLE_CATEGORIES.map((category) => (
							<li key={category.slug}>
								<Link
									href={`/bai-viet/danh-muc/${category.slug}`}
									className={`${site.chip} ${categorySlug === category.slug ? site.chipActive : ""}`}
								>
									{pick(category.name)}
								</Link>
							</li>
						))}
					</ul>
					{activeCategory ? (
						<CategoryPillar
							pillars={pillarArticles(activeCategory.slug)}
							adjacent={adjacentArticleCategories(activeCategory.slug)}
						/>
					) : null}
					<div className={site.toolbarRow}>
						<SearchBox
							value={query}
							onChange={setQuery}
							label={t("mer.landing.searchLabel")}
							placeholder={t("mer.landing.searchArticles")}
							suggestions={articles.map((article) => ({
								href: `/bai-viet/${article.slug}`,
								title: pick(article.title),
								typeLabel: t("mer.landing.typeArticle"),
							}))}
						/>
						<label className={site.searchLabel}>
							{t("mer.landing.sortLabel")}
							<select
								value={sort}
								onChange={(event) =>
									setSort(
										event.target.value as
											| "newest"
											| "oldest"
											| "name",
									)
								}
								aria-label={t("mer.landing.sortLabel")}
								className={site.sortSelect}
							>
								<option value="newest">
									{t("mer.landing.sortNewest")}
								</option>
								<option value="oldest">
									{t("mer.landing.sortOldest")}
								</option>
								<option value="name">
									{t("mer.landing.sortName")}
								</option>
							</select>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>
					<TagFilterRow activeTag={tag} onPick={setTag} />
					<ActiveFilters
						filters={[
							...(query
								? [{ label: query, onClear: () => setQuery("") }]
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
					{showFeatured ? (
						<div className={site.featuredGrid}>
							{featuredArticles.slice(0, 1).map((article) => {
								const image = lookupImage(articleImage, article.slug);
								return (
									<article key={article.slug} className={site.featuredCard}>
										<div className={`${site.cardVisual} ${site.articleCardVisual}`}>
											<Link href={`/bai-viet/${article.slug}`} className={site.cardVisualLink} aria-label={pick(article.title)}>
												<Image src={article.image ?? image.src} data-fit={imageFit(article.image ?? image.src)} alt={article.imageAlt ? pick(article.imageAlt) : t(image.altKey)} width={960} height={540} sizes="(max-width: 900px) 92vw, 700px" priority />
											</Link>
											<span className={site.featuredBadge}>{t("mer.landing.featuredArticle")}</span>
										</div>
										<div className={site.cardBody}>
											<p className={site.metaLine}>
												<strong>{articleCategoryName(article.categorySlug, language)}</strong>
												<span>{t("mer.landing.readingTime", { v0: article.readingMinutes })}</span>
											</p>
											<h3><Link href={`/bai-viet/${article.slug}`}>{pick(article.title)}</Link></h3>
											<p>{pick(article.excerpt)}</p>
											<div className={site.cardFoot}>
												<Link href={`/bai-viet/${article.slug}`}>{t("mer.landing.readMore")} →</Link>
											</div>
										</div>
									</article>
								);
							})}
							<div className={site.featuredList}>
								{featuredArticles.slice(1).map((article) => {
									const image = lookupImage(articleImage, article.slug);
									return (
										<article key={article.slug} className={site.featuredRow}>
											<Link href={`/bai-viet/${article.slug}`} aria-label={pick(article.title)} tabIndex={-1} aria-hidden="true">
												<Image src={article.image ?? image.src} data-fit={imageFit(article.image ?? image.src)} alt="" width={236} height={164} sizes="(max-width: 640px) 42vw, 300px" />
											</Link>
											<div>
												<p className={site.metaLine}><strong>{articleCategoryName(article.categorySlug, language)}</strong></p>
												<h3><Link href={`/bai-viet/${article.slug}`}>{pick(article.title)}</Link></h3>
											<p className={site.featuredExcerpt}>{pick(article.excerpt)}</p>
											<span className={site.featuredRead}>{t("mer.landing.readMore")} →</span>
											</div>
										</article>
									);
								})}
							</div>
						</div>
					) : null}
					{articles.length === 0 ? (
						<div className={site.emptyState}>
							<p>{t("mer.landing.noResults")}</p>
						</div>
					) : (
						<div
							className={
								view === "grid" ? site.cardGrid : site.listView
							}
						>
							{visibleArticles.map((article) => (
								<ArticleCard
									key={article.slug}
									article={article}
									categoryName={articleCategoryName(
										article.categorySlug,
										language,
									)}
								/>
							))}
						</div>
					)}
					{paginated ? (
						range.totalPages > 1 ? (
							<nav
								className={site.pagination}
								aria-label={t("mer.landing.paginationLabel")}
							>
								<span role="status">
									{t("mer.landing.showingCount", {
										v0: range.end,
										v1: articles.length,
									})}
								</span>
								{range.page > 1 ? (
									<Link
										href={articlePageHref(paginationBase, range.page - 1)}
										rel="prev"
									>
										← {t("mer.landing.prevPage")}
									</Link>
								) : null}
								{Array.from(
									{ length: range.totalPages },
									(_, index) => index + 1,
								).map((pageNumber) =>
									pageNumber === range.page ? (
										<span
											key={pageNumber}
											aria-current="page"
											className={site.paginationCurrent}
										>
											{pageNumber}
										</span>
									) : (
										<Link
											key={pageNumber}
											href={articlePageHref(paginationBase, pageNumber)}
											aria-label={t("mer.landing.pageNumber", {
												v0: pageNumber,
											})}
										>
											{pageNumber}
										</Link>
									),
								)}
								{range.page < range.totalPages ? (
									<Link
										href={articlePageHref(paginationBase, range.page + 1)}
										rel="next"
									>
										{t("mer.landing.nextPage")} →
									</Link>
								) : null}
							</nav>
						) : null
					) : (
						<LoadMoreBar
							shown={articlesShown}
							total={articlesTotal}
							hasMore={articlesHasMore}
							onLoadMore={loadMoreArticles}
						/>
					)}
				</div>
			</section>
			<CtaBand />
		</div>
	);
}

export function ArticleDetailView({ slug }: { slug: string }) {
	const { t, pick, language } = useLanguage();
	const article = ARTICLES.find((item) => item.slug === slug);
	useRecordRecent({
		kind: "article",
		slug,
		href: `/bai-viet/${slug}`,
		titleVi: article?.title.vi ?? slug,
		titleEn: article?.title.en ?? slug,
	});
	if (!article) return <NotFoundView />;
	const tocItems = [
		...(article.blocks
			.map((block, index) =>
				block.type === "heading"
					? { id: `muc-${index}`, label: pick(block.text) }
					: null,
			)
			.filter(Boolean) as { id: string; label: string }[]),
		...(article.faq?.length
			? [
					{
						id: "faq",
						label: t("mer.landing.faqTitle"),
					},
				]
			: []),
	];
	// Intentional internal linking (luong L): scored same/adjacent
	// category + tag/module/industry plan, interleaved in the body
	// and closed with same + adjacent grids. See related-articles.ts.
	const plan = relatedPlan("article", article.slug);
	const headingTotal = article.blocks.filter(
		(block) => block.type === "heading",
	).length;
	// Inline slots land before heading #2 (after the opening/pain),
	// before the mid-body heading, and before the last heading
	// (checklist); short articles degrade to fewer, still-spaced slots.
	const inlineOrdinals =
		headingTotal >= 5
			? [2, Math.ceil(headingTotal / 2) + 1, headingTotal]
			: headingTotal === 4
				? [2, 3, 4]
				: headingTotal === 3
					? [2, 3]
					: [];
	const inlineBeforeHeading = new Map(
		inlineOrdinals.map((ordinal, index) => [
			ordinal,
			plan.inline[headingTotal === 3 && index === 1 ? 2 : index] ?? [],
		]),
	);
	const inlineImage = lookupImage(articleInlineImage, article.slug);
	const date = new Intl.DateTimeFormat(
		language === "vi" ? "vi-VN" : "en-GB",
		{ day: "2-digit", month: "2-digit", year: "numeric" },
	).format(new Date(`${article.date}T00:00:00`));
	return (
		<div className={site.darkPage}>
			<JsonLd
				data={articleJsonLd({
					headline: article.title.vi,
					description: article.excerpt.vi,
					path: `/bai-viet/${article.slug}`,
					datePublished: article.date,
					dateModified: article.updatedDate ?? article.date,
					section: articleCategoryName(article.categorySlug, "vi"),
					image: article.image ?? lookupImage(articleImage, article.slug).src,
				})}
			/>
			{article.faq?.length ? (
				<JsonLd
					data={faqJsonLd(
						article.faq.map((item) => ({
							question: item.question.vi,
							answer: item.answer.vi,
						})),
					)}
				/>
			) : null}
			<ReadingProgress />
			<PageHero
				compact
				kicker={articleCategoryName(article.categorySlug, language)}
				title={pick(article.title)}
				lead={pick(article.excerpt)}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{
						href: "/bai-viet",
						label: t("mer.landing.navArticles"),
					},
					{
						href: `/bai-viet/danh-muc/${article.categorySlug}`,
						label: articleCategoryName(
							article.categorySlug,
							language,
						),
					},
					{ label: pick(article.title) },
				]}
				visualSlug={article.slug}
				visualSrc={article.image}
				visualAlt={article.imageAlt ? pick(article.imageAlt) : undefined}
			>
				<p className={site.metaLine} style={{ marginTop: 18 }}>
					<span>
						{t("mer.landing.publishedOn")}{" "}
						<time dateTime={article.date}>{date}</time>
					</span>
					<span>
						{t("mer.landing.readingTime", {
							v0: article.readingMinutes,
						})}
					</span>
				</p>
			</PageHero>
			<section className={styles.section}>
				<div className={styles.container}>
					<div className={site.articleHeroImg}>
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
						<Image
							src={article.image ?? inlineImage.src}
							data-fit={imageFit(article.image ?? inlineImage.src)}
							alt={
								article.imageAlt
									? pick(article.imageAlt)
									: t(inlineImage.altKey)
							}
							width={1180}
							height={590}
							sizes="(max-width: 900px) 92vw, 1180px"
						/>
					</Link>
</div>
					<div className={site.articleLayout}>
						<Toc items={tocItems} />
						<article className={site.prose}>
							<TagChips kind="article" slug={article.slug} />
						{article.blocks.map((block, index) => {
							if (block.type === "heading") {
								const headingCount = article.blocks
									.slice(0, index + 1)
									.filter((item) => item.type === "heading").length;
								return (
									<React.Fragment key={index}>
										{inlineBeforeHeading.has(headingCount) ? (
											<RelatedInline
												items={inlineBeforeHeading.get(headingCount) ?? []}
											/>
										) : null}
										<h2 id={`muc-${index}`}>{pick(block.text)}</h2>
										{headingCount === 2 ? (
											<figure className={site.articleInlineImg}>
												<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
													<Image src={inlineImage.src} data-fit={imageFit(inlineImage.src)} alt={t(inlineImage.altKey)} width={960} height={540} sizes="(max-width: 900px) 92vw, 760px" />
												</Link>
											</figure>
										) : null}
										</React.Fragment>
								);
							}
							if (block.type === "quote") {
								return (
									<React.Fragment key={index}>
										<blockquote>{pick(block.text)}</blockquote>
										</React.Fragment>
								);
							}
							if (block.type === "list") {
								return (
									<React.Fragment key={index}>
									<ul>
										{block.items[language].map((item) => (
											<li key={item}>{item}</li>
										))}
									</ul>
									</React.Fragment>
								);
							}
							return (
								<React.Fragment key={index}>
									<p>{pick(block.text)}</p>
								</React.Fragment>
							);
						})}
							{article.faq?.length ? (
								<>
									<h2 id="faq">
										{t("mer.landing.faqTitle")}
									</h2>
									{article.faq.map((item) => (
										<React.Fragment key={item.question.vi}>
											<h3>{pick(item.question)}</h3>
											<p>{pick(item.answer)}</p>
										</React.Fragment>
									))}
								</>
							) : null}
							{article.moduleSlugs?.length ||
							article.industrySlugs?.length ? (
								<div className={site.relatedLinks}>
									<h2>
										{t("mer.landing.relatedModulesIndustries")}
									</h2>
									<ul>
										{(article.moduleSlugs ?? []).map((moduleSlug) => {
											const product = PRODUCTS.find(
												(item) => item.slug === moduleSlug,
											);
											return product ? (
												<li key={moduleSlug}>
													<Link href={`/san-pham/${moduleSlug}`}>
														{productName(product, language)}
													</Link>
													{" · "}
													<Link href={`/bai-viet/module/${moduleSlug}`}>
														{t("mer.landing.viewModuleArticle")}
													</Link>
												</li>
											) : null;
										})}
										{(article.industrySlugs ?? []).map((industrySlug) => {
											const category = categoryBySlug(industrySlug);
											return category ? (
												<li key={industrySlug}>
													<Link href={`/giai-phap/${industrySlug}`}>
														{pick(category.name)} —{" "}
														{t("mer.landing.industrySolution")}
													</Link>
												</li>
											) : null;
										})}
										<li>
											<Link href="/bang-gia">
												{t("mer.landing.pricingLinkText")}
												</Link>
										</li>
										<li>
											<Link href="/uoc-tinh-chi-phi">
												{t("mer.landing.estimateLinkText")}
												</Link>
										</li>
										<li>
											<DemoEnterButton className={site.articleDemoBtn}>
												{t("mer.landing.navDemo")} — {t("mer.landing.heroCtaDemo")}
											</DemoEnterButton>
										</li>
									</ul>
								</div>
							) : null}
							<JourneyStrip links={articleJourneyLinks(article.slug)} />
							<ShareButtons title={pick(article.title)} />
							<p>
								<Link href="/bai-viet">
									← {t("mer.landing.backToArticles")}
								</Link>
							</p>
						</article>
					</div>
				</div>
			</section>
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<RelatedEnd endSame={plan.endSame} endNext={plan.endNext} />
					<p style={{ marginTop: 24 }}>
						<Link
							href={`/bai-viet/danh-muc/${article.categorySlug}`}
							className={styles.btnBrown}
						>
							{articleCategoryName(article.categorySlug, language)} →
						</Link>{" "}
						<Link href="/bai-viet" className={styles.btnBrown}>
							{t("mer.landing.viewAll")}
						</Link>
					</p>
				</div>
			</section>
			<RecentlyViewed excludeSlug={slug} />
			<CtaBand />
		</div>
	);
}

/* ---------------- Contact ---------------- */

export function ContactView() {
	const { t, pick, language } = useLanguage();
	const [params, setParams] = useState<Record<string, string>>({});
	useEffect(() => {
		setParams({
			product: queryParam("san-pham"),
			example: queryParam("vi-du"),
			category: queryParam("danh-muc"),
			project: queryParam("du-an"),
			pack: queryParam("goi"),
		});
	}, []);
	const prefill = useMemo<ContactPrefill>(() => {
		const productSlug = params.product;
		const exampleSlug = params.example;
		const categorySlug = params.category;
		const projectSlug = params.project;
		const product = PRODUCTS.find((item) => item.slug === productSlug);
		if (product) {
			const name = productName(product, language);
			return {
				typeSlug: product.categories[0],
				subject: t("mer.landing.prefillProductSubject", {
					v0: name,
				}),
				message: t("mer.landing.prefillProductMessage", {
					v0: name,
				}),
				focusName: true,
			};
		}
		const example = EXAMPLES.find((item) => item.slug === exampleSlug);
		if (example) {
			return {
				typeSlug: example.categorySlug,
				subject: t("mer.landing.prefillExampleSubject", {
					v0: pick(example.name),
				}),
				message: t("mer.landing.prefillExampleMessage", {
					v0: pick(example.name),
				}),
				focusName: true,
			};
		}
		const project = PROJECTS.find((item) => item.slug === projectSlug);
		if (project) {
			return {
				typeSlug: project.industrySlug,
				subject: t("mer.landing.prefillProjectSubject", {
					v0: pick(project.name),
				}),
				message: t("mer.landing.prefillProjectMessage", {
					v0: pick(project.name),
				}),
				focusName: true,
			};
		}
		if (params.pack) {
			return {
				subject: t("mer.landing.prefillPackSubject", { v0: params.pack }),
				message: t("mer.landing.prefillPackMessage", { v0: params.pack }),
				focusName: true,
			};
		}
		const category = categoryBySlug(categorySlug ?? "");
		if (category) {
			return {
				typeSlug: category.slug,
				subject: t("mer.landing.prefillCategorySubject", {
					v0: pick(category.name),
				}),
				message: t("mer.landing.prefillCategoryMessage", {
					v0: pick(category.name),
				}),
				focusName: true,
			};
		}
		return {};
		// Prefill is computed once from the query on first render;
		// language is intentionally not a dependency so switching
		// language does not wipe what the visitor typed.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [params]);
	return (
		<div className={site.darkPage}>
			<PageHero
				compact
				kicker={t("mer.landing.contactPageKicker")}
				title={t("mer.landing.contactPageTitle")}
				lead={t("mer.landing.contactLead")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navContact") },
				]}
				visualSlug="lien-he"
			/>
			<section className={styles.section}>
				<div className={`${styles.container} ${styles.contactGrid} ${site.contactDark}`}>
					<div>
						<p className={styles.kickerDark}>
							{t("mer.landing.contactKicker")}
						</p>
						<h2 className={styles.h2}>
							{t("mer.landing.contactTitle")}
						</h2>
						<p className={styles.lead}>
							{t("mer.landing.contactInfoText")}
						</p>
						<div className={site.contactFormWrap}>
							<ContactForm
								key={`${prefill.subject ?? ""}-${prefill.typeSlug ?? ""}`}
								prefill={prefill}
							/>
						</div>
					</div>
					<div>
						<figure className={styles.contactPhoto}>
<Link href="/portfolio" className={styles.imgLink} aria-label={t("mer.landing.navPortfolio")}>
							<Image
								src={contactImage.src}
								data-fit={imageFit(contactImage.src)}
								alt={t(contactImage.altKey)}
								width={800}
								height={600}
								sizes="(max-width: 900px) 92vw, 460px"
							/>
							<figcaption>
								{t("mer.landing.footerSaigon")}
							</figcaption>
						</Link>
</figure>
						<div className={site.contactInfoCard}>
							<h3>{t("mer.landing.contactInfoTitle")}</h3>
						<ContactChannels />
							<p>{t("mer.landing.footerSaigon")}</p>
							<p>
								{t("mer.landing.footerEmailLabel")}{" "}
								<a href={`mailto:${CONTACT_EMAIL}`}>
									{CONTACT_EMAIL}
								</a>
							</p>
						</div>
					</div>
				</div>
			</section>
			<CtaBand />
		</div>
	);
}

/* ---------------- 404 ---------------- */
