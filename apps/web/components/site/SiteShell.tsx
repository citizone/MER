"use client";

/**
 * Shared chrome for every public MER Platform page: sticky espresso
 * header (full site menu, VI/EN toggle, inbox CTA, mobile menu) and
 * the dark multi-column footer. Styles reuse the landing CSS module
 * so the home page and inner pages share one visual language.
 */
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { LanguageProvider, useLanguage } from "./language";
import { CATEGORIES, PAIN_CATEGORIES } from "./content";
import { PRODUCTS } from "./products";
import { PROJECTS } from "./projects";
import { POLICIES } from "./policies";
import { BackToTop, CommandPalette, PaletteButton } from "./explorer";
import { MESSENGER_URL, ZALO_URL } from "./ui";
import { ChatAssistant } from "./premium";
import { DemoEnterButton } from "./demo-enter";
import { imageFit } from "./images";
import {
	CLASSIFIED_CATEGORIES,
	FOOD_CATEGORIES,
	PILLAR_NAV_TEXT,
	TECH_CATEGORIES,
} from "./pillars-data";

export const ADMIN_URL = "https://admin.mercms.shop";
/** Public read-only demo: guide page on the apex; entry itself is
 * one-touch and credential-free (demo-enter.tsx mints a single-use
 * ticket, the admin exchanges it for a read-only session — no demo
 * password exists in any frontend bundle or URL). */
export const DEMO_PAGE_URL = "/demo-admin";
export const DEMO_ADMIN_LOGIN_URL = `${ADMIN_URL}/login?demo=1`;
export const DOCS_URL = "https://docs.mercms.shop";
export const CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

function MobileCta() {
	const { t } = useLanguage();
	return (
		<nav className={site.mobileCta} aria-label={t("mer.landing.contactChannelsTitle")}>
			<a href={ZALO_URL} target="_blank" rel="noopener noreferrer" aria-label={t("mer.landing.contactZaloAria")}>{t("mer.landing.contactZalo")}</a>
			<a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" aria-label={t("mer.landing.contactMessengerAria")}>{t("mer.landing.contactMessenger")}</a>
			<DemoEnterButton>{t("mer.landing.navDemo")}</DemoEnterButton>
		</nav>
	);
}


interface MenuLink { href: string; label: string; desc?: string }
interface MenuColumn { heading: string; links: MenuLink[] }
interface MenuItem {
	id: string;
	href: string;
	label: string;
	columns: MenuColumn[];
	featured?: { href: string; image: string; title: string; desc: string; cta: string };
}

// 18 industries split 6/6/6 so the mega-menu columns stay balanced
// (previously 11/3/4, which left a tall panel full of empty space).
const RETAIL_SLUGS = ["ban-le-erp","thuong-mai-dien-tu","thoi-trang","tap-hoa-sieu-thi-mini","my-pham-lam-dep","nha-thuoc"];
const SERVICE_SLUGS = ["dien-thoai-dien-may","vat-lieu-xay-dung","noi-that-gia-dung","me-va-be","sach-van-phong-pham","fnb-dich-vu"];
const BUSINESS_SLUGS = ["salon-spa","gara-o-to-xe-may","nen-tang-tuy-bien","tin-tuc-noi-dung","bat-dong-san","dang-tin-rao-vat"];
const FEATURED_PROJECT_SLUGS = ["mer-erp-platform","weconstruction","sencibio","wifiprovn"];

