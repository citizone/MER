"use client";
import { API_ROUTE_COUNT, MODULE_COUNT } from "./platform-stats";

/**
 * Premium 2026-2027 layer for the MER Platform site: scroll reveal,
 * count-up proof stats, project marquee, bento capabilities,
 * before/after Figma slider, journey timeline, interactive cost
 * estimator, consultation booking, package comparison and a
 * grounded quick-answer chat assistant. All copy lives in the
 * landing dictionary (vi/en); motion respects reduced-motion and
 * content is present in static HTML for SEO.
 */
import React, {
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import premium from "./premium.module.css";
import { normalizeSearchText, useLanguage, type LandingKey } from "./language";
import { PROJECT_MARQUEE_NAMES } from "./nav-data";
import { MESSENGER_URL, ZALO_URL } from "./ui";
import {
	submissionErrorMessage,
	submitMerSubmission,
	type SubmissionFailure,
} from "./submissions";
import { isPastSlot, localToday } from "./pillars-data";
import {
	imageBackendServer,
	imageDesignFigma,
	imageErpDashboard,
	imageMaintenance,
	imageQaTesting,
	imageTeamLeader,
	imageFit,
} from "./images";
import { formatDecimalPlain } from "./money";
import { roundTo } from "@mer/i18n";

/* ------------------------------------------------------------------ */
/* Motion primitives                                                   */
/* ------------------------------------------------------------------ */

export function Reveal({
	children,
	className,
}: {
	children: ReactNode;
	className?: string | undefined;
}) {
	const ref = useRef<HTMLDivElement | null>(null);
	const [visible, setVisible] = useState(false);
	useEffect(() => {
		const node = ref.current;
		if (!node) return;
		if (
			window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
			!("IntersectionObserver" in window)
		) {
			setVisible(true);
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setVisible(true);
					observer.disconnect();
				}
			},
			{ threshold: 0.12 },
		);
		observer.observe(node);
		const fallback = window.setTimeout(() => setVisible(true), 2600);
		return () => {
			observer.disconnect();
			window.clearTimeout(fallback);
		};
	}, []);
	return (
		<div
			ref={ref}
			className={`${premium.reveal} ${visible ? premium.revealVisible : ""} ${className ?? ""}`}
		>
			{children}
		</div>
	);
}

export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
	const ref = useRef<HTMLSpanElement | null>(null);
	const [shown, setShown] = useState(value);
	useEffect(() => {
		const node = ref.current;
		if (!node) return;
		if (
			window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
			!("IntersectionObserver" in window)
		) {
			setShown(value);
			return;
		}
		let frame = 0;
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				observer.disconnect();
				const start = performance.now();
				const tick = (now: number) => {
					const progress = Math.min(1, (now - start) / 1300);
					setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
					if (progress < 1) frame = requestAnimationFrame(tick);
				};
				frame = requestAnimationFrame(tick);
			},
			{ threshold: 0.4 },
		);
		observer.observe(node);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [value]);
	return (
		<span ref={ref}>
			{shown.toLocaleString("vi-VN")}
			{suffix}
		</span>
	);
}

/* ------------------------------------------------------------------ */
/* Marquee of real project names + stack                               */
/* ------------------------------------------------------------------ */

const MARQUEE_EXTRA = [
	"React",
	"Next.js",
	"Node.js",
	"Laravel",
	"Figma",
	"PostgreSQL",
	"REST API",
	"Design · Dev · QA",
];

export function ProjectMarquee() {
	const { t, pick } = useLanguage();
	const items = [
		...PROJECT_MARQUEE_NAMES.map((name) => pick(name)),
		...MARQUEE_EXTRA,
	];
	const row = (hidden: boolean) => (
		<div
			className={premium.marqueeTrack}
			aria-hidden={hidden || undefined}
			style={hidden ? { marginTop: -0 } : undefined}
		>
			{items.map((item, index) => (
				<React.Fragment key={`${item}-${index}`}>
					<span>{item}</span>
					<i aria-hidden="true">✦</i>
				</React.Fragment>
			))}
		</div>
	);
	return (
		<div
			className={premium.marqueeWrap}
			role="marquee"
			aria-label={t("mer.landing.premiumMarqueeLabel")}
		>
			<div style={{ display: "flex", gap: 44, width: "max-content" }}>
				{row(false)}
				{row(true)}
			</div>
		</div>
	);
}

/* ------------------------------------------------------------------ */
/* Bento capabilities + proof stats                                    */
/* ------------------------------------------------------------------ */

