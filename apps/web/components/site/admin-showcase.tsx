"use client";

/**
 * Admin showcase: tabbed slider of the nine MER admin interfaces
 * (dashboard, POS, warehouse, CRM, e-commerce orders, reports,
 * HR/KPI, permissions/audit, module settings) proving the team builds
 * real management systems, not just storefronts. Artwork is original
 * illustration with fictional data and is labelled as such in both
 * languages; every screen links to the module page behind it.
 * UI strings are bilingual pairs kept in this file so the shared
 * landing dictionary stays untouched (same pattern as gallery-view).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage, type Localized } from "./language";
import { ADMIN_ILLUSTRATION_LABEL, ADMIN_SCREENS } from "./admin-screens";
import styles from "./admin-showcase.module.css";
import { DemoEnterButton } from "./demo-enter";
import { imageFit } from "./images";
import { MODULE_COUNT } from "./platform-stats";

const UI = {
	kicker: { vi: "Bên trong hệ thống MER", en: "Inside the MER system" },
	title: {
		vi: "Admin thật đội MER đã xây — không chỉ website mặt tiền",
		en: "A real admin the MER team builds — not just a storefront",
	},
	lead: {
		vi: `${MODULE_COUNT} module thật phía sau mỗi website: điều hành, bán hàng, kho, khách hàng, báo cáo, nhân sự và phân quyền. Chọn từng màn hình để xem hệ thống giải quyết nỗi lo nào của doanh nghiệp.`,
		en: `${MODULE_COUNT} real modules behind every website: operations, sales, warehouse, customers, reports, HR and permissions. Pick a screen to see which business pain it solves.`,
	},
	note: {
		vi: "Hình minh họa giao diện với dữ liệu giả lập — không phải ảnh chụp dữ liệu khách hàng thật.",
		en: "Interface illustrations with simulated data — not screenshots of real customer data.",
	},
	prev: { vi: "Màn hình trước", en: "Previous screen" },
	next: { vi: "Màn hình tiếp theo", en: "Next screen" },
	viewModule: { vi: "Xem module này", en: "View this module" },
	gallery: { vi: "Xem toàn bộ thư viện hình admin", en: "See the full admin image gallery" },
	demo: { vi: "Vào demo admin thật (chỉ xem)", en: "Open the real admin demo (view only)" },
} satisfies Record<string, Localized>;

export function AdminShowcase() {
	const { pick } = useLanguage();
	const [index, setIndex] = useState(0);
	const [paused, setPaused] = useState(false);
	const touchX = useRef<number | null>(null);
	const screen = ADMIN_SCREENS[index]!;

	const go = useCallback((next: number) => {
		setIndex(((next % ADMIN_SCREENS.length) + ADMIN_SCREENS.length) % ADMIN_SCREENS.length);
	}, []);

	/* Gentle auto-advance; stops on hover/focus/touch and for
	   visitors who prefer reduced motion. */
	useEffect(() => {
		if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const timer = window.setInterval(() => go(index + 1), 6500);
		return () => window.clearInterval(timer);
	}, [index, paused, go]);

	return (
		<section
			className={styles.section}
			id="admin-showcase"
			aria-label={pick(UI.title)}
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocus={() => setPaused(true)}
			onBlur={() => setPaused(false)}
		>
			<div className={styles.container}>
				<p className={styles.kicker}>{pick(UI.kicker)}</p>
				<h2 className={styles.title}>{pick(UI.title)}</h2>
				<p className={styles.lead}>{pick(UI.lead)}</p>

				<div className={styles.tabs} role="tablist" aria-label={pick(UI.kicker)}>
					{ADMIN_SCREENS.map((item, i) => (
						<button
							key={item.id}
							type="button"
							role="tab"
							aria-selected={i === index}
							className={`${styles.tab} ${i === index ? styles.tabActive : ""}`}
							onClick={() => go(i)}
						>
							{pick(item.tab)}
						</button>
					))}
				</div>

				<div
					className={styles.stage}
					onTouchStart={(event) => {
						touchX.current = event.touches[0]?.clientX ?? null;
						setPaused(true);
					}}
					onTouchEnd={(event) => {
						const start = touchX.current;
						const end = event.changedTouches[0]?.clientX;
						if (start !== null && end !== undefined && Math.abs(end - start) > 48) {
							go(index + (end < start ? 1 : -1));
						}
						touchX.current = null;
					}}
				>
					<Link
						href={screen.href}
						className={styles.frame}
						aria-label={`${pick(screen.title)} — ${pick(screen.hrefLabel)}`}
					>
						<span className={styles.browserBar} aria-hidden="true">
							<i />
							<i />
							<i />
							<em>admin.mercms.shop</em>
						</span>
						<Image
							key={screen.id}
							src={screen.src}
							data-fit={imageFit(screen.src)}
							alt={pick(screen.alt)}
							width={1280}
							height={800}
							sizes="(max-width: 900px) 94vw, 1080px"
							className={styles.shot}
						/>
						<span className={styles.badge}>{pick(ADMIN_ILLUSTRATION_LABEL)}</span>
					</Link>

					<button
						type="button"
						className={`${styles.arrow} ${styles.arrowPrev}`}
						aria-label={pick(UI.prev)}
						onClick={() => go(index - 1)}
					>
						‹
					</button>
					<button
						type="button"
						className={`${styles.arrow} ${styles.arrowNext}`}
						aria-label={pick(UI.next)}
						onClick={() => go(index + 1)}
					>
						›
					</button>
				</div>

				<div className={styles.caption} key={screen.id}>
					<div className={styles.captionText}>
						<h3>{pick(screen.title)}</h3>
						<p>{pick(screen.pain)}</p>
						<p>{pick(screen.solution)}</p>
					</div>
					<div className={styles.captionSide}>
						<Link href={screen.href} className={styles.cta}>
							{pick(screen.hrefLabel)} →
						</Link>
						<span className={styles.counter}>
							{index + 1} / {ADMIN_SCREENS.length} · {pick(UI.viewModule)}
						</span>
					</div>
				</div>

				<div className={styles.dots}>
					{ADMIN_SCREENS.map((item, i) => (
						<button
							key={item.id}
							type="button"
							aria-label={pick(item.tab)}
							aria-current={i === index}
							className={`${styles.dot} ${i === index ? styles.dotActive : ""}`}
							onClick={() => go(i)}
						/>
					))}
				</div>

				<p className={styles.note}>
					{pick(UI.note)}{" "}
					<Link href="/thu-vien-hinh-anh">{pick(UI.gallery)} →</Link>{" · "}
					<DemoEnterButton className={styles.demoBtn}>{pick(UI.demo)} →</DemoEnterButton>
				</p>
			</div>
		</section>
	);
}
