"use client";

/**
 * Published admin-managed articles (mer-platform kind=article)
 * merged over the static article fallback, client-side so SSG/SEO
 * of the built-in articles never depends on the API:
 *
 * - ManagedArticlesSection (on /bai-viet and each category page)
 *   renders only when the API returns published articles;
 *   empty/error keeps the static list exactly as shipped. Cards
 *   link to /bai-viet/:slug. The server passes the articles it
 *   resolved (`initialArticles`) so the cards — and their links —
 *   are in the SSR HTML crawlers read; the old client-only fetch
 *   left every API article with zero incoming links (orphan in
 *   sitemap.xml) even though the section appeared after JS ran.
 * - ManagedArticleDetail renders the API version of a slug when one
 *   is published (overriding the static article of the same slug),
 *   the static detail while loading / when the API has nothing for
 *   a known static slug, and a not-published notice for unknown
 *   slugs with no API article. Both shapes close with related
 *   articles (same category first) so API articles also earn
 *   incoming links from other article pages, not just listings.
 *
 * Body text is rendered as React text (paragraphs, ## headings,
 * "- " lists) — never raw HTML from the API.
 */
import React, { useEffect, useState } from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import managed from "./managed-articles.module.css";
import { useLanguage } from "./language";
import { ARTICLE_CATEGORIES, ARTICLES } from "./content";
import {
	fetchMerPlatformArticles,
	publishedArticles,
	managedArticlesForStaticPage,
	relatedManagedArticles,
	resolveArticleCategorySlug,
	sliceArticlesForCards,
	type MerPlatformArticle,
} from "./mer-platform";

type LoadState =
	| { phase: "loading"; articles: MerPlatformArticle[] }
	| { phase: "done"; articles: MerPlatformArticle[] };

/** Slugs the static catalogue already links from its own listing,
 *  category and related plan — API overrides of these need no
 *  second card (same URL), API-only slugs are the ones that were
 *  orphaned and must surface everywhere below. */
const STATIC_SLUGS = new Set(ARTICLES.map((article) => article.slug));

function usePublishedArticles(
	initialArticles: MerPlatformArticle[] = [],
	keepBodySlug?: string,
): LoadState {
	const { language } = useLanguage();
	// Server-resolved articles seed the first render, so SSR HTML
	// (what crawlers and link checkers read) already links every
	// published API article; the client fetch then swaps in the
	// visitor's language.
	const [state, setState] = useState<LoadState>(() =>
		initialArticles.length > 0
			? { phase: "done", articles: initialArticles }
			: { phase: "loading", articles: [] },
	);
	useEffect(() => {
		let cancelled = false;
		// Article items only (both locales, no site-copy payload):
		// merge by slug+locale client-side so a vi-only article
		// still shows for en visitors instead of vanishing.
		void fetchMerPlatformArticles().then((content) => {
			if (cancelled) return;
			// API unreachable from the browser: keep the server copy
			// instead of wiping links the SSR HTML already shipped.
			if (!content) {
				setState((current) => ({ ...current, phase: "done" }));
				return;
			}
			setState({
				phase: "done",
				articles: sliceArticlesForCards(
					publishedArticles(content, language),
					keepBodySlug,
				),
			});
		});
		return () => {
			cancelled = true;
		};
	}, [language]);
	return state;
}

function formatDate(date: string, language: "vi" | "en"): string {
	if (!date) return "";
	return new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	}).format(new Date(`${date}T00:00:00`));
}

function ManagedArticleCard({ article }: { article: MerPlatformArticle }) {
	const { t, language } = useLanguage();
	return (
		<article className={managed.card}>
			{article.coverImageUrl ? (
				<Link
					href={`/bai-viet/${article.slug}`}
					className={managed.cardVisual}
					aria-label={article.title}
				>
					{/* API cover: plain img, no remote allowlist. */}
					<img
						src={article.coverImageUrl}
						alt={article.title}
						width={800}
						height={500}
						loading="lazy"
						decoding="async"
					/>
				</Link>
			) : null}
			<div className={managed.cardBody}>
				<p className={managed.meta}>
					{article.date ? (
						<time dateTime={article.date}>
							{formatDate(article.date, language)}
						</time>
					) : null}
					{article.readingMinutes ? (
						<span>
							{t("mer.landing.readingTime", {
								v0: article.readingMinutes,
							})}
						</span>
					) : null}
				</p>
				<h3>
					<Link href={`/bai-viet/${article.slug}`}>{article.title}</Link>
				</h3>
				{article.summary ? <p>{article.summary}</p> : null}
				<Link href={`/bai-viet/${article.slug}`} className={managed.readMore}>
					{t("mer.landing.readMore")} →
				</Link>
			</div>
		</article>
	);
}

