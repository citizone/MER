"use client";

/**
 * Shared building blocks for inner pages: page hero with breadcrumb,
 * category/example/article cards, product list rows (Figma room-list
 * layout) and the CTA band. Visuals come from ./images: one photo per
 * industry category, example and article, and a rotating set across
 * the 60 modules, so no single fixed image repeats across the site.
 */
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage, type LandingKey } from "./language";
import type { SiteArticle, SiteCategory, SiteExample } from "./content";
import {
	ALL_SITE_IMAGES,
	articleImage,
	categoryImage,
	exampleImage,
	guideImage,
	imageHandover,
	imageBackendServer,
	imageErpDashboard,
	imageFashionBoutique,
	imageDesignFigma,
	imageNewsroom,
	imagePosterLaunch,
	imageRetailPos,
	lookupImage,
	policyImage,
	projectImage,
	type SiteImage,
	imageFit,
} from "./images";
import type { SiteProduct } from "./products";
import type { SiteProject } from "./projects";
import { JsonLd, breadcrumbJsonLd } from "./jsonld";
import {
	CompareButton,
	FavoriteButton,
	Highlight,
	TagChips,
} from "./explorer";

/** Hero visuals for the generic listing pages. */
const PAGE_IMAGES: Record<string, SiteImage> = {
	"gioi-thieu": imagePosterLaunch,
	"giai-phap": imageRetailPos,
	"san-pham": imageErpDashboard,
	"vi-du": imageFashionBoutique,
	"bai-viet": imageNewsroom,
	"lien-he": imageDesignFigma,
	"huong-dan": imageErpDashboard,
	"chinh-sach": imageHandover,
	"tags": imageNewsroom,
	"da-luu": imageHandover,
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
		guideImage[slug] ??
		policyImage[slug] ??
		projectImage[slug] ??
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
	const pathname = usePathname();
	return (
		<>
			<JsonLd data={breadcrumbJsonLd(items, pathname ?? undefined)} />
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
		</>
	);
}

export function PageHero({
	kicker,
	title,
	lead,
	crumbs,
	visualSlug,
	visualSrc,
	visualAlt,
	compact = false,
	children,
}: {
	kicker: string;
	title: string;
	lead: string;
	crumbs: Crumb[];
	visualSlug: string;
	visualSrc?: string;
	visualAlt?: string;
	/** Shorter hero for blog/project/contact pages (redesign sample). */
	compact?: boolean;
	children?: React.ReactNode;
}) {
	const { t } = useLanguage();
	const image = imageFor(visualSlug);
	return (
		<section className={`${site.pageHero} ${compact ? site.compactHero : ""}`}>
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
<Link href="/thu-vien-hinh-anh" className={site.imgLink} aria-label={t("mer.landing.imgCtaGallery")}>
					<Image
						src={visualSrc ?? image.src}
						data-fit={imageFit(visualSrc ?? image.src)}
						alt={visualAlt ?? t(image.altKey)}
						width={800}
						height={600}
						sizes="(max-width: 820px) 92vw, 460px"
						priority
					/>
				</Link>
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
				<Link href={`/giai-phap/${category.slug}`} className={site.cardVisualLink} aria-label={pick(category.name)}>
					<Image
						src={image.src}
						data-fit={imageFit(image.src)}
						alt={t(image.altKey)}
						width={640}
						height={360}
						sizes="(max-width: 640px) 92vw, 380px"
					/>
				</Link>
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
				<TagChips kind="category" slug={category.slug} />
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
				<Link href={`/vi-du/${example.slug}`} className={site.cardVisualLink} aria-label={pick(example.name)}>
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
							kind: "example",
							slug: example.slug,
							href: `/vi-du/${example.slug}`,
							titleVi: example.name.vi,
							titleEn: example.name.en,
						}}
					/>
				</span>
			</div>
			<div className={site.cardBody}>
				<h3>
					<Link href={`/vi-du/${example.slug}`}>
						{pick(example.name)}
					</Link>
				</h3>
				<p>{pick(example.summary)}</p>
				<TagChips
					kind="example"
					slug={example.slug}
					categorySlug={example.categorySlug}
				/>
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
				<Link href={`/bai-viet/${article.slug}`} className={site.cardVisualLink} aria-label={pick(article.title)}>
					<Image
						src={article.image ?? image.src}
						data-fit={imageFit(article.image ?? image.src)}
						alt={article.imageAlt ? pick(article.imageAlt) : t(image.altKey)}
						width={640}
						height={360}
						sizes="(max-width: 640px) 92vw, 380px"
					/>
				</Link>
				<span className={site.cardFav}>
					<FavoriteButton
						item={{
							kind: "article",
							slug: article.slug,
							href: `/bai-viet/${article.slug}`,
							titleVi: article.title.vi,
							titleEn: article.title.en,
						}}
					/>
				</span>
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
				<TagChips kind="article" slug={article.slug} />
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


