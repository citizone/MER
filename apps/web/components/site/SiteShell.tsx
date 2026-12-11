"use client";

/**
 * Shared chrome for every public MER Platform page: sticky espresso
 * header (full site menu, VI/EN toggle, inbox CTA, mobile menu) and
 * the dark multi-column footer. Styles reuse the landing CSS module
 * so the home page and inner pages share one visual language.
 */
import React, { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { LanguageProvider, useLanguage, type LandingKey } from "./language";
import { CATEGORIES } from "./content";
import { GUIDE_CATEGORIES } from "./guides";
import { POLICIES } from "./policies";
import { BackToTop, CommandPalette, PaletteButton } from "./explorer";
import { FACEBOOK_URL, MESSENGER_URL, ZALO_URL } from "./ui";
import { ChatAssistant } from "./premium";

export const ADMIN_URL = "https://admin.mercms.shop";
export const DOCS_URL = "https://docs.mercms.shop";
export const CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

const NAV: { href: string; key: LandingKey }[] = [
	{ href: "/", key: "mer.landing.navHome" },
	{ href: "/giai-phap", key: "mer.landing.navPacks" },
	{ href: "/san-pham", key: "mer.landing.navProducts" },
	{ href: "/du-an", key: "mer.landing.navProjects" },
	{ href: "/bai-viet", key: "mer.landing.navArticles" },
	{ href: "/bang-gia", key: "mer.landing.navPricing" },
	{ href: "/lien-he", key: "mer.landing.navContact" },
];

const NAV_MORE: { href: string; key: LandingKey }[] = [
	{ href: "/gioi-thieu", key: "mer.landing.navAbout" },
	{ href: "/portfolio", key: "mer.landing.navPortfolio" },
	{ href: "/vi-du", key: "mer.landing.navExamples" },
	{ href: "/huong-dan", key: "mer.landing.navGuides" },
	{ href: "/thu-vien-hinh-anh", key: "mer.landing.navGallery" },
	{ href: "/uoc-tinh-chi-phi", key: "mer.landing.navEstimator" },
	{ href: "/dat-lich-tu-van", key: "mer.landing.navBooking" },
];

const NAV_ALL = [...NAV, ...NAV_MORE];

function MobileCta() {
	const { t } = useLanguage();
	return (
		<nav className={site.mobileCta} aria-label={t("mer.landing.contactChannelsTitle")}>
			<a href={ZALO_URL} target="_blank" rel="noopener noreferrer" aria-label={t("mer.landing.contactZaloAria")}>{t("mer.landing.contactZalo")}</a>
			<a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" aria-label={t("mer.landing.contactMessengerAria")}>{t("mer.landing.contactMessenger")}</a>
			<Link href="/du-an">{t("mer.landing.mobileCtaProjects")}</Link>
		</nav>
	);
}

function Header() {
	const { language, chooseLanguage, t } = useLanguage();
	const pathname = usePathname();
	const [isNavOpen, setIsNavOpen] = useState(false);
	const [isInboxOpen, setIsInboxOpen] = useState(false);
	const [isMoreOpen, setIsMoreOpen] = useState(false);
	const [isScrolled, setIsScrolled] = useState(false);
	useEffect(() => {
		const onScroll = () => setIsScrolled(window.scrollY > 24);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	const isActive = (href: string) =>
		href === "/" ? pathname === "/" : pathname.startsWith(href);
	return (
		<header className={`${styles.header} ${isScrolled ? styles.headerScrolled : ""}`}>
			<div className={styles.headerInner}>
				<Link
					href="/"
					className={styles.brand}
					aria-label={t("mer.landing.brandTagline")}
				>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src="/images/mer-logo-gold.svg"
						alt={t("mer.landing.brandTagline")}
						width={110}
						height={48}
						className={site.brandLogo}
					/>
				</Link>
				<nav
					className={`${styles.nav} ${isNavOpen ? styles.navOpen : ""}`}
					aria-label={t("mer.landing.navPlatform")}
				>
					{NAV.map((item) => (
						<Link
							key={item.href}
							href={item.href}
							className={
								isActive(item.href) ? site.navActive : ""
							}
							aria-current={
								isActive(item.href) ? "page" : undefined
							}
							onClick={() => setIsNavOpen(false)}
						>
							{t(item.key)}
						</Link>
					))}
					<span className={site.navMoreWrap}>
						<button
							type="button"
							className={site.navMoreBtn}
							aria-expanded={isMoreOpen}
							aria-haspopup="menu"
							onClick={() => setIsMoreOpen((open) => !open)}
							onKeyDown={(event) => {
								if (event.key === "Escape") setIsMoreOpen(false);
							}}
						>
							{t("mer.landing.navMore")} ▾
						</button>
						{isMoreOpen ? (
							<span className={site.navMoreMenu} role="menu">
								{NAV_MORE.map((item) => (
									<Link
										key={item.href}
										role="menuitem"
										href={item.href}
										aria-current={
											isActive(item.href) ? "page" : undefined
										}
										onClick={() => setIsMoreOpen(false)}
									>
										{t(item.key)}
									</Link>
								))}
								<a role="menuitem" href={ADMIN_URL} target="_blank" rel="noreferrer">
									{t("mer.landing.navAdmin")}
								</a>
							</span>
						) : null}
					</span>
					{NAV_MORE.map((item) => (
						<Link
							key={`mobile-${item.href}`}
							href={item.href}
							className={`${site.navMobileOnly} ${isActive(item.href) ? site.navActive : ""}`}
							aria-current={isActive(item.href) ? "page" : undefined}
							onClick={() => setIsNavOpen(false)}
						>
							{t(item.key)}
						</Link>
					))}
					<a className={site.navMobileOnly} href={ADMIN_URL} target="_blank" rel="noreferrer">
						{t("mer.landing.navAdmin")}
					</a>
				</nav>
				<div className={styles.headerActions}>
				<PaletteButton />
					<div
						className={styles.langSwitch}
						role="group"
						aria-label={t("mer.landing.languageLabel")}
					>
						<button
							type="button"
							className={
								language === "vi" ? styles.langActive : ""
							}
							aria-pressed={language === "vi"}
							onClick={() => chooseLanguage("vi")}
						>
							VI
						</button>
						<button
							type="button"
							className={
								language === "en" ? styles.langActive : ""
							}
							aria-pressed={language === "en"}
							onClick={() => chooseLanguage("en")}
						>
							EN
						</button>
					</div>
					<div className={site.inboxMenuWrap}>
						<button type="button" className={styles.btnGold} aria-expanded={isInboxOpen} aria-haspopup="menu" onClick={() => setIsInboxOpen((open) => !open)} onKeyDown={(event) => { if (event.key === "Escape") setIsInboxOpen(false); }}>
							{t("mer.landing.inboxNow")}
						</button>
						{isInboxOpen ? (
							<div className={site.inboxMenu} role="menu">
								<a role="menuitem" href={ZALO_URL} target="_blank" rel="noopener noreferrer" onClick={() => setIsInboxOpen(false)}>{t("mer.landing.contactZalo")}</a>
								<a role="menuitem" href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" onClick={() => setIsInboxOpen(false)}>{t("mer.landing.contactMessenger")}</a>
								<Link role="menuitem" href="/lien-he" onClick={() => setIsInboxOpen(false)}>{t("mer.landing.contactFormChannel")}</Link>
								<a role="menuitem" href={`mailto:${CONTACT_EMAIL}`} onClick={() => setIsInboxOpen(false)}>{t("mer.landing.contactEmailChannel")}</a>
							</div>
						) : null}
					</div>
					<button
						type="button"
						className={styles.menuBtn}
						aria-expanded={isNavOpen}
						aria-label={t(
							isNavOpen
								? "mer.landing.closeMenu"
								: "mer.landing.openMenu",
						)}
						onClick={() => setIsNavOpen((open) => !open)}
					>
						<span />
						<span />
						<span />
					</button>
				</div>
			</div>
		</header>
	);
}

function Footer() {
	const { t, pick } = useLanguage();
	const year = new Date().getFullYear();
	return (
		<footer className={styles.footer}>
			<div className={`${styles.container} ${styles.footerGrid}`}>
				<div className={styles.footerBrand}>
					{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/images/mer-logo-gold.svg" alt={t("mer.landing.brandTagline")} width={110} height={48} className={site.brandLogo} />
					<p>{t("mer.landing.footerAbout")}</p>
				</div>
				<nav aria-label={t("mer.landing.footerExplore")}>
					<h3>{t("mer.landing.footerExplore")}</h3>
					<ul>
						{NAV_ALL.map((item) => (
							<li key={item.href}>
								<Link href={item.href}>{t(item.key)}</Link>
							</li>
						))}
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerSolutions")}>
					<h3>{t("mer.landing.footerSolutions")}</h3>
					<ul>
						{CATEGORIES.slice(0, 10).map((category) => (
							<li key={category.slug}>
								<Link href={`/giai-phap/${category.slug}`}>
									{pick(category.name)}
								</Link>
							</li>
						))}
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerGuides")}>
					<h3>{t("mer.landing.footerGuides")}</h3>
					<ul>
						{GUIDE_CATEGORIES.slice(0, 6).map((category) => (
							<li key={category.slug}>
								<Link
									href={`/huong-dan/danh-muc/${category.slug}`}
								>
									{pick(category.name)}
								</Link>
							</li>
						))}
						<li>
							<Link href="/tags">
								{t("mer.landing.navTags")}
							</Link>
						</li>
						<li>
							<Link href="/da-luu">
								{t("mer.landing.navSaved")}
							</Link>
						</li>
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerPolicies")}>
					<h3>{t("mer.landing.footerPolicies")}</h3>
					<ul>
						{POLICIES.map((policy) => (
							<li key={policy.slug}>
								<Link href={`/chinh-sach/${policy.slug}`}>
									{pick(policy.name)}
								</Link>
							</li>
						))}
					</ul>
				</nav>
				<div className={styles.footerContact}>
					<h3>{t("mer.landing.footerContact")}</h3>
					<p>{t("mer.landing.footerSaigon")}</p>
					<p><a href={ZALO_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactZalo")}</a></p>
					<p><a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactFacebook")}</a>{" · "}<a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactMessenger")}</a></p>
					<p>
						{t("mer.landing.footerEmailLabel")}{" "}
						<a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
					</p>
					<p>
						{t("mer.landing.footerAdminLabel")}{" "}
						<a href={ADMIN_URL} target="_blank" rel="noreferrer">
							admin.mercms.shop
						</a>
					</p>
					<p>
						{t("mer.landing.footerDocsLabel")}{" "}
						<a href={DOCS_URL} target="_blank" rel="noreferrer">
							docs.mercms.shop
						</a>
					</p>
				</div>
			</div>
			<div className={`${styles.container} ${styles.footerBottom}`}>
				<p>{t("mer.landing.footerRights", { v0: year })}</p>
				<Link href="/">{t("mer.landing.backToTop")}</Link>
			</div>
		</footer>
	);
}

function SkipLink() {
	const { t } = useLanguage();
	return (
		<a href="#noi-dung-chinh" className={site.skipLink}>
			{t("mer.landing.skipToContent")}
		</a>
	);
}

export default function SiteShell({ children }: { children: ReactNode }) {
	return (
		<LanguageProvider>
			<div className={styles.page} id="top">
				<SkipLink />
				<Header />
				<main id="noi-dung-chinh">{children}</main>
				<Footer />
				<CommandPalette />
				<BackToTop />
				<ChatAssistant />
				<MobileCta />
			</div>
		</LanguageProvider>
	);
}