/**
 * Latest admin-published articles. On /bai-viet every API-only
 * article is listed; on a category page only the ones whose
 * resolved category matches, so each API article is linked from
 * both its listing and its category hub. Static-slug overrides are
 * skipped — the static card above already links that URL.
 */
export function ManagedArticlesSection({
	initialArticles = [],
	categorySlug,
}: {
	initialArticles?: MerPlatformArticle[];
	categorySlug?: string;
}) {
	const { t } = useLanguage();
	const { articles } = usePublishedArticles(initialArticles);
	const visible = articles.filter(
		(article) =>
			!STATIC_SLUGS.has(article.slug) &&
			(!categorySlug ||
				resolveArticleCategorySlug(article, ARTICLE_CATEGORIES) ===
					categorySlug),
	);
	if (visible.length === 0) return null;
	return (
		<section className={managed.section}>
			<div className={styles.container}>
				<p className={styles.kicker}>
					{t("mer.landing.managedArticlesKicker")}
				</p>
				<h2 className={styles.h2}>
					{t("mer.landing.managedArticlesTitle")}
				</h2>
				<p className={styles.lead}>
					{t("mer.landing.managedArticlesLead")}
				</p>
				<div className={managed.grid}>
					{visible.map((article) => (
						<ManagedArticleCard key={article.slug} article={article} />
					))}
				</div>
			</div>
		</section>
	);
}

/**
 * Related strip closing an article page: same-category API
 * articles first (then newest others), plus static articles of the
 * same category when the current article itself is API-only. This
 * is the third incoming-link source for API articles (listing +
 * category + other articles) and keeps readers inside the topic.
 */
function ManagedRelated({
	articles,
	currentSlug,
	includeStatic,
	headingKey = "mer.landing.relatedArticles",
}: {
	articles: MerPlatformArticle[];
	currentSlug: string;
	includeStatic: boolean;
	headingKey?: "mer.landing.relatedArticles" | "mer.landing.managedArticlesTitle";
}) {
	const { t, pick } = useLanguage();
	const staticCurrent = ARTICLES.find(
		(article) => article.slug === currentSlug,
	);
	// Static pages surface same-category API articles only; an API
	// article's own page keeps same-category-first, then newest.
	const related = staticCurrent
		? managedArticlesForStaticPage(
				articles,
				currentSlug,
				staticCurrent.categorySlug,
				ARTICLE_CATEGORIES,
				{ count: 3, excludeSlugs: STATIC_SLUGS },
			)
		: relatedManagedArticles(articles, currentSlug, ARTICLE_CATEGORIES, {
				count: 3,
				excludeSlugs: STATIC_SLUGS,
			});
	const current = articles.find((article) => article.slug === currentSlug);
	const categorySlug = current
		? resolveArticleCategorySlug(current, ARTICLE_CATEGORIES)
		: "";
	const staticRelated =
		includeStatic && categorySlug
			? ARTICLES.filter(
					(article) =>
						article.categorySlug === categorySlug &&
						article.slug !== currentSlug,
				).slice(0, 3)
			: [];
	if (related.length === 0 && staticRelated.length === 0) return null;
	return (
		<section className={managed.section}>
			<div className={styles.container}>
				<h2 className={styles.h2}>{t(headingKey)}</h2>
				<div className={managed.grid}>
					{related.map((article) => (
						<ManagedArticleCard key={article.slug} article={article} />
					))}
					{staticRelated.map((article) => (
						<article key={article.slug} className={managed.card}>
							<div className={managed.cardBody}>
								<h3>
									<Link href={`/bai-viet/${article.slug}`}>
										{pick(article.title)}
									</Link>
								</h3>
								<p>{pick(article.excerpt)}</p>
								<Link
									href={`/bai-viet/${article.slug}`}
									className={managed.readMore}
								>
									{t("mer.landing.readMore")} →
								</Link>
							</div>
						</article>
					))}
				</div>
			</div>
		</section>
	);
}