export function BentoCapabilities() {
	const { t } = useLanguage();
	const cards: {
		title: LandingKey;
		text: LandingKey;
		image?: { src: string; altKey: LandingKey | undefined };
		href?: string;
		className: string | undefined;
	}[] = [
		{
			title: "mer.landing.bento2Title",
			text: "mer.landing.bento2Text",
			image: imageErpDashboard,
			href: "/san-pham",
			className: `${premium.bentoCard} ${premium.bentoDark} ${premium.bentoWide} ${premium.bentoTall}`,
		},
		{
			title: "mer.landing.bento1Title",
			text: "mer.landing.bento1Text",
			image: imageDesignFigma,
			href: "/du-an?loai=figma",
			className: `${premium.bentoCard} ${premium.bentoWide}`,
		},
		{
			title: "mer.landing.bento3Title",
			text: "mer.landing.bento3Text",
			className: premium.bentoCard,
		},
		{
			title: "mer.landing.bento4Title",
			text: "mer.landing.bento4Text",
			className: premium.bentoCard,
		},
	];
	return (
		<section className={styles.section} id="capabilities">
			<div className={styles.container}>
				<Reveal>
					<p className={styles.kickerDark}>{t("mer.landing.bentoKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.bentoTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.bentoLead")}</p>
				</Reveal>
				<div className={premium.bento}>
					{cards.map((card) => (
						<Reveal key={card.title} className={card.className}>
							<h3>{t(card.title)}</h3>
							<p>{t(card.text)}</p>
							{card.image ? (
								<Link href={card.href ?? "/thu-vien-hinh-anh"} className={styles.imgLink} aria-label={t(card.title)}>
								<Image
									className={premium.bentoImg}
									src={card.image.src}
									data-fit={imageFit(card.image.src)}
									alt={card.image.altKey ? t(card.image.altKey) : ""}
									width={800}
									height={600}
									sizes="(max-width: 900px) 92vw, 560px"
								/>
							</Link>
							) : null}
						</Reveal>
					))}
					<Reveal className={`${premium.bentoCard} ${premium.bentoFull}`}>
						<div className={premium.bentoStats}>
							<div>
								<b>
									<CountUp value={24} suffix="+" />
								</b>
								<span>{t("mer.landing.bentoStatProjects")}</span>
							</div>
							<div>
								<b>
									<CountUp value={MODULE_COUNT} />
								</b>
								<span>{t("mer.landing.statModules")}</span>
							</div>
							<div>
								<b>
									<CountUp value={API_ROUTE_COUNT} />
								</b>
								<span>{t("mer.landing.statRoutes")}</span>
							</div>
							<div>
								<b>
									<CountUp value={18} />
								</b>
								<span>{t("mer.landing.bentoStatIndustries")}</span>
							</div>
							<div>
								<b>
									<CountUp value={6} suffix="+" />
								</b>
								<span>{t("mer.landing.bentoStatYears")}</span>
							</div>
							<div>
								<b>VI/EN</b>
								<span>{t("mer.landing.statLanguages")}</span>
							</div>
						</div>
					</Reveal>
				</div>
			</div>
		</section>
	);
}

/* ------------------------------------------------------------------ */
/* Before / after: Figma direction vs live website                     */
/* ------------------------------------------------------------------ */

const BEFORE_AFTER_PAIRS = [
	{ slug: "wifiprovn", name: "WifiProVN" },
] as const;

export function BeforeAfter() {
	const { t } = useLanguage();
	const [pos, setPos] = useState(50);
	const [pairIndex, setPairIndex] = useState(0);
	const pair = BEFORE_AFTER_PAIRS[pairIndex] ?? BEFORE_AFTER_PAIRS[0];
	return (
		<section className={`${styles.section} ${styles.sectionTint}`} id="before-after">
			<div className={styles.container}>
				<Reveal>
					<p className={styles.kickerDark}>{t("mer.landing.beforeAfterKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.beforeAfterTitle")}</h2>
					<p className={styles.lead}>{t("mer.landing.beforeAfterLead")}</p>
				</Reveal>
				<div className={premium.baTabs} role="tablist" aria-label={t("mer.landing.beforeAfterKicker")}>
					{BEFORE_AFTER_PAIRS.map((item, index) => (
						<button
							key={item.slug}
							type="button"
							role="tab"
							aria-selected={index === pairIndex}
							className={`${premium.baTab} ${index === pairIndex ? premium.baTabActive : ""}`}
							onClick={() => { setPairIndex(index); setPos(50); }}
						>
							{item.name}
						</button>
					))}
				</div>
				<Reveal>
					<div
						className={premium.baWrap}
						style={{ "--ba": `${pos}%` } as React.CSSProperties}
					>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							className={premium.baBefore}
							src={`/images/mer-ba-${pair.slug}-live.svg`}
							data-fit="poster"
							alt={`${t("mer.landing.beforeLabel")} — ${pair.name}`}
							width={1200}
							height={760}
							loading="lazy"
							decoding="async"
						/>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							className={premium.baAfter}
							src={`/images/mer-ba-${pair.slug}-live.svg`}
							data-fit="poster"
							alt={`${t("mer.landing.afterLabel")} — ${pair.name}`}
							width={1200}
							height={760}
							loading="lazy"
							decoding="async"
						/>
						<span className={`${premium.baTag} ${premium.baTagBefore}`}>
							{t("mer.landing.beforeLabel")}
						</span>
						<span className={`${premium.baTag} ${premium.baTagAfter}`}>
							{t("mer.landing.afterLabel")} · {pair.name}
						</span>
						<span className={premium.baHandle} aria-hidden="true" />
						<input
							className={premium.baRange}
							type="range"
							min={2}
							max={98}
							value={pos}
							aria-label={t("mer.landing.beforeAfterAria")}
							onChange={(event) => setPos(Number(event.target.value))}
						/>
					</div>
					<div className={premium.baCaption}>
						<p>{t("mer.landing.beforeAfterCaption", { v0: pair.name })}</p>
						<div className={premium.baCaptionLinks}>
							<Link href={`/du-an/${pair.slug}`}>
								{t("mer.landing.beforeAfterViewProject", { v0: pair.name })} →
							</Link>
							<Link href={`/lien-he?du-an=${pair.slug}`}>
								{t("mer.landing.beforeAfterSimilar")} →
							</Link>
							<Link href="/bang-gia">{t("mer.landing.seePricing")} →</Link>
						</div>
					</div>
				</Reveal>
			</div>
		</section>
	);
}

