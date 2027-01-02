"use client";

/**
 * Online price tool shared by /bang-gia and /uoc-tinh-chi-phi,
 * following the supplied "price" design board: centered hero,
 * website-type card grid with reference prices, add-on feature
 * cards, a live estimate total, four service packages, work
 * process 01-06, technology ecosystem, FAQ and a contact form /
 * Zalo CTA prefilled with the estimate. Dark charcoal/espresso
 * cards, gold labels, bright-gold CTA, no decorative borders.
 * All figures are rough reference estimates (see price-tool-data);
 * the binding quote follows a scope survey and agreed Figma.
 */
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import styles from "./price-tool.module.css";
import { useLanguage, type Localized } from "./language";
import { MESSENGER_URL, ZALO_URL } from "./ui";
import { Reveal } from "./premium";
import ContactForm from "./ContactForm";
import { PRICING_COPY, PRICING_PACKAGES, type PricingPackage } from "./pricing";
import {
	buildFlexPlans,
	DEFAULT_FLEX_PRICING_CONFIG,
	type FlexPricingConfig,
	FEATURE_GROUPS,
	FLEX_COPY,
	PRICE_COPY,
	PRICE_DESIGNS,
	PRICE_SCALES,
	TECH_STACK,
	WORK_PROCESS,
	type FeatureGroup,
} from "./price-tool-data";
import { roundTo } from "@mer/i18n";

const ICON_PATHS: Record<string, React.ReactNode> = {
	building: <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h3a1 1 0 0 1 1 1v11M2 21h20M8 7h2m-2 4h2m-2 4h2m4-8h0m0 4h0m0 4h0" />,
	cart: <path d="M3 3h2l2.4 12.4A2 2 0 0 0 9.4 17h8.2a2 2 0 0 0 2-1.6L21 7H6m3 14a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />,
	home: <path d="m3 11 9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6" />,
	news: <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 3h3v9a2 2 0 0 1-2 2M7 9h6M7 13h6M7 17h4" />,
	tag: <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Zm4-5h.01" />,
	cup: <path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Zm11 1h2a3 3 0 0 1 0 6h-2M8 3v3m4-3v3" />,
	pin: <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
	book: <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Zm0 0A2.5 2.5 0 0 0 6.5 22H20v-5" />,
	heart: <path d="M12 20.5S3.5 15.4 3.5 9.6A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.6c0 5.8-8.5 10.9-8.5 10.9Z" />,
	grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
	phone: <path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 17h.01" />,
	layers: <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />,
};

function CardIcon({ icon }: { icon: string }) {
	return (
		<span className={styles.cardIcon} aria-hidden="true">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
				{ICON_PATHS[icon] ?? ICON_PATHS.grid}
			</svg>
		</span>
	);
}

function roundBudget(value: number): number {
	if (value < 20) return Math.max(3, roundTo(value));
	if (value < 100) return roundTo(value / 5) * 5;
	return roundTo(value / 10) * 10;
}

export interface PriceExperienceProps {
	/** Breadcrumb leaf + hero kicker context. */
	crumb: Localized;
	faq: { question: Localized; answer: Localized }[];
	/** Extra sections rendered after the tool (e.g. estimator guide). */
	afterTool?: React.ReactNode;
	/** Extra sections rendered after packages (e.g. comparison/factors). */
	afterPackages?: React.ReactNode;
	showPolicyLinks?: boolean;
	/** pricing = segment ladder/packages; estimator = self-serve tool. */
	variant?: "pricing" | "estimator";
	/** Flex pricing config from mer-platform settings (DB); defaults when absent. */
	flexConfig?: FlexPricingConfig;
}

