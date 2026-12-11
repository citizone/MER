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
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { landingText, type LandingKey, type LandingLanguage } from "./locales";
import styles from "./landing.module.css";

const ADMIN_URL = "https://admin.mercms.shop";
const DOCS_URL = "https://docs.mercms.shop";
const CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

/**
 * MER poster artwork. The posters ship as SVG files with the JPEG
 * embedded (see the note inside each file) because the workspace
 * GitHub snapshot push cannot carry binary files; gallery, article
 * and contact visuals are crops of these two posters selected with
 * object-position, so no extra image files are needed.
 */
const POSTER_BACKEND = "/images/mer-poster-backend.svg";
const POSTER_LAUNCH = "/images/mer-poster-launch.svg";

const NAV: { href: string; key: LandingKey }[] = [
    { href: "#platform", key: "mer.landing.navPlatform" },
    { href: "#packs", key: "mer.landing.navPacks" },
    { href: "#process", key: "mer.landing.navProcess" },
    { href: "#articles", key: "mer.landing.navArticles" },
    { href: "#faqs", key: "mer.landing.navFaq" },
    { href: "#contact", key: "mer.landing.navContact" },
];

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

const NEEDS: LandingKey[] = [
    "mer.landing.pillNeedNew",
    "mer.landing.pillNeedRebuild",
    "mer.landing.pillNeedErp",
    "mer.landing.pillNeedCustom",
];

const GALLERY: {
    src: string;
    pos: string;
    caption: LandingKey;
    tall?: boolean;
}[] = [
    { src: POSTER_BACKEND, pos: "50% 40%", caption: "mer.landing.gal1" },
    { src: POSTER_BACKEND, pos: "6% 46%", caption: "mer.landing.gal7", tall: true },
    { src: POSTER_LAUNCH, pos: "50% 40%", caption: "mer.landing.gal2" },
    { src: POSTER_BACKEND, pos: "50% 68%", caption: "mer.landing.gal3" },
    { src: POSTER_LAUNCH, pos: "64% 42%", caption: "mer.landing.gal6", tall: true },
    { src: POSTER_LAUNCH, pos: "50% 66%", caption: "mer.landing.gal4" },
    { src: POSTER_BACKEND, pos: "50% 7%", caption: "mer.landing.gal5" },
    { src: POSTER_LAUNCH, pos: "4% 46%", caption: "mer.landing.gal8", tall: true },
];

const PROCESS: { title: LandingKey; text: LandingKey }[] = [
    { title: "mer.landing.proc1Title", text: "mer.landing.proc1Text" },
    { title: "mer.landing.proc2Title", text: "mer.landing.proc2Text" },
    { title: "mer.landing.proc3Title", text: "mer.landing.proc3Text" },
    { title: "mer.landing.proc4Title", text: "mer.landing.proc4Text" },
    { title: "mer.landing.proc5Title", text: "mer.landing.proc5Text" },
    { title: "mer.landing.proc6Title", text: "mer.landing.proc6Text" },
];

const ARTICLES: {
    img: string;
    pos: string;
    meta: LandingKey;
    title: LandingKey;
    text: LandingKey;
    href: string;
}[] = [
    { img: POSTER_BACKEND, pos: "50% 40%", meta: "mer.landing.art1Meta", title: "mer.landing.art1Title", text: "mer.landing.art1Text", href: "#platform" },
    { img: POSTER_BACKEND, pos: "50% 7%", meta: "mer.landing.art2Meta", title: "mer.landing.art2Title", text: "mer.landing.art2Text", href: "#packs" },
    { img: POSTER_LAUNCH, pos: "50% 40%", meta: "mer.landing.art3Meta", title: "mer.landing.art3Title", text: "mer.landing.art3Text", href: "#process" },
    { img: POSTER_BACKEND, pos: "50% 68%", meta: "mer.landing.art4Meta", title: "mer.landing.art4Title", text: "mer.landing.art4Text", href: "#packs" },
];

