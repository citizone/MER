"use client";

/**
 * Shared chrome for every public MER Platform page: sticky espresso
 * header (full site menu, VI/EN toggle, inbox CTA, mobile menu) and
 * the dark multi-column footer. Styles reuse the landing CSS module
 * so the home page and inner pages share one visual language.
 */
import React, { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { LanguageProvider, useLanguage, type LandingKey } from "./language";
import { CATEGORIES } from "./content";

export const ADMIN_URL = "https://admin.mercms.shop";
export const DOCS_URL = "https://docs.mercms.shop";
export const CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

const NAV: { href: string; key: LandingKey }[] = [
	{ href: "/", key: "mer.landing.navHome" },
	{ href: "/gioi-thieu", key: "mer.landing.navAbout" },
	{ href: "/giai-phap", key: "mer.landing.navPacks" },
	{ href: "/san-pham", key: "mer.landing.navProducts" },
	{ href: "/vi-du", key: "mer.landing.navExamples" },
	{ href: "/bai-viet", key: "mer.landing.navArticles" },
	{ href: "/lien-he", key: "mer.landing.navContact" },
];

function Header() {
	const { language, chooseLanguage, t } = useLanguage();
	const pathname = usePathname();
	const [isNavOpen, setIsNavOpen] = useState(false);
	const isActive = (href: string) =>
		href === "/" ? pathname === "/" : pathname.startsWith(href);
	return (
		<header className={styles.header}>
			<div className={styles.headerInner}>
				<Link
					href="/"
					className={styles.brand}
					aria-label={t("mer.landing.brandTagline")}
				>
					<span className={styles.brandMark}>MER</span>
					<span className={styles.brandSub}>
						{t("mer.landing.brandTagline")}
					</span>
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
					<a href={ADMIN_URL} target="_blank" rel="noreferrer">
						{t("mer.landing.navAdmin")}
					</a>
				</nav>
				<div className={styles.headerActions}>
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
					<Link href="/lien-he" className={styles.btnGold}>
						{t("mer.landing.inboxNow")}
					</Link>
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
					<span className={styles.brandMark}>MER</span>
					<p>{t("mer.landing.footerAbout")}</p>
				</div>
				<nav aria-label={t("mer.landing.footerExplore")}>
					<h3>{t("mer.landing.footerExplore")}</h3>
					<ul>
						{NAV.map((item) => (
							<li key={item.href}>
								<Link href={item.href}>{t(item.key)}</Link>
							</li>
						))}
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerSolutions")}>
					<h3>{t("mer.landing.footerSolutions")}</h3>
					<ul>
						{CATEGORIES.map((category) => (
							<li key={category.slug}>
								<Link href={`/giai-phap/${category.slug}`}>
									{pick(category.name)}
								</Link>
							</li>
						))}
					</ul>
				</nav>
				<div className={styles.footerContact}>
					<h3>{t("mer.landing.footerContact")}</h3>
					<p>{t("mer.landing.footerSaigon")}</p>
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

export default function SiteShell({ children }: { children: ReactNode }) {
	return (
		<LanguageProvider>
			<div className={styles.page} id="top">
				<Header />
				<main>{children}</main>
				<Footer />
			</div>
		</LanguageProvider>
	);
}