export function PriceExperience({
	crumb,
	faq,
	afterTool,
	afterPackages,
	showPolicyLinks,
	variant = "pricing",
	flexConfig,
}: PriceExperienceProps) {
	const { language, pick } = useLanguage();
	const copy = PRICE_COPY;
	const [typeId, setTypeId] = useState("ecom");
	const [scaleId, setScaleId] = useState<string>("medium");
	const [designId, setDesignId] = useState<string>("custom");
	const [featureIds, setFeatureIds] = useState<string[]>(["payment"]);
	const [group, setGroup] = useState<FeatureGroup | "all">("all");
	const [openFaq, setOpenFaq] = useState(0);
	const [formSummary, setFormSummary] = useState<string | null>(null);
	const config = flexConfig ?? DEFAULT_FLEX_PRICING_CONFIG;
	const [budgetMillion, setBudgetMillion] = useState(config.budgetDefaultMillion);
	const [planId, setPlanId] = useState<"lean" | "balanced" | "expanded">("balanced");
	const contactRef = useRef<HTMLElement | null>(null);

	const type = config.types.find((item) => item.id === typeId) ?? config.types[0]!;
	const scale = PRICE_SCALES.find((item) => item.id === scaleId) ?? PRICE_SCALES[0];
	const design = PRICE_DESIGNS.find((item) => item.id === designId) ?? PRICE_DESIGNS[1];
	const features = config.features.filter((item) => featureIds.includes(item.id));
	const visibleFeatures =
		group === "all" ? config.features : config.features.filter((item) => item.group === group);

	const result = useMemo(() => {
		const extraBudget = features.reduce((sum, item) => sum + item.budget, 0);
		const extraWeeks = features.reduce((sum, item) => sum + item.weeks, 0);
		return {
			budget: [
				roundBudget(type.budget[0] * scale.factor * design.factor + extraBudget),
				roundBudget(type.budget[1] * scale.factor * design.factor + extraBudget),
			] as [number, number],
			weeks: [
				Math.max(1, Math.round(type.weeks[0] * scale.factor) + extraWeeks),
				Math.round(type.weeks[1] * scale.factor) + extraWeeks,
			] as [number, number],
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [typeId, scaleId, designId, featureIds]);

	const plans = useMemo(
		() =>
			buildFlexPlans({
				config,
				typeId,
				budgetMillion,
				wantedFeatureIds: featureIds,
				scaleFactor: scale.factor,
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[typeId, budgetMillion, featureIds, scaleId],
	);
	const chosenPlan = plans.find((plan) => plan.id === planId) ?? plans[1]!;
	const planName = (id: string) =>
		pick(id === "lean" ? FLEX_COPY.planLean : id === "expanded" ? FLEX_COPY.planExpanded : FLEX_COPY.planBalanced);
	const featureName = (id: string) => {
		const found = config.features.find((item) => item.id === id);
		return found ? pick(found.name) : id;
	};
	// Log-scale slider: fine control at a few million, still reaches billions.
	const sliderPos = Math.round(
		((Math.log(budgetMillion) - Math.log(config.budgetMinMillion)) /
			(Math.log(config.budgetMaxMillion) - Math.log(config.budgetMinMillion))) *
			1000,
	);
	const onSlider = (pos: number) => {
		const raw = Math.exp(
			Math.log(config.budgetMinMillion) +
				(pos / 1000) * (Math.log(config.budgetMaxMillion) - Math.log(config.budgetMinMillion)),
		);
		setBudgetMillion(raw < 20 ? Math.max(3, roundTo(raw)) : raw < 100 ? roundTo(raw / 5) * 5 : roundTo(raw / 10) * 10);
	};

	const fmtMillion = (value: number) =>
		value >= 1000
			? language === "vi"
				? `${(value / 1000).toString().replace(".", ",")} tỷ VNĐ`
				: `VND ${value / 1000} billion`
			: language === "vi"
				? `${value} triệu VNĐ`
				: `VND ${value} million`;
	const rangeText = (range: [number, number]) =>
		`${fmtMillion(range[0])} – ${fmtMillion(range[1])}`;
	const weeksText = (range: [number, number]) =>
		`${range[0]}–${range[1]} ${pick(copy.weeksUnit)}`;

	const summary = [
		pick(copy.summaryHead),
		`${pick(copy.selectedType)}: ${pick(type.name)}`,
		`${pick(copy.scaleLabel)}: ${pick(scale.label)}`,
		`${pick(copy.designLabel)}: ${pick(design.label)}`,
		`${pick(copy.selectedFeatures)}: ${features.map((item) => pick(item.name)).join(", ") || pick(copy.noneSelected)}`,
		`${pick(FLEX_COPY.budgetLabel)}: ${fmtMillion(budgetMillion)}`,
		`${pick(FLEX_COPY.planLabel)}: ${planName(chosenPlan.id)} (${rangeText(chosenPlan.budget)}, ${weeksText(chosenPlan.weeks)})`,
		`${pick(copy.totalBudget)}: ${rangeText(result.budget)}`,
		`${pick(copy.totalTime)}: ${weeksText(result.weeks)}`,
	].join("\n");

	const toggleFeature = (id: string) =>
		setFeatureIds((prev) =>
			prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
		);

	const sendToForm = () => {
		setFormSummary(summary);
		contactRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
	};

	const pkgBudget = (pkg: PricingPackage) => rangeText(pkg.budgetMillionVnd);
	const pkgZalo = (pkg: PricingPackage) =>
		`${ZALO_URL}?text=${encodeURIComponent(
			pick(PRICING_COPY.zaloMessage)
				.replace("{name}", pick(pkg.name))
				.replace("{budget}", pkgBudget(pkg))
				.replace("{weeks}", weeksText(pkg.weeks)),
		)}`;

	return (
		<div className={styles.wrap}>
			{/* Hero: online price calculator, fast & detailed quote. */}
			<section className={styles.hero}>
				<div className={`${styles.container} ${styles.heroInner}`}>
					<ol className={styles.breadcrumb} aria-label={pick({ vi: "Đường dẫn trang", en: "Breadcrumb" })}>
						<li>
							<Link href="/">{pick(copy.homeCrumb)}</Link>
						</li>
						<li aria-hidden="true">/</li>
						<li aria-current="page">{pick(crumb)}</li>
					</ol>
					<p className={styles.kicker}>{pick(copy.heroKicker)}</p>
					<h1 className={styles.heroTitle}>
						{pick(copy.heroTitleA)}
						<span>{pick(copy.heroTitleB)}</span>
					</h1>
					<p className={styles.heroLead}>{pick(copy.heroLead)}</p>
					<p className={styles.heroLead}>
						{variant === "estimator"
							? pick({ vi: "Trang này là công cụ tự ước tính theo hạng mục bạn chọn. Muốn xem mặt bằng giá theo phân khúc khách hàng và các gói tham khảo, mời xem ", en: "This page is the self-serve estimator for the items you pick. For market ranges by customer segment and reference packages, see " })
							: pick({ vi: "Trang này trình bày mặt bằng giá theo phân khúc khách hàng và gói tham khảo, không ép gói cố định. Muốn tự cộng/trừ hạng mục để ra con số của riêng bạn, mời dùng ", en: "This page shows market ranges by customer segment and reference packages, with no forced bundle. To add or remove items and get your own number, use " })}
						<Link href={variant === "estimator" ? "/bang-gia" : "/uoc-tinh-chi-phi"}>
							{variant === "estimator" ? pick({ vi: "Bảng giá theo phân khúc", en: "Pricing by segment" }) : pick({ vi: "Công cụ ước tính chi phí", en: "the cost estimator" })} →
						</Link>
					</p>
					<div className={styles.heroActions}>
						<a className={styles.btnGhost} href="#goi-dich-vu">
							{pick(copy.heroCtaPackages)}
						</a>
						<a className={styles.btnGold} href="#tinh-gia">
							{pick(copy.heroCtaTool)} →
						</a>
					</div>
				</div>
			</section>

			{/* Step 1: website type cards with reference prices. */}
			<section className={styles.section} id="tinh-gia">
				<div className={styles.container}>
					<Reveal>
						<div className={styles.head}>
							<h2 className={styles.h2}>{pick(copy.typesTitle)}</h2>
							<p className={styles.lead}>{pick(copy.typesLead)}</p>
						</div>
					</Reveal>
					<div className={styles.typeGrid} role="group" aria-label={pick(copy.typesTitle)}>
						{config.types.map((item) => {
							const active = item.id === typeId;
							return (
								<button
									key={item.id}
									type="button"
									aria-pressed={active}
									className={`${styles.card} ${active ? styles.cardActive : ""}`}
									onClick={() => setTypeId(item.id)}
								>
									<span className={styles.cardCheck} aria-hidden="true">✓</span>
									<CardIcon icon={item.icon} />
									<span className={styles.cardName}>{pick(item.name)}</span>
									<span className={styles.cardDesc}>{pick(item.desc)}</span>
									<span className={styles.cardPrice}>
										<small>{pick(copy.fromLabel)} </small>
										{fmtMillion(item.budget[0])}
									</span>
									<span className={styles.cardMeta}>
										{rangeText(item.budget)} · {weeksText(item.weeks)}
									</span>
								</button>
							);
						})}
					</div>
					{type.slug ? (
						<p style={{ marginTop: 18, textAlign: "center" }}>
							<Link className={styles.detailLink} href={`/giai-phap/${type.slug}`}>
								{pick(copy.detailLink)}: {pick(type.name)} →
							</Link>
						</p>
					) : null}
				</div>
			</section>

			{/* Step 2: the customer sets the budget; market ladder for context. */}
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal>
						<div className={`${styles.head} ${styles.headLeft}`}>
							<h2 className={styles.h2}>{pick(FLEX_COPY.budgetTitle)}</h2>
							<p className={styles.lead}>{pick(FLEX_COPY.budgetLead)}</p>
						</div>
					</Reveal>
					<div className={styles.budgetPanel}>
						<div className={styles.budgetHead}>
							<span className={styles.pickerLabel}>{pick(FLEX_COPY.budgetYours)}</span>
							<strong className={styles.budgetValue} data-testid="budget-value">
								{fmtMillion(budgetMillion)}
							</strong>
						</div>
						<input
							type="range"
							min={0}
							max={1000}
							step={1}
							value={sliderPos}
							onChange={(event) => onSlider(Number(event.target.value))}
							className={styles.budgetSlider}
							aria-label={pick(FLEX_COPY.budgetTitle)}
							data-testid="budget-slider"
						/>
						<div className={styles.budgetScale} aria-hidden="true">
							<span>{fmtMillion(config.budgetMinMillion)}</span>
							<span>{fmtMillion(config.budgetMaxMillion)}</span>
						</div>
						<div className={styles.filterRow} role="group" aria-label={pick(FLEX_COPY.budgetYours)}>
							{config.budgetPresetsMillion.map((preset) => (
								<button
									key={preset}
									type="button"
									aria-pressed={budgetMillion === preset}
									className={`${styles.chip} ${budgetMillion === preset ? styles.chipActive : ""}`}
									onClick={() => setBudgetMillion(preset)}
								>
									{fmtMillion(preset)}
								</button>
							))}
						</div>
					</div>
					<div className={styles.marketGrid}>
						<div className={styles.marketCard}>
							<p className={styles.marketName}>{pick(FLEX_COPY.marketTemplate)}</p>
							<p className={styles.marketRange}>{pick(FLEX_COPY.marketTemplateRange)}</p>
						</div>
						<div className={`${styles.marketCard} ${styles.marketCardMer}`}>
							<p className={styles.marketName}>{pick(FLEX_COPY.marketCustom)}</p>
							<p className={styles.marketRange}>{pick(FLEX_COPY.marketCustomRange)}</p>
						</div>
						<div className={styles.marketCard}>
							<p className={styles.marketName}>{pick(FLEX_COPY.marketSystem)}</p>
							<p className={styles.marketRange}>{pick(FLEX_COPY.marketSystemRange)}</p>
						</div>
					</div>
					<p className={styles.marketNote}>
						<strong>{pick(FLEX_COPY.marketTitle)}.</strong> {pick(FLEX_COPY.marketLead)}
					</p>
				</div>
			</section>

			{/* Step 3: add-on features + scale/design, live total. */}
			<section className={`${styles.section} ${styles.sectionAlt}`}>
				<div className={styles.container}>
					<Reveal>
						<div className={`${styles.head} ${styles.headLeft}`}>
							<h2 className={styles.h2}>{pick(copy.featuresTitle)}</h2>
							<p className={styles.lead}>{pick(copy.featuresLead)}</p>
						</div>
					</Reveal>
					<div className={styles.filterRow} role="group" aria-label={pick(copy.featuresTitle)}>
						{FEATURE_GROUPS.map((item) => (
							<button
								key={item.id}
								type="button"
								aria-pressed={group === item.id}
								className={`${styles.chip} ${group === item.id ? styles.chipActive : ""}`}
								onClick={() => setGroup(item.id)}
							>
								{pick(item.label)}
							</button>
						))}
					</div>
					<div className={styles.featureGrid}>
						{visibleFeatures.map((item) => {
							const active = featureIds.includes(item.id);
							return (
								<button
									key={item.id}
									type="button"
									aria-pressed={active}
									className={`${styles.card} ${styles.featureCard} ${active ? styles.cardActive : ""}`}
									onClick={() => toggleFeature(item.id)}
								>
									<span className={styles.cardCheck} aria-hidden="true">✓</span>
									<span className={styles.cardName}>{pick(item.name)}</span>
									<span className={styles.cardDesc}>{pick(item.desc)}</span>
									<span className={styles.cardPrice}>
										+{fmtMillion(item.budget)}
										<small> · +{item.weeks} {pick(copy.weeksUnit)}</small>
									</span>
								</button>
							);
						})}
					</div>

					<div className={styles.pickerGrid}>
						<div>
							<span className={styles.pickerLabel}>{pick(copy.scaleLabel)}</span>
							<div className={styles.pickerRow} role="group" aria-label={pick(copy.scaleLabel)}>
								{PRICE_SCALES.map((item) => (
									<button
										key={item.id}
										type="button"
										aria-pressed={scaleId === item.id}
										className={`${styles.chip} ${scaleId === item.id ? styles.chipActive : ""}`}
										onClick={() => setScaleId(item.id)}
									>
										{pick(item.label)}
									</button>
								))}
							</div>
						</div>
						<div>
							<span className={styles.pickerLabel}>{pick(copy.designLabel)}</span>
							<div className={styles.pickerRow} role="group" aria-label={pick(copy.designLabel)}>
								{PRICE_DESIGNS.map((item) => (
									<button
										key={item.id}
										type="button"
										aria-pressed={designId === item.id}
										className={`${styles.chip} ${designId === item.id ? styles.chipActive : ""}`}
										onClick={() => setDesignId(item.id)}
									>
										{pick(item.label)}
									</button>
								))}
							</div>
						</div>
					</div>

					<div className={styles.totalPanel} aria-live="polite">
						<p className={styles.kicker}>{pick(copy.totalKicker)}</p>
						<div className={styles.totalGrid}>
							<div>
								<p className={styles.totalLabel}>{pick(copy.totalBudget)}</p>
								<p className={styles.totalBig} data-testid="estimate-budget">
									{rangeText(result.budget)}
								</p>
								<p className={styles.totalTime}>
									{pick(copy.totalTime)}: {weeksText(result.weeks)}
								</p>
								<p className={styles.totalNote}>{pick(copy.totalNote)}</p>
							</div>
							<div className={styles.summaryBox}>
								<p>
									<strong>{pick(copy.selectedType)}:</strong> {pick(type.name)}
								</p>
								<p>
									<strong>{pick(copy.scaleLabel)}:</strong> {pick(scale.label)}
								</p>
								<p>
									<strong>{pick(copy.designLabel)}:</strong> {pick(design.label)}
								</p>
								<p style={{ marginBottom: 0 }}>
									<strong>{pick(copy.selectedFeatures)}:</strong>{" "}
									{features.map((item) => pick(item.name)).join(", ") ||
										pick(copy.noneSelected)}
								</p>
							</div>
						</div>
						<div className={styles.totalActions}>
							<a
								className={styles.btnGold}
								href={`${ZALO_URL}?text=${encodeURIComponent(summary)}`}
								target="_blank"
								rel="noopener noreferrer"
							>
								{pick(copy.sendZalo)}
							</a>
							<button type="button" className={styles.btnGhost} onClick={sendToForm}>
								{pick(copy.sendForm)}
							</button>
							<a
								className={styles.btnGhost}
								href={MESSENGER_URL}
								target="_blank"
								rel="noopener noreferrer"
							>
								{pick(copy.messenger)}
							</a>
						</div>
					</div>
					{/* Suggested plans inside the customer's own budget. */}
					<div className={styles.plansBlock}>
						<div className={`${styles.head} ${styles.headLeft}`}>
							<h2 className={styles.h2}>{pick(FLEX_COPY.plansTitle)}</h2>
							<p className={styles.lead}>{pick(FLEX_COPY.plansLead)}</p>
						</div>
						<div className={styles.planGrid}>
							{plans.map((plan) => {
								const active = plan.id === planId;
								const starter = plan.starterTypeId
									? config.types.find((item) => item.id === plan.starterTypeId)
									: undefined;
								return (
									<article
										key={plan.id}
										className={`${styles.planCard} ${active ? styles.planCardActive : ""}`}
										data-testid={`plan-${plan.id}`}
									>
										<p className={styles.planName}>{planName(plan.id)}</p>
										<p className={styles.planWhy}>
											{pick(plan.id === "lean" ? FLEX_COPY.planLeanWhy : plan.id === "expanded" ? FLEX_COPY.planExpandedWhy : FLEX_COPY.planBalancedWhy)}
										</p>
										<p className={styles.planBudget}>{rangeText(plan.budget)}</p>
										<p className={styles.planMeta}>
											{weeksText(plan.weeks)} ·{" "}
											<span className={plan.overBudget ? styles.planOver : styles.planWithin}>
												{pick(plan.overBudget ? FLEX_COPY.planOver : FLEX_COPY.planWithin)}
											</span>
										</p>
										<p className={styles.planCore}>
											<strong>{pick(FLEX_COPY.planCore)}:</strong> {pick(type.core)}
										</p>
										<p className={styles.planListLabel}>{pick(FLEX_COPY.planIncluded)}</p>
										<ul className={styles.planList}>
											{plan.included.length > 0 ? (
												plan.included.map((id) => <li key={id}>{featureName(id)}</li>)
											) : (
												<li>{pick(FLEX_COPY.planNone)}</li>
											)}
										</ul>
										{plan.deferred.length > 0 ? (
											<>
												<p className={styles.planListLabel}>{pick(FLEX_COPY.planDeferred)}</p>
												<ul className={`${styles.planList} ${styles.planListDeferred}`}>
													{plan.deferred.map((id) => (
														<li key={id}>{featureName(id)}</li>
													))}
												</ul>
											</>
										) : null}
										{starter ? (
											<p className={styles.planStarter}>
												{pick(FLEX_COPY.planStarter)}{" "}
												<button type="button" className={styles.detailLink} onClick={() => setTypeId(starter.id)}>
													{pick(starter.name)} ({rangeText(starter.budget)}) →
												</button>
											</p>
										) : null}
										<button
											type="button"
											aria-pressed={active}
											className={active ? styles.btnGold : styles.btnGhost}
											onClick={() => setPlanId(plan.id)}
										>
											{pick(active ? FLEX_COPY.planPicked : FLEX_COPY.planPick)}
										</button>
									</article>
								);
							})}
						</div>
					</div>

					{/* Where the money goes, in plain language. */}
					<div className={styles.plansBlock}>
						<div className={`${styles.head} ${styles.headLeft}`}>
							<h2 className={styles.h2}>{pick(FLEX_COPY.whereTitle)}</h2>
							<p className={styles.lead}>{pick(FLEX_COPY.whereLead)}</p>
						</div>
						<div className={styles.whereGrid}>
							<div className={styles.whereCard}>
								<p className={styles.whereName}>{pick(type.name)}</p>
								<p className={styles.whereBenefit}>{pick(type.core)}</p>
								<p className={styles.wherePrice}>{rangeText(type.budget)}</p>
							</div>
							{features.map((item) => (
								<div key={item.id} className={styles.whereCard}>
									<p className={styles.whereName}>{pick(item.name)}</p>
									<p className={styles.whereBenefit}>{pick(item.benefit)}</p>
									<p className={styles.wherePrice}>+{fmtMillion(item.budget)}</p>
								</div>
							))}
						</div>
					</div>

					{/* Running costs + milestone payment, stated upfront. */}
					<div className={styles.plansBlock}>
						<div className={`${styles.head} ${styles.headLeft}`}>
							<h2 className={styles.h2}>{pick(FLEX_COPY.runningTitle)}</h2>
							<p className={styles.lead}>{pick(FLEX_COPY.runningLead)}</p>
						</div>
						<div className={styles.whereGrid}>
							{config.runningCosts.map((item) => (
								<div key={item.id} className={styles.whereCard}>
									<p className={styles.whereName}>{pick(item.name)}</p>
									<p className={styles.whereBenefit}>{pick(item.note)}</p>
									<p className={styles.wherePrice}>
										{item.range[0].toString().replace(".", ",")}–{item.range[1].toString().replace(".", ",")} {pick(item.unit)}
									</p>
								</div>
							))}
						</div>
						<h3 className={styles.paymentTitle}>{pick(FLEX_COPY.paymentTitle)}</h3>
						<div className={styles.whereGrid}>
							{config.paymentStages.map((stage, index) => (
								<div key={stage.title.vi} className={styles.whereCard}>
									<p className={styles.whereName}>
										{index + 1}. {pick(stage.title)}
									</p>
									<p className={styles.whereBenefit}>{pick(stage.body)}</p>
								</div>
							))}
						</div>
					</div>
				</div>
			</section>

			{afterTool}

			{/* Four service packages. */}
			<section className={styles.section} id="goi-dich-vu">
				<div className={styles.container}>
					<Reveal>
						<div className={styles.head}>
							<p className={styles.kicker}>{pick(copy.packagesKicker)}</p>
							<h2 className={styles.h2}>{pick(copy.packagesTitle)}</h2>
							<p className={styles.lead}>{pick(copy.packagesLead)}</p>
						</div>
					</Reveal>
					<div className={styles.pkgGrid}>
						{PRICING_PACKAGES.map((pkg) => (
							<Reveal
								key={pkg.id}
								className={`${styles.pkgCard} ${pkg.popular ? styles.pkgPopular : ""}`}
							>
								{pkg.popular ? (
									<span className={styles.pkgBadge}>{pick(PRICING_COPY.popularBadge)}</span>
								) : null}
								<h3 className={styles.pkgName}>{pick(pkg.name)}</h3>
								<p className={styles.pkgTagline}>{pick(pkg.tagline)}</p>
								<p className={styles.pkgBudget}>{pkgBudget(pkg)}</p>
								<p className={styles.pkgMeta}>
									{pick(PRICING_COPY.budgetLabel)} · {pick(PRICING_COPY.timeLabel)}:{" "}
									{weeksText(pkg.weeks)}
								</p>
								<ul className={styles.pkgList}>
									{pkg.includes.map((item) => (
										<li key={item.vi}>{pick(item)}</li>
									))}
								</ul>
								<div className={styles.pkgActions}>
									<a
										className={pkg.popular ? styles.btnGold : styles.btnGhost}
										href={pkgZalo(pkg)}
										target="_blank"
										rel="noopener noreferrer"
									>
										{pick(PRICING_COPY.ctaZalo)}
									</a>
									<Link
										className={styles.btnGhost}
										href={`/lien-he?goi=${encodeURIComponent(pick(pkg.name))}`}
									>
										{pick(PRICING_COPY.ctaForm)}
									</Link>
								</div>
							</Reveal>
						))}
					</div>
				</div>
			</section>

			{afterPackages}

			{/* Work process 01-06. */}
			<section className={`${styles.section} ${styles.sectionAlt}`}>
				<div className={styles.container}>
					<Reveal>
						<div className={styles.head}>
							<p className={styles.kicker}>{pick(copy.processKicker)}</p>
							<h2 className={styles.h2}>{pick(copy.processTitle)}</h2>
							<p className={styles.lead}>{pick(copy.processLead)}</p>
						</div>
					</Reveal>
					<div className={styles.processGrid}>
						{WORK_PROCESS.map((step, index) => (
							<Reveal key={step.title.vi} className={styles.stepCard}>
								<span className={styles.stepNumber} aria-hidden="true">
									{String(index + 1).padStart(2, "0")}
								</span>
								<h3>{pick(step.title)}</h3>
								<p>{pick(step.body)}</p>
							</Reveal>
						))}
					</div>
				</div>
			</section>

			{/* Technology ecosystem. */}
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal>
						<div className={styles.head}>
							<p className={styles.kicker}>{pick(copy.techKicker)}</p>
							<h2 className={styles.h2}>{pick(copy.techTitle)}</h2>
						</div>
					</Reveal>
					<div className={styles.techGrid}>
						{TECH_STACK.map((item) => (
							<div key={item.name} className={styles.techCard}>
								<p className={styles.techName}>{item.name}</p>
								<p className={styles.techRole}>{pick(item.role)}</p>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* FAQ accordion. */}
			<section className={`${styles.section} ${styles.sectionAlt}`}>
				<div className={styles.container}>
					<Reveal>
						<div className={styles.head}>
							<p className={styles.kicker}>{pick(copy.faqKicker)}</p>
							<h2 className={styles.h2}>{pick(copy.faqTitle)}</h2>
						</div>
					</Reveal>
					<div className={styles.faqList}>
						{faq.map((item, index) => {
							const open = openFaq === index;
							return (
								<div
									key={item.question.vi}
									className={`${styles.faqItem} ${open ? styles.faqOpen : ""}`}
								>
									<h3 style={{ margin: 0 }}>
										<button
											type="button"
											className={styles.faqButton}
											aria-expanded={open}
											aria-controls={`price-faq-panel-${index}`}
											id={`price-faq-button-${index}`}
											onClick={() => setOpenFaq(open ? -1 : index)}
										>
											<span>{pick(item.question)}</span>
											<span className={styles.faqIcon} aria-hidden="true">+</span>
										</button>
									</h3>
									{open ? (
										<div
											className={styles.faqPanel}
											id={`price-faq-panel-${index}`}
											role="region"
											aria-labelledby={`price-faq-button-${index}`}
										>
											<p>{pick(item.answer)}</p>
										</div>
									) : null}
								</div>
							);
						})}
					</div>
					{showPolicyLinks ? (
						<div className={styles.policyLinks}>
							<Link href="/chinh-sach/thanh-toan-hoan-tien">
								{pick(PRICING_COPY.paymentPolicyLink)}
							</Link>
							<Link href="/chinh-sach/bao-hanh-ho-tro">
								{pick(PRICING_COPY.warrantyPolicyLink)}
							</Link>
						</div>
					) : null}
				</div>
			</section>

			{/* Contact form / CTA with estimate prefilled. */}
			<section className={styles.section} ref={contactRef} id="lien-he-bao-gia">
				<div className={`${styles.container} ${styles.contactGrid}`}>
					<div>
						<p className={styles.kicker}>{pick(copy.contactKicker)}</p>
						<h2 className={styles.h2}>{pick(copy.contactTitle)}</h2>
						<p className={styles.lead}>{pick(copy.contactLead)}</p>
						<div className={styles.contactChannels}>
							<a
								className={styles.btnGold}
								href={`${ZALO_URL}?text=${encodeURIComponent(summary)}`}
								target="_blank"
								rel="noopener noreferrer"
							>
								{pick(PRICING_COPY.zaloCta)}
							</a>
							<a
								className={styles.btnGhost}
								href={MESSENGER_URL}
								target="_blank"
								rel="noopener noreferrer"
							>
								{pick(copy.messenger)}
							</a>
							<Link className={styles.btnGhost} href={`/dat-lich-tu-van?chu-de=${encodeURIComponent(summary)}`}>
								{pick(PRICING_COPY.bookingCta)}
							</Link>
						</div>
					</div>
					<div className={styles.formCard}>
						<ContactForm
							key={formSummary ?? "initial"}
							prefill={{
								kind: "estimate",
								subject: pick(copy.contactSubject),
								message: formSummary ?? summary,
								payload: {
									estimateSummary: summary,
									websiteTypeId: typeId,
									websiteTypeLabel: pick(type.name),
									scaleId,
									scaleLabel: pick(scale.label),
									designId,
									designLabel: pick(design.label),
									featureIds,
									featureLabels: features.map((item) => pick(item.name)),
									budgetMillion: roundTo(budgetMillion),
									planId: chosenPlan.id,
									planBudgetRangeMillion: chosenPlan.budget,
									planWeeksRange: chosenPlan.weeks,
									budgetRangeMillion: result.budget,
									weeksRange: result.weeks,
									variant: variant ?? "pricing",
								},
							}}
						/>
					</div>
				</div>
			</section>

			{/* Sticky live total. */}
			<div className={styles.container}>
				<div className={styles.stickyBar} aria-live="polite">
					<div className={styles.stickyText}>
						<span className={styles.stickyLabel}>
							{pick(copy.stickyLabel)} · {pick(type.name)}
						</span>
						<span className={styles.stickyValue} data-testid="sticky-estimate">
							{rangeText(result.budget)} · {weeksText(result.weeks)}
						</span>
					</div>
					<a
						className={styles.btnGold}
						href={`${ZALO_URL}?text=${encodeURIComponent(summary)}`}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pick(copy.stickyCta)}
					</a>
				</div>
			</div>
		</div>
	);
}