const FAQS: { q: LandingKey; a: LandingKey }[] = [
    { q: "mer.landing.faq1Q", a: "mer.landing.faq1A" },
    { q: "mer.landing.faq2Q", a: "mer.landing.faq2A" },
    { q: "mer.landing.faq3Q", a: "mer.landing.faq3A" },
    { q: "mer.landing.faq4Q", a: "mer.landing.faq4A" },
    { q: "mer.landing.faq5Q", a: "mer.landing.faq5A" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
    // Vietnamese by default; English only when the visitor previously
    // chose it (same storage key as the admin language switcher).
    const [language, setLanguage] = useState<LandingLanguage>("vi");
    useEffect(() => {
        if (window.localStorage.getItem("I18N_LANGUAGE") === "en") {
            setLanguage("en");
        }
    }, []);
    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);
    const t = (key: LandingKey, values?: Record<string, unknown>): string =>
        landingText[language][key].replace(
            /\{\{(\w+)\}\}/g,
            (_, name: string) => String(values?.[name] ?? ""),
        );
    const chooseLanguage = (next: LandingLanguage) => {
        setLanguage(next);
        window.localStorage.setItem("I18N_LANGUAGE", next);
    };

    const [isNavOpen, setIsNavOpen] = useState(false);
    const [openFaq, setOpenFaq] = useState(0);
    const [selectedPack, setSelectedPack] = useState(PACKS[1]!.id);
    const [selectedNeed, setSelectedNeed] = useState<LandingKey>(NEEDS[0]!);
    const [noticeSent, setNoticeSent] = useState(false);
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        subject: "",
        comments: "",
    });
    const contactRef = useRef<HTMLElement | null>(null);
    const nameRef = useRef<HTMLInputElement | null>(null);

    const packTitle = (id: string): string =>
        t(PACKS.find((p) => p.id === id)?.title ?? PACKS[0]!.title);

    /** Prefill the contact form for a pack and scroll to it. */
    const startWithPack = (packId: string, need: LandingKey) => {
        setSelectedPack(packId);
        setSelectedNeed(need);
        setForm((current) => ({
            ...current,
            subject: t("mer.landing.prefillSubject", {
                v0: packTitle(packId),
            }),
            comments: t("mer.landing.prefillMessage", {
                v0: packTitle(packId),
                v1: t(need),
            }),
        }));
        setNoticeSent(false);
        contactRef.current?.scrollIntoView({ behavior: "smooth" });
        window.setTimeout(
            () => nameRef.current?.focus({ preventScroll: true }),
            600,
        );
    };

    const errors: Record<string, string> = {};
    if (form.name.trim().length < 2) errors.name = t("mer.landing.errName");
    if (!EMAIL_RE.test(form.email.trim()))
        errors.email = t("mer.landing.errEmail");
    if (form.phone.trim()) {
        const digits = form.phone.replace(/\D/g, "");
        if (
            !/^[+\d][\d\s.()-]*$/.test(form.phone.trim()) ||
            digits.length < 9 ||
            digits.length > 15
        ) {
            errors.phone = t("mer.landing.errPhone");
        }
    }
    if (form.comments.trim().length < 10)
        errors.comments = t("mer.landing.errMessage");

    const handleContactSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setTouched({ name: true, email: true, phone: true, comments: true });
        const firstError = ["name", "email", "phone", "comments"].find(
            (field) => errors[field],
        );
        if (firstError) {
            document
                .getElementById(`mer-contact-${firstError}`)
                ?.focus({ preventScroll: false });
            return;
        }
        const subject = encodeURIComponent(
            form.subject.trim() || t("mer.landing.mailSubjectDefault"),
        );
        const body = encodeURIComponent(
            t("mer.landing.mailBody", {
                v0: form.name.trim(),
                v1: form.email.trim(),
                v2: form.phone.trim() || "-",
                v3: packTitle(selectedPack),
                v4: form.comments.trim(),
            }),
        );
        window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
        setNoticeSent(true);
    };

    const updateForm =
        (field: keyof typeof form) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            let value = event.target.value;
            // Phone: block letters as the visitor types, per the MER
            // input standard (validate on input, not only on save).
            if (field === "phone") value = value.replace(/[^\d+\s.()-]/g, "");
            setForm((current) => ({ ...current, [field]: value }));
            setTouched((current) => ({ ...current, [field]: true }));
        };

    const fieldError = (field: string) =>
        touched[field] && errors[field] ? (
            <p className={styles.fieldError} role="alert">
                {errors[field]}
            </p>
        ) : null;

    const year = new Date().getFullYear();

    return (
        <div className={styles.page} id="top">
            <header className={styles.header}>
                <div className={styles.headerInner}>
                    <a
                        href="#top"
                        className={styles.brand}
                        aria-label={t("mer.landing.brandTagline")}
                    >
                        <span className={styles.brandMark}>MER</span>
                        <span className={styles.brandSub}>
                            {t("mer.landing.brandTagline")}
                        </span>
                    </a>
                    <nav
                        className={`${styles.nav} ${isNavOpen ? styles.navOpen : ""}`}
                        aria-label={t("mer.landing.navPlatform")}
                    >
                        {NAV.map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                onClick={() => setIsNavOpen(false)}
                            >
                                {t(item.key)}
                            </a>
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
                        <a href="#contact" className={styles.btnGold}>
                            {t("mer.landing.inboxNow")}
                        </a>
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

            <main>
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
                            <dl className={styles.stats}>
                                <div>
                                    <dt>59</dt>
                                    <dd>{t("mer.landing.statModules")}</dd>
                                </div>
                                <div>
                                    <dt>1.371</dt>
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
                            <Image
                                src={POSTER_BACKEND}
                                alt={t("mer.landing.heroPosterAlt")}
                                width={900}
                                height={1125}
                                priority
                                sizes="(max-width: 900px) 86vw, 420px"
                            />
                            <figcaption>
                                {t("mer.landing.heroBadge")}
                            </figcaption>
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
                    <p className={styles.pillHint}>
                        {t("mer.landing.pillHint")}
                    </p>
                </section>

                {/* Intro: alternating image/text with numbered circles. */}
                <section className={styles.section} id="platform">
                    <Squiggle
                        className={`${styles.squiggle} ${styles.squiggleRight}`}
                    />
                    <div className={`${styles.container} ${styles.introGrid}`}>
                        <figure className={styles.introPoster}>
                            <Image
                                src={POSTER_LAUNCH}
                                alt={t("mer.landing.introImgAlt")}
                                width={900}
                                height={1125}
                                sizes="(max-width: 900px) 86vw, 400px"
                            />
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
                        <a href="#contact" className={styles.btnGold}>
                            {t("mer.landing.inboxNow")}
                        </a>
                    </div>
                </section>

                {/* Mosaic gallery of poster crops. */}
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
                            {GALLERY.map((item) => (
                                <figure
                                    key={item.caption}
                                    className={
                                        item.tall ? styles.mosaicTall : ""
                                    }
                                >
                                    <Image
                                        src={item.src}
                                        alt={t(item.caption)}
                                        width={900}
                                        height={item.tall ? 1200 : 640}
                                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 300px"
                                        style={{ objectPosition: item.pos }}
                                    />
                                    <figcaption>{t(item.caption)}</figcaption>
                                </figure>
                            ))}
                        </div>
                    </div>
                </section>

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
                        <h2 className={styles.h2}>
                            {t("mer.landing.packsTitle")}
                        </h2>
                        <p className={styles.lead}>
                            {t("mer.landing.packsLead")}
                        </p>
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
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.6"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden="true"
                                            focusable="false"
                                        >
                                            <path d={pack.icon} />
                                        </svg>
                                        <span>{t(pack.tag)}</span>
                                        {selectedPack === pack.id ? (
                                            <em>
                                                {t("mer.landing.packSelected")}
                                            </em>
                                        ) : null}
                                    </div>
                                    <div className={styles.packBody}>
                                        <h3>{t(pack.title)}</h3>
                                        <p>{t(pack.text)}</p>
                                        <button
                                            type="button"
                                            className={styles.packCta}
                                            onClick={() =>
                                                startWithPack(
                                                    pack.id,
                                                    selectedNeed,
                                                )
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
                            {ARTICLES.map((article) => (
                                <article
                                    key={article.title}
                                    className={styles.articleRow}
                                >
                                    <Image
                                        src={article.img}
                                        alt={t(article.title)}
                                        width={780}
                                        height={520}
                                        sizes="(max-width: 640px) 92vw, 280px"
                                        style={{ objectPosition: article.pos }}
                                    />
                                    <div>
                                        <p className={styles.articleMeta}>
                                            {t(article.meta)}
                                        </p>
                                        <h3>{t(article.title)}</h3>
                                        <p>{t(article.text)}</p>
                                        <a
                                            href={article.href}
                                            className={styles.packCta}
                                        >
                                            {t("mer.landing.readMore")}
                                            <span aria-hidden="true">
                                                {" \u2192"}
                                            </span>
                                        </a>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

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
                                                    setOpenFaq(
                                                        open ? -1 : index,
                                                    )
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

                {/* Contact: form left, photo right. */}
                <section
                    className={`${styles.section} ${styles.sectionTint}`}
                    id="contact"
                    ref={contactRef}
                >
                    <Squiggle
                        className={`${styles.squiggle} ${styles.squiggleRight}`}
                    />
                    <div
                        className={`${styles.container} ${styles.contactGrid}`}
                    >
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
                            <form
                                className={styles.contactForm}
                                onSubmit={handleContactSubmit}
                                noValidate
                            >
                                <div className={styles.formRow}>
                                    <label>
                                        <span>
                                            {t("mer.landing.formName")} *
                                        </span>
                                        <input
                                            id="mer-contact-name"
                                            ref={nameRef}
                                            type="text"
                                            autoComplete="name"
                                            placeholder={t(
                                                "mer.landing.formNamePlaceholder",
                                            )}
                                            value={form.name}
                                            onChange={updateForm("name")}
                                            aria-invalid={Boolean(
                                                touched.name && errors.name,
                                            )}
                                        />
                                        {fieldError("name")}
                                    </label>
                                    <label>
                                        <span>
                                            {t("mer.landing.formEmail")} *
                                        </span>
                                        <input
                                            id="mer-contact-email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder={t(
                                                "mer.landing.formEmailPlaceholder",
                                            )}
                                            value={form.email}
                                            onChange={updateForm("email")}
                                            aria-invalid={Boolean(
                                                touched.email && errors.email,
                                            )}
                                        />
                                        {fieldError("email")}
                                    </label>
                                </div>
                                <div className={styles.formRow}>
                                    <label>
                                        <span>
                                            {t("mer.landing.formPhone")}
                                        </span>
                                        <input
                                            id="mer-contact-phone"
                                            type="tel"
                                            autoComplete="tel"
                                            inputMode="tel"
                                            placeholder={t(
                                                "mer.landing.formPhonePlaceholder",
                                            )}
                                            value={form.phone}
                                            onChange={updateForm("phone")}
                                            aria-invalid={Boolean(
                                                touched.phone && errors.phone,
                                            )}
                                        />
                                        {fieldError("phone")}
                                    </label>
                                    <label>
                                        <span>{t("mer.landing.formType")}</span>
                                        <select
                                            value={selectedPack}
                                            onChange={(event) =>
                                                setSelectedPack(
                                                    event.target.value,
                                                )
                                            }
                                        >
                                            {PACKS.map((pack) => (
                                                <option
                                                    key={pack.id}
                                                    value={pack.id}
                                                >
                                                    {t(pack.title)}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                                <label>
                                    <span>{t("mer.landing.formSubject")}</span>
                                    <input
                                        type="text"
                                        placeholder={t(
                                            "mer.landing.formSubjectPlaceholder",
                                        )}
                                        value={form.subject}
                                        onChange={updateForm("subject")}
                                    />
                                </label>
                                <label>
                                    <span>
                                        {t("mer.landing.formMessage")} *
                                    </span>
                                    <textarea
                                        id="mer-contact-comments"
                                        rows={5}
                                        placeholder={t(
                                            "mer.landing.formMessagePlaceholder",
                                        )}
                                        value={form.comments}
                                        onChange={updateForm("comments")}
                                        aria-invalid={Boolean(
                                            touched.comments && errors.comments,
                                        )}
                                    />
                                    {fieldError("comments")}
                                </label>
                                <button
                                    type="submit"
                                    className={styles.btnGold}
                                >
                                    {t("mer.landing.formSubmit")}
                                </button>
                                <p className={styles.formNote}>
                                    {t("mer.landing.formNote")}
                                </p>
                                {noticeSent ? (
                                    <p
                                        className={styles.formSent}
                                        role="status"
                                    >
                                        {t("mer.landing.formSent")}
                                    </p>
                                ) : null}
                            </form>
                        </div>
                        <figure className={styles.contactPhoto}>
                            <Image
                                src={POSTER_LAUNCH}
                                alt={t("mer.landing.contactImgAlt")}
                                width={900}
                                height={1100}
                                sizes="(max-width: 900px) 92vw, 460px"
                                style={{ objectPosition: "50% 62%" }}
                            />
                            <figcaption>
                                {t("mer.landing.footerSaigon")}
                            </figcaption>
                        </figure>
                    </div>
                </section>
            </main>

            <footer className={styles.footer}>
                <div className={`${styles.container} ${styles.footerGrid}`}>
                    <div className={styles.footerBrand}>
                        <span className={styles.brandMark}>MER</span>
                        <p>{t("mer.landing.footerAbout")}</p>
                    </div>
                    <nav aria-label={t("mer.landing.footerExplore")}>
                        <h3>{t("mer.landing.footerExplore")}</h3>
                        {NAV.map((item) => (
                            <a key={item.href} href={item.href}>
                                {t(item.key)}
                            </a>
                        ))}
                    </nav>
                    <nav aria-label={t("mer.landing.footerSolutions")}>
                        <h3>{t("mer.landing.footerSolutions")}</h3>
                        {PACKS.slice(0, 6).map((pack) => (
                            <a key={pack.id} href={`#pack-${pack.id}`}>
                                {t(pack.title)}
                            </a>
                        ))}
                    </nav>
                    <div className={styles.footerContact}>
                        <h3>{t("mer.landing.footerContact")}</h3>
                        <p>{t("mer.landing.footerSaigon")}</p>
                        <p>
                            {t("mer.landing.footerEmailLabel")}{" "}
                            <a href={`mailto:${CONTACT_EMAIL}`}>
                                {CONTACT_EMAIL}
                            </a>
                        </p>
                        <p>
                            {t("mer.landing.footerAdminLabel")}{" "}
                            <a
                                href={ADMIN_URL}
                                target="_blank"
                                rel="noreferrer"
                            >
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
                    <a href="#top">{t("mer.landing.backToTop")}</a>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
