"use client";
import { API_ROUTE_COUNT, MODULE_COUNT } from "../site/platform-stats";
import { SITE_URL } from "../site/seo";

/**
 * MER Platform public landing page (apex - mercms.com).
 *
 * Layout follows the reference Figma board the owner supplied
 * (desktop + mobile): full-bleed hero with a floating pill action
 * bar overlapping its lower edge, alternating image/text intro with
 * numbered circles, a full-width CTA band, a rounded mosaic
 * gallery, image-top cards, an article list, a contact form beside
 * a photo and a dark multi-column footer. Only the layout/style is
 * borrowed; the palette is the MER earthy brown + gold from the MER
 * posters and every word introduces MER Platform.
 *
 * All visible copy lives in ./locales (vi default, en from the
 * I18N_LANGUAGE preference shared with the admin language switch).
 * Styles are scoped in ./landing.module.css; the old Velzon
 * Bootstrap landing stylesheet is no longer loaded by this app.
 */
import React, { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LandingKey } from "./locales";
import styles from "./landing.module.css";
import { useLanguage } from "../site/language";
import ContactForm, { type ContactPrefill } from "../site/ContactForm";
import { HOME_ARTICLES } from "../site/nav-data";
import { RecentlyViewed } from "../site/explorer";
import {
	BeforeAfter,
	CountUp,
	JourneyTimeline,
	ProjectMarquee,
	Reveal,
} from "../site/premium";
import { PRICING_PACKAGES } from "../site/pricing";
import { PROJECTS } from "../site/projects";
import { ContactChannels, LeaderMessage, ProjectCard } from "../site/ui";
import { AdminShowcase } from "../site/admin-showcase";
import { HomePillarsSection } from "../site/home-pillars";
import { DemoEnterButton } from "../site/demo-enter";
import {
	ProofSection,
	ValueCtaSection,
	WhyWorthItSection,
} from "../site/value-sections";
import siteStyles from "../site/site.module.css";
import { JsonLd, faqJsonLd } from "../site/jsonld";
import {
	resolveMerPlatformContent,
	type MerPlatformPublicContent,
} from "../site/mer-platform";
import {
	articleImage,
	categoryImage,
	contactImage,
	galleryImages,
	heroImage,
	lookupImage,
	imageErpDashboard,
	imageFigmaCode,
	imageHandover,
	imageMaintenance,
	imageQaTesting,
	imageTeamLeader,
	processImage,
	imageFit,
} from "../site/images";
import { formatDecimalTrim } from "../site/money";

/** Photos per industry/project live in ../site/images (one image per
 * category, example and article; the MER poster stays as the hero
 * brand visual only). */

/** Industry packs; ids double as anchor targets and form values. */
const PACKS: {
	id: string;
	icon: string;
	title: LandingKey;
	text: LandingKey;
	tag: LandingKey;
}[] = [
	{
		id: "retail-erp",
		icon: "M4 7h16M4 7v13h16V7M4 7l2-3h12l2 3M9 20v-6h6v6",
		title: "mer.landing.pack1Title",
		text: "mer.landing.pack1Text",
		tag: "mer.landing.pack1Tag",
	},
	{
		id: "ecommerce",
		icon: "M3 4h3l2.5 12h10L21 8H7M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
		title: "mer.landing.pack2Title",
		text: "mer.landing.pack2Text",
		tag: "mer.landing.pack2Tag",
	},
	{
		id: "news",
		icon: "M5 4h13v16H5zM18 8h2v10a2 2 0 0 1-2 2M8 8h7M8 12h7M8 16h5",
		title: "mer.landing.pack3Title",
		text: "mer.landing.pack3Text",
		tag: "mer.landing.pack3Tag",
	},
	{
		id: "real-estate",
		icon: "M4 21V8l8-5 8 5v13M4 21h16M10 21v-5h4v5M9 10h.01M15 10h.01",
		title: "mer.landing.pack4Title",
		text: "mer.landing.pack4Text",
		tag: "mer.landing.pack4Tag",
	},
	{
		id: "classifieds",
		icon: "M4 5h16v4H4zM4 13h7v6H4zM15 13h5v6h-5z",
		title: "mer.landing.pack5Title",
		text: "mer.landing.pack5Text",
		tag: "mer.landing.pack5Tag",
	},
	{
		id: "beauty",
		icon: "M12 3c2 4 6 5.5 6 10a6 6 0 0 1-12 0c0-4.5 4-6 6-10Zm0 18v-6",
		title: "mer.landing.pack6Title",
		text: "mer.landing.pack6Text",
		tag: "mer.landing.pack6Tag",
	},
	{
		id: "fnb-services",
		icon: "M6 3v8M3 3v4a3 3 0 0 0 6 0V3M6 11v10M17 3c-2 0-3 3-3 6 0 2 1 3 3 3v9",
		title: "mer.landing.pack7Title",
		text: "mer.landing.pack7Text",
		tag: "mer.landing.pack7Tag",
	},
	{
		id: "custom",
		icon: "M12 3l2.2 5.3L20 9l-4.2 3.9L17 18.5 12 15.6 7 18.5l1.2-5.6L4 9l5.8-.7Z",
		title: "mer.landing.pack8Title",
		text: "mer.landing.pack8Text",
		tag: "mer.landing.pack8Tag",
	},
];

