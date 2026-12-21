"use client";

/**
 * Published admin-managed articles (mer-platform kind=article)
 * merged over the static article fallback, client-side so SSG/SEO
 * of the built-in articles never depends on the API:
 *
 * - ManagedArticlesSection (on /bai-viet) renders only when the API
 *   returns published articles; empty/error keeps the static list
 *   exactly as shipped. Cards link to /bai-viet/:slug.
 * - ManagedArticleDetail renders the API version of a slug when one
 *   is published (overriding the static article of the same slug),
 *   the static detail while loading / when the API has nothing for
 *   a known static slug, and a not-published notice for unknown
 *   slugs with no API article.
 *
 * Body text is rendered as React text (paragraphs, ## headings,
 * "- " lists) — never raw HTML from the API.
 */
import React, { useEffect, useState } from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import managed from "./managed-articles.module.css";
import { useLanguage } from "./language";
import {
	fetchMerPlatformContent,
	publishedArticles,
	type MerPlatformArticle,
} from "./mer-platform";

type LoadState =
	| { phase: "loading"; articles: MerPlatformArticle[] }
	| { phase: "done"; articles: MerPlatformArticle[] };

function usePublishedArticles(): LoadState {
	const { language } = useLanguage();
	const [state, setState] = useState<LoadState>({
		phase: "loading",
		articles: [],
	});
	useEffect(() => {
		let cancelled = false;
		// No locale filter on the request: merge by slug+locale
		// client-side so a vi-only article still shows for en
		// visitors instead of vanishing.
		void fetchMerPlatformContent().then((content) => {
			if (cancelled) return;
			setState({
				phase: "done",
				articles: publishedArticles(content, language),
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

export function ManagedArticlesSection() {
	const { t, language } = useLanguage();
	const { articles } = usePublishedArticles();
	if (articles.length === 0) return null;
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
					{articles.map((article) => (
						<article key={article.slug} className={managed.card}>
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
									<Link href={`/bai-viet/${article.slug}`}>
										{article.title}
									</Link>
								</h3>
								{article.summary ? <p>{article.summary}</p> : null}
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
}) {
	const { t, language } = useLanguage();
	const { phase, articles } = usePublishedArticles();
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
		if (staticDetail) return <>{staticDetail}</>;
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
	return (
		<section className={managed.detail}>
			<div className={managed.detailInner}>
				<p className={styles.kicker}>
					{t("mer.landing.managedArticlesKicker")}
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
				<Link href="/bai-viet" className={managed.backLink}>
					← {t("mer.landing.managedArticleBack")}
				</Link>
			</div>
		</section>
	);
}