/* ------------------------------------------------------------------ */
/* Journey timeline                                                    */
/* ------------------------------------------------------------------ */

export function JourneyTimeline() {
	const { t } = useLanguage();
	const items: [LandingKey, LandingKey, LandingKey][] = [
		["mer.landing.tl1Year", "mer.landing.tl1Title", "mer.landing.tl1Text"],
		["mer.landing.tl2Year", "mer.landing.tl2Title", "mer.landing.tl2Text"],
		["mer.landing.tl3Year", "mer.landing.tl3Title", "mer.landing.tl3Text"],
		["mer.landing.tl4Year", "mer.landing.tl4Title", "mer.landing.tl4Text"],
	];
	return (
		<section className={styles.section} id="journey">
			<div className={styles.container}>
				<Reveal>
					<p className={styles.kickerDark}>{t("mer.landing.timelineKicker")}</p>
					<h2 className={styles.h2}>{t("mer.landing.timelineTitle")}</h2>
				</Reveal>
				<div className={premium.timeline}>
					{items.map(([year, title, text]) => (
						<Reveal key={year} className={premium.tlItem}>
							<span className={premium.tlYear}>{t(year)}</span>
							<div>
								<h3>{t(title)}</h3>
								<p>{t(text)}</p>
							</div>
						</Reveal>
					))}
				</div>
			</div>
		</section>
	);
}

/* ------------------------------------------------------------------ */
/* Cost estimator                                                      */
/* ------------------------------------------------------------------ */

/**
 * Reference ranges anchored to the Vietnamese market in 2026
 * (template sites a few million VND, mid-range 10-30M, bespoke
 * design 40-100M+, custom e-commerce 80-120M, B2B/ERP 120M+ to
 * billions, apps from ~25M) and positioned to be easy to close
 * without destroying value: smallest narrow scope from VND 3M,
 * enterprise ERP/platform reaching several billion at large scale.
 */
const EST_TYPES: { id: string; key: LandingKey; weeks: [number, number]; budget: [number, number] }[] = [
	{ id: "landing", key: "mer.landing.estTypeLanding", weeks: [1, 3], budget: [3, 12] },
	{ id: "web", key: "mer.landing.estTypeWeb", weeks: [2, 6], budget: [12, 45] },
	{ id: "ecom", key: "mer.landing.estTypeEcom", weeks: [4, 12], budget: [30, 100] },
	{ id: "erp", key: "mer.landing.estTypeErp", weeks: [8, 24], budget: [80, 450] },
	{ id: "app", key: "mer.landing.estTypeApp", weeks: [6, 20], budget: [35, 250] },
	{ id: "platform", key: "mer.landing.estTypePlatform", weeks: [12, 36], budget: [150, 1200] },
];

