"use client";

/**
 * Pricing page (/bang-gia): online price tool following the supplied
 * "price" design board (hero, website-type cards, add-on features,
 * live estimate, four packages, process 01-06, tech ecosystem, FAQ,
 * contact/Zalo prefilled with the estimate) via PriceExperience,
 * keeping the existing comparison table, cheap-trap, value and
 * price-factor sections for depth and SEO. Copy/ranges in ./pricing
 * and ./price-tool-data, bilingual vi/en.
 */
import React, { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import pricing from "./pricing.module.css";
import pt from "./price-tool.module.css";
import { useLanguage } from "./language";
import { SectionHead } from "./ui";
import { Reveal } from "./premium";
import { PriceExperience } from "./price-tool";
import type { FlexPricingConfig } from "./price-tool-data";
import { DemoEnterButton } from "./demo-enter";
import {
	InvestmentLevelsSection,
	MoneyFaqSection,
} from "./value-sections";
import {
	CHEAP_TRAP_COSTS,
	PRICE_FACTORS_DOWN,
	PRICE_FACTORS_UP,
	PRICING_COMPARISON,
	PRICING_COPY,
	PRICING_FAQ,
	PRICING_PACKAGES,
	PRICING_SEGMENTS,
	PRICING_SEGMENTS_COPY,
	VALUE_POINTS,
	type PricingPackage,
} from "./pricing";
import { imageFit } from "./images";

const IMG_CHEAP_TRAP = "/images/mer-wide-pain-cheap-trap.svg";
const IMG_ERP_DASHBOARD = "/images/mer-wide-img-erp-dashboard.svg";

export function PricingView({ flexConfig }: { flexConfig?: FlexPricingConfig }) {
	const { pick } = useLanguage();
	const [selectedId, setSelectedId] =
		useState<PricingPackage["id"]>("business");
	const compareRef = useRef<HTMLElement | null>(null);
	const copy = PRICING_COPY;

	return (
		<PriceExperience
			flexConfig={flexConfig}
			crumb={copy.pricingCrumb}
			faq={PRICING_FAQ}
			showPolicyLinks
			afterPackages={
				<div className={pt.lightBand}>
					<InvestmentLevelsSection />
					{/* Customer-segment price ladder, low to high. */}
					<section className={`${styles.section} ${pricing.segmentSection}`}>
						<div className={styles.container}>
							<Reveal>
								<SectionHead
									kicker={pick(PRICING_SEGMENTS_COPY.kicker)}
									title={pick(PRICING_SEGMENTS_COPY.title)}
									lead={pick(PRICING_SEGMENTS_COPY.lead)}
								/>
							</Reveal>
							<div className={pricing.segmentGrid}>
								{PRICING_SEGMENTS.map((seg) => (
									<Reveal key={seg.id} className={pricing.segmentCard}>
										<h3>{pick(seg.name)}</h3>
										<p className={pricing.segmentWho}>{pick(seg.who)}</p>
										<p className={pricing.segmentRange}>{pick(seg.range)}</p>
										<p className={pricing.segmentNote}>{pick(seg.marketNote)}</p>
										<ul className={pricing.segmentList}>
											{seg.typical.map((item) => (
												<li key={item.vi}>{pick(item)}</li>
											))}
										</ul>
										<p className={pricing.segmentCta}>
											<Link href={seg.id === "chain" ? "/dat-lich-tu-van" : seg.id === "enterprise" ? "https://zalo.me/0938788091" : "/uoc-tinh-chi-phi"}>
												{pick(seg.cta)} →
											</Link>
										</p>
									</Reveal>
								))}
							</div>
							<div className={pricing.approachGrid}>
								{PRICING_SEGMENTS_COPY.approaches.map((item) => (
									<Reveal key={item.title.vi} className={pricing.approachCard}>
										<h3>{pick(item.title)}</h3>
										<p>{pick(item.body)}</p>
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
							data-fit={imageFit(IMG_CHEAP_TRAP)}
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
							data-fit={imageFit(IMG_ERP_DASHBOARD)}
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
					<MoneyFaqSection />
					<section className={styles.section}>
						<div className={styles.container}>
							<p>
								<DemoEnterButton className={styles.btnGold}>
									{pick({ vi: "Vào demo admin thật (chỉ xem) →", en: "Open the real admin demo (view only) →" })}
								</DemoEnterButton>{" "}
								<Link href="/gia-tri" className={styles.btnBrown}>
									{pick({ vi: "Vì sao mức đầu tư này đáng tiền →", en: "Why this investment is worth it →" })}
								</Link>
							</p>
						</div>
					</section>
				</div>
			}
		/>
	);
}
