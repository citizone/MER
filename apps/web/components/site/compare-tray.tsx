"use client";

/**
 * Module compare tray (PERF-2312 split from explorer.tsx). Needs
 * full product rows, so only the product listing/detail views
 * import it — SiteShell/explorer stay corpus-free.
 */
import React, { useState } from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage } from "./language";
import { NAV_CATEGORIES } from "./nav-data";
import { PRODUCTS } from "./products";
import { useCompare, writeCompare } from "./explorer";

export function CompareTray() {
	const { t, pick, language } = useLanguage();
	const slugs = useCompare();
	const [open, setOpen] = useState(false);
	if (slugs.length === 0) return null;
	const products = slugs
		.map((slug) => PRODUCTS.find((product) => product.slug === slug))
		.filter(Boolean);
	return (
		<div className={site.compareTray}>
			<div className={site.compareBar}>
				<strong>
					{t("mer.landing.compareTitle")} ({products.length}/3)
				</strong>
				<span className={site.compareNames}>
					{products
						.map((product) =>
							language === "vi"
								? product!.nameVi
								: product!.nameEn,
						)
						.join(" · ")}
				</span>
				<button
					type="button"
					className={styles.btnGold}
					aria-expanded={open}
					onClick={() => setOpen((value) => !value)}
				>
					{t(
						open
							? "mer.landing.compareClose"
							: "mer.landing.compareOpen",
					)}
				</button>
				<button
					type="button"
					className={site.clearBtn}
					onClick={() => {
						writeCompare([]);
						setOpen(false);
					}}
				>
					{t("mer.landing.compareClear")}
				</button>
			</div>
			{open ? (
				<div className={site.compareTableWrap}>
					<table className={site.compareTable}>
						<thead>
							<tr>
								<th scope="col">{t("mer.landing.compare")}</th>
								{products.map((product) => (
									<th key={product!.slug} scope="col">
										<Link
											href={`/san-pham/${product!.slug}`}
										>
											{language === "vi"
												? product!.nameVi
												: product!.nameEn}
										</Link>
										<button
											type="button"
											className={site.clearBtn}
											aria-label={t(
												"mer.landing.compareRemove",
											)}
											onClick={() =>
												writeCompare(
													slugs.filter(
														(entry) =>
															entry !==
															product!.slug,
													),
												)
											}
										>
											×
										</button>
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							<tr>
								<th scope="row">
									{t("mer.landing.infoGroup")}
								</th>
								{products.map((product) => (
									<td key={product!.slug}>
										{language === "vi"
											? product!.groupVi
											: product!.groupEn}
									</td>
								))}
							</tr>
							<tr>
								<th scope="row">
									{t("mer.landing.infoTier")}
								</th>
								{products.map((product) => (
									<td key={product!.slug}>
										{product!.tier === "core"
											? t("mer.landing.tierCore")
											: product!.tier === "industry"
												? t("mer.landing.tierIndustry")
												: t("mer.landing.tierExtended")}
									</td>
								))}
							</tr>
							<tr>
								<th scope="row">
									{t("mer.landing.infoRoutes")}
								</th>
								{products.map((product) => (
									<td key={product!.slug}>
										{product!.routes}
									</td>
								))}
							</tr>
							<tr>
								<th scope="row">
									{t("mer.landing.featuresTitle")}
								</th>
								{products.map((product) => (
									<td key={product!.slug}>
										<ul>
											{(language === "vi"
												? product!.featuresVi
												: product!.featuresEn
											).map((feature) => (
												<li key={feature}>{feature}</li>
											))}
										</ul>
									</td>
								))}
							</tr>
							<tr>
								<th scope="row">
									{t("mer.landing.navPacks")}
								</th>
								{products.map((product) => (
									<td key={product!.slug}>
										{product!.categories
											.map(
												(slug) =>
													NAV_CATEGORIES.find(
														(category) =>
															category.slug ===
															slug,
													)?.name,
											)
											.filter(Boolean)
											.map((name) => pick(name!))
											.join(", ")}
									</td>
								))}
							</tr>
							<tr>
								<th scope="row">{t("mer.landing.talkNow")}</th>
								{products.map((product) => (
									<td key={product!.slug}>
										<Link
											href={`/lien-he?san-pham=${product!.slug}`}
											className={styles.btnBrown}
										>
											{t("mer.landing.talkNow")}
										</Link>
									</td>
								))}
							</tr>
						</tbody>
					</table>
				</div>
			) : null}
		</div>
	);
}

