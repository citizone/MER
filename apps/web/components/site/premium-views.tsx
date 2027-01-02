"use client";

/** Estimator and booking pages composed from the premium layer. */
import React from "react";
import styles from "../landing/landing.module.css";
import pt from "./price-tool.module.css";
import { useLanguage } from "./language";
import { PageHero } from "./ui";
import { Booking, Reveal } from "./premium";
import { ESTIMATOR_FAQ, EstimatorGuide } from "./estimator-guide";
import { PriceExperience } from "./price-tool";
import type { FlexPricingConfig } from "./price-tool-data";
import { PRICING_FAQ } from "./pricing";
import { JsonLd, faqJsonLd } from "./jsonld";

/**
 * Cost estimator (/uoc-tinh-chi-phi): same online price tool as
 * /bang-gia (website-type cards, add-on features, live total,
 * packages, process, tech, FAQ, contact/Zalo prefilled), keeping
 * the estimator guide sections and FAQ structured data.
 */
export function EstimatorView({ flexConfig }: { flexConfig?: FlexPricingConfig }) {
	return (
		<>
			<JsonLd
				data={faqJsonLd(
					ESTIMATOR_FAQ.map((item) => ({
						question: item.question.vi,
						answer: item.answer.vi,
					})),
				)}
			/>
			<PriceExperience
				flexConfig={flexConfig}
				crumb={{ vi: "Ước tính chi phí", en: "Cost estimator" }}
				faq={PRICING_FAQ}
				showPolicyLinks
				variant="estimator"
				afterTool={
					<div className={pt.lightBand}>
						<EstimatorGuide />
					</div>
				}
			/>
		</>
	);
}

export function BookingView() {
	const { t } = useLanguage();
	return (
		<>
			<PageHero
				kicker={t("mer.landing.bookingKicker")}
				title={t("mer.landing.bookingTitle")}
				lead={t("mer.landing.bookingLead")}
				visualSlug="portfolio"
				visualSrc="/images/mer-wide-hq-booking.svg"
				visualAlt={t("mer.landing.bookingSeoTitle")}
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navBooking") },
				]}
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal>
						<Booking />
					</Reveal>
				</div>
			</section>
		</>
	);
}