/* Semantic module icon: one recognizable glyph per module family,
   replacing random industry photos + monogram letters on cards. */
const MODULE_ICONS: [RegExp, string][] = [
	[/accounting|finance|budget|receivable/, "M4 5h16M4 12h16M4 19h10M18 16l3 3-3 3"],
	[/warehouse|inventory|catalog|pim|assets/, "M3 8l9-5 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8"],
	[/ai|growth/, "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"],
	[/audit|security|user-accounts/, "M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6l8-3zM9 12l2 2 4-4"],
	[/b2b|multi-company|supplier/, "M4 21V6a2 2 0 012-2h8a2 2 0 012 2v15M16 10h3a1 1 0 011 1v10M2 21h20M8 8h2m-2 4h2m-2 4h2"],
	[/qr|wallet|payment/, "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 20h.01M17 20h.01M20 17h.01"],
	[/pos|sales|trade-in/, "M4 7h16l-1.5 9h-13L4 7zM4 7L3 4H1m6 16a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm10 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z"],
	[/crm|customer|self-service/, "M16 19c0-2.2-1.8-4-4-4s-4 1.8-4 4M12 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM19 19c0-1.7-1-3.2-2.5-3.8M17.5 4.6a3.5 3.5 0 010 6.3"],
	[/hrm|payroll|performance|okr/, "M4 20V10m6 10V4m6 16v-8m4 8H2"],
	[/report|bi-|alert/, "M4 4v16h16M8 16v-5m4 5V8m4 8v-7"],
	[/delivery|logistics|fulfilment/, "M2 7h11v9H2zM13 10h5l3 3v3h-8M6 19a2 2 0 100-4 2 2 0 000 4zm11 0a2 2 0 100-4 2 2 0 000 4z"],
	[/marketing|social|live/, "M3 11l14-6v14L3 13v-2zM7 13v6a2 2 0 004 0v-4.5M20 9a4 4 0 010 6"],
	[/seo|search/, "M11 5a6 6 0 106 6 6 6 0 00-6-6zM16 16l5 5"],
	[/booking|services|fnb|kitchen/, "M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4m8-4v4"],
	[/real-estate|classifieds/, "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"],
	[/content|media|cms|publishing/, "M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6"],
	[/documents|approvals|invoicing/, "M7 3h7l5 5v13H7zM14 3v5h5M10 15l2 2 4-4"],
	[/automation|api|headless|extension|sdk|integrations/, "M8 8l-5 4 5 4m8-8l5 4-5 4M13 4l-2 16"],
	[/notifications/, "M18 16H6c1.5-1.5 2-3 2-6a4 4 0 018 0c0 3 .5 4.5 2 6zM10 20a2.2 2.2 0 004 0"],
	[/projects|tasks|release|operations|architecture/, "M4 6h16M4 12h10M4 18h13M18 10l2 2-2 2"],
	[/manufacturing|quality|maintenance/, "M14 7a4 4 0 015.6-3.6L16 7l2 2 3.6-3.6A4 4 0 0118 11l-8.5 8.5a2.1 2.1 0 01-3-3L15 8"],
	[/purchasing/, "M3 4h3l2.5 12h10L21 8H7M10 20a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm8 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z"],
	[/support|warranty/, "M12 21s-7-4.3-9.3-9A5.2 5.2 0 0112 6.4 5.2 5.2 0 0121.3 12C19 16.7 12 21 12 21z"],
	[/platform|core|admin|builder|packs|customization|mer-platform|website/, "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10l2.1 2.1m0-14.2L17 7M7 17l-2.1 2.1"],
	[/executive|strategy/, "M4 19l5-6 4 3 6-8M15 8h4v4"],
	[/omnichannel/, "M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v7H4zM13 14h7v7h-7z"],
];
export function ModuleIcon({ slug }: { slug: string }) {
	const path = MODULE_ICONS.find(([re]) => re.test(slug))?.[1] ?? "M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v7H4zM13 14h7v7h-7z";
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d={path} />
		</svg>
	);
}

export function ProductRow({
	product,
	query = "",
}: {
	product: SiteProduct;
	query?: string;
}) {
	const { t, language } = useLanguage();
	const name = productName(product, language);
	return (
		<article className={site.productRow}>
			<Link
				href={`/san-pham/${product.slug}`}
				className={site.productVisual}
				aria-label={name}
			>
				<ModuleIcon slug={product.slug} />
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
					<Link href={`/san-pham/${product.slug}`}>
						<Highlight text={name} query={query} />
					</Link>
				</h3>
				<p>
					<Highlight
						text={
							language === "vi"
								? product.descVi
								: product.descEn
						}
						query={query}
					/>
				</p>
				<TagChips kind="product" slug={product.slug} />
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
				<CompareButton slug={product.slug} />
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
		</article>
	);
}