function renderBody(body: string): React.ReactNode[] {
	const blocks: React.ReactNode[] = [];
	let list: string[] = [];
	const flushList = (key: string) => {
		if (list.length === 0) return;
		const items = list;
		list = [];
		blocks.push(
			<ul key={key}>
				{items.map((item, index) => (
					<li key={index}>{item}</li>
				))}
			</ul>,
		);
	};
	body
		.split(/\n{2,}/)
		.map((chunk) => chunk.trim())
		.filter(Boolean)
		.forEach((chunk, index) => {
			const lines = chunk.split("\n").map((line) => line.trim());
			if (lines.every((line) => line.startsWith("- "))) {
				list.push(...lines.map((line) => line.slice(2)));
				flushList(`list-${index}`);
				return;
			}
			flushList(`list-${index}`);
			if (chunk.startsWith("## ") || chunk.startsWith("# ")) {
				blocks.push(
					<h2 key={index}>{chunk.replace(/^#{1,2}\s+/, "")}</h2>,
				);
			} else {
				blocks.push(<p key={index}>{lines.join(" ")}</p>);
			}
		});
	flushList("list-end");
	return blocks;
}

export function ManagedArticleDetail({
	slug,
	staticDetail,
	initialArticle = null,
	initialArticles = [],
}: {
	slug: string;
	/** Static detail for a known slug; null for API-only slugs. */
	staticDetail: React.ReactNode;
	/**
	 * Article resolved on the server (vi) so API-only slugs render
	 * real H1/body in SSR HTML for SEO instead of an empty shell;
	 * the client fetch still swaps in the visitor's language.
	 */
	initialArticle?: MerPlatformArticle | null;
	/** All server-resolved API articles, for the related strip. */
	initialArticles?: MerPlatformArticle[];
}) {
	const { t, pick, language } = useLanguage();
	const { phase, articles } = usePublishedArticles(initialArticles, slug);
	const fetched = articles.find((item) => item.slug === slug);
	// Server article stands until the client fetch resolves; after
	// that a static slug falls back to its static detail, while an
	// API-only slug keeps the server copy if the client fetch fails.
	const article =
		fetched ??
		(phase === "loading" || !staticDetail
			? (initialArticle ?? undefined)
			: undefined);
	if (!article) {
		if (staticDetail)
			return (
				<>
					{staticDetail}
					{/* Static article pages also surface the newest
					    admin articles, so API-only posts earn incoming
					    links from article pages, not just listings. */}
					<ManagedRelated
						articles={articles}
						currentSlug={slug}
						includeStatic={false}
						headingKey="mer.landing.managedArticlesTitle"
					/>
				</>
			);
		if (phase === "loading") return null;
		return (
			<section className={managed.detail}>
				<div className={managed.detailInner}>
					<p className={managed.summary}>
						{t("mer.landing.managedArticleMissing")}
					</p>
					<Link href="/bai-viet" className={managed.backLink}>
						← {t("mer.landing.managedArticleBack")}
					</Link>
				</div>
			</section>
		);
	}
	const categorySlug = resolveArticleCategorySlug(
		article,
		ARTICLE_CATEGORIES,
	);
	const category = ARTICLE_CATEGORIES.find(
		(item) => item.slug === categorySlug,
	);
	return (
		<>
		<section className={managed.detail}>
			<div className={managed.detailInner}>
				<p className={styles.kicker}>
					<Link href="/bai-viet">{t("mer.landing.navArticles")}</Link>
					{category ? (
						<>
							{" / "}
							<Link href={`/bai-viet/danh-muc/${category.slug}`}>
								{pick(category.name)}
							</Link>
						</>
					) : null}
				</p>
				<h1>{article.title}</h1>
				<p className={managed.meta}>
					{article.date ? (
						<time dateTime={article.date}>
							{formatDate(article.date, language)}
						</time>
					) : null}
					{article.readingMinutes ? (
						<span>
							{t("mer.landing.readingTime", {
								v0: article.readingMinutes,
							})}
						</span>
					) : null}
				</p>
				{article.summary ? (
					<p className={managed.summary}>{article.summary}</p>
				) : null}
				{article.coverImageUrl ? (
					<figure className={managed.cover}>
						<img src={article.coverImageUrl} alt={article.title} width={1200} height={750} fetchPriority="high" decoding="async" />
					</figure>
				) : null}
				<div className={managed.prose}>{renderBody(article.body)}</div>
				<p>
					{category ? (
						<Link
							href={`/bai-viet/danh-muc/${category.slug}`}
							className={managed.backLink}
						>
							{pick(category.name)} →
						</Link>
					) : null}{" "}
					<Link href="/bai-viet" className={managed.backLink}>
						← {t("mer.landing.managedArticleBack")}
					</Link>
				</p>
			</div>
		</section>
		<ManagedRelated
			articles={articles}
			currentSlug={slug}
			includeStatic={!staticDetail}
		/>
		</>
	);
}
