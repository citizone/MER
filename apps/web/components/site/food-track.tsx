"use client";

/** Dedicated MER Ăn Vặt kitchen-status page (code + phone). */
import React from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import { FoodTrackForm } from "./food-cart";
import { useLanguage } from "./language";
import { PageHero, ZALO_URL } from "./ui";

export function FoodTrackPageView() {
	const { pick } = useLanguage();
	return (
		<>
			<PageHero
				compact
				kicker="MER Ăn Vặt"
				title={pick({
					vi: "Tra cứu đơn món",
					en: "Track your food order",
				})}
				lead={pick({
					vi: "Nhập mã đơn MER đã gửi khi bạn đặt món cùng số điện thoại đặt hàng để xem trạng thái bếp: chờ xác nhận, đang chuẩn bị, đang giao hay đã giao xong. Thông tin chỉ hiển thị khi cả hai khớp đúng đơn.",
					en: "Enter the order code MER gave you with your ordering phone to see the kitchen status: awaiting confirmation, preparing, delivering or delivered. Details appear only when both match the order.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-market", label: "MER Market" },
					{
						href: "/mer-market/an-vat",
						label: pick({ vi: "MER Ăn Vặt", en: "MER Ăn Vặt" }),
					},
					{
						label: pick({
							vi: "Tra cứu đơn món",
							en: "Track food order",
						}),
					},
				]}
				visualSlug="mer-market"
				visualSrc="/images/mer-wide-img-cafe-fnb.svg"
				visualAlt="MER Ăn Vặt"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					<FoodTrackForm standalone />
					<p>
						{pick({
							vi: "Chưa đặt món hoặc cần MER tư vấn món hôm nay?",
							en: "Have not ordered yet, or want today's recommendations?",
						})}{" "}
						<Link href="/mer-market/an-vat">
							{pick({
								vi: "Xem thực đơn MER Ăn Vặt",
								en: "Browse the MER Ăn Vặt menu",
							})}
						</Link>{" "}
						·{" "}
						<Link href="/mer-market/rao-vat">
							{pick({
								vi: "Xem tin rao vặt",
								en: "Browse classifieds",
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
