"use client";

/**
 * Per-industry hub sections for /giai-phap/[slug]. Each industry gets
 * its own layout variant, section order and interactive tool shaped
 * by how that industry's customers actually behave — never one shared
 * template. Content order is always: benefit for the customer first,
 * then the pain, then how MER solves it, then the service offer
 * (products/examples/CTA rendered by the caller after this block).
 * Seed content lives in industry-content-*.ts so the MER Platform
 * admin module can seed/edit it (kind "industry" + side articles).
 */
import React, { useMemo, useState } from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage } from "./language";
import { ZALO_URL } from "./ui";
import type { IndustryHub, IndustryTool } from "./industry-types";
import { INDUSTRY_HUBS_A } from "./industry-content-a";
import { INDUSTRY_HUBS_B } from "./industry-content-b";
import { INDUSTRY_HUBS_C } from "./industry-content-c";
import { formatDecimalPlain, formatGroupedNumber, formatRatioPercent } from "./money";

export const INDUSTRY_HUBS: Record<string, IndustryHub> = {
	...INDUSTRY_HUBS_A,
	...INDUSTRY_HUBS_B,
	...INDUSTRY_HUBS_C,
};

const L = (vi: string, en: string) => ({ vi, en });
const fmt = (value: number, language: string) =>
	formatGroupedNumber(value, language);

function NumberField({
	label,
	value,
	onChange,
	min,
	max,
	step,
}: {
	label: string;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
}) {
	return (
		<label className={site.hubField}>
			<span>{label}</span>
			<input
				type="number"
				inputMode="decimal"
				value={Number.isFinite(value) ? value : ""}
				min={min}
				max={max}
				step={step ?? 1}
				onChange={(event) => {
					const next = Number(event.target.value.replace(/[^0-9.]/g, ""));
					onChange(Number.isFinite(next) ? next : 0);
				}}
			/>
		</label>
	);
}