export function formatBudgetMillion(
	value: number,
	language: string,
	millionLabel: string,
	billionLabel: string,
): string {
	if (value >= 1000) {
		const billions = value / 1000;
		const text = formatDecimalPlain(
			billions,
			language,
			billions >= 10 ? 0 : 1,
		);
		return language === "vi"
			? `${text} ${billionLabel}`
			: `${billionLabel.replace("billion", text + " billion")}`;
	}
	return language === "vi"
		? `${value} ${millionLabel}`
		: `${millionLabel.replace("million", value + " million")}`;
}
const EST_SCALES: { id: string; key: LandingKey; factor: number }[] = [
	{ id: "small", key: "mer.landing.estScaleSmall", factor: 1 },
	{ id: "medium", key: "mer.landing.estScaleMedium", factor: 1.35 },
	{ id: "large", key: "mer.landing.estScaleLarge", factor: 2 },
];
const EST_FEATURES: { id: string; key: LandingKey; weeks: number; budget: number }[] = [
	{ id: "payment", key: "mer.landing.estFeatPayment", weeks: 1, budget: 12 },
	{ id: "booking", key: "mer.landing.estFeatBooking", weeks: 1, budget: 10 },
	{ id: "multilang", key: "mer.landing.estFeatMultiLang", weeks: 1, budget: 8 },
	{ id: "admin", key: "mer.landing.estFeatAdmin", weeks: 3, budget: 45 },
	{ id: "mobile", key: "mer.landing.estFeatMobileApp", weeks: 6, budget: 90 },
	{ id: "seo", key: "mer.landing.estFeatSeo", weeks: 1, budget: 10 },
];
const EST_DESIGNS: { id: string; key: LandingKey; factor: number }[] = [
	{ id: "template", key: "mer.landing.estDesignTemplate", factor: 0.85 },
	{ id: "custom", key: "mer.landing.estDesignCustom", factor: 1 },
	{ id: "premium", key: "mer.landing.estDesignPremium", factor: 1.25 },
];

function roundBudget(value: number): number {
	if (value < 20) return Math.max(3, roundTo(value));
	if (value < 100) return roundTo(value / 5) * 5;
	return roundTo(value / 10) * 10;
}

export function Estimator() {
	const { t, language } = useLanguage();
	const [type, setType] = useState("ecom");
	const [scale, setScale] = useState("medium");
	const [design, setDesign] = useState("custom");
	const [features, setFeatures] = useState<string[]>(["payment"]);
	const result = useMemo(() => {
		const base = EST_TYPES.find((item) => item.id === type) ?? EST_TYPES[0]!;
		const scaleFactor = EST_SCALES.find((item) => item.id === scale)?.factor ?? 1;
		const designFactor = EST_DESIGNS.find((item) => item.id === design)?.factor ?? 1;
		const extra = EST_FEATURES.filter((item) => features.includes(item.id));
		const extraWeeks = extra.reduce((sum, item) => sum + item.weeks, 0);
		const extraBudget = extra.reduce((sum, item) => sum + item.budget, 0);
		return {
			weeks: [
				Math.max(1, Math.round(base.weeks[0] * scaleFactor) + extraWeeks),
				Math.round(base.weeks[1] * scaleFactor) + extraWeeks,
			] as [number, number],
			budget: [
				roundTo((base.budget[0] * scaleFactor * designFactor + extraBudget) / 5) * 5,
				roundTo((base.budget[1] * scaleFactor * designFactor + extraBudget) / 5) * 5,
			] as [number, number],
		};
	}, [type, scale, design, features]);
	const summary = [
		t("mer.landing.estSummary"),
		`${t("mer.landing.estType")}: ${t(EST_TYPES.find((i) => i.id === type)!.key)}`,
		`${t("mer.landing.estScale")}: ${t(EST_SCALES.find((i) => i.id === scale)!.key)}`,
		`${t("mer.landing.estDesign")}: ${t(EST_DESIGNS.find((i) => i.id === design)!.key)}`,
		`${t("mer.landing.estFeatures")}: ${EST_FEATURES.filter((i) => features.includes(i.id)).map((i) => t(i.key)).join(", ") || "—"}`,
		`${t("mer.landing.estResultTime")}: ${result.weeks[0]}–${result.weeks[1]} ${t("mer.landing.estWeeks")}`,
		`${t("mer.landing.estResultBudget")}: ${formatBudgetMillion(result.budget[0], language, t("mer.landing.estMillion"), t("mer.landing.estBillion"))} – ${formatBudgetMillion(result.budget[1], language, t("mer.landing.estMillion"), t("mer.landing.estBillion"))} (${t("mer.landing.estNoteShort")})`,
	].join("\n");
	const chip = (active: boolean) =>
		`${premium.chip} ${active ? premium.chipActive : ""}`;
	return (
		<div className={premium.toolGrid}>
			<div className={premium.panel}>
				<span className={premium.fieldLabel}>{t("mer.landing.estType")}</span>
				<div className={premium.chipRow} role="group" aria-label={t("mer.landing.estType")}>
					{EST_TYPES.map((item) => (
						<button key={item.id} type="button" aria-pressed={type === item.id} className={chip(type === item.id)} onClick={() => setType(item.id)}>
							{t(item.key)}
						</button>
					))}
				</div>
				<span className={premium.fieldLabel}>{t("mer.landing.estScale")}</span>
				<div className={premium.chipRow} role="group" aria-label={t("mer.landing.estScale")}>
					{EST_SCALES.map((item) => (
						<button key={item.id} type="button" aria-pressed={scale === item.id} className={chip(scale === item.id)} onClick={() => setScale(item.id)}>
							{t(item.key)}
						</button>
					))}
				</div>
				<span className={premium.fieldLabel}>{t("mer.landing.estFeatures")}</span>
				<div className={premium.chipRow} role="group" aria-label={t("mer.landing.estFeatures")}>
					{EST_FEATURES.map((item) => {
						const active = features.includes(item.id);
						return (
							<button
								key={item.id}
								type="button"
								aria-pressed={active}
								className={chip(active)}
								onClick={() =>
									setFeatures((prev) =>
										active ? prev.filter((id) => id !== item.id) : [...prev, item.id],
									)
								}
							>
								{active ? "✓ " : ""}
								{t(item.key)}
							</button>
						);
					})}
				</div>
				<span className={premium.fieldLabel}>{t("mer.landing.estDesign")}</span>
				<div className={premium.chipRow} role="group" aria-label={t("mer.landing.estDesign")}>
					{EST_DESIGNS.map((item) => (
						<button key={item.id} type="button" aria-pressed={design === item.id} className={chip(design === item.id)} onClick={() => setDesign(item.id)}>
							{t(item.key)}
						</button>
					))}
				</div>
			</div>
			<div className={`${premium.panel} ${premium.panelDark}`} aria-live="polite">
				<p className={premium.resultLabel}>{t("mer.landing.estResultTime")}</p>
				<p className={premium.resultBig}>
					{result.weeks[0]}–{result.weeks[1]} {t("mer.landing.estWeeks")}
				</p>
				<p className={premium.resultLabel}>{t("mer.landing.estResultBudget")}</p>
				<p className={premium.resultBig}>
					{formatBudgetMillion(result.budget[0], language, t("mer.landing.estMillion"), t("mer.landing.estBillion"))} –{" "}
					{formatBudgetMillion(result.budget[1], language, t("mer.landing.estMillion"), t("mer.landing.estBillion"))}
				</p>
				<p className={premium.resultNote}>{t("mer.landing.estNote")}</p>
				<div className={premium.resultActions}>
					<a
						className={styles.btnGold}
						href={`${ZALO_URL}?text=${encodeURIComponent(summary)}`}
						target="_blank"
						rel="noopener noreferrer"
					>
						{t("mer.landing.estSend")}
					</a>
					<Link className={styles.btnBrown} href="/bang-gia">
						{t("mer.landing.seePricing")}
					</Link>
					<Link className={styles.btnBrown} href={`/dat-lich-tu-van?chu-de=${encodeURIComponent(summary)}`}>
						{t("mer.landing.estBook")}
					</Link>
					<Link className={styles.btnBrown} href="/cau-hinh-giai-phap">
						{t("mer.landing.estComposer")}
					</Link>
				</div>
			</div>
		</div>
	);
}

