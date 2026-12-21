"use client";

/** Dedicated MER Tech order-tracking page (code + checkout phone). */
import React from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import { useLanguage } from "./language";
import { PageHero, ZALO_URL } from "./ui";
import { OrderTrackForm } from "./pillar-forms";

export function OrderTrackPageView() {
	const { pick } = useLanguage();
	return (
		<>
			<PageHero
				compact
				kicker="MER Tech"
				title={pick({
					vi: "Tra cứu đơn hàng",
					en: "Track your order",
				})}
				lead={pick({
					vi: "Nhập mã đơn MER đã gửi khi bạn đặt hàng cùng số điện thoại đặt hàng để xem trạng thái, vận đơn và tổng tiền. Thông tin chỉ hiển thị khi cả hai khớp đúng đơn.",
					en: "Enter the order code MER gave you at checkout with your checkout phone to see status, tracking and total. Details appear only when both match the order.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-tech", label: "MER Tech" },
					{ label: pick({ vi: "Tra cứu đơn", en: "Track order" }) },
				]}
				visualSlug="mer-tech"
				visualSrc="/images/mer-wide-img-electronics.svg"
				visualAlt="MER Tech"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<OrderTrackForm />
					<p>
						{pick({
							vi: "Chưa đặt hàng hoặc cần MER tư vấn trước khi mua?",
							en: "Have not ordered yet, or want advice before buying?",
						})}{" "}
						<Link href="/mer-tech">
							{pick({
								vi: "Xem sản phẩm MER Tech",
								en: "Browse MER Tech products",
							})}
						</Link>{" "}
						·{" "}
						<a
							href={ZALO_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							{pick({
								vi: "Nhắn Zalo cho MER",
								en: "Message MER on Zalo",
							})}
						</a>
					</p>
				</div>
			</section>
		</>
	);
}