function ToolWidget({ tool, industryName }: { tool: IndustryTool; industryName: string }) {
	const { language, pick } = useLanguage();
	const [a, setA] = useState(tool === "loan-tax" ? 3 : tool === "quote" ? 80 : 100);
	const [b, setB] = useState(tool === "loan-tax" ? 60 : tool === "quote" ? 8 : 150);
	const [c, setC] = useState(tool === "loan-tax" ? 9 : 10);
	const [d, setD] = useState(tool === "loan-tax" ? 20 : 30);
	const [slot, setSlot] = useState("09:00");
	const [guests, setGuests] = useState(2);

	const result = useMemo(() => {
		if (tool === "loan-tax") {
			const price = a * 1e9;
			const loan = (price * Math.min(Math.max(b, 0), 100)) / 100;
			const monthlyRate = c / 100 / 12;
			const months = Math.max(d, 1) * 12;
			const monthly =
				monthlyRate > 0
					? (loan * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months))
					: loan / months;
			return [
				{ label: L("Khoản vay", "Loan amount"), value: `${fmt(loan / 1e6, language)} ${pick(L("triệu", "M VND"))}` },
				{ label: L("Trả mỗi tháng (ước tính)", "Monthly payment (estimate)"), value: `${fmt(monthly / 1e6, language)} ${pick(L("triệu", "M VND"))}` },
				{ label: L("Thuế TNCN chuyển nhượng 2% (tham khảo)", "Transfer income tax 2% (reference)"), value: `${fmt((price * 0.02) / 1e6, language)} ${pick(L("triệu", "M VND"))}` },
				{ label: L("Lệ phí trước bạ 0,5% (tham khảo)", "Registration fee 0.5% (reference)"), value: `${fmt((price * 0.005) / 1e6, language)} ${pick(L("triệu", "M VND"))}` },
			];
		}
		if (tool === "margin") {
			const profit = b - a - (b * c) / 100;
			return [
				{ label: L("Lãi mỗi đơn sau phí", "Profit per order after fees"), value: `${fmt(profit, language)} ${pick(L("nghìn đồng", "k VND"))}` },
				{ label: L("Biên lãi trên giá bán", "Margin on selling price"), value: b > 0 ? formatRatioPercent(profit / b, language, 1) : "—" },
				{ label: L("Đơn cần để bù 30 triệu chi phí cố định", "Orders to cover 30M fixed cost"), value: profit > 0 ? fmt(30000 / profit, language) : "—" },
			];
		}
		if (tool === "stock") {
			const reorder = a * b * (1 + c / 100);
			return [
				{ label: L("Điểm đặt hàng lại", "Reorder point"), value: `${fmt(reorder, language)} ${pick(L("sản phẩm", "units"))}` },
				{ label: L("Tồn an toàn", "Safety stock"), value: `${fmt(a * b * (c / 100), language)} ${pick(L("sản phẩm", "units"))}` },
				{ label: L("Ngày đủ bán với tồn hiện tại", "Days of cover at current stock"), value: a > 0 ? `${formatDecimalPlain(d / a, language, 1)} ${pick(L("ngày", "days"))}` : "—" },
			];
		}
		if (tool === "quote") {
			const base = a * b;
			return [
				{ label: L("Khoảng ước tính thấp", "Low estimate"), value: `${fmt(base * 0.9, language)} ${pick(L("triệu", "M VND"))}` },
				{ label: L("Khoảng ước tính cao", "High estimate"), value: `${fmt(base * 1.1, language)} ${pick(L("triệu", "M VND"))}` },
				{ label: L("Đơn giá đang dùng", "Unit price used"), value: `${fmt(b, language)} ${pick(L("triệu/m²", "M VND/m²"))}` },
			];
		}
		return [];
	}, [tool, a, b, c, d, language, pick]);

	if (tool === "booking") {
		const slots = ["08:00", "09:00", "10:00", "14:00", "15:00", "16:00", "18:00", "19:00"];
		const message = encodeURIComponent(
			pick(
				L(
					`Chào MER, mình muốn tìm hiểu hệ thống đặt lịch cho ngành ${industryName}. Khung giờ mình hay đông khách: ${slot}, quy mô khoảng ${guests} khách/lượt.`,
					`Hi MER, I want to explore a booking system for ${industryName}. Our busy slot is ${slot}, about ${guests} guests per session.`,
				),
			),
		);
		return (
			<div className={site.hubTool}>
				<div className={site.hubSlots} role="group" aria-label={pick(L("Chọn khung giờ đông khách", "Pick your busy slot"))}>
					{slots.map((item) => (
						<button
							key={item}
							type="button"
							className={slot === item ? site.hubSlotActive : ""}
							aria-pressed={slot === item}
							onClick={() => setSlot(item)}
						>
							{item}
						</button>
					))}
				</div>
				<NumberField label={pick(L("Khách mỗi lượt", "Guests per session"))} value={guests} onChange={(v) => setGuests(Math.max(1, v))} min={1} max={500} />
				<a className={styles.btnGold} href={`${ZALO_URL}?text=${message}`} target="_blank" rel="noopener noreferrer">
					{pick(L("Gửi nhu cầu qua Zalo", "Send via Zalo"))}
				</a>
			</div>
		);
	}

	const fields: Record<Exclude<IndustryTool, "booking">, { label: ReturnType<typeof L>; value: number; set: (v: number) => void; min?: number; max?: number; step?: number }[]> = {
		"loan-tax": [
			{ label: L("Giá nhà đất (tỷ đồng)", "Property price (billion VND)"), value: a, set: setA, min: 0, step: 0.1 },
			{ label: L("Tỷ lệ vay (%)", "Loan ratio (%)"), value: b, set: setB, min: 0, max: 100 },
			{ label: L("Lãi suất (%/năm)", "Interest rate (%/year)"), value: c, set: setC, min: 0, step: 0.1 },
			{ label: L("Thời hạn vay (năm)", "Term (years)"), value: d, set: setD, min: 1, max: 35 },
		],
		margin: [
			{ label: L("Giá vốn (nghìn đồng)", "Cost (k VND)"), value: a, set: setA, min: 0 },
			{ label: L("Giá bán (nghìn đồng)", "Selling price (k VND)"), value: b, set: setB, min: 0 },
			{ label: L("Phí sàn/thanh toán (%)", "Marketplace/payment fee (%)"), value: c, set: setC, min: 0, max: 90 },
		],
		stock: [
			{ label: L("Bán trung bình mỗi ngày", "Average daily sales"), value: a, set: setA, min: 0 },
			{ label: L("Ngày chờ hàng về", "Lead time (days)"), value: b, set: setB, min: 0 },
			{ label: L("Dự phòng an toàn (%)", "Safety buffer (%)"), value: c, set: setC, min: 0, max: 200 },
			{ label: L("Tồn hiện tại", "Current stock"), value: d, set: setD, min: 0 },
		],
		quote: [
			{ label: L("Diện tích (m²)", "Area (m²)"), value: a, set: setA, min: 0 },
			{ label: L("Đơn giá tham khảo (triệu/m²)", "Reference unit price (M VND/m²)"), value: b, set: setB, min: 0, step: 0.5 },
		],
	};

	return (
		<div className={site.hubTool}>
			<div className={site.hubFields}>
				{fields[tool].map((field) => (
					<NumberField
						key={field.label.vi}
						label={pick(field.label)}
						value={field.value}
						onChange={field.set}
						min={field.min}
						max={field.max}
						step={field.step}
					/>
				))}
			</div>
			<dl className={site.hubResults}>
				{result.map((row) => (
					<div key={row.label.vi}>
						<dt>{pick(row.label)}</dt>
						<dd>{row.value}</dd>
					</div>
				))}
			</dl>
		</div>
	);
}

