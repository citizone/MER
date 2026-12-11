"use client";

/**
 * MER Platform public landing page (apex - mercms.shop).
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
import { ARTICLES as SITE_ARTICLES } from "../site/content";
import { RecentlyViewed } from "../site/explorer";
import {
	BeforeAfter,
	BentoCapabilities,
	CountUp,
	JourneyTimeline,
	Packages,
	ProjectMarquee,
	Reveal,
} from "../site/premium";
import { PROJECTS } from "../site/projects";
import { ContactChannels, LeaderChips, LeaderMessage, ProjectCard } from "../site/ui";
import siteStyles from "../site/site.module.css";
import { JsonLd, faqJsonLd } from "../site/jsonld";
import {
	articleImage,
	categoryImage,
	contactImage,
	galleryImages,
	heroImage,
	lookupImage,
	imageFigmaCode,
	imageMaintenance,
	imageQaTesting,
	imageTeamLeader,
	processImage,
} from "../site/images";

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

const LandingPage = () => {
	const { t, pick } = useLanguage();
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
			{/* Hero: full-bleed espresso with the MER poster, pill
                action bar overlapping the lower edge. */}
			<section className={styles.hero}>
				<Squiggle
					className={`${styles.squiggle} ${styles.squiggleHero}`}
				/>
				<div className={styles.heroInner}>
					<div className={styles.heroCopy}>
						<p className={styles.kicker}>
							{t("mer.landing.heroKicker")}
						</p>
						<h1 className={styles.heroTitle}>
							<span className={styles.heroMer}>MER</span>
							<span>{t("mer.landing.heroTitleA")}</span>
							<span className={styles.heroGold}>
								{t("mer.landing.heroTitleB")}
							</span>
						</h1>
						<p className={styles.heroLead}>
							{t("mer.landing.heroLead")}
						</p>
						<ul className={styles.heroPoints}>
							<li>{t("mer.landing.heroPoint1")}</li>
							<li>{t("mer.landing.heroPoint2")}</li>
							<li>{t("mer.landing.heroPoint3")}</li>
						</ul>
						<div className={styles.heroCtas}>
							<Link href="/uoc-tinh-chi-phi" className={styles.btnGold}>
								{t("mer.landing.heroCtaEstimate")}
							</Link>
							<Link href="/du-an" className={styles.btnBrown}>
								{t("mer.landing.heroCtaProjects")}
							</Link>
						</div>
						<dl className={styles.stats}>
							<div>
								<dt><CountUp value={59} /></dt>
								<dd>{t("mer.landing.statModules")}</dd>
							</div>
							<div>
								<dt><CountUp value={1371} /></dt>
								<dd>{t("mer.landing.statRoutes")}</dd>
							</div>
							<div>
								<dt>VI/EN</dt>
								<dd>{t("mer.landing.statLanguages")}</dd>
							</div>
							<div>
								<dt>{t("mer.landing.statTestsValue")}</dt>
								<dd>{t("mer.landing.statTests")}</dd>
							</div>
						</dl>
					</div>
					<figure className={styles.heroPoster}>
<Link href="/du-an" className={styles.imgLink} aria-label={t("mer.landing.imgCtaProject")}>
						<Image
							src={heroImage.src}
							alt={t("mer.landing.heroPosterAlt")}
							width={900}
							height={1125}
							priority
							sizes="(max-width: 900px) 86vw, 420px"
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

			<BentoCapabilities />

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
							alt={t(processImage.altKey)}
							width={900}
							height={1125}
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

			{/* Full-width CTA band in MER wood/gold. */}
			<section className={styles.ctaBand}>
				<div className={styles.container}>
					<h2>{t("mer.landing.ctaBandTitle")}</h2>
					<p>{t("mer.landing.ctaBandText")}</p>
					<ContactChannels formHref="#contact" />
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

			<BeforeAfter />

			<JourneyTimeline />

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
								<span className={styles.numberCircle}>
									{index + 1}
								</span>
								<h3>{t(step.title)}</h3>
								<p>{t(step.text)}</p>
							</li>
						))}
					</ol>
				</div>
			</section>

			{/* Why MER: visual-first leader message. */}
			<section className={`${styles.section} ${styles.sectionTint}`} id="why-mer">
				<div className={styles.container}>
					<p className={styles.kickerDark}>{t("mer.landing.whyMerKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.whyMerTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.whyMerLead")}</p>
					<LeaderMessage />
					<p>
						<Link href="/portfolio" className={styles.btnGold}>
							{t("mer.landing.navPortfolio")} →
						</Link>
					</p>
					<div className={siteStyles.cardGrid}>
						{[imageTeamLeader, imageFigmaCode, imageQaTesting, imageMaintenance].map(
							(image) => (
								<figure key={image.src} className={siteStyles.heroVisual}>
<Link href="/portfolio" className={siteStyles.imgLink} aria-label={t("mer.landing.navPortfolio")}>
									<Image
										src={image.src}
										alt={t(image.altKey)}
										width={800}
										height={600}
										sizes="(max-width: 640px) 92vw, 380px"
									/>
								</Link>
</figure>
							),
						)}
					</div>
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
						{PROJECTS.slice(0, 3).map((project) => (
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
						{[...SITE_ARTICLES]
							.sort((a, b) => b.date.localeCompare(a.date))
							.slice(0, 4)
							.map((article) => (
							<article
								key={article.slug}
								className={styles.articleRow}
							>
								<Link href={`/bai-viet/${article.slug}`} className={styles.imgLink} aria-label={pick(article.title)}>
<Image
									src={lookupImage(articleImage, article.slug).src}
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

			<section className={styles.section} id="packages">
				<div className={styles.container}>
					<Reveal>
						<p className={styles.kickerDark}>{t("mer.landing.packagesKicker")}</p>
						<h2 className={styles.h2}>{t("mer.landing.packagesTitle")}</h2>
						<p className={styles.lead}>{t("mer.landing.packagesLead")}</p>
					</Reveal>
					<Packages />
				</div>
			</section>

			<JsonLd
				data={faqJsonLd(
					FAQS.map((faq) => ({
						question: t(faq.q),
						answer: t(faq.a),
					})),
				)}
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
						{FAQS.map((faq, index) => {
							const open = openFaq === index;
							return (
								<div key={faq.q} className={styles.faqItem}>
									<h3>
										<button
											type="button"
											aria-expanded={open}
											aria-controls={`mer-faq-${index}`}
											onClick={() =>
												setOpenFaq(open ? -1 : index)
											}
										>
											<span>{t(faq.q)}</span>
											<span aria-hidden="true">
												{open ? "\u2212" : "+"}
											</span>
										</button>
									</h3>
									{open ? (
										<div id={`mer-faq-${index}`}>
											<p>{t(faq.a)}</p>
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
		</>
	);
};

export default LandingPage;
