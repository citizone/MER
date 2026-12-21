"use client";

/**
 * Friendly runtime-error surface for the public site: a gentle
 * message plus working exits (retry, home, one-touch demo, pricing,
 * Zalo) instead of Next's bare default error page. The header,
 * footer and mobile CTA from SiteShell stay around it, so the
 * visitor is never trapped on a dead card.
 */
import React, { useEffect } from "react";
import Link from "next/link";
import styles from "../components/landing/landing.module.css";
import site from "../components/site/site.module.css";
import { useLanguage } from "../components/site/language";
import { DemoEnterButton } from "../components/site/demo-enter";
import { ZALO_URL } from "../components/site/ui";

export default function Error({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	const { pick } = useLanguage();
	useEffect(() => {
		console.error(error);
	}, [error]);
	return (
		<section className={`${styles.container} ${site.notFound}`}>
			<h1>
				{pick({
					vi: "Trang này đang gặp chút sự cố",
					en: "This page ran into a small problem",
				})}
			</h1>
			<p>
				{pick({
					vi: "Không sao cả — bạn thử tải lại, hoặc đi tiếp bằng một lối dưới đây: về trang chủ, vào thử demo admin, xem bảng giá, hoặc nhắn Zalo để team hỗ trợ ngay.",
					en: "No problem — try reloading, or continue another way: head home, step into the admin demo, see pricing, or message us on Zalo for help right away.",
				})}
			</p>
			{error.digest ? (
				<p>
					{pick({ vi: "Mã lỗi:", en: "Error code:" })}{" "}
					<code>{error.digest}</code>
				</p>
			) : null}
			<div className={site.heroActions} style={{ justifyContent: "center" }}>
				<button type="button" className={styles.btnGold} onClick={() => reset()}>
					{pick({ vi: "Tải lại trang", en: "Reload page" })}
				</button>
				<Link href="/" className={styles.btnBrown}>
					{pick({ vi: "Về trang chủ", en: "Back home" })}
				</Link>
				<DemoEnterButton className={styles.btnBrown}>
					{pick({
						vi: "Vào demo admin (chỉ xem)",
						en: "Open the admin demo (view only)",
					})}
				</DemoEnterButton>
				<Link href="/bang-gia" className={styles.btnBrown}>
					{pick({ vi: "Bảng giá", en: "Pricing" })}
				</Link>
				<a
					href={ZALO_URL}
					target="_blank"
					rel="noopener noreferrer"
					className={styles.btnBrown}
				>
					Zalo 093.878.8091
				</a>
			</div>
		</section>
	);
}