/** Home pack ids mapped to solution category routes. */
const PACK_CATEGORY: Record<string, string> = {
	"retail-erp": "ban-le-erp",
	ecommerce: "thuong-mai-dien-tu",
	news: "tin-tuc-noi-dung",
	"real-estate": "bat-dong-san",
	classifieds: "dang-tin-rao-vat",
	beauty: "my-pham-lam-dep",
	"fnb-services": "fnb-dich-vu",
	custom: "nen-tang-tuy-bien",
};

const NEEDS: LandingKey[] = [
	"mer.landing.pillNeedNew",
	"mer.landing.pillNeedRebuild",
	"mer.landing.pillNeedErp",
	"mer.landing.pillNeedCustom",
];


const PROCESS: { title: LandingKey; text: LandingKey }[] = [
	{ title: "mer.landing.proc1Title", text: "mer.landing.proc1Text" },
	{ title: "mer.landing.proc2Title", text: "mer.landing.proc2Text" },
	{ title: "mer.landing.proc3Title", text: "mer.landing.proc3Text" },
	{ title: "mer.landing.proc4Title", text: "mer.landing.proc4Text" },
	{ title: "mer.landing.proc5Title", text: "mer.landing.proc5Text" },
	{ title: "mer.landing.proc6Title", text: "mer.landing.proc6Text" },
];

const FAQS: { q: LandingKey; a: LandingKey }[] = [
	{ q: "mer.landing.faq1Q", a: "mer.landing.faq1A" },
	{ q: "mer.landing.faq2Q", a: "mer.landing.faq2A" },
	{ q: "mer.landing.faq3Q", a: "mer.landing.faq3A" },
	{ q: "mer.landing.faq4Q", a: "mer.landing.faq4A" },
	{ q: "mer.landing.faq5Q", a: "mer.landing.faq5A" },
];

/** Why MER: six image cards (whole card is a link). */
const WHY_CARDS: {
	title: LandingKey;
	text: LandingKey;
	image: typeof imageFigmaCode;
	href: string;
}[] = [
	{ title: "mer.landing.why1Title", text: "mer.landing.why1Text", image: imageFigmaCode, href: "/du-an?loai=figma" },
	{ title: "mer.landing.why2Title", text: "mer.landing.why2Text", image: imageErpDashboard, href: "/san-pham" },
	{ title: "mer.landing.why3Title", text: "mer.landing.why3Text", image: imageTeamLeader, href: "/portfolio" },
	{ title: "mer.landing.why4Title", text: "mer.landing.why4Text", image: imageQaTesting, href: "/huong-dan" },
	{ title: "mer.landing.why5Title", text: "mer.landing.why5Text", image: imageMaintenance, href: "/lien-he" },
	{ title: "mer.landing.why6Title", text: "mer.landing.why6Text", image: imageHandover, href: "/dat-lich-tu-van" },
];