/* ------------------------------------------------------------------ */
/* Booking                                                             */
/* ------------------------------------------------------------------ */

const BOOK_TIMES = ["09:00", "10:30", "14:00", "15:30", "17:00", "19:30"];

export function Booking() {
	const { t, language } = useLanguage();
	const [touched, setTouched] = useState(false);
	const [date, setDate] = useState("");
	const [time, setTime] = useState(BOOK_TIMES[1]!);
	const [channel, setChannel] = useState<LandingKey>("mer.landing.bookZalo");
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [topic, setTopic] = useState("");
	const [honeypot, setHoneypot] = useState("");
	const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
	const [failure, setFailure] = useState<SubmissionFailure | null>(null);
	const savingRef = useRef(false);
	const [estimatePreset, setEstimatePreset] = useState("");
	// Prefill from the flexible price tool (/bang-gia, /uoc-tinh-chi-phi).
	useEffect(() => {
		const preset = new URLSearchParams(window.location.search).get("chu-de");
		if (preset) {
			setTopic(preset.slice(0, 2000));
			setEstimatePreset(preset.slice(0, 2000));
		}
	}, []);
	const today = localToday();
	const nameError = name.trim().length < 2;
	let phoneDigits = phone.replace(/[\s.()-]/g, "");
	if (phoneDigits.startsWith("+84")) phoneDigits = `0${phoneDigits.slice(3)}`;
	else if (phoneDigits.startsWith("84") && phoneDigits.length === 11)
		phoneDigits = `0${phoneDigits.slice(2)}`;
	const phoneError = !/^0[35789]\d{8}$/.test(phoneDigits);
	const dateError = !date || date < today;
	const timeError = Boolean(date) && !dateError && isPastSlot(date, time);
	const valid = !nameError && !phoneError && !dateError && !timeError;
	const summary = [
		t("mer.landing.bookSummary"),
		`${t("mer.landing.bookName")}: ${name || "—"}`,
		`${t("mer.landing.formPhone")}: ${phone || "—"}`,
		`${t("mer.landing.bookDate")}: ${date || "—"} ${time}`,
		`${t("mer.landing.bookChannel")}: ${t(channel)}`,
		`${t("mer.landing.bookTopic")}: ${topic || "—"}`,
	].join("\n");
	const channels: LandingKey[] = [
		"mer.landing.bookZalo",
		"mer.landing.bookMessenger",
		"mer.landing.bookSaigon",
	];
	const channelValue =
		channel === "mer.landing.bookMessenger"
			? "messenger"
			: channel === "mer.landing.bookSaigon"
				? "in-person"
				: "zalo";
	// Save-first: success shows only after the backend confirms
	// (201). Chat stays as backup; a failed save never fakes success.
	const save = async (via: string): Promise<boolean> => {
		if (savingRef.current) return false;
		savingRef.current = true;
		setStatus("saving");
		setFailure(null);
		try {
			const result = await submitMerSubmission({
				kind: "booking",
				name,
				phone,
				subject: t("mer.landing.bookSummary"),
				message: summary,
				preferredDate: date,
				preferredTime: time,
				channel: channelValue,
				sourcePath: "/dat-lich-tu-van",
				locale: language,
				honeypot,
				payload: {
					via,
					channelLabel: t(channel),
					topic: topic.trim(),
					preferredDate: date,
					preferredTime: time,
					...(estimatePreset
						? { source: "estimator", estimateSummary: estimatePreset }
						: {}),
				},
			});
			setStatus(result.ok ? "saved" : "failed");
			setFailure(result.ok ? null : result);
			return result.ok;
		} finally {
			savingRef.current = false;
		}
	};
	const submitBooking = () => {
		if (!valid) { setTouched(true); return; }
		if (savingRef.current) return;
		void save("form");
	};
	const sendViaChat = async () => {
		if (!valid) { setTouched(true); return; }
		if (savingRef.current) return;
		void navigator.clipboard?.writeText(summary).catch(() => undefined);
		// Open synchronously so popup blockers allow the tab, then
		// save best-effort and point it at the pre-filled chat.
		const chatWindow = window.open("", "_blank", "noopener,noreferrer");
		await save("chat");
		const url = `${channel === "mer.landing.bookMessenger" ? MESSENGER_URL : ZALO_URL}?text=${encodeURIComponent(summary)}`;
		if (chatWindow) chatWindow.location.href = url;
		else window.open(url, "_blank", "noopener,noreferrer");
	};
	return (
		<div className={premium.toolGrid}>
			<div className={premium.panel}>
				<label className={premium.fieldLabel} htmlFor="book-name">
					{t("mer.landing.bookName")}
				</label>
				<input id="book-name" className={premium.input} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} autoComplete="name" aria-invalid={touched && nameError} placeholder={t("mer.landing.bookNamePlaceholder")} />
				{touched && nameError ? <p className={premium.fieldError} role="alert">{t("mer.landing.errBookName")}</p> : null}
				<label className={premium.fieldLabel} htmlFor="book-phone">
					{t("mer.landing.bookPhone")}
				</label>
				<input id="book-phone" type="tel" inputMode="tel" className={premium.input} value={phone} onChange={(e) => { setPhone(e.target.value.replace(/[^\d+\s.()-]/g, "")); setStatus("idle"); }} onBlur={() => setTouched(true)} autoComplete="tel" aria-invalid={touched && phoneError} placeholder={t("mer.landing.formPhonePlaceholder")} />
				{touched && phoneError ? <p className={premium.fieldError} role="alert">{t("mer.landing.errPhone")}</p> : null}
				<input type="text" name="website" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} tabIndex={-1} autoComplete="off" aria-hidden="true" />
				<label className={premium.fieldLabel} htmlFor="book-date">
					{t("mer.landing.bookDate")}
				</label>
				<input id="book-date" type="date" min={today} className={premium.input} value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && dateError} />
				{touched && dateError ? <p className={premium.fieldError} role="alert">{t("mer.landing.errBookDate")}</p> : null}
				<span className={premium.fieldLabel}>{t("mer.landing.bookTime")}</span>
				<div className={premium.chipRow} role="group" aria-label={t("mer.landing.bookTime")}>
					{BOOK_TIMES.map((slot) => (
						<button key={slot} type="button" aria-pressed={time === slot} className={`${premium.chip} ${time === slot ? premium.chipActive : ""}`} onClick={() => setTime(slot)}>
							{slot}
						</button>
					))}
				</div>
				{touched && timeError ? <p className={premium.fieldError} role="alert">{t("mer.landing.errBookTimePast")}</p> : null}
				<span className={premium.fieldLabel}>{t("mer.landing.bookChannel")}</span>
				<div className={premium.chipRow} role="group" aria-label={t("mer.landing.bookChannel")}>
					{channels.map((item) => (
						<button key={item} type="button" aria-pressed={channel === item} className={`${premium.chip} ${channel === item ? premium.chipActive : ""}`} onClick={() => setChannel(item)}>
							{t(item)}
						</button>
					))}
				</div>
				<label className={premium.fieldLabel} htmlFor="book-topic">
					{t("mer.landing.bookTopic")}
				</label>
				<textarea id="book-topic" className={premium.input} value={topic} onChange={(e) => setTopic(e.target.value)} />
			</div>
			<div className={`${premium.panel} ${premium.panelDark}`} aria-live="polite">
				<Link href="/portfolio" className={styles.imgLink} aria-label={t("mer.landing.navPortfolio")}>