export function LeaderChips() {
	const { t } = useLanguage();
	const chips: LandingKey[] = [
		"mer.landing.chipHandCoded",
		"mer.landing.chipNoWordpress",
		"mer.landing.chipDesignDevQa",
		"mer.landing.chipMaintenance",
		"mer.landing.chipSaigon",
	];
	return (
		<ul className={site.leaderChips}>
			{chips.map((chip) => (
				<li key={chip}>{t(chip)}</li>
			))}
		</ul>
	);
}

export function LeaderMessage() {
	const { t } = useLanguage();
	return (
		<figure className={site.leaderMessage}>
			<blockquote>{t("mer.landing.leaderMessage")}</blockquote>
			<figcaption>{t("mer.landing.leaderName")}</figcaption>
			<LeaderChips />
		</figure>
	);
}

export const ZALO_URL = "https://zalo.me/0938788091";
export const MESSENGER_URL = "https://m.me/subin.subin.90";
export const FACEBOOK_URL = "https://www.facebook.com/subin.subin.90";

export function ContactChannels({
	formHref = "/lien-he",
	zaloUrl = ZALO_URL,
	zaloLabel,
	messengerUrl = MESSENGER_URL,
}: {
	formHref?: string;
	/** Admin-managed contact channels (mer-platform); built-in fallback. */
	zaloUrl?: string;
	zaloLabel?: string;
	messengerUrl?: string;
}) {
	const { t } = useLanguage();
	return (
		<div className={site.contactChannels}>
			<a href={zaloUrl} target="_blank" rel="noopener noreferrer" aria-label={t("mer.landing.contactZaloAria")}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M8.5 9.5h7l-7 5h7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
				{zaloLabel ?? t("mer.landing.contactZalo")}
			</a>
			<a href={messengerUrl} target="_blank" rel="noopener noreferrer" aria-label={t("mer.landing.contactMessengerAria")}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-9 9c0 2 .65 3.8 1.8 5.3L4 21l3.8-1.2A9 9 0 1 0 12 3Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m7 14 3-3 2.2 2.2L16 9.5 13 13l-2.2-2.2L7 14Z" fill="currentColor"/></svg>
				{t("mer.landing.contactMessenger")}
			</a>
			<Link href={formHref}>{t("mer.landing.contactFormChannel")}</Link>
		</div>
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
		<section className={`${styles.ctaBand} ${site.ctaDark}`}>
			<span className={site.merWatermark} aria-hidden="true">MER</span>
			<div className={`${styles.container} ${site.ctaInner}`}>
				<h2>{t(titleKey)}</h2>
				<p>{t(textKey)}</p>
				<LeaderChips />
				<ContactChannels formHref={href} />
				<nav className={site.ctaNextLinks} aria-label={t("mer.landing.seePricing")}>
					<Link href="/bang-gia">{t("mer.landing.seePricing")} →</Link>
					<Link href="/uoc-tinh-chi-phi">
						{t("mer.landing.heroCtaEstimate")} →
					</Link>
					<Link href="/dat-lich-tu-van">
						{t("mer.landing.navBooking")} →
					</Link>
				</nav>
			</div>
		</section>
	);
}

export function ProjectCard({ project }: { project: SiteProject }) {
	const { t, pick } = useLanguage();
	const image = lookupImage(projectImage, project.slug);
	return (
		<article className={site.card}>
			<div className={site.cardVisual}>
				<Link href={`/du-an/${project.slug}`} className={site.cardVisualLink} aria-label={pick(project.name)}>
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
							kind: "project",
							slug: project.slug,
							href: `/du-an/${project.slug}`,
							titleVi: project.name.vi,
							titleEn: project.name.en,
						}}
					/>
				</span>
			</div>
			<div className={site.cardBody}>
				<p className={site.count}>
					{pick(project.type)}{project.kind === "figma" ? "" : ` · ${project.started ?? project.year}`}
				</p>
				<h3>
					<Link href={`/du-an/${project.slug}`}>
						{pick(project.name)}
					</Link>
				</h3>
				<p>{pick(project.summary)}</p>
				<TagChips kind="project" slug={project.slug} />
				<div className={site.cardFoot}>
					<span className={site.count}>
						{project.tech.slice(0, 3).join(" · ")}
					</span>
					<Link href={`/du-an/${project.slug}`}>
						{t("mer.landing.viewDetail")} →
					</Link>
				</div>
			</div>
		</article>
	);
}
