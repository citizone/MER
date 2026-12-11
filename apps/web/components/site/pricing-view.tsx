"use client";

/**
 * Pricing page (/bang-gia): value-first package cards with reference
 * budget ranges, an interactive comparison table, the real cost of
 * choosing cheap in the wrong place, price factors, the quotation
 * process and a pricing FAQ. All copy lives in ./pricing (vi/en);
 * ranges mirror the estimator base ranges in premium.tsx.
 */
import React, { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import pricing from "./pricing.module.css";
import { useLanguage } from "./language";
import { MESSENGER_URL, SectionHead, ZALO_URL } from "./ui";
import { Reveal } from "./premium";
import {
	CHEAP_TRAP_COSTS,
	PRICE_FACTORS_DOWN,
	PRICE_FACTORS_UP,
	PRICING_COMPARISON,
	PRICING_COPY,
	PRICING_FAQ,
	PRICING_PACKAGES,
	QUOTE_PROCESS,
	VALUE_POINTS,
	type PricingPackage,
} from "./pricing";

const IMG_COST_SAVING = "/images/mer-hq-pricing.svg";
const IMG_CHEAP_TRAP = "/images/mer-pain-cheap-trap.svg";
const IMG_SAIGON_CONSULT = "/images/mer-pain-saigon-consult.svg";
const IMG_ERP_DASHBOARD = "/images/mer-img-erp-dashboard.svg";
const IMG_QA_TESTING = "/images/mer-img-qa-testing.svg";

export function PricingView() {
	const { language, pick } = useLanguage();
	const [selectedId, setSelectedId] =
		useState<PricingPackage["id"]>("business");
	const [openFaq, setOpenFaq] = useState(0);
	const compareRef = useRef<HTMLElement | null>(null);
	const copy = PRICING_COPY;

	const fmtMillion = (value: number) =>
		value >= 1000
			? language === "vi"
				? `${(value / 1000).toString().replace(".", ",")} tỷ VNĐ`
				: `VND ${value / 1000} billion`
			: language === "vi"
				? `${value} ${pick(copy.millionUnit)}`
				: `VND ${value} million`;
	const budgetText = (pkg: PricingPackage) =>
		`${fmtMillion(pkg.budgetMillionVnd[0])} – ${fmtMillion(pkg.budgetMillionVnd[1])}`;
	const weeksText = (pkg: PricingPackage) =>
		`${pkg.weeks[0]}–${pkg.weeks[1]} ${pick(copy.weeksUnit)}`;
	const zaloHref = (pkg: PricingPackage) =>
		`${ZALO_URL}?text=${encodeURIComponent(
			pick(copy.zaloMessage)
				.replace("{name}", pick(pkg.name))
				.replace("{budget}", budgetText(pkg))
				.replace("{weeks}", weeksText(pkg)),
		)}`;
	const comparePackage = (id: PricingPackage["id"]) => {
		setSelectedId(id);
		compareRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
	};

	return (
		<>
			{/* Hero: value first, not cheapest-price competition. */}
			<section className={pricing.hero}>
				<div className={`${styles.container} ${pricing.heroGrid}`}>
					<div>
						<ol className={pricing.breadcrumb} aria-label="Breadcrumb">
							<li>
								<Link href="/">{pick(copy.homeCrumb)}</Link>
							</li>
							<li aria-hidden="true">/</li>
							<li aria-current="page">{pick(copy.pricingCrumb)}</li>
						</ol>
						<p className={styles.kickerDark}>{pick(copy.heroKicker)}</p>
						<h1 className={pricing.heroTitle}>{pick(copy.heroTitle)}</h1>
						<p className={pricing.heroLead}>{pick(copy.heroLead)}</p>
						<p className={pricing.heroNote}>{pick(copy.heroNote)}</p>
						<div className={pricing.heroActions}>
							<a
								className={styles.btnGold}
								href={ZALO_URL}
								target="_blank"
								rel="noopener noreferrer"
							>
								{pick(copy.zaloCta)}
							</a>
							<Link className={styles.btnBrown} href="/uoc-tinh-chi-phi">
								{pick(copy.estimatorCta)}
							</Link>
							<Link className={styles.btnBrown} href="/dat-lich-tu-van">
								{pick(copy.bookingCta)}
							</Link>
						</div>
					</div>
					<figure className={pricing.heroVisual}>
<Link href="/uoc-tinh-chi-phi" className={styles.imgLink} aria-label={pick(copy.heroImageAlt)}>
						<Image
							src={IMG_COST_SAVING}
							alt={pick(copy.heroImageAlt)}
							width={800}
							height={600}
							sizes="(max-width: 920px) 92vw, 520px"
							priority
						/>
					</Link>
</figure>
				</div>
			</section>

			{/* Four packages with reference ranges. */}
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal>
						<SectionHead
							kicker={pick(copy.packagesKicker)}
							title={pick(copy.packagesTitle)}
							lead={pick(copy.packagesLead)}
						/>
					</Reveal>
					<div className={pricing.pkgGrid}>
						{PRICING_PACKAGES.map((pkg) => (
							<Reveal
								key={pkg.id}
								className={`${pricing.pkgCard} ${pkg.popular ? pricing.pkgPopular : ""} ${selectedId === pkg.id ? pricing.pkgSelected : ""}`}
							>
								{pkg.popular ? (
									<span className={pricing.pkgBadge}>
										{pick(copy.popularBadge)}
									</span>
								) : null}
								<h3 className={pricing.pkgName}>{pick(pkg.name)}</h3>
								<p className={pricing.pkgTagline}>{pick(pkg.tagline)}</p>
								<p className={pricing.pkgBudgetLabel}>
									{pick(copy.budgetLabel)}
								</p>
								<p className={pricing.pkgBudget}>{budgetText(pkg)}</p>
								<p className={pricing.pkgMeta}>
									{pick(copy.timeLabel)}: {weeksText(pkg)}
									<br />
									{pick(copy.estimatorBase)}: {pick(pkg.estimatorType)}
								</p>
								<p className={pricing.pkgSectionLabel}>
									{pick(copy.forWhomLabel)}
								</p>
								<p className={pricing.pkgText}>{pick(pkg.forWhom)}</p>
								<p className={pricing.pkgSectionLabel}>
									{pick(copy.includesLabel)}
								</p>
								<ul className={pricing.pkgList}>
									{pkg.includes.map((item) => (
										<li key={item.vi}>{pick(item)}</li>
									))}
								</ul>
								<p className={pricing.pkgSectionLabel}>
									{pick(copy.excludesLabel)}
								</p>
								<ul
									className={`${pricing.pkgList} ${pricing.pkgListExclude}`}
								>
									{pkg.excludes.map((item) => (
										<li key={item.vi}>{pick(item)}</li>
									))}
								</ul>
								<p className={pricing.pkgSectionLabel}>
									{pick(copy.modulesLabel)}
								</p>
								<ul className={pricing.chipRow}>
									{pkg.modules.map((mod) => (
										<li key={mod.slug}>
											<Link href={`/san-pham/${mod.slug}`}>
												{pick(mod.label)}
											</Link>
										</li>
									))}
								</ul>
								<p className={pricing.pkgSectionLabel}>
									{pick(copy.industriesLabel)}
								</p>
								<ul className={pricing.chipRow}>
									{pkg.industries.map((industry) => (
										<li key={industry.slug}>
											<Link href={`/giai-phap/${industry.slug}`}>
												{pick(industry.label)}
											</Link>
										</li>
									))}
								</ul>
								<p className={pricing.pkgSectionLabel}>
									{pick(copy.maintenanceLabel)}
								</p>
								<p className={pricing.pkgText}>{pick(pkg.maintenance)}</p>
								<div className={pricing.pkgActions}>
									<a
										className={styles.btnGold}
										href={zaloHref(pkg)}
										target="_blank"
										rel="noopener noreferrer"
									>
										{pick(copy.ctaZalo)}
									</a>
									<Link
										className={styles.btnBrown}
										href={`/lien-he?goi=${encodeURIComponent(pick(pkg.name))}`}
									>
										{pick(copy.ctaForm)}
									</Link>
									<button
										type="button"
										className={pricing.compareBtn}
										aria-pressed={selectedId === pkg.id}
										onClick={() => comparePackage(pkg.id)}
									>
										{pick(copy.ctaCompare)}
									</button>
								</div>
							</Reveal>
						))}
					</div>
				</div>
			</section>

			{/* Interactive comparison: pick a package, highlight its column. */}
			<section
				className={`${styles.section} ${styles.sectionTint}`}
				ref={compareRef}
			>
				<div className={styles.container}>
					<Reveal>
						<SectionHead
							kicker={pick(copy.compareKicker)}
							title={pick(copy.compareTitle)}
							lead={pick(copy.compareLead)}
						/>
					</Reveal>
					<div
						className={pricing.comparePicker}
						role="group"
						aria-label={pick(copy.compareTitle)}
					>
						{PRICING_PACKAGES.map((pkg) => (
							<button
								key={pkg.id}
								type="button"
								aria-pressed={selectedId === pkg.id}
								onClick={() => setSelectedId(pkg.id)}
							>
								{pick(pkg.name)}
							</button>
						))}
					</div>
					<div className={pricing.tableWrap}>
						<table className={pricing.table}>
							<caption>{pick(copy.compareCaption)}</caption>
							<thead>
								<tr>
									<th scope="col">{pick(copy.compareKicker)}</th>
									{PRICING_PACKAGES.map((pkg) => (
										<th
											key={pkg.id}
											scope="col"
											className={
												selectedId === pkg.id ? pricing.colActive : undefined
											}
										>
											{pick(pkg.name)}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{PRICING_COMPARISON.map((row) => (
									<tr key={row.label.vi}>
										<th scope="row">{pick(row.label)}</th>
										{PRICING_PACKAGES.map((pkg) => (
											<td
												key={pkg.id}
												className={
													selectedId === pkg.id
														? pricing.colActive
														: undefined
												}
											>
												{pick(row.cells[pkg.id])}
											</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			</section>

			{/* The real cost of cheap in the wrong place. */}
			<section className={styles.section}>
				<div className={`${styles.container} ${pricing.splitGrid}`}>
					<figure className={pricing.figure}>
<Link href="/bai-viet/ngon-bo-re-lam-website-rui-ro-gi" className={styles.imgLink} aria-label={pick(copy.trapImageAlt)}>
						<Image
							src={IMG_CHEAP_TRAP}
							alt={pick(copy.trapImageAlt)}
							width={800}
							height={600}
							sizes="(max-width: 920px) 92vw, 500px"
						/>
					</Link>
</figure>
					<div>
						<Reveal>
							<SectionHead
								kicker={pick(copy.trapKicker)}
								title={pick(copy.trapTitle)}
								lead={pick(copy.trapLead)}
							/>
						</Reveal>
						<div className={pricing.pointGrid}>
							{CHEAP_TRAP_COSTS.map((item) => (
								<Reveal key={item.title.vi} className={pricing.pointCard}>
									<h3>{pick(item.title)}</h3>
									<p>{pick(item.body)}</p>
								</Reveal>
							))}
						</div>
					</div>
				</div>
			</section>

			{/* Why hand-coded MER delivery lowers total cost of ownership. */}
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div
					className={`${styles.container} ${pricing.splitGrid} ${pricing.splitGridReverse}`}
				>
					<div>
						<Reveal>
							<SectionHead
								kicker={pick(copy.valueKicker)}
								title={pick(copy.valueTitle)}
							/>
						</Reveal>
						<div className={pricing.pointGrid}>
							{VALUE_POINTS.map((item, index) => (
								<Reveal
									key={item.title.vi}
									className={`${pricing.pointCard} ${index === 0 ? pricing.pointCardDark : ""}`}
								>
									<h3>{pick(item.title)}</h3>
									<p>{pick(item.body)}</p>
								</Reveal>
							))}
						</div>
					</div>
					<figure className={pricing.figure}>
<Link href="/san-pham" className={styles.imgLink} aria-label={pick(copy.valueTitle)}>
						<Image
							src={IMG_ERP_DASHBOARD}
							alt={pick(copy.valueTitle)}
							width={800}
							height={600}
							sizes="(max-width: 920px) 92vw, 500px"
						/>
					</Link>
</figure>
				</div>
			</section>

			{/* Price factors up and down. */}
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal>
						<SectionHead
							kicker={pick(copy.factorsKicker)}
							title={pick(copy.factorsTitle)}
						/>
					</Reveal>
					<div className={pricing.factorGrid}>
						<Reveal className={pricing.factorCol}>
							<h3>{pick(copy.factorsUpTitle)}</h3>
							<ul className={pricing.factorList}>
								{PRICE_FACTORS_UP.map((item) => (
									<li key={item.title.vi}>
										<strong>{pick(item.title)}</strong>
										<p>{pick(item.body)}</p>
									</li>
								))}
							</ul>
						</Reveal>
						<Reveal className={pricing.factorCol}>
							<h3>{pick(copy.factorsDownTitle)}</h3>
							<ul className={pricing.factorList}>
								{PRICE_FACTORS_DOWN.map((item) => (
									<li key={item.title.vi}>
										<strong>{pick(item.title)}</strong>
										<p>{pick(item.body)}</p>
									</li>
								))}
							</ul>
						</Reveal>
					</div>
				</div>
			</section>

			{/* Quotation process. */}
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<Reveal>
						<SectionHead
							kicker={pick(copy.processKicker)}
							title={pick(copy.processTitle)}
						/>
					</Reveal>
					<div className={pricing.processList}>
						{QUOTE_PROCESS.map((step, index) => (
							<Reveal key={step.title.vi} className={pricing.processItem}>
								<span className={pricing.stepNumber} aria-hidden="true">
									{index + 1}
								</span>
								<h3>{pick(step.title)}</h3>
								<p>{pick(step.body)}</p>
							</Reveal>
						))}
					</div>
					<div className={pricing.heroActions} style={{ marginTop: 28 }}>
						<Link className={styles.btnGold} href="/uoc-tinh-chi-phi">
							{pick(copy.estimatorCta)}
						</Link>
						<Link className={styles.btnBrown} href="/dat-lich-tu-van">
							{pick(copy.bookingCta)}
						</Link>
					</div>
				</div>
			</section>

			{/* Pricing FAQ accordion. */}
			<section className={styles.section}>
				<div className={`${styles.container} ${pricing.splitGrid} ${pricing.splitGridReverse}`}>
					<div>
						<Reveal>
							<SectionHead
								kicker={pick(copy.faqKicker)}
								title={pick(copy.faqTitle)}
							/>
						</Reveal>
						<div className={pricing.faqList}>
							{PRICING_FAQ.map((item, index) => {
								const open = openFaq === index;
								return (
									<div key={item.question.vi} className={pricing.faqItem}>
										<h3 style={{ margin: 0 }}>
											<button
												type="button"
												className={pricing.faqButton}
												aria-expanded={open}
												aria-controls={`pricing-faq-panel-${index}`}
												id={`pricing-faq-button-${index}`}
												onClick={() => setOpenFaq(open ? -1 : index)}
											>
												<span>{pick(item.question)}</span>
												<span className={pricing.faqIcon} aria-hidden="true">
													+
												</span>
											</button>
										</h3>
										{open ? (
											<div
												className={pricing.faqPanel}
												id={`pricing-faq-panel-${index}`}
												role="region"
												aria-labelledby={`pricing-faq-button-${index}`}
											>
												<p>{pick(item.answer)}</p>
											</div>
										) : null}
									</div>
								);
							})}
						</div>
						<div className={pricing.policyLinks}>
							<Link href="/chinh-sach/thanh-toan-hoan-tien">
								{pick(copy.paymentPolicyLink)}
							</Link>
							<Link href="/chinh-sach/bao-hanh-ho-tro">
								{pick(copy.warrantyPolicyLink)}
							</Link>
						</div>
					</div>
					<figure className={pricing.figure}>
<Link href="/huong-dan" className={styles.imgLink} aria-label={pick(copy.faqTitle)}>
						<Image
							src={IMG_QA_TESTING}
							alt={pick(copy.faqTitle)}
							width={800}
							height={600}
							sizes="(max-width: 920px) 92vw, 500px"
						/>
					</Link>
</figure>
				</div>
			</section>

			{/* Final CTA: Zalo / Messenger / Saigon meeting. */}
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal className={pricing.finalBand}>
						<div className={pricing.finalGrid}>
							<div>
								<h2 className={pricing.finalTitle}>
									{pick(copy.finalTitle)}
								</h2>
								<p className={pricing.finalLead}>{pick(copy.finalLead)}</p>
								<div className={pricing.finalActions}>
									<a
										className={styles.btnGold}
										href={ZALO_URL}
										target="_blank"
										rel="noopener noreferrer"
									>
										{pick(copy.zaloCta)}
									</a>
									<a
										className={styles.btnBrown}
										href={MESSENGER_URL}
										target="_blank"
										rel="noopener noreferrer"
									>
										{pick(copy.messengerCta)}
									</a>
									<Link className={styles.btnBrown} href="/dat-lich-tu-van">
										{pick(copy.bookingCta)}
									</Link>
								</div>
							</div>
							<figure className={pricing.finalFigure}>
<Link href="/dat-lich-tu-van" className={styles.imgLink} aria-label={pick(copy.finalImageAlt)}>
								<Image
									src={IMG_SAIGON_CONSULT}
									alt={pick(copy.finalImageAlt)}
									width={800}
									height={600}
									sizes="(max-width: 920px) 92vw, 500px"
								/>
							</Link>
</figure>
						</div>
					</Reveal>
				</div>
			</section>
		</>
	);
}