<Image
					className={premium.bentoImg}
					src={imageTeamLeader.src}
					data-fit={imageFit(imageTeamLeader.src)}
					alt={imageTeamLeader.altKey ? t(imageTeamLeader.altKey) : ""}
					width={800}
					height={600}
					sizes="(max-width: 980px) 92vw, 420px"
				/>
</Link>
				<p className={premium.resultNote} style={{ marginTop: 18 }}>
					{t("mer.landing.bookNote")}
				</p>
				<div className={premium.resultActions}>
					<button type="button" className={styles.btnGold} aria-disabled={!valid} disabled={status === "saving"} onClick={submitBooking}>
						{status === "saving" ? t("mer.landing.submitSaving") : t("mer.landing.bookSubmitSave")}
					</button>
					<button type="button" className={styles.btnBrown} aria-disabled={!valid} disabled={status === "saving"} onClick={() => void sendViaChat()}>
						{t("mer.landing.bookChatBackup")}
					</button>
				</div>
				{status === "saved" ? (
					<p className={styles.formSent} role="status" style={{ marginTop: 16 }}>{t("mer.landing.bookSaved")}</p>
				) : null}
				{status === "failed" ? (
					<p className={premium.fieldError} role="alert" style={{ marginTop: 16 }}>{failure ? submissionErrorMessage(failure, t, t("mer.landing.bookFailed")) : t("mer.landing.bookFailed")}</p>
				) : null}
			</div>
		</div>
	);
}