function Header() {
	const { language, chooseLanguage, t, pick } = useLanguage();
	const pathname = usePathname();
	const [isNavOpen, setIsNavOpen] = useState(false);
	const [isInboxOpen, setIsInboxOpen] = useState(false);
	// Mega menu: hover previews a panel, clicking the parent PINS it
	// open so the user can move down and pick a submenu item. A pinned
	// panel only closes on a second parent click, Escape, an outside
	// click, or navigation. (Previously hover opened the panel and the
	// parent click then toggled it shut, so submenus were unpickable.)
	const [pinnedMenu, setPinnedMenu] = useState<string | null>(null);
	const [hoverMenu, setHoverMenu] = useState<string | null>(null);
	const openMenu = pinnedMenu ?? hoverMenu;
	// After a click closes a panel the pointer is still over the parent;
	// suppress hover-reopen until the pointer leaves that item.
	const suppressedMenu = useRef<string | null>(null);
	const navRef = useRef<HTMLElement | null>(null);
	const closeMenus = () => { setPinnedMenu(null); setHoverMenu(null); };
	const toggleMenu = (id: string) => {
		if (pinnedMenu === id) {
			suppressedMenu.current = id;
			closeMenus();
		} else {
			suppressedMenu.current = null;
			setPinnedMenu(id);
			setHoverMenu(id);
		}
	};
	const [isScrolled, setIsScrolled] = useState(false);
	useEffect(() => {
		const onScroll = () => setIsScrolled(window.scrollY > 24);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	useEffect(() => { setPinnedMenu(null); setHoverMenu(null); setIsNavOpen(false); }, [pathname]);
	useEffect(() => {
		if (!pinnedMenu && !hoverMenu) return;
		const onPointerDown = (event: PointerEvent) => {
			if (navRef.current && !navRef.current.contains(event.target as Node)) closeMenus();
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") closeMenus();
		};
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [pinnedMenu, hoverMenu]);
	const isActive = (href: string) =>
		href === "/" ? pathname === "/" : pathname.startsWith(href.split("?")[0] ?? href);

	const industryLinks = (slugs: string[]): MenuLink[] =>
		slugs.flatMap((slug) => {
			const category = CATEGORIES.find((item) => item.slug === slug);
			return category ? [{ href: `/giai-phap/${slug}`, label: pick(category.name) }] : [];
		});
	const groupLinks = (letters: string[]): MenuLink[] =>
		letters.map((letter) => {
			const inGroup = PRODUCTS.filter((product) =>
				product.groupEn.toLowerCase().startsWith(`group ${letter} `));
			const sample = inGroup[0];
			return {
				href: `/san-pham?nhom=${letter}`,
				label: (language === "vi" ? sample?.groupVi : sample?.groupEn) ?? letter.toUpperCase(),
				desc: t("mer.landing.menuModuleCount", { v0: inGroup.length }),
			};
		});
	const featuredModules = [...PRODUCTS].sort((a, b) => b.routes - a.routes).slice(0, 4);
	const featuredProjects = FEATURED_PROJECT_SLUGS.flatMap((slug) => {
		const project = PROJECTS.find((item) => item.slug === slug);
		return project ? [{ href: `/du-an/${slug}`, label: pick(project.name), desc: pick(project.type) }] : [];
	});

	const MENU: MenuItem[] = [
		{
			id: "solutions", href: "/giai-phap", label: t("mer.landing.navPacks"),
			columns: [
				{ heading: t("mer.landing.menuSolutionsRetail"), links: industryLinks(RETAIL_SLUGS) },
				{ heading: t("mer.landing.menuSolutionsService"), links: industryLinks(SERVICE_SLUGS) },
				{ heading: t("mer.landing.menuSolutionsBusiness"), links: industryLinks(BUSINESS_SLUGS) },
			],
			featured: { href: "/vi-du", image: "/images/mer-wide-img-design-figma.svg", title: t("mer.landing.menuExamples"), desc: t("mer.landing.menuAllSolutions"), cta: t("mer.landing.menuExamples") },
		},
		{
			id: "products", href: "/san-pham", label: t("mer.landing.navProducts"),
			columns: [
				{ heading: t("mer.landing.menuModuleGroups"), links: groupLinks(["a","b","c","d"]) },
				{ heading: t("mer.landing.menuModuleGroups"), links: groupLinks(["e","f","g","h"]) },
				{ heading: t("mer.landing.menuFeaturedModules"), links: featuredModules.map((product) => ({
					href: `/san-pham/${product.slug}`,
					label: language === "vi" ? product.nameVi : product.nameEn,
				})) },
			],
			featured: { href: "/bang-gia", image: "/images/mer-wide-img-erp-dashboard.svg", title: t("mer.landing.navPricing"), desc: t("mer.landing.menuPricingDesc"), cta: t("mer.landing.seePricing") },
		},
		{
			id: "mer-tech", href: "/mer-tech", label: "MER Tech",
			columns: [
				{ heading: pick(PILLAR_NAV_TEXT.techDevices!), links: TECH_CATEGORIES.slice(0, 3).map((category) => ({
					href: `/mer-tech?danh-muc=${category.slug}`, label: pick(category.label),
				})) },
				{ heading: pick(PILLAR_NAV_TEXT.techDevices!), links: TECH_CATEGORIES.slice(3).map((category) => ({
					href: `/mer-tech?danh-muc=${category.slug}`, label: pick(category.label),
				})) },
				{ heading: pick(PILLAR_NAV_TEXT.techServices!), links: [
					{ href: "/mer-tech#dat-hang", label: pick(PILLAR_NAV_TEXT.techOrder!), desc: pick(PILLAR_NAV_TEXT.techOrderDesc!) },
					{ href: "/giai-phap/dien-thoai-dien-may", label: pick(PILLAR_NAV_TEXT.techWebsites!) },
					{ href: "/mer-market", label: "MER Market" },
				] },
			],
			featured: { href: "/mer-tech", image: "/images/mer-wide-img-electronics.svg", title: "MER Tech", desc: pick(PILLAR_NAV_TEXT.techFeaturedDesc!), cta: pick(PILLAR_NAV_TEXT.techBrowse!) },
		},
		{
			id: "mer-market", href: "/mer-market", label: "MER Market",
			columns: [
				{ heading: pick(PILLAR_NAV_TEXT.foodBrand!), links: [
					{ href: "/mer-market/an-vat", label: pick(PILLAR_NAV_TEXT.foodAll!) },
					...FOOD_CATEGORIES.map((category) => ({
						href: `/mer-market/an-vat?danh-muc=${category.slug}`, label: pick(category.label),
					})),
					{ href: "/mer-market/an-vat#dat-mon", label: pick(PILLAR_NAV_TEXT.foodOrder!) },
				] },
				{ heading: pick(PILLAR_NAV_TEXT.classifiedBrand!), links: CLASSIFIED_CATEGORIES.slice(0, 4).map((category) => ({
					href: `/mer-market/rao-vat?danh-muc=${category.slug}`, label: pick(category.label),
				})) },
				{ heading: pick(PILLAR_NAV_TEXT.classifiedBrand!), links: [
					...CLASSIFIED_CATEGORIES.slice(4).map((category) => ({
						href: `/mer-market/rao-vat?danh-muc=${category.slug}`, label: pick(category.label),
					})),
					{ href: "/mer-market/rao-vat#dang-tin", label: pick(PILLAR_NAV_TEXT.classifiedPost!), desc: pick(PILLAR_NAV_TEXT.classifiedPostDesc!) },
				] },
			],
			featured: { href: "/mer-market", image: "/images/mer-wide-img-classifieds.svg", title: "MER Market", desc: pick(PILLAR_NAV_TEXT.marketFeaturedDesc!), cta: pick(PILLAR_NAV_TEXT.marketEnter!) },
		},
		{
			id: "projects", href: "/du-an", label: t("mer.landing.navProjects"),
			columns: [
				{ heading: t("mer.landing.menuProjectTypes"), links: [
					{ href: "/du-an?loai=website", label: t("mer.landing.menuProjectsWebsite") },
					{ href: "/du-an?loai=app", label: t("mer.landing.menuProjectsApp") },
					{ href: "/du-an?loai=figma", label: t("mer.landing.menuProjectsFigma") },
					{ href: "/du-an", label: t("mer.landing.menuAllProjects") },
				] },
				{ heading: t("mer.landing.menuFeaturedProjects"), links: featuredProjects },
			],
			featured: { href: "/portfolio", image: "/images/mer-leader-illustration.svg", title: t("mer.landing.navPortfolio"), desc: t("mer.landing.menuPortfolioDesc"), cta: t("mer.landing.navPortfolio") },
		},
		{
			id: "content", href: "/bai-viet", label: t("mer.landing.navContent"),
			columns: [
				{ heading: t("mer.landing.menuPainCategories"), links: PAIN_CATEGORIES.slice(0, 5).map((category) => ({
					href: `/bai-viet/danh-muc/${category.slug}`, label: pick(category.name),
				})) },
				{ heading: t("mer.landing.menuPainCategories"), links: PAIN_CATEGORIES.slice(5).map((category) => ({
					href: `/bai-viet/danh-muc/${category.slug}`, label: pick(category.name),
				})) },
				{ heading: t("mer.landing.navContent"), links: [
					{ href: "/bai-viet", label: t("mer.landing.menuAllArticles") },
					{ href: "/huong-dan", label: t("mer.landing.navGuides") },
					{ href: "/thu-vien-hinh-anh", label: t("mer.landing.navGallery") },
					{ href: "/tags", label: t("mer.landing.navTags") },
				] },
			],
			featured: { href: "/bai-viet/danh-muc/chon-team-dev-tranh-bay-gia-re", image: "/images/mer-wide-pain-cheap-trap.svg", title: t("mer.landing.menuPainCategories"), desc: t("mer.landing.menuPainCategories"), cta: t("mer.landing.menuAllArticles") },
		},
		{
			id: "about", href: "/gioi-thieu", label: t("mer.landing.navAboutMer"),
			columns: [
				{ heading: t("mer.landing.navAboutMer"), links: [
					{ href: "/gioi-thieu", label: t("mer.landing.navAbout"), desc: t("mer.landing.menuAboutDesc") },
					{ href: "/portfolio", label: t("mer.landing.navPortfolio"), desc: t("mer.landing.menuPortfolioDesc") },
					{ href: "/gia-tri", label: t("mer.landing.navValue") },
					{ href: "/chinh-sach", label: t("mer.landing.footerPolicies") },
				] },
				{ heading: t("mer.landing.navContact"), links: [
					{ href: "/dat-lich-tu-van", label: t("mer.landing.navBooking"), desc: t("mer.landing.menuBookingDesc") },
					{ href: "/uoc-tinh-chi-phi", label: t("mer.landing.navEstimator"), desc: t("mer.landing.menuEstimatorDesc") },
					{ href: "/lien-he", label: t("mer.landing.navContact") },
					{ href: DEMO_PAGE_URL, label: t("mer.landing.navDemo") },
					{ href: ADMIN_URL, label: t("mer.landing.navAdmin") },
				] },
			],
			featured: { href: "/dat-lich-tu-van", image: "/images/mer-wide-pain-saigon-consult.svg", title: t("mer.landing.navBooking"), desc: t("mer.landing.menuBookingDesc"), cta: t("mer.landing.navBooking") },
		},
	];

	return (
		<header className={`${styles.header} ${isScrolled ? styles.headerScrolled : ""}`}>
			<div className={styles.headerInner}>
				<Link href="/" className={styles.brand} aria-label={t("mer.landing.brandTagline")}>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img src="/images/mer-logo-gold.svg" alt={t("mer.landing.brandTagline")} width={110} height={48} className={site.brandLogo} />
				</Link>
				<nav
					ref={navRef}
					className={`${styles.nav} ${site.megaNav} ${isNavOpen ? styles.navOpen : ""}`}
					aria-label={t("mer.landing.navPlatform")}
				>
					<ul className={site.megaList}>
						<li className={site.megaItem}>
							<Link href="/" className={isActive("/") ? site.navActive : ""} aria-current={pathname === "/" ? "page" : undefined}>
								{t("mer.landing.navHome")}
							</Link>
						</li>
						{MENU.map((item) => {
							const open = openMenu === item.id;
							return (
								<li
									key={item.id}
									className={site.megaItem}
									onMouseEnter={() => { if (suppressedMenu.current !== item.id && !pinnedMenu) setHoverMenu(item.id); }}
									onMouseLeave={() => {
										if (suppressedMenu.current === item.id) suppressedMenu.current = null;
										setHoverMenu((current) => (current === item.id ? null : current));
									}}
									onBlur={(event) => {
										if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
											setHoverMenu((current) => (current === item.id ? null : current));
										}
									}}
								>
									<span className={site.megaTop}>
										<Link
											href={item.href}
											className={isActive(item.href) ? site.navActive : ""}
											aria-current={isActive(item.href) ? "page" : undefined}
											aria-expanded={open}
											aria-haspopup="true"
											onFocus={() => { if (suppressedMenu.current !== item.id && !pinnedMenu) setHoverMenu(item.id); }}
											onClick={(event) => { event.preventDefault(); toggleMenu(item.id); }}
										>
											{item.label}
										</Link>
										<button
											type="button"
											className={`${site.megaChevron} ${open ? site.megaChevronOpen : ""}`}
											aria-expanded={open}
											aria-haspopup="true"
											aria-label={t("mer.landing.menuOpenSubmenu", { v0: item.label })}
											onClick={() => toggleMenu(item.id)}
										>
											▾
										</button>
									</span>
									<div className={`${site.megaPanel} ${item.columns.length < 3 ? site.megaPanelNarrow : ""} ${open ? site.megaPanelOpen : ""}`} role="group" aria-label={item.label}>
										<Link href={item.href} className={site.megaOverview} onClick={() => { closeMenus(); setIsNavOpen(false); }}>
											{item.label} →
										</Link>
										<div className={`${site.megaColumns} ${item.columns.length < 3 ? site.megaColumns2 : ""}`}>
											{item.columns.map((column, columnIndex) => (
												<div key={`${item.id}-${columnIndex}`} className={site.megaColumn}>
													<p className={site.megaHeading}>{column.heading}</p>
													<ul>
														{column.links.map((link) => (
															<li key={link.href}>
																<Link href={link.href} onClick={() => { closeMenus(); setIsNavOpen(false); }}>
																	<span>{link.label}</span>
																	{link.desc ? <small>{link.desc}</small> : null}
																</Link>
															</li>
														))}
													</ul>
												</div>
											))}
											{item.featured ? (
												<Link href={item.featured.href} className={site.megaFeatured} onClick={() => { closeMenus(); setIsNavOpen(false); }}>
													{/* eslint-disable-next-line @next/next/no-img-element */}
													<img src={item.featured.image} data-fit={imageFit(item.featured.image)} alt={item.featured.title} width={320} height={180} loading="lazy" />
													<strong>{item.featured.title}</strong>
													<span>{item.featured.desc}</span>
													<em>{item.featured.cta} →</em>
												</Link>
											) : null}
										</div>
									</div>
								</li>
							);
						})}
						<li className={site.megaItem}>
							<Link href={DEMO_PAGE_URL} className={isActive(DEMO_PAGE_URL) ? site.navActive : ""} aria-current={pathname === DEMO_PAGE_URL ? "page" : undefined}>
								{t("mer.landing.navDemo")}
							</Link>
						</li>
						<li className={site.megaItem}>
							<Link href="/bang-gia" className={isActive("/bang-gia") ? site.navActive : ""} aria-current={isActive("/bang-gia") ? "page" : undefined}>
								{t("mer.landing.navPricing")}
							</Link>
						</li>
						<li className={`${site.megaItem} ${site.megaMobileCta}`}>
							<a href={ZALO_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactZalo")}</a>
							<a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactMessenger")}</a>
						</li>
					</ul>
				</nav>
				<div className={styles.headerActions}>
					<DemoEnterButton className={`${styles.btnBrown} ${site.headerDemoBtn}`}>
						{t("mer.landing.navDemo")}
					</DemoEnterButton>
					<PaletteButton />
					<div className={styles.langSwitch} role="group" aria-label={t("mer.landing.languageLabel")}>
						<button type="button" className={language === "vi" ? styles.langActive : ""} aria-pressed={language === "vi"} onClick={() => chooseLanguage("vi")}>VI</button>
						<button type="button" className={language === "en" ? styles.langActive : ""} aria-pressed={language === "en"} onClick={() => chooseLanguage("en")}>EN</button>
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
						aria-label={t(isNavOpen ? "mer.landing.closeMenu" : "mer.landing.openMenu")}
						onClick={() => setIsNavOpen((open) => !open)}
					>
						<span /><span /><span />
					</button>
				</div>
			</div>
		</header>
	);
}

function Footer() {
	const { t, pick, language } = useLanguage();
	const year = new Date().getFullYear();
	const groupName = (letter: string) => {
		const sample = PRODUCTS.find((product) => product.groupEn.toLowerCase().startsWith(`group ${letter} `));
		return language === "vi" ? sample?.groupVi : sample?.groupEn;
	};
	return (
		<footer className={`${styles.footer} ${site.footerDark}`}>
			<span className={site.footerMer} aria-hidden="true">MER</span>
			<div className={`${styles.container} ${site.footerGridNew}`}>
				<div className={styles.footerBrand}>
					<Link href="/" aria-label={t("mer.landing.navHome")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/images/mer-logo-gold.svg" alt={t("mer.landing.brandTagline")} width={110} height={48} loading="lazy" decoding="async" className={site.brandLogo} /></Link>
					<p>{t("mer.landing.footerAbout")}</p>
					<p>{t("mer.landing.footerSaigon")}</p>
					<p><a href={ZALO_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactZalo")}</a>{" · "}<a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer">{t("mer.landing.contactMessenger")}</a></p>
					<p>{t("mer.landing.footerEmailLabel")} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
				</div>
				<nav aria-label={t("mer.landing.navPacks")}>
					<h2>{t("mer.landing.navPacks")}</h2>
					<ul>
						{CATEGORIES.slice(0, 8).map((category) => (
							<li key={category.slug}><Link href={`/giai-phap/${category.slug}`}>{pick(category.name)}</Link></li>
						))}
						<li><Link href="/giai-phap">{t("mer.landing.menuAllSolutions")}</Link></li>
						<li><Link href="/vi-du">{t("mer.landing.menuExamples")}</Link></li>
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerProducts")}>
					<h2>{t("mer.landing.footerProducts")}</h2>
					<ul>
						{["a","b","c","d","e","f","g","h"].map((letter) => (
							<li key={letter}><Link href={`/san-pham?nhom=${letter}`}>{groupName(letter)}</Link></li>
						))}
						<li><Link href="/san-pham">{t("mer.landing.menuAllModules")}</Link></li>
						<li><Link href="/bang-gia">{t("mer.landing.navPricing")}</Link></li>
						<li><Link href="/uoc-tinh-chi-phi">{t("mer.landing.navEstimator")}</Link></li>
					</ul>
				</nav>
				<nav aria-label="MER Tech & MER Market">
					<h2>MER Tech &amp; Market</h2>
					<ul>
						<li><Link href="/mer-tech">MER Tech</Link></li>
						{TECH_CATEGORIES.slice(0, 3).map((category) => (
							<li key={category.slug}><Link href={`/mer-tech?danh-muc=${category.slug}`}>{pick(category.label)}</Link></li>
						))}
						<li><Link href="/mer-market">MER Market</Link></li>
						<li><Link href="/mer-market/an-vat">{pick(PILLAR_NAV_TEXT.foodBrand!)}</Link></li>
						<li><Link href="/mer-market/an-vat?danh-muc=hai-san">{pick(PILLAR_NAV_TEXT.seafood!)}</Link></li>
						<li><Link href="/mer-market/rao-vat">{pick(PILLAR_NAV_TEXT.classifiedBrand!)}</Link></li>
						<li><Link href="/mer-market/rao-vat#dang-tin">{pick(PILLAR_NAV_TEXT.classifiedPostFooter!)}</Link></li>
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerProjects")}>
					<h2>{t("mer.landing.footerProjects")}</h2>
					<ul>
						<li><Link href="/du-an?loai=website">{t("mer.landing.menuProjectsWebsite")}</Link></li>
						<li><Link href="/du-an?loai=app">{t("mer.landing.menuProjectsApp")}</Link></li>
						<li><Link href="/du-an?loai=figma">{t("mer.landing.menuProjectsFigma")}</Link></li>
						{FEATURED_PROJECT_SLUGS.map((slug) => {
							const project = PROJECTS.find((item) => item.slug === slug);
							return project ? <li key={slug}><Link href={`/du-an/${slug}`}>{pick(project.name)}</Link></li> : null;
						})}
						<li><Link href="/du-an">{t("mer.landing.menuAllProjects")}</Link></li>
						<li><Link href="/portfolio">{t("mer.landing.navPortfolio")}</Link></li>
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerContent")}>
					<h2>{t("mer.landing.footerContent")}</h2>
					<ul>
						{PAIN_CATEGORIES.slice(0, 6).map((category) => (
							<li key={category.slug}><Link href={`/bai-viet/danh-muc/${category.slug}`}>{pick(category.name)}</Link></li>
						))}
						<li><Link href="/bai-viet">{t("mer.landing.menuAllArticles")}</Link></li>
						<li><Link href="/huong-dan">{t("mer.landing.navGuides")}</Link></li>
						<li><Link href="/thu-vien-hinh-anh">{t("mer.landing.navGallery")}</Link></li>
						<li><Link href="/tags">{t("mer.landing.navTags")}</Link></li>
						<li><Link href="/da-luu">{t("mer.landing.navSaved")}</Link></li>
					</ul>
				</nav>
				<nav aria-label={t("mer.landing.footerAboutMer")}>
					<h2>{t("mer.landing.footerAboutMer")}</h2>
					<ul>
						<li><Link href="/gioi-thieu">{t("mer.landing.navAbout")}</Link></li>
						<li><Link href="/portfolio">{t("mer.landing.navPortfolio")}</Link></li>
						<li><Link href="/gia-tri">{t("mer.landing.navValue")}</Link></li>
						<li><Link href="/dat-lich-tu-van">{t("mer.landing.navBooking")}</Link></li>
						<li><Link href="/lien-he">{t("mer.landing.navContact")}</Link></li>
						{POLICIES.slice(0, 3).map((policy) => (
							<li key={policy.slug}><Link href={`/chinh-sach/${policy.slug}`}>{pick(policy.name)}</Link></li>
						))}
						<li><Link href="/chinh-sach">{t("mer.landing.footerPolicies")}</Link></li>
						<li><Link href={DEMO_PAGE_URL}>{t("mer.landing.navDemo")}</Link></li>
						<li><a href={ADMIN_URL} target="_blank" rel="noreferrer">{t("mer.landing.navAdmin")}</a></li>
						<li><a href={DOCS_URL} target="_blank" rel="noreferrer">{t("mer.landing.navDocs")}</a></li>
					</ul>
				</nav>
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