/** Technology ecosystem actually used across MER projects. */
const TECH_STACK: { name: string; href: string }[] = [
	{ name: "Next.js", href: "/san-pham" },
	{ name: "React", href: "/san-pham" },
	{ name: "TypeScript", href: "/san-pham" },
	{ name: "Node.js", href: "/san-pham" },
	{ name: "Laravel", href: "/du-an" },
	{ name: "PHP", href: "/du-an" },
	{ name: "PostgreSQL", href: "/san-pham" },
	{ name: "MySQL", href: "/du-an" },
	{ name: "MongoDB", href: "/du-an" },
	{ name: "Redis", href: "/san-pham" },
	{ name: "Docker", href: "/san-pham" },
	{ name: "REST API", href: "/san-pham" },
	{ name: "Figma", href: "/du-an?loai=figma" },
	{ name: "SEO", href: "/bai-viet" },
	{ name: "Design \u00b7 Dev \u00b7 QA", href: "/portfolio" },
	{ name: "VI / EN", href: "/giai-phap" },
];

function Squiggle({ className }: { className?: string }) {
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

const LandingPage = ({
	platformContent = null,
}: {
	/** Published admin-managed content (mer-platform); null = fallback. */
	platformContent?: MerPlatformPublicContent | null;
}) => {
	const { t, pick, language } = useLanguage();
	const managed = resolveMerPlatformContent(
		{
			heroKicker: t("mer.landing.heroKicker"),
			heroTitle: `${t("mer.landing.heroTitleA")} ${t("mer.landing.heroTitleB")}`,
			heroLead: t("mer.landing.heroLead"),
			ctaLabel: t("mer.landing.heroCtaEstimate"),
			ctaHref: "/uoc-tinh-chi-phi",
			zaloUrl: "https://zalo.me/0938788091",
			zaloLabel: t("mer.landing.contactZalo"),
			messengerUrl: "https://m.me/subin.subin.90",
			seoTitle: t("mer.landing.seoTitle"),
			seoDescription: t("mer.landing.seoDescription"),
			ogImageUrl: `${SITE_URL}/images/mer-wide-poster-backend.svg`,
			faq: FAQS.map((faq) => ({ question: t(faq.q), answer: t(faq.a) })),
			pricing: [],
		},
		platformContent,
		language,
	);
	const faqRows = managed.faq;
	const [openFaq, setOpenFaq] = useState(0);
	const [selectedPack, setSelectedPack] = useState(PACKS[1]!.id);
	const [selectedNeed, setSelectedNeed] = useState<LandingKey>(NEEDS[0]!);
	const [prefill, setPrefill] = useState<ContactPrefill>({});
	const [prefillKey, setPrefillKey] = useState(0);
	const contactRef = useRef<HTMLElement | null>(null);

	const packTitle = (id: string): string =>
		t(PACKS.find((p) => p.id === id)?.title ?? PACKS[0]!.title);

	/** Prefill the shared contact form for a pack and scroll to it. */
	const startWithPack = (packId: string, need: LandingKey) => {
		setSelectedPack(packId);
		setSelectedNeed(need);
		setPrefill({
			typeSlug: PACK_CATEGORY[packId],
			subject: t("mer.landing.prefillSubject", {
				v0: packTitle(packId),
			}),
			message: t("mer.landing.prefillMessage", {
				v0: packTitle(packId),
				v1: t(need),
			}),
			focusName: true,
		});
		setPrefillKey((key) => key + 1);
		contactRef.current?.scrollIntoView({ behavior: "smooth" });
	};

	return (
		<>
			{managed.announcement || managed.maintenance ? (
				<p role="status" className={styles.announcementBar}>
					{managed.maintenance || managed.announcement}
					{managed.announcementHref ? (
						<>
							{" "}
							<Link href={managed.announcementHref}>{managed.ctaLabel}</Link>
						</>
					) : null}
				</p>
			) : null}
			{/* Hero: full-bleed espresso with the MER poster, pill
                action bar overlapping the lower edge. */}
			<section className={styles.hero}>
				<Squiggle
					className={`${styles.squiggle} ${styles.squiggleHero}`}
				/>
				<div className={styles.heroInner}>
					<div className={styles.heroCopy}>
						<p className={styles.kicker}>{managed.heroKicker}</p>
						<h1 className={styles.heroTitle}>
							{managed.fromApi ? (
							<span>{managed.heroTitle}</span>
						) : (
							<>
								<span>{t("mer.landing.heroTitleA")}</span>
								<span className={styles.heroGold}>
									{t("mer.landing.heroTitleB")}
								</span>
							</>
						)}
						</h1>
						<p className={styles.heroLead}>{managed.heroLead}</p>
						<ul className={styles.heroPoints}>
							<li>{t("mer.landing.heroPoint1")}</li>
							<li>{t("mer.landing.heroPoint2")}</li>
							<li>{t("mer.landing.heroPoint3")}</li>
						</ul>
						<div className={styles.heroCtas}>
							<DemoEnterButton className={styles.btnGold}>
								{t("mer.landing.heroCtaDemo")}
							</DemoEnterButton>
							<Link href={managed.ctaHref} className={styles.btnBrown}>
								{managed.ctaLabel}
							</Link>
							<Link href="/du-an" className={styles.btnBrown}>
								{t("mer.landing.heroCtaProjects")}
							</Link>
						</div>
					<dl className={styles.stats}>
						<div>
							<dt><CountUp value={24} /></dt>
							<dd>{t("mer.landing.statProjects")}</dd>
						</div>
						<div>
							<dt><CountUp value={MODULE_COUNT} /></dt>
							<dd>{t("mer.landing.statModules")}</dd>
						</div>
						<div>
							<dt><CountUp value={API_ROUTE_COUNT} /></dt>
							<dd>{t("mer.landing.statRoutes")}</dd>
						</div>
						<div>
							<dt><CountUp value={18} /></dt>
							<dd>{t("mer.landing.bentoStatIndustries")}</dd>
						</div>
					</dl>
					</div>
					<figure className={styles.heroPoster}>
<Link href="/du-an" className={styles.imgLink} aria-label={t("mer.landing.imgCtaProject")}>
						<Image
							src={heroImage.src}
							data-fit={imageFit(heroImage.src)}
							alt={t("mer.landing.heroPosterAlt")}
							width={1024}
							height={576}
							priority
							sizes="(max-width: 900px) 86vw, 540px"
						/>
					</Link>
</figure>
				</div>
				<form
					className={styles.pillBar}
					onSubmit={(event) => {
						event.preventDefault();
						startWithPack(selectedPack, selectedNeed);
					}}
				>
					<span className={styles.pillLabel}>
						{t("mer.landing.pillLabel")}
					</span>
					<label className={styles.pillField}>
						<span>{t("mer.landing.pillTypeLabel")}</span>
						<select
							value={selectedPack}
							onChange={(event) =>
								setSelectedPack(event.target.value)
							}
						>
							{PACKS.map((pack) => (
								<option key={pack.id} value={pack.id}>
									{t(pack.title)}
								</option>
							))}
						</select>
					</label>
					<label className={styles.pillField}>
						<span>{t("mer.landing.pillNeedLabel")}</span>
						<select
							value={selectedNeed}
							onChange={(event) =>
								setSelectedNeed(
									event.target.value as LandingKey,
								)
							}
						>
							{NEEDS.map((need) => (
								<option key={need} value={need}>
									{t(need)}
								</option>
							))}
						</select>
					</label>
					<button type="submit" className={styles.btnGold}>
						{t("mer.landing.pillSubmit")}
					</button>
				</form>
				<p className={styles.pillHint}>{t("mer.landing.pillHint")}</p>
			</section>

			<ProjectMarquee />


			{/* Intro: alternating image/text with numbered circles. */}
			<section className={styles.section} id="platform">
				<Squiggle
					className={`${styles.squiggle} ${styles.squiggleRight}`}
				/>
				<div className={`${styles.container} ${styles.introGrid}`}>
					<figure className={styles.introPoster}>
<Link href="/giai-phap" className={styles.imgLink} aria-label={t("mer.landing.menuAllSolutions")}>
						<Image
							src={processImage.src}
							data-fit={imageFit(processImage.src)}
							alt={t(processImage.altKey)}
							width={1024}
							height={576}
							sizes="(max-width: 900px) 86vw, 400px"
						/>
					</Link>
</figure>
					<div>
						<p className={styles.kickerDark}>
							{t("mer.landing.introKicker")}
						</p>
						<h2 className={styles.h2}>
							{t("mer.landing.introTitle")}
						</h2>
						<p className={styles.lead}>
							{t("mer.landing.introLead")}
						</p>
						<ol className={styles.numbered}>
							{(
								[
									[
										"mer.landing.step1Title",
										"mer.landing.step1Text",
									],
									[
										"mer.landing.step2Title",
										"mer.landing.step2Text",
									],
									[
										"mer.landing.step3Title",
										"mer.landing.step3Text",
									],
								] as [LandingKey, LandingKey][]
							).map(([title, text], index) => (
								<li key={title}>
									<span className={styles.numberCircle}>
										{index + 1}
									</span>
									<div>
										<h3>{t(title)}</h3>
										<p>{t(text)}</p>
									</div>
								</li>
							))}
						</ol>
						<p className={styles.formulaNote}>
							{t("mer.landing.formulaNote")}
						</p>
					</div>
				</div>
			</section>

			{/* The three MER pillars: Platform, Tech, Market. */}
			<HomePillarsSection />

			{/* Why MER: six image cards + leader message. */}
			<section className={`${styles.section} ${styles.sectionTint}`} id="why-mer">
				<div className={styles.container}>
					<p className={styles.kickerDark}>{t("mer.landing.whyMerKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.whyMerTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.whyMerLead")}</p>
					<div className={styles.whyGrid}>
						{WHY_CARDS.map((card) => (
							<article key={card.title} className={styles.whyCard}>
								<Link href={card.href} className={styles.whyCardLink} aria-label={t(card.title)}>
									<Image src={card.image.src} data-fit={imageFit(card.image.src)} alt={t(card.image.altKey)} width={640} height={420} sizes="(max-width: 640px) 92vw, 380px" />
									<span className={styles.whyCardBody}>
										<strong>{t(card.title)}</strong>
										<span>{t(card.text)}</span>
									</span>
								</Link>
							</article>
						))}
					</div>
					<LeaderMessage />
					<p>
						<Link href="/portfolio" className={styles.btnGold}>
							{t("mer.landing.navPortfolio")} →
						</Link>
					</p>
				</div>
			</section>

			{/* Why the money is worth it (stream G value story). */}
			<WhyWorthItSection />

			{/* Industry pack cards: visual top, text below. */}
			<section
				className={`${styles.section} ${styles.sectionTint}`}
				id="packs"
			>
				<Squiggle
					className={`${styles.squiggle} ${styles.squiggleLeft}`}
				/>
				<div className={styles.container}>
					<p className={styles.kickerDark}>
						{t("mer.landing.packsKicker")}
					</p>
					<h2 className={styles.h2}>{t("mer.landing.packsTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.packsLead")}</p>
					<div className={styles.packGrid}>
						{PACKS.map((pack) => (
							<article
								key={pack.id}
								id={`pack-${pack.id}`}
								className={`${styles.packCard} ${
									selectedPack === pack.id
										? styles.packSelected
										: ""
								}`}
							>
								<div className={styles.packVisual}>
									<Link href={`/giai-phap/${PACK_CATEGORY[pack.id]}`} className={styles.imgLink} aria-label={t(pack.title)}>
										<Image
									src={lookupImage(categoryImage, PACK_CATEGORY[pack.id] ?? "").src}
									data-fit={imageFit(lookupImage(categoryImage, PACK_CATEGORY[pack.id] ?? "").src)}
									alt={t(lookupImage(categoryImage, PACK_CATEGORY[pack.id] ?? "").altKey)}
									width={640}
									height={360}
									sizes="(max-width: 640px) 92vw, 380px"
								/>
									</Link>
									<span>{t(pack.tag)}</span>
									{selectedPack === pack.id ? (
										<em>{t("mer.landing.packSelected")}</em>
									) : null}
								</div>
								<div className={styles.packBody}>
									<h3>
										<Link
											href={`/giai-phap/${PACK_CATEGORY[pack.id]}`}
										>
											{t(pack.title)}
										</Link>
									</h3>
									<p>{t(pack.text)}</p>
									<button
										type="button"
										className={styles.packCta}
										onClick={() =>
											startWithPack(pack.id, selectedNeed)
										}
									>
										{t("mer.landing.packCta")}
										<span aria-hidden="true">
											{" \u2192"}
										</span>
									</button>
								</div>
							</article>
						))}
					</div>
					<p style={{ marginTop: 28 }}>
						<Link href="/giai-phap" className={styles.btnBrown}>
							{t("mer.landing.viewAll")} →
						</Link>
					</p>
				</div>
			</section>

			{/* Service packages: 4 columns, real reference ranges. */}
			<section className={styles.section} id="packages">
				<div className={styles.container}>
					<Reveal>
						<p className={styles.kickerDark}>{t("mer.landing.packagesKicker")}</p>
						<h2 className={styles.h2}>{t("mer.landing.packagesTitle")}</h2>
						<p className={styles.lead}>{t("mer.landing.packagesLead")}</p>
					</Reveal>
					<div className={styles.pkgGridHome}>
						{PRICING_PACKAGES.map((pkg) => {
							const [low, high] = pkg.budgetMillionVnd;
							const fmt = (value: number) =>
								value >= 1000
									? `${formatDecimalTrim(value / 1000, "vi")} ${t("mer.landing.pkgBillionUnit")}`
									: `${value} ${t("mer.landing.pkgMillionUnit")}`;
							return (
								<article key={pkg.id} className={`${styles.pkgCardHome} ${pkg.popular ? styles.pkgPopularHome : ""}`}>
									{pkg.popular ? <span className={styles.pkgBadgeHome}>{t("mer.landing.pkgPopular")}</span> : null}
									<h3>{pick(pkg.name)}</h3>
									<p className={styles.pkgTagline}>{pick(pkg.tagline)}</p>
									<p className={styles.pkgBudgetLabel}>{t("mer.landing.pkgBudgetLabel")}</p>
									<p className={styles.pkgBudget}>{fmt(low)} – {fmt(high)}</p>
									<p className={styles.pkgWeeks}>{t("mer.landing.pkgWeeksLabel")}: {pkg.weeks[0]}–{pkg.weeks[1]} {t("mer.landing.pkgWeeksUnit")}</p>
									<ul>
										{pkg.includes.slice(0, 4).map((item) => (
											<li key={pick(item)}>{pick(item)}</li>
										))}
									</ul>
									<Link className={styles.btnGold} href={`/lien-he?goi=${encodeURIComponent(pick(pkg.name))}`}>
										{t("mer.landing.pkgCta")}
									</Link>
								</article>
							);
						})}
					</div>
					<p className={styles.pkgNoteHome}>{t("mer.landing.pkgNote")}</p>
					<p>
						<Link href="/bang-gia" className={styles.btnBrown}>{t("mer.landing.seePricing")} →</Link>
					</p>
				</div>
			</section>

			{/* Process timeline. */}
			<section className={styles.section} id="process">
				<div className={styles.container}>
					<p className={styles.kickerDark}>
						{t("mer.landing.processKicker")}
					</p>
					<h2 className={styles.h2}>
						{t("mer.landing.processTitle")}
					</h2>
					<p className={styles.lead}>
						{t("mer.landing.processLead")}
					</p>
					<ol className={styles.process}>
						{PROCESS.map((step, index) => (
							<li key={step.title}>
								<span className={styles.processNumber} aria-hidden="true">
									{String(index + 1).padStart(2, "0")}
								</span>
								<h3>{t(step.title)}</h3>
								<p>{t(step.text)}</p>
							</li>
						))}
					</ol>
				</div>
			</section>

			{/* Delivered projects. */}
			<section className={styles.section} id="projects">
				<div className={styles.container}>
					<p className={styles.kickerDark}>
						{t("mer.landing.homeProjectsKicker")}
					</p>
					<h2 className={styles.h2}>
						{t("mer.landing.homeProjectsTitle")}
					</h2>
					<p className={styles.lead}>
						{t("mer.landing.homeProjectsLead")}
					</p>
					<div className={siteStyles.cardGrid}>
						{PROJECTS.slice(0, 6).map((project) => (
							<ProjectCard key={project.slug} project={project} />
						))}
					</div>
					<p>
						<Link href="/du-an" className={styles.btnBrown}>
							{t("mer.landing.viewAllProjects")} →
						</Link>
					</p>
				</div>
			</section>

			{/* Mosaic gallery of project photos. */}
			<section className={styles.section}>
				<div className={styles.container}>
					<p className={styles.kickerDark}>
						{t("mer.landing.galleryKicker")}
					</p>
					<h2 className={styles.h2}>
						{t("mer.landing.galleryTitle")}
					</h2>
					<p className={styles.lead}>
						{t("mer.landing.galleryLead")}
					</p>
					<div className={styles.mosaic}>
						{galleryImages.map((item, index) => (
							<Link
								key={item.src}
								href={item.href}
								className={`${styles.mosaicTile} ${
									index === 1 || index === 4 || index === 7
										? styles.mosaicTall
										: ""
								}`}
								aria-label={`${t(item.captionKey)} — ${t(item.ctaKey)}`}
							>
								<figure>
									<Image
										src={item.src}
										data-fit={imageFit(item.src)}
										alt={t(item.altKey)}
										width={800}
										height={600}
										sizes="(max-width: 640px) 46vw, (max-width: 1024px) 46vw, 300px"
									/>
									<figcaption>
										<span>{t(item.captionKey)}</span>
										<em>{t(item.ctaKey)} →</em>
									</figcaption>
								</figure>
							</Link>
						))}
					</div>
					<p className={styles.mosaicCta}>
						<Link href="/thu-vien-hinh-anh" className={styles.btnGold}>
							{t("mer.landing.imgCtaGallery")} →
						</Link>
					</p>
				</div>
			</section>

			{/* Admin interfaces the team builds (illustrations, labelled). */}
			<AdminShowcase />
			<BeforeAfter />

			<JourneyTimeline />

			{/* Real evidence: verifiable numbers, no testimonials. */}
			<section className={styles.section} id="evidence">
				<div className={styles.container}>
					<p className={styles.kickerDark}>{t("mer.landing.evidenceKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.evidenceTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.evidenceLead")}</p>
					<dl className={styles.evidenceGrid}>
						<div><dt><CountUp value={24} /></dt><dd>{t("mer.landing.statProjects")}</dd></div>
						<div><dt><CountUp value={MODULE_COUNT} /></dt><dd>{t("mer.landing.statModules")}</dd></div>
						<div><dt><CountUp value={API_ROUTE_COUNT} /></dt><dd>{t("mer.landing.statRoutes")}</dd></div>
						<div><dt><CountUp value={18} /></dt><dd>{t("mer.landing.bentoStatIndustries")}</dd></div>
					</dl>
					<p className={styles.evidenceCtas}>
						<Link href="/du-an" className={styles.btnGold}>{t("mer.landing.viewAllProjects")} →</Link>
						<Link href="/san-pham" className={styles.btnBrown}>{t("mer.landing.menuAllModules")} →</Link>
					</p>
				</div>
			</section>

			<ProofSection />

			{/* Technology ecosystem grid. */}
			<section className={`${styles.section} ${styles.sectionTint}`} id="technology">
				<div className={styles.container}>
					<p className={styles.kickerDark}>{t("mer.landing.techKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.techTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.techLead")}</p>
					<ul className={styles.techGrid}>
						{TECH_STACK.map((tech) => (
							<li key={tech.name}>
								<Link href={tech.href}>{tech.name}</Link>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* Article list: thumb + text rows. */}
			<section
				className={`${styles.section} ${styles.sectionTint}`}
				id="articles"
			>
				<div className={styles.container}>
					<p className={styles.kickerDark}>
						{t("mer.landing.articlesKicker")}
					</p>
					<h2 className={styles.h2}>
						{t("mer.landing.articlesTitle")}
					</h2>
					<div className={styles.articleList}>
						{HOME_ARTICLES.map((article) => (
							<article
								key={article.slug}
								className={styles.articleRow}
							>
								<Link href={`/bai-viet/${article.slug}`} className={styles.imgLink} aria-label={pick(article.title)}>
<Image
									src={lookupImage(articleImage, article.slug).src}
									data-fit={imageFit(lookupImage(articleImage, article.slug).src)}
									alt={t(lookupImage(articleImage, article.slug).altKey)}
									width={640}
									height={480}
									sizes="(max-width: 640px) 92vw, 280px"
										/>
</Link>
								<div>
									<p className={styles.articleMeta}>
										{article.date}
									</p>
									<h3><Link href={`/bai-viet/${article.slug}`}>{pick(article.title)}</Link></h3>
									<p>{pick(article.excerpt)}</p>
									<Link
										href={`/bai-viet/${article.slug}`}
										className={styles.packCta}
									>
										{t("mer.landing.readMore")}
										<span aria-hidden="true">
											{" \u2192"}
										</span>
									</Link>
								</div>
							</article>
						))}
					</div>
				</div>
			</section>

			<JsonLd
				data={faqJsonLd(faqRows)}
			/>

			{/* FAQ accordion. */}
			<section className={styles.section} id="faqs">
				<div className={`${styles.container} ${styles.faqGrid}`}>
					<div>
						<p className={styles.kickerDark}>
							{t("mer.landing.faqKicker")}
						</p>
						<h2 className={styles.h2}>
							{t("mer.landing.faqTitle")}
						</h2>
						<p className={styles.lead}>
							{t("mer.landing.faqLead")}
						</p>
						<a href="#contact" className={styles.btnBrown}>
							{t("mer.landing.inboxNow")}
						</a>
					</div>
					<div className={styles.faqList}>
						{faqRows.map((faq, index) => {
							const open = openFaq === index;
							return (
								<div key={faq.question} className={styles.faqItem}>
									<h3>
										<button
											type="button"
											aria-expanded={open}
											aria-controls={`mer-faq-${index}`}
											onClick={() =>
												setOpenFaq(open ? -1 : index)
											}
										>
											<span>{faq.question}</span>
											<span aria-hidden="true">
												{open ? "\u2212" : "+"}
											</span>
										</button>
									</h3>
									{open ? (
										<div id={`mer-faq-${index}`}>
											<p>{faq.answer}</p>
										</div>
									) : null}
								</div>
							);
						})}
					</div>
				</div>
			</section>

			<RecentlyViewed />

			{/* Contact: form left, photo right. */}
			<section
				className={`${styles.section} ${styles.sectionTint}`}
				id="contact"
				ref={contactRef}
			>
				<Squiggle
					className={`${styles.squiggle} ${styles.squiggleRight}`}
				/>
				<div className={`${styles.container} ${styles.contactGrid}`}>
					<div>
						<p className={styles.kickerDark}>
							{t("mer.landing.contactKicker")}
						</p>
						<h2 className={styles.h2}>
							{t("mer.landing.contactTitle")}
						</h2>
						<p className={styles.lead}>
							{t("mer.landing.contactLead")}
						</p>
						<ContactForm key={prefillKey} prefill={prefill} />
					</div>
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
						<figcaption>{t("mer.landing.footerSaigon")}</figcaption>
					</Link>
</figure>
				</div>
			</section>
			<ValueCtaSection />

			{/* Full-width CTA band in MER wood/gold. */}
			<section className={styles.ctaBand}>
				<div className={styles.container}>
					<h2>{t("mer.landing.ctaBandTitle")}</h2>
					<p>{t("mer.landing.ctaBandText")}</p>
					<ContactChannels formHref="#contact" zaloUrl={managed.zaloUrl} zaloLabel={managed.zaloLabel} messengerUrl={managed.messengerUrl} />
				</div>
			</section>
		</>
	);
};

export default LandingPage;