/* ------------------------------------------------------------------ */
/* Packages                                                            */
/* ------------------------------------------------------------------ */

export function Packages({
	packages: managed,
}: {
	/** Admin-managed pricing plans (mer-platform); built-in fallback. */
	packages?: {
		name: string;
		summary: string;
		features: string[];
		popular: boolean;
		ctaHref: string;
		priceLabel: string;
	}[];
} = {}) {
	const { t } = useLanguage();
	if (managed && managed.length > 0) {
		return (
			<div className={premium.pkgGrid}>
				{managed.map((pkg) => (
					<Reveal
						key={pkg.name}
						className={`${premium.pkgCard} ${pkg.popular ? premium.pkgPopular : ""}`}
					>
						{pkg.popular ? (
							<span className={premium.pkgBadge}>{t("mer.landing.pkgPopular")}</span>
						) : null}
						<h3>{pkg.name}</h3>
						<p>{pkg.summary}</p>
						{pkg.priceLabel ? <p>{pkg.priceLabel}</p> : null}
						<ul>
							{pkg.features.map((item) => (
								<li key={item}>{item}</li>
							))}
						</ul>
						<Link className={styles.btnGold} href={pkg.ctaHref}>
							{t("mer.landing.pkgCta")}
						</Link>
					</Reveal>
				))}
			</div>
		);
	}
	const packages: { name: LandingKey; forKey: LandingKey; items: LandingKey; popular?: boolean }[] = [
		{ name: "mer.landing.pkg1Name", forKey: "mer.landing.pkg1For", items: "mer.landing.pkg1Items" },
		{ name: "mer.landing.pkg2Name", forKey: "mer.landing.pkg2For", items: "mer.landing.pkg2Items", popular: true },
		{ name: "mer.landing.pkg3Name", forKey: "mer.landing.pkg3For", items: "mer.landing.pkg3Items" },
	];
	return (
		<div className={premium.pkgGrid}>
			{packages.map((pkg) => (
				<Reveal
					key={pkg.name}
					className={`${premium.pkgCard} ${pkg.popular ? premium.pkgPopular : ""}`}
				>
					{pkg.popular ? (
						<span className={premium.pkgBadge}>{t("mer.landing.pkgPopular")}</span>
					) : null}
					<h3>{t(pkg.name)}</h3>
					<p>{t(pkg.forKey)}</p>
					<ul>
						{t(pkg.items)
							.split("|")
							.map((item) => (
								<li key={item}>{item}</li>
							))}
					</ul>
					<Link
						className={styles.btnGold}
						href={`/lien-he?goi=${encodeURIComponent(t(pkg.name))}`}
					>
						{t("mer.landing.pkgCta")}
					</Link>
				</Reveal>
			))}
		</div>
	);
}