export function IndustryHubSection({ slug, industryName }: { slug: string; industryName: string }) {
	const { pick } = useLanguage();
	const hub = INDUSTRY_HUBS[slug];
	const [checked, setChecked] = useState<boolean[]>([]);
	if (!hub) return null;
	const done = checked.filter(Boolean).length;

	const benefits = (
		<div key="benefits" className={site.hubBlock}>
			<h2 className={site.hubTitle}>{pick(L("Lợi ích bạn nhận được trước tiên", "What you gain first"))}</h2>
			<div className={site.hubBenefitGrid}>
				{hub.benefits.map((item) => (
					<article key={item.title.vi} className={site.hubBenefit}>
						<h3>{pick(item.title)}</h3>
						<p>{pick(item.body)}</p>
					</article>
				))}
			</div>
		</div>
	);
	const pains = (
		<div key="pains" className={site.hubBlock}>
			<h2 className={site.hubTitle}>{pick(L("Nỗi lo quen thuộc của ngành này", "The familiar pains in this industry"))}</h2>
			<div className={site.hubPainGrid}>
				{hub.pains.map((pain, index) => (
					<article key={pain.vi} className={site.hubPain}>
						<p>{pick(pain)}</p>
						<p className={site.hubSolution}>
							<strong>{pick(L("Cách xử lý: ", "The fix: "))}</strong>
							{hub.solutions[index] ? pick(hub.solutions[index]) : ""}
						</p>
					</article>
				))}
			</div>
		</div>
	);
	const tool = (
		<div key="tool" className={site.hubBlock}>
			<h2 className={site.hubTitle}>{pick(hub.toolTitle)}</h2>
			<p className={site.hubNote}>{pick(hub.toolNote)}</p>
			<ToolWidget tool={hub.tool} industryName={industryName} />
		</div>
	);
	const checklist = (
		<div key="checklist" className={site.hubBlock}>
			<h2 className={site.hubTitle}>
				{pick(L("Checklist tự kiểm tra", "Self-check checklist"))}{" "}
				<span className={site.hubProgress}>
					{done}/{hub.checklist.length}
				</span>
			</h2>
			<ul className={site.hubChecklist}>
				{hub.checklist.map((item, index) => (
					<li key={item.vi}>
						<label>
							<input
								type="checkbox"
								checked={Boolean(checked[index])}
								onChange={(event) =>
									setChecked((current) => {
										const next = [...current];
										next[index] = event.target.checked;
										return next;
									})
								}
							/>
							<span>{pick(item)}</span>
						</label>
					</li>
				))}
			</ul>
		</div>
	);
	const side = (
		<div key="side" className={site.hubBlock}>
			<h2 className={site.hubTitle}>{pick(hub.sideTitle)}</h2>
			<div className={site.hubSideGrid}>
				{hub.articles.map((article) => (
					<article key={article.slug} className={site.hubSideCard}>
						<h3>
							<Link href={`/bai-viet/${article.slug}`}>{pick(article.title)}</Link>
						</h3>
						<p>{pick(article.excerpt)}</p>
						{article.source ? (
							<p className={site.hubSource}>
								{pick(L("Nguồn tham khảo: ", "Source: "))}
								<a href={article.source.url} target="_blank" rel="noopener noreferrer">
									{article.source.label}
								</a>
								{article.updated ? ` · ${pick(L("cập nhật", "updated"))} ${article.updated}` : ""}
							</p>
						) : null}
						<Link href={`/bai-viet/${article.slug}`} className={site.hubReadMore}>
							{pick(L("Đọc tiếp", "Read more"))} →
						</Link>
					</article>
				))}
			</div>
		</div>
	);

	// Section order is part of each industry's identity: listing and
	// newsroom customers act on tools/news first; booking industries
	// decide by slot; lookbook industries browse benefits visually.
	const order: Record<IndustryHub["variant"], React.ReactNode[]> = {
		listing: [tool, benefits, side, pains, checklist],
		newsroom: [side, benefits, tool, pains, checklist],
		booking: [benefits, tool, pains, side, checklist],
		menu: [benefits, tool, side, pains, checklist],
		lookbook: [benefits, side, tool, pains, checklist],
		catalog: [benefits, pains, tool, side, checklist],
		care: [benefits, checklist, pains, tool, side],
		platform: [benefits, pains, tool, checklist, side],
	};

	return (
		<section className={`${styles.section} ${site.hubSection}`} data-variant={hub.variant}>
			<div className={styles.container}>
				<p className={site.hubHeroNote}>{pick(hub.heroNote)}</p>
				{order[hub.variant]}
			</div>
		</section>
	);
}
