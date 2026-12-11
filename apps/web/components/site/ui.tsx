"use client";

/**
 * Shared building blocks for inner pages: page hero with breadcrumb,
 * category/example/article cards, product list rows (Figma room-list
 * layout) and the CTA band. Visuals come from ./images: one photo per
 * industry category, example and article, and a rotating set across
 * the 59 modules, so no single fixed image repeats across the site.
 */
import React from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage, type LandingKey } from "./language";
import type { SiteArticle, SiteCategory, SiteExample } from "./content";
import {
	ALL_SITE_IMAGES,
	articleImage,
	categoryImage,
	exampleImage,
	imageBackendServer,
	imageErpDashboard,
	imageFashionBoutique,
	imageDesignFigma,
	imageNewsroom,
	imagePosterLaunch,
	imageRetailPos,
	lookupImage,
	productImage,
	type SiteImage,
} from "./images";
import type { SiteProduct } from "./products";

/** Hero visuals for the generic listing pages. */
const PAGE_IMAGES: Record<string, SiteImage> = {
	"gioi-thieu": imagePosterLaunch,
	"giai-phap": imageRetailPos,
	"san-pham": imageErpDashboard,
	"vi-du": imageFashionBoutique,
	"bai-viet": imageNewsroom,
	"lien-he": imageDesignFigma,
	"nen-tang": imageBackendServer,
};

/**
 * Resolve the photo for any slug: category, example and article maps
 * first, then the generic page visuals, then the rotating module set.
 */
export function imageFor(slug: string): SiteImage {
	const known =
		categoryImage[slug] ??
		exampleImage[slug] ??
		articleImage[slug] ??
		PAGE_IMAGES[slug];
	if (known) return known;
	let hash = 0;
	for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
	return ALL_SITE_IMAGES[hash % ALL_SITE_IMAGES.length]!;
}

export function Squiggle({ className }: { className?: string }) {
	return (
		<svg
			className={className}
			viewBox="0 0 220 60"
			fill="none"
			aria-hidden="true"
			focusable="false"
		>
			<path
				d="M4 44 C 40 8, 70 58, 108 26 S 180 6, 216 34"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeDasharray="1 7"
			/>
			<circle cx="216" cy="34" r="4" fill="currentColor" />
		</svg>
	);
}

export interface Crumb {
	href?: string;
	label: string;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
	const { t } = useLanguage();
	return (
		<ol
			className={site.breadcrumb}
			aria-label={t("mer.landing.breadcrumbLabel")}
		>
			{items.map((item, index) => (
				<li key={`${item.label}-${index}`}>
					{index > 0 ? <span aria-hidden="true">/</span> : null}
					{item.href ? (
						<Link href={item.href}>{item.label}</Link>
					) : (
						<span aria-current="page">{item.label}</span>
					)}
				</li>
			))}
		</ol>
	);
}

export function PageHero({
	kicker,
	title,
	lead,
	crumbs,
	visualSlug,
	children,
}: {
	kicker: string;
	title: string;
	lead: string;
	crumbs: Crumb[];
	visualSlug: string;
	children?: React.ReactNode;
}) {
	const { t } = useLanguage();
	const image = imageFor(visualSlug);
	return (
		<section className={site.pageHero}>
			<Squiggle className={`${styles.squiggle} ${styles.squiggleHero}`} />
			<div className={`${styles.container} ${site.pageHeroGrid}`}>
				<div>
					<Breadcrumb items={crumbs} />
					<p className={styles.kicker}>{kicker}</p>
					<h1 className={site.pageTitle}>{title}</h1>
					<p className={site.pageLead}>{lead}</p>
					{children}
				</div>
				<figure className={site.heroVisual}>
					<Image
						src={image.src}
						alt={t(image.altKey)}
						width={800}
						height={600}
						sizes="(max-width: 820px) 92vw, 460px"
						priority
					/>
				</figure>
			</div>
		</section>
	);
}

export function SectionHead({
	kicker,
	title,
	lead,
	action,
}: {
	kicker?: string;
	title: string;
	lead?: string;
	action?: React.ReactNode;
}) {
	return (
		<div className={site.sectionHead}>
			<div>
				{kicker ? <p className={styles.kickerDark}>{kicker}</p> : null}
				<h2 className={styles.h2}>{title}</h2>
				{lead ? <p className={styles.lead}>{lead}</p> : null}
			</div>
			{action}
		</div>
	);
}

export function CategoryCard({
	category,
	productCount,
}: {
	category: SiteCategory;
	productCount: number;
}) {
	const { t, pick } = useLanguage();
	const image = lookupImage(categoryImage, category.slug);
	return (
		<article className={site.card}>
			<div className={site.cardVisual}>
				<Image
					src={image.src}
					alt={t(image.altKey)}
					width={640}
					height={360}
					sizes="(max-width: 640px) 92vw, 380px"
				/>
				<span className={site.cardIcon} aria-hidden="true">
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.7"
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						<path d={category.icon} />
					</svg>
				</span>
			</div>
			<div className={site.cardBody}>
				<h3>
					<Link href={`/giai-phap/${category.slug}`}>
						{pick(category.name)}
					</Link>
				</h3>
				<p>{pick(category.tagline)}</p>
				<div className={site.cardFoot}>
					<span className={site.count}>
						{t("mer.landing.productsCount", { v0: productCount })}
					</span>
					<Link href={`/giai-phap/${category.slug}`}>
						{t("mer.landing.viewDetail")} →
					</Link>
				</div>
			</div>
		</article>
	);
}