/* ------------------------------------------------------------------ */
/* Quick-answer chat assistant grounded in site FAQ content            */
/* ------------------------------------------------------------------ */

const CHAT_KB: { keywords: string[]; answer: LandingKey }[] = [
	{ keywords: ["bao lau", "thoi gian", "how long", "timeline"], answer: "mer.landing.faqHireA2" },
	{ keywords: ["bao hanh", "bao tri", "maintenance", "warranty", "support"], answer: "mer.landing.faqHireA3" },
	{ keywords: ["sai gon", "gap", "o dau", "where", "meet", "saigon"], answer: "mer.landing.faqHireA4" },
	{ keywords: ["source", "ban giao", "handover", "code"], answer: "mer.landing.faqHireA5" },
	{ keywords: ["gia", "chi phi", "bao gia", "bang gia", "goi", "cost", "price", "pricing", "estimate"], answer: "mer.landing.chatPricingA" },
	{ keywords: ["crm", "erp", "noi lo", "kiem soat", "hieu suat", "nhan vien", "kho", "that thoat", "quan tri", "kpi", "pain", "staff performance"], answer: "mer.landing.chatPainA" },
	{ keywords: ["wordpress"], answer: "mer.landing.heroPoint2" },
	{ keywords: ["du an", "portfolio", "project", "da lam"], answer: "mer.landing.projectsStats" },
];

export function ChatAssistant() {
	const { t } = useLanguage();
	const [open, setOpen] = useState(false);
	const [input, setInput] = useState("");
	const [messages, setMessages] = useState<{ from: "bot" | "user"; text: string }[]>([]);
	const bodyRef = useRef<HTMLDivElement | null>(null);
	useEffect(() => {
		bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
	}, [messages, open]);
	const ask = (raw: string) => {
		const question = raw.trim();
		if (!question) return;
		const needle = normalizeSearchText(question);
		const hit = CHAT_KB.find((entry) =>
			entry.keywords.some((keyword) => needle.includes(keyword)),
		);
		const answer = hit
			? t(hit.answer, { v0: "24" })
			: t("mer.landing.chatFallback");
		setMessages((prev) => [
			...prev,
			{ from: "user", text: question },
			{ from: "bot", text: answer },
		]);
		setInput("");
	};
	const suggestions: LandingKey[] = [
		"mer.landing.chatSug1",
		"mer.landing.chatSug2",
		"mer.landing.chatSug3",
		"mer.landing.chatSug4",
	];
	return (
		<>
			<button
				type="button"
				className={premium.chatFab}
				aria-label={t(open ? "mer.landing.chatClose" : "mer.landing.chatOpen")}
				aria-expanded={open}
				onClick={() => setOpen((value) => !value)}
			>
				{open ? "✕" : "💬"}
			</button>
			{open ? (
				<div className={premium.chatPanel} role="dialog" aria-label={t("mer.landing.chatTitle")}>
					<div className={premium.chatHead}>
						<span>{t("mer.landing.chatTitle")}</span>
						<button type="button" aria-label={t("mer.landing.chatClose")} onClick={() => setOpen(false)}>
							✕
						</button>
					</div>
					<div className={premium.chatBody} ref={bodyRef} aria-live="polite">
						<p className={`${premium.chatMsg} ${premium.chatBot}`}>{t("mer.landing.chatHello")}</p>
						{messages.map((message, index) => (
							<p
								key={index}
								className={`${premium.chatMsg} ${message.from === "bot" ? premium.chatBot : premium.chatUser}`}
							>
								{message.text}
							</p>
						))}
					</div>
					<div className={premium.chatSugs}>
						{suggestions.map((key) => (
							<button key={key} type="button" onClick={() => ask(t(key))}>
								{t(key)}
							</button>
						))}
					</div>
					<form
						className={premium.chatForm}
						onSubmit={(event) => {
							event.preventDefault();
							ask(input);
						}}
					>
						<input
							value={input}
							onChange={(event) => setInput(event.target.value)}
							placeholder={t("mer.landing.chatPlaceholder")}
							aria-label={t("mer.landing.chatPlaceholder")}
						/>
						<button type="submit">{t("mer.landing.chatSend")}</button>
					</form>
					<a className={premium.chatZalo} href={ZALO_URL} target="_blank" rel="noopener noreferrer">
						{t("mer.landing.chatZalo")} · 093.878.8091
					</a>
				</div>
			) : null}
		</>
	);
}

/* Re-exported visuals for pages that compose premium sections. */
export const premiumVisuals = {
	backend: imageBackendServer,
	qa: imageQaTesting,
	maintenance: imageMaintenance,
};
