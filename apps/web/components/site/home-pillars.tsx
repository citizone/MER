"use client";

/**
 * Home three-pillars section (Platform / Tech / Market), split out
 * of pillars.tsx so the landing page does not pull the whole
 * Tech/Market client bundle (cart, lists, forms, detail views)
 * into the home chunk (live audit 2026-12-21).
 */
import Link from "next/link";
import styles from "../landing/landing.module.css";
import pillar from "./pillars.module.css";
import { useLanguage } from "./language";
import { SectionHead } from "./ui";
import { PILLARS } from "./pillars-data";

export function HomePillarsSection() {
	const { pick } = useLanguage();
	return (
		<section
			id="ba-mang-chinh"
			className={`${styles.section} ${styles.sectionTint}`}
		>
			<div className={styles.container}>
				<SectionHead
					kicker={pick({
						vi: "Ba mảng chính của MER",
						en: "MER's three core areas",
					})}
					title={pick({
						vi: "MER tập trung vào 3 mảng thế mạnh",
						en: "MER focuses on three strengths",
					})}
					lead={pick({
						vi: "Xây dựng hệ thống website cho doanh nghiệp, kinh doanh linh kiện và thiết bị công nghệ, và vận hành chợ online ăn vặt — rao vặt. Ba mảng dùng chung một hệ thống quản trị do chính MER xây dựng.",
						en: "Building website systems for businesses, selling components and tech devices, and running an online food-and-classifieds market — all on one management system built by MER itself.",
					})}
				/>
				<div className={pillar.splitGrid}>
					{PILLARS.map((item) => (
						<article key={item.id} className={pillar.splitCard}>
							<Link
								href={item.href}
								className={pillar.splitMedia}
								aria-label={pick(item.name)}
							>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={item.image}
									alt={pick(item.name)}
									width={900}
									height={506}
									loading="lazy"
									decoding="async"
								/>
							</Link>
							<div className={pillar.splitBody}>
								<h3>
									<Link href={item.href}>
										{pick(item.name)}
									</Link>
								</h3>
								<p>
									<strong>{pick(item.tagline)}.</strong>{" "}
									{pick(item.desc)}
								</p>
								<ul className={pillar.chipRow}>
									{item.links.slice(0, 4).map((link) => (
										<li key={link.href}>
											<Link
												className={pillar.chip}
												href={link.href}
											>
												{pick(link.label)}
											</Link>
										</li>
									))}
								</ul>
								<Link
									href={item.href}
									className={pillar.splitCta}
								>
									{pick({ vi: "Khám phá", en: "Explore" })}{" "}
									{pick(item.name)} →
								</Link>
							</div>
						</article>
					))}
				</div>
			</div>
		</section>
	);
}
