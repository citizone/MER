"use client";

/** Estimator and booking pages composed from the premium layer. */
import React from "react";
import styles from "../landing/landing.module.css";
import { useLanguage } from "./language";
import { PageHero } from "./ui";
import { Booking, Estimator, Packages, Reveal } from "./premium";
import { JsonLd, faqJsonLd } from "./jsonld";

export function EstimatorView() {
	const { t } = useLanguage();
	return (
		<>
			<JsonLd
				data={faqJsonLd([
					{ question: t("mer.landing.faqHireQ2"), answer: t("mer.landing.faqHireA2") },
					{ question: t("mer.landing.chatSug4"), answer: t("mer.landing.estNote") },
				])}
			/>
			<PageHero
				kicker={t("mer.landing.estimatorKicker")}
				title={t("mer.landing.estimatorTitle")}
				lead={t("mer.landing.estimatorLead")}
				visualSlug="nen-tang-tuy-bien"
				crumbs={[
					{ href: "/", label: t("mer.landing.navHome") },
					{ label: t("mer.landing.navEstimator") },
				]}
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<Reveal>
						<Estimator />
					</Reveal>
				</div>
			</section>
			<section className={`${styles.section} ${styles.sectionTint}`}>
				<div className={styles.container}>
					<Reveal>
						<p className={styles.kickerDark}>{t("mer.landing.packagesKicker")}</p>
						<h2 className={styles.h2}>{t("mer.landing.packagesTitle")}</h2>
						<p className={styles.lead}>{t("mer.landing.packagesLead")}</p>
					</Reveal>
					<Packages />
				</div>
			</section>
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