export function ExampleCard({ example }: { example: SiteExample }) {
	const { t, pick } = useLanguage();
	const image = lookupImage(exampleImage, example.slug);
	return (
		<article className={site.card}>
			<div className={site.cardVisual}>
				<Image
					src={image.src}
					alt={t(image.altKey)}
					width={640}
					height={360}
					sizes="(max-width: 640px) 92vw, 380px"
				/>
			</div>
			<div className={site.cardBody}>
				<h3>
					<Link href={`/vi-du/${example.slug}`}>
						{pick(example.name)}
					</Link>
				</h3>
				<p>{pick(example.summary)}</p>
				<div className={site.cardFoot}>
					<span className={site.count}>
						{t("mer.landing.modulesUsed")}: {example.modules.length}
					</span>
					<Link href={`/vi-du/${example.slug}`}>
						{t("mer.landing.viewDetail")} →
					</Link>
				</div>
			</div>
		</article>
	);
}

export function ArticleCard({
	article,
	categoryName,
}: {
	article: SiteArticle;
	categoryName: string;
}) {
	const { t, pick, language } = useLanguage();
	const image = lookupImage(articleImage, article.slug);
	const date = new Intl.DateTimeFormat(
		language === "vi" ? "vi-VN" : "en-GB",
		{ day: "2-digit", month: "2-digit", year: "numeric" },
	).format(new Date(`${article.date}T00:00:00`));
	return (
		<article className={site.card}>
			<div className={site.cardVisual}>
				<Image
					src={image.src}
					alt={t(image.altKey)}
					width={640}
					height={360}
					sizes="(max-width: 640px) 92vw, 380px"
				/>
			</div>
			<div className={site.cardBody}>
				<p className={site.metaLine}>
					<strong>{categoryName}</strong>
					<span>{date}</span>
					<span>
						{t("mer.landing.readingTime", {
							v0: article.readingMinutes,
						})}
					</span>
				</p>
				<h3>
					<Link href={`/bai-viet/${article.slug}`}>
						{pick(article.title)}
					</Link>
				</h3>
				<p>{pick(article.excerpt)}</p>
				<div className={site.cardFoot}>
					<Link href={`/bai-viet/${article.slug}`}>
						{t("mer.landing.readMore")} →
					</Link>
				</div>
			</div>
		</article>
	);
}

/** Bilingual label for the raw tier value stored in products.ts. */
export function tierLabelKey(tier: string): LandingKey {
	switch (tier) {
		case "core":
			return "mer.landing.tierCore";
		case "industry":
			return "mer.landing.tierIndustry";
		default:
			return "mer.landing.tierExtended";
	}
}

export function productName(product: SiteProduct, language: "vi" | "en") {
	return language === "vi" ? product.nameVi : product.nameEn;
}

export function ProductRow({ product }: { product: SiteProduct }) {
	const { t, language } = useLanguage();
	const image = productImage(product.slug, product.groupVi);
	const name = productName(product, language);
	const monogram = product.slug
		.split("-")
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
	return (
		<article className={site.productRow}>
			<Link
				href={`/san-pham/${product.slug}`}
				className={site.productVisual}
				aria-label={name}
			>
				<Image
					src={image.src}
					alt=""
					width={440}
					height={330}
					sizes="(max-width: 640px) 92vw, 220px"
				/>
				<span className={site.mono} aria-hidden="true">
					{monogram}
				</span>
			</Link>
			<div className={site.productMain}>
				<p className={site.metaLine}>
					<strong>
						{language === "vi" ? product.groupVi : product.groupEn}
					</strong>
					<span className={site.tierBadge}>
						{t(tierLabelKey(product.tier))}
					</span>
				</p>
				<h3>
					<Link href={`/san-pham/${product.slug}`}>{name}</Link>
				</h3>
				<p>{language === "vi" ? product.descVi : product.descEn}</p>
				<Link href={`/san-pham/${product.slug}`}>
					{t("mer.landing.viewDetail")} →
				</Link>
			</div>
			<div className={site.productSide}>
				<span className={site.routeBadge}>
					{product.routes}
					<small>{t("mer.landing.infoRoutes")}</small>
				</span>
				<Link
					href={`/lien-he?san-pham=${product.slug}`}
					className={styles.btnBrown}
				>
					{t("mer.landing.talkNow")}
				</Link>
			</div>
		</article>
	);
}

export function CtaBand({
	titleKey = "mer.landing.ctaBandTitle",
	textKey = "mer.landing.ctaBandText",
	href = "/lien-he",
}: {
	titleKey?: LandingKey;
	textKey?: LandingKey;
	href?: string;
}) {
	const { t } = useLanguage();
	return (
		<section className={styles.ctaBand}>
			<div className={styles.container}>
				<h2>{t(titleKey)}</h2>
				<p>{t(textKey)}</p>
				<Link href={href} className={styles.btnGold}>
					{t("mer.landing.inboxNow")}
				</Link>
			</div>
		</section>
	);
}
