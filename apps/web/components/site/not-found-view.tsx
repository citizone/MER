"use client";

/**
 * 404 view (PERF-2312 split from views.tsx). Next preloads the
 * not-found boundary chunk on every page; importing it from
 * views.tsx dragged the full content corpus (articles/products/
 * guides) into every page's initial JS. This module only needs
 * language + styles, so the boundary stays slim.
 */
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage } from "./language";
import { DemoEnterButton } from "./demo-enter";
import { ZALO_URL } from "./ui";

export function NotFoundView() {
	const { t } = useLanguage();
	return (
		<section className={`${styles.container} ${site.notFound}`}>
			<div className={site.code}>404</div>
			<h1>{t("mer.landing.notFoundTitle")}</h1>
			<p>{t("mer.landing.notFoundText")}</p>
			<div
				className={site.heroActions}
				style={{ justifyContent: "center" }}
			>
				<Link href="/" className={styles.btnGold}>
					{t("mer.landing.navHome")}
				</Link>
				<DemoEnterButton className={styles.btnBrown}>
					{t("mer.landing.heroCtaDemo")}
				</DemoEnterButton>
				<Link href="/bang-gia" className={styles.btnBrown}>
					{t("mer.landing.navPricing")}
				</Link>
				<a
					href={ZALO_URL}
					target="_blank"
					rel="noopener noreferrer"
					className={styles.btnBrown}
				>
					{t("mer.landing.contactZalo")}
				</a>
			</div>
			<div
				className={site.heroActions}
				style={{ justifyContent: "center" }}
			>
				<Link href="/giai-phap" className={styles.btnBrown}>
					{t("mer.landing.navPacks")}
				</Link>
				<Link href="/san-pham" className={styles.btnBrown}>
					{t("mer.landing.navProducts")}
				</Link>
				<Link href="/bai-viet" className={styles.btnBrown}>
					{t("mer.landing.navArticles")}
				</Link>
			</div>
		</section>
	);
}
