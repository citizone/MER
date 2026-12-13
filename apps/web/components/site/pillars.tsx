"use client";

/**
 * Public views for MER Tech and MER Market (MER Ăn Vặt + MER Rao
 * Vặt). All sellable/listable content arrives from the MER Platform
 * admin through the public content API (parsed in pillars-data.ts);
 * these views only render what the admin published. With nothing
 * published yet each page still carries its categories, services,
 * how-it-works, FAQ and contact/order paths, and the listing area
 * shows an honest empty state instead of invented items.
 *
 * Bilingual copy lives beside the views as { vi, en } pairs (the
 * content.ts pattern); the visitor language comes from useLanguage.
 * Search/filter/sort run client-side with the MER normalization
 * standard (diacritics/case/whitespace-insensitive), no reload.
 */
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import pillar from "./pillars.module.css";
import { useLanguage } from "./language";
import { PageHero, SectionHead, ZALO_URL } from "./ui";
import { ListingForm, OrderForm } from "./pillar-forms";
import {
	CLASSIFIED_CATEGORIES,
	CONDITION_LABELS,
	FOOD_CATEGORIES,
	PILLARS,
	STOCK_LABELS,
	TECH_CATEGORIES,
	categoryOf,
	formatVnd,
	itemCover,
	matchesPillarSearch,
	selectPillarItems,
	type ClassifiedListing,
	type FoodItem,
	type Localized,
	type PillarCategory,
	type PillarItemBase,
	type TechProduct,
} from "./pillars-data";

const TECH_IMAGE = "/images/mer-wide-img-electronics.svg";
const FOOD_IMAGE = "/images/mer-wide-img-cafe-fnb.svg";
const MARKET_IMAGE = "/images/mer-wide-img-classifieds.svg";

type SortKey = "featured" | "price-asc" | "price-desc" | "title";

function sortItems<T extends PillarItemBase>(items: T[], sort: SortKey): T[] {
	const sorted = [...items];
	if (sort === "price-asc" || sort === "price-desc") {
		const direction = sort === "price-asc" ? 1 : -1;
		sorted.sort((a, b) => {
			if (a.priceVnd === null && b.priceVnd === null) return 0;
			if (a.priceVnd === null) return 1;
			if (b.priceVnd === null) return -1;
			return (a.priceVnd - b.priceVnd) * direction;
		});
	} else if (sort === "title") {
		sorted.sort((a, b) => a.title.localeCompare(b.title));
	}
	return sorted;
}

function syncCategoryQuery(category: string) {
	if (typeof window === "undefined") return;
	const url = new URL(window.location.href);
	if (category && category !== "all")
		url.searchParams.set("danh-muc", category);
	else url.searchParams.delete("danh-muc");
	window.history.replaceState(null, "", url.toString());
}

function scrollToId(id: string) {
	document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

function Section({
	id,
	tint = false,
	children,
}: {
	id?: string;
	tint?: boolean;
	children: React.ReactNode;
}) {
	return (
		<section
			id={id}
			className={`${styles.section} ${tint ? styles.sectionTint : ""}`}
		>
			<div className={styles.container}>{children}</div>
		</section>
	);
}

function CategoryGrid({
	categories,
	active,
	counts,
	countNoun,
	onSelect,
}: {
	categories: PillarCategory[];
	active: string;
	counts: Map<string, number>;
	countNoun: Localized;
	onSelect: (slug: string) => void;
}) {
	const { pick } = useLanguage();
	const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
	return (
		<ul className={pillar.categoryGrid} data-count={categories.length}>
			{categories.map((category) => {
				const count = counts.get(category.slug) ?? 0;
				const isActive = active === category.slug;
				return (
					<li key={category.slug}>
						<button
							type="button"
							className={`${pillar.categoryCard} ${isActive ? pillar.categoryCardActive : ""}`}
							aria-pressed={isActive}
							onClick={() =>
								onSelect(isActive ? "all" : category.slug)
							}
						>
							<span className={pillar.categoryMedia}>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={category.image}
									alt={pick(category.label)}
									width={800}
									height={450}
									loading="lazy"
								/>
							</span>
							<span className={pillar.categoryBody}>
								<strong>{pick(category.label)}</strong>
								<span>{pick(category.desc)}</span>
								<span className={pillar.categoryMeta}>
									{total > 0
										? `${count} ${pick(countNoun)} →`
										: `${pick({ vi: "Xem danh mục", en: "Browse category" })} →`}
								</span>
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}

function EmptyState({
	image,
	title,
	text,
	children,
}: {
	image: string;
	title: Localized;
	text: Localized;
	children?: React.ReactNode;
}) {
	const { pick } = useLanguage();
	return (
		<div className={pillar.empty}>
			<span className={pillar.emptyMedia}>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={image}
					alt=""
					width={1200}
					height={514}
					loading="lazy"
				/>
			</span>
			<div className={pillar.emptyBody}>
				<h3>{pick(title)}</h3>
				<p>{pick(text)}</p>
				<div className={pillar.emptyActions}>
					<a
						className={styles.btnGold}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pick({
							vi: "Nhắn Zalo cho MER",
							en: "Message MER on Zalo",
						})}
					</a>
					{children}
				</div>
			</div>
		</div>
	);
}

function ItemCard({
	href,
	item,
	categories,
	fallbackImage,
	badges,
	meta,
	priceSuffix,
	compareAtPriceVnd,
}: {
	href: string;
	item: PillarItemBase;
	categories: PillarCategory[];
	fallbackImage: string;
	badges: React.ReactNode;
	meta: string[];
	priceSuffix?: string;
	compareAtPriceVnd?: number | null;
}) {
	const { pick } = useLanguage();
	const category = categoryOf(categories, item.category);
	return (
		<article className={pillar.card}>
			<Link href={href} aria-label={item.title}>
				<span className={pillar.cardMedia}>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={itemCover(item, categories, fallbackImage)}
						alt={item.title}
						width={800}
						height={600}
						loading="lazy"
					/>
					{badges ? (
						<span className={pillar.badgeRow}>{badges}</span>
					) : null}
				</span>
				<span className={pillar.cardBody}>
					{category ? (
						<span className={pillar.cardCategory}>
							{pick(category.label)}
						</span>
					) : null}
					<span className={pillar.cardTitle}>{item.title}</span>
					{item.summary ? (
						<span className={pillar.cardSummary}>
							{item.summary}
						</span>
					) : null}
					{meta.length > 0 ? (
						<span className={pillar.cardMeta}>
							{meta.map((entry) => (
								<span key={entry}>{entry}</span>
							))}
						</span>
					) : null}
					{item.tags.length > 0 ? (
						<span className={pillar.tagRow}>
							{item.tags.slice(0, 4).map((tag) => (
								<span key={tag} className={pillar.tag}>
									{tag}
								</span>
							))}
						</span>
					) : null}
					<span className={pillar.priceRow}>
						{item.priceVnd ? (
							<>
								<span className={pillar.price}>
									{formatVnd(item.priceVnd)}
									{priceSuffix ? ` ${priceSuffix}` : ""}
								</span>
								{compareAtPriceVnd &&
								compareAtPriceVnd > item.priceVnd ? (
									<span className={pillar.comparePrice}>
										{formatVnd(compareAtPriceVnd)}
									</span>
								) : null}
							</>
						) : (
							<span className={pillar.priceAsk}>
								{pick({
									vi: "Liên hệ để biết giá",
									en: "Contact for price",
								})}
							</span>
						)}
					</span>
				</span>
			</Link>
		</article>
	);
}

function labelOf(
	labels: Record<string, Localized>,
	key: string,
	pick: (value: Localized) => string,
): string {
	if (!key) return "";
	const label = labels[key];
	return label ? pick(label) : key;
}

function stockBadge(status: string, pick: (value: Localized) => string) {
	const label = STOCK_LABELS[status];
	if (!label) return null;
	const tone =
		status === "in-stock"
			? pillar.badgeOk
			: status === "out-of-stock"
				? pillar.badgeOut
				: pillar.badgeWarn;
	return <span className={`${pillar.badge} ${tone}`}>{pick(label)}</span>;
}

function conditionBadge(condition: string, pick: (value: Localized) => string) {
	if (!condition) return null;
	const label = CONDITION_LABELS[condition];
	return (
		<span className={pillar.badge}>{label ? pick(label) : condition}</span>
	);
}

function featuredBadge(featured: boolean, pick: (value: Localized) => string) {
	if (!featured) return null;
	return (
		<span className={`${pillar.badge} ${pillar.badgeFeatured}`}>
			{pick({ vi: "Nổi bật", en: "Featured" })}
		</span>
	);
}

export function TechCard({ product }: { product: TechProduct }) {
	const { pick } = useLanguage();
	return (
		<ItemCard
			href={`/mer-tech/${product.slug}`}
			item={product}
			categories={TECH_CATEGORIES}
			fallbackImage={TECH_IMAGE}
			compareAtPriceVnd={product.compareAtPriceVnd}
			badges={
				<>
					{stockBadge(product.stockStatus, pick)}
					{conditionBadge(product.condition, pick)}
					{featuredBadge(product.featured, pick)}
				</>
			}
			meta={[
				...(product.brand ? [product.brand] : []),
				...(product.warranty
					? [
							`${pick({ vi: "Bảo hành", en: "Warranty" })}: ${product.warranty}`,
						]
					: []),
			]}
		/>
	);
}

export function FoodCard({ item }: { item: FoodItem }) {
	const { pick } = useLanguage();
	return (
		<ItemCard
			href={`/mer-market/an-vat/${item.slug}`}
			item={item}
			categories={FOOD_CATEGORIES}
			fallbackImage={FOOD_IMAGE}
			priceSuffix={item.unit ? `/ ${item.unit}` : undefined}
			badges={
				<>
					{item.available === true ? (
						<span className={`${pillar.badge} ${pillar.badgeOk}`}>
							{pick({
								vi: "Đang nhận đặt",
								en: "Available to order",
							})}
						</span>
					) : item.available === false ? (
						<span className={`${pillar.badge} ${pillar.badgeOut}`}>
							{pick({ vi: "Tạm hết", en: "Temporarily out" })}
						</span>
					) : null}
					{featuredBadge(item.featured, pick)}
				</>
			}
			meta={
				item.unit
					? [`${pick({ vi: "Đơn vị", en: "Unit" })}: ${item.unit}`]
					: []
			}
		/>
	);
}

export function ListingCard({ listing }: { listing: ClassifiedListing }) {
	const { pick } = useLanguage();
	return (
		<ItemCard
			href={`/mer-market/rao-vat/${listing.slug}`}
			item={listing}
			categories={CLASSIFIED_CATEGORIES}
			fallbackImage={MARKET_IMAGE}
			badges={
				<>
					{conditionBadge(listing.condition, pick)}
					{featuredBadge(listing.featured, pick)}
				</>
			}
			meta={[
				...(listing.area ? [listing.area] : []),
				...(listing.sellerLabel ? [listing.sellerLabel] : []),
			]}
		/>
	);
}

function InfoGrid({
	items,
	numbered = false,
}: {
	items: { title: Localized; text: Localized }[];
	numbered?: boolean;
}) {
	const { pick } = useLanguage();
	return (
		<ul className={pillar.infoGrid}>
			{items.map((item, index) => (
				<li key={item.title.vi}>
					<div className={pillar.infoCard}>
						{numbered ? (
							<span className={pillar.stepNumber}>
								{index + 1}
							</span>
						) : null}
						<h3>{pick(item.title)}</h3>
						<p>{pick(item.text)}</p>
					</div>
				</li>
			))}
		</ul>
	);
}

function FaqSection({
	title,
	items,
}: {
	title: Localized;
	items: { q: Localized; a: Localized }[];
}) {
	const { pick } = useLanguage();
	return (
		<>
			<SectionHead
				kicker="FAQ"
				title={pick(title)}
				lead={pick({
					vi: "Chưa rõ điều gì, nhắn Zalo cho MER để được trả lời trực tiếp.",
					en: "Anything unclear, message MER on Zalo for a direct answer.",
				})}
			/>
			<ul className={pillar.faqList}>
				{items.map((item) => (
					<li key={item.q.vi} className={pillar.faqItem}>
						<details>
							<summary>{pick(item.q)}</summary>
							<p>{pick(item.a)}</p>
						</details>
					</li>
				))}
			</ul>
		</>
	);
}

function RelatedLinks({
	links,
}: {
	links: { href: string; label: Localized }[];
}) {
	const { pick } = useLanguage();
	return (
		<nav
			className={pillar.linkRow}
			aria-label={pick({ vi: "Liên kết liên quan", en: "Related links" })}
		>
			{links.map((link) => (
				<Link
					key={link.href}
					href={link.href}
					className={pillar.relatedLink}
				>
					{pick(link.label)} →
				</Link>
			))}
		</nav>
	);
}

function ToolbarSelect({
	label,
	value,
	onChange,
	options,
}: {
	label: Localized;
	value: string;
	onChange: (value: string) => void;
	options: { value: string; label: string }[];
}) {
	const { pick } = useLanguage();
	return (
		<label>
			<span>{pick(label)}</span>
			<select
				value={value}
				onChange={(event) => onChange(event.target.value)}
			>
				{options.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
		</label>
	);
}

function sortOptions(pick: (value: Localized) => string) {
	return [
		{
			value: "featured",
			label: pick({ vi: "Nổi bật trước", en: "Featured first" }),
		},
		{
			value: "price-asc",
			label: pick({ vi: "Giá thấp đến cao", en: "Price: low to high" }),
		},
		{
			value: "price-desc",
			label: pick({ vi: "Giá cao đến thấp", en: "Price: high to low" }),
		},
		{ value: "title", label: pick({ vi: "Tên A–Z", en: "Name A–Z" }) },
	];
}

function useCategoryFilter(
	initialCategory: string | undefined,
	categories: PillarCategory[],
) {
	const valid = (slug: string | undefined): string =>
		slug && categories.some((category) => category.slug === slug)
			? slug
			: "all";
	const [category, setCategoryState] = useState<string>(
		valid(initialCategory),
	);
	useEffect(() => {
		setCategoryState(valid(initialCategory));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [initialCategory]);
	const setCategory = (slug: string) => {
		setCategoryState(slug);
		syncCategoryQuery(slug);
	};
	return [category, setCategory] as const;
}

function categoryCounts<T extends PillarItemBase>(
	items: T[],
): Map<string, number> {
	const counts = new Map<string, number>();
	for (const item of items) {
		counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
	}
	return counts;
}

function searchHaystack(
	item: PillarItemBase,
	categories: PillarCategory[],
	extra: string[],
): string {
	const category = categoryOf(categories, item.category);
	return [
		item.title,
		item.summary,
		category?.label.vi ?? "",
		category?.label.en ?? "",
		...item.tags,
		...extra,
	].join(" ");
}

/* ------------------------------------------------------------------ */
/* MER Tech                                                            */
/* ------------------------------------------------------------------ */

const TECH_SERVICES = [
	{
		title: { vi: "Build PC theo nhu cầu", en: "Custom PC builds" },
		text: {
			vi: "Cho MER biết bạn chơi game gì, làm việc gì và ngân sách bao nhiêu — MER lên cấu hình cân đối, báo giá rõ từng linh kiện trước khi lắp.",
			en: "Tell MER your games, workload and budget — we spec a balanced build and quote every component before assembly.",
		},
	},
	{
		title: { vi: "Nâng cấp máy cũ", en: "Upgrades for older machines" },
		text: {
			vi: "Thêm RAM, thay SSD, nâng VGA hay vệ sinh tra keo tản nhiệt để máy cũ chạy mượt trở lại thay vì mua mới tốn kém.",
			en: "More RAM, an SSD swap, a GPU upgrade or a thermal repaste to make an older machine feel fast again.",
		},
	},
	{
		title: { vi: "Sửa chữa & kiểm tra", en: "Repair & diagnostics" },
		text: {
			vi: "Máy không lên nguồn, lỗi màn hình, pin chai, quạt kêu — MER kiểm tra, báo lỗi và chi phí rõ ràng trước khi sửa.",
			en: "No power, screen faults, worn batteries, noisy fans — MER diagnoses and quotes clearly before repairing.",
		},
	},
	{
		title: { vi: "Thu cũ đổi mới", en: "Trade-ins" },
		text: {
			vi: "Gửi thông tin máy cũ của bạn, MER định giá và bù trừ khi bạn lên đời laptop, PC hoặc điện thoại mới.",
			en: "Send your current device details and MER will value it toward a newer laptop, PC or phone.",
		},
	},
];

const TECH_STEPS = [
	{
		title: {
			vi: "Chọn sản phẩm hoặc ghi nhu cầu",
			en: "Pick a product or describe your need",
		},
		text: {
			vi: "Xem danh sách đang đăng bên dưới, hoặc gửi form/Zalo mô tả nhu cầu và ngân sách nếu chưa thấy món phù hợp.",
			en: "Browse the listings below, or send the form/Zalo message describing your need and budget.",
		},
	},
	{
		title: {
			vi: "MER xác nhận hàng và giá",
			en: "MER confirms stock and price",
		},
		text: {
			vi: "MER kiểm tra tồn kho thật và báo lại giá, tình trạng, bảo hành qua điện thoại hoặc Zalo trước khi chốt đơn.",
			en: "MER checks real stock and confirms price, condition and warranty by phone or Zalo before finalising.",
		},
	},
	{
		title: { vi: "Nhận hàng và kiểm tra", en: "Receive and inspect" },
		text: {
			vi: "Nhận tại Sài Gòn hoặc giao tận nơi theo thỏa thuận khi xác nhận; kiểm tra máy và phụ kiện ngay lúc nhận.",
			en: "Pick up in Saigon or get delivery as agreed at confirmation; inspect the device and accessories on receipt.",
		},
	},
	{
		title: {
			vi: "Bảo hành và hỗ trợ sau bán",
			en: "Warranty and after-sales support",
		},
		text: {
			vi: "Chính sách bảo hành ghi rõ theo từng sản phẩm; có vấn đề cứ nhắn MER để được hướng dẫn xử lý.",
			en: "Warranty terms are stated per product; message MER any time you need help after the sale.",
		},
	},
];

const TECH_FAQ = [
	{
		q: {
			vi: "Giá trên trang đã gồm bảo hành chưa?",
			en: "Does the listed price include warranty?",
		},
		a: {
			vi: "Mỗi sản phẩm ghi rõ tình trạng và bảo hành ngay trên thẻ và trang chi tiết. Khi xác nhận đơn, MER nhắc lại đầy đủ để bạn không bị bất ngờ.",
			en: "Each product states its condition and warranty on the card and detail page, and MER repeats it at confirmation so there are no surprises.",
		},
	},
	{
		q: {
			vi: "Chưa thấy sản phẩm mình cần thì sao?",
			en: "What if my product is not listed?",
		},
		a: {
			vi: "Danh sách trên trang là hàng MER đang đăng bán; kho còn nhiều món chưa kịp đăng. Gửi form hoặc nhắn Zalo mô tả nhu cầu, MER kiểm tra và báo lại.",
			en: "The page lists what MER has published; more stock is not listed yet. Send the form or a Zalo message and MER will check for you.",
		},
	},
	{
		q: {
			vi: "MER có build PC theo ngân sách không?",
			en: "Can MER build a PC to my budget?",
		},
		a: {
			vi: "Có. Bạn cho biết nhu cầu (game, đồ họa, văn phòng) và ngân sách, MER lên cấu hình cân đối và báo giá từng linh kiện trước khi lắp.",
			en: "Yes. Share your use case (gaming, design, office) and budget, and MER specs a balanced build with per-component pricing first.",
		},
	},
	{
		q: {
			vi: "Máy đã qua sử dụng có được kiểm tra không?",
			en: "Are used devices checked?",
		},
		a: {
			vi: "Máy cũ bán tại MER Tech đều qua kiểm tra chức năng và ghi rõ tình trạng trên trang. Bạn kiểm tra lại máy khi nhận trước khi thanh toán phần còn lại theo thỏa thuận.",
			en: "Used devices at MER Tech are function-checked with condition stated on the page, and you inspect the device on receipt.",
		},
	},
	{
		q: {
			vi: "Thanh toán và giao hàng thế nào?",
			en: "How do payment and delivery work?",
		},
		a: {
			vi: "MER xác nhận đơn, giá và cách giao với bạn trước; thanh toán theo thỏa thuận khi chốt đơn. Đừng chuyển tiền cho bất kỳ ai mạo danh MER ngoài kênh Zalo và số điện thoại công khai trên trang này.",
			en: "MER confirms the order, price and delivery with you first; payment follows that agreement. Never transfer money to anyone impersonating MER outside the public Zalo/phone on this site.",
		},
	},
];

export function TechView({
	products,
	initialCategory,
}: {
	products: TechProduct[];
	initialCategory?: string;
}) {
	const { pick, language } = useLanguage();
	const selected = useMemo(
		() => selectPillarItems(products, language),
		[products, language],
	);
	const [category, setCategory] = useCategoryFilter(
		initialCategory,
		TECH_CATEGORIES,
	);
	const [query, setQuery] = useState("");
	const [brand, setBrand] = useState("all");
	const [condition, setCondition] = useState("all");
	const [sort, setSort] = useState<SortKey>("featured");

	const brands = useMemo(
		() =>
			[
				...new Set(selected.map((item) => item.brand).filter(Boolean)),
			].sort(),
		[selected],
	);
	const conditions = useMemo(
		() => [
			...new Set(selected.map((item) => item.condition).filter(Boolean)),
		],
		[selected],
	);
	const counts = useMemo(() => categoryCounts(selected), [selected]);

	const filtered = useMemo(
		() =>
			sortItems(
				selected.filter(
					(item) =>
						(category === "all" || item.category === category) &&
						(brand === "all" || item.brand === brand) &&
						(condition === "all" || item.condition === condition) &&
						matchesPillarSearch(
							searchHaystack(item, TECH_CATEGORIES, [item.brand]),
							query,
						),
				),
				sort,
			),
		[selected, category, brand, condition, query, sort],
	);

	const clearFilters = () => {
		setCategory("all");
		setQuery("");
		setBrand("all");
		setCondition("all");
		setSort("featured");
	};

	return (
		<>
			<PageHero
				kicker="MER Tech"
				title={pick({
					vi: "Linh kiện, laptop, PC & thiết bị số",
					en: "Components, laptops, PCs & devices",
				})}
				lead={pick({
					vi: "Mảng công nghệ của MER: linh kiện, laptop, PC, máy bàn, điện thoại và máy tính bảng — tư vấn đúng cấu hình, giá và tình trạng rõ ràng, kèm build máy, nâng cấp và sửa chữa tại Sài Gòn.",
					en: "MER's technology arm: components, laptops, PCs, desktops, phones and tablets — honest configuration advice, clear prices and condition, plus builds, upgrades and repairs in Saigon.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ label: "MER Tech" },
				]}
				visualSlug="mer-tech"
				visualSrc={TECH_IMAGE}
				visualAlt="MER Tech"
			>
				<div className={pillar.heroActions}>
					<button
						type="button"
						className={styles.btnGold}
						onClick={() => scrollToId("danh-sach")}
					>
						{pick({
							vi: "Xem sản phẩm đang đăng",
							en: "Browse listed products",
						})}
					</button>
					<button
						type="button"
						className={styles.btnBrown}
						onClick={() => scrollToId("dat-hang")}
					>
						{pick({
							vi: "Đặt hàng / hỏi hàng",
							en: "Order or ask",
						})}
					</button>
					<a
						className={styles.btnBrown}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pick({ vi: "Nhắn Zalo", en: "Message on Zalo" })}
					</a>
				</div>
			</PageHero>

			<Section>
				<SectionHead
					kicker={pick({ vi: "Danh mục", en: "Categories" })}
					title={pick({
						vi: "Bạn đang cần thiết bị nào?",
						en: "What device do you need?",
					})}
					lead={pick({
						vi: "Bấm vào một danh mục để lọc danh sách sản phẩm bên dưới.",
						en: "Tap a category to filter the product list below.",
					})}
				/>
				<CategoryGrid
					categories={TECH_CATEGORIES}
					active={category}
					counts={counts}
					countNoun={{
						vi: "sản phẩm đang đăng",
						en: "listed products",
					}}
					onSelect={(slug) => {
						setCategory(slug);
						scrollToId("danh-sach");
					}}
				/>
			</Section>

			<Section id="danh-sach" tint>
				<SectionHead
					kicker={pick({ vi: "Sản phẩm", en: "Products" })}
					title={pick({
						vi: "Sản phẩm MER Tech đang đăng",
						en: "Products listed at MER Tech",
					})}
					lead={pick({
						vi: "Giá, tình trạng và bảo hành do MER đăng trực tiếp từ hệ thống quản trị. Chưa thấy món cần tìm, cứ gửi nhu cầu — kho còn nhiều hàng chưa đăng.",
						en: "Prices, condition and warranty are published by MER from its own admin. If your item is not here, send your need — more stock is unlisted.",
					})}
				/>
				<div className={pillar.toolbar}>
					<label className={pillar.toolbarSearch}>
						<span>{pick({ vi: "Tìm kiếm", en: "Search" })}</span>
						<input
							type="search"
							placeholder={pick({
								vi: "Tên sản phẩm, thương hiệu, từ khóa… (gõ không dấu vẫn tìm được)",
								en: "Product, brand, keyword…",
							})}
							value={query}
							onChange={(event) => setQuery(event.target.value)}
						/>
					</label>
					<ToolbarSelect
						label={{ vi: "Danh mục", en: "Category" }}
						value={category}
						onChange={setCategory}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Tất cả danh mục",
									en: "All categories",
								}),
							},
							...TECH_CATEGORIES.map((item) => ({
								value: item.slug,
								label: pick(item.label),
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Thương hiệu", en: "Brand" }}
						value={brand}
						onChange={setBrand}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Mọi thương hiệu",
									en: "All brands",
								}),
							},
							...brands.map((item) => ({
								value: item,
								label: item,
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Tình trạng", en: "Condition" }}
						value={condition}
						onChange={setCondition}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Mọi tình trạng",
									en: "Any condition",
								}),
							},
							...conditions.map((item) => ({
								value: item,
								label: CONDITION_LABELS[item]
									? pick(CONDITION_LABELS[item])
									: item,
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Sắp xếp", en: "Sort" }}
						value={sort}
						onChange={(value) => setSort(value as SortKey)}
						options={sortOptions(pick)}
					/>
				</div>
				{selected.length > 0 ? (
					<p className={pillar.resultMeta} role="status">
						{pick({
							vi: `Đang hiển thị ${filtered.length} / ${selected.length} sản phẩm`,
							en: `Showing ${filtered.length} / ${selected.length} products`,
						})}
					</p>
				) : null}
				{filtered.length > 0 ? (
					<ul className={pillar.cardGrid}>
						{filtered.map((product) => (
							<li key={product.slug}>
								<TechCard product={product} />
							</li>
						))}
					</ul>
				) : selected.length === 0 ? (
					<EmptyState
						image={TECH_IMAGE}
						title={{
							vi: "MER đang cập nhật sản phẩm",
							en: "MER is updating its product list",
						}}
						text={{
							vi: "Danh sách sản phẩm đang được MER đăng dần lên hệ thống. Nhắn Zalo để hỏi hàng và giá hôm nay, hoặc gửi form bên dưới mô tả nhu cầu — MER kiểm tra kho và báo lại cho bạn.",
							en: "Products are being published gradually. Message MER on Zalo for today's stock and prices, or send the form below describing your need.",
						}}
					>
						<button
							type="button"
							className={styles.btnBrown}
							onClick={() => scrollToId("dat-hang")}
						>
							{pick({
								vi: "Gửi nhu cầu của bạn",
								en: "Send your need",
							})}
						</button>
					</EmptyState>
				) : (
					<EmptyState
						image={TECH_IMAGE}
						title={{
							vi: "Chưa thấy sản phẩm khớp bộ lọc",
							en: "No product matches your filters",
						}}
						text={{
							vi: "Thử bỏ bớt điều kiện lọc, hoặc nhắn Zalo cho MER — món bạn cần có thể đang có trong kho nhưng chưa đăng lên trang.",
							en: "Try fewer filters, or message MER on Zalo — your item may be in stock but not listed yet.",
						}}
					>
						<button
							type="button"
							className={styles.btnBrown}
							onClick={clearFilters}
						>
							{pick({ vi: "Xóa bộ lọc", en: "Clear filters" })}
						</button>
					</EmptyState>
				)}
			</Section>

			<Section>
				<SectionHead
					kicker={pick({ vi: "Dịch vụ", en: "Services" })}
					title={pick({
						vi: "MER Tech làm gì cho bạn?",
						en: "What MER Tech does for you",
					})}
				/>
				<InfoGrid items={TECH_SERVICES} />
			</Section>

			<Section tint>
				<SectionHead
					kicker={pick({ vi: "Cách mua hàng", en: "How to buy" })}
					title={pick({
						vi: "Mua tại MER Tech theo 4 bước",
						en: "Buying from MER Tech in 4 steps",
					})}
				/>
				<InfoGrid items={TECH_STEPS} numbered />
			</Section>

			<Section id="dat-hang">
				<div className={pillar.orderLayout}>
					<OrderForm pillarKind="tech" items={selected} />
					<div className={pillar.infoCard}>
						<h3>
							{pick({
								vi: "Trước khi bạn thanh toán",
								en: "Before you pay",
							})}
						</h3>
						<p>
							{pick({
								vi: "MER luôn xác nhận tồn kho, giá cuối, tình trạng máy và bảo hành với bạn trước khi chốt đơn. Chỉ giao dịch qua Zalo và số điện thoại công khai của MER trên trang này; cảnh giác với tài khoản mạo danh yêu cầu chuyển tiền trước.",
								en: "MER always confirms stock, final price, condition and warranty before finalising. Only deal through MER's public Zalo/phone on this site, and beware impersonators asking for advance transfers.",
							})}
						</p>
						<RelatedLinks
							links={[
								{
									href: "/mer-market",
									label: {
										vi: "MER Market",
										en: "MER Market",
									},
								},
								{
									href: "/giai-phap/dien-thoai-dien-may",
									label: {
										vi: "Giải pháp website điện thoại, điện máy",
										en: "Phone & electronics store websites",
									},
								},
								{
									href: "/san-pham",
									label: {
										vi: "Hệ thống quản trị của MER",
										en: "MER management system",
									},
								},
							]}
						/>
					</div>
				</div>
			</Section>

			<Section tint>
				<FaqSection
					title={{
						vi: "Câu hỏi thường gặp về MER Tech",
						en: "MER Tech FAQ",
					}}
					items={TECH_FAQ}
				/>
			</Section>
		</>
	);
}

/* ------------------------------------------------------------------ */
/* MER Market hub                                                      */
/* ------------------------------------------------------------------ */

const MARKET_STEPS = [
	{
		title: { vi: "Chọn khu vực bạn cần", en: "Pick your area" },
		text: {
			vi: "Đói bụng thì vào MER Ăn Vặt đặt món; cần mua bán đồ cũ, tìm dịch vụ quanh nhà thì vào MER Rao Vặt xem tin hoặc đăng tin của bạn.",
			en: "Hungry? Order from MER Ăn Vặt. Buying or selling pre-owned goods or finding local services? Head to MER Rao Vặt.",
		},
	},
	{
		title: {
			vi: "MER xác nhận trước khi giao dịch",
			en: "MER confirms before any deal",
		},
		text: {
			vi: "Đơn món ăn được MER xác nhận món, tổng tiền và giờ giao. Tin rao vặt được kiểm tra và xác nhận với người đăng trước khi hiển thị.",
			en: "Food orders are confirmed for items, total and delivery time. Classified listings are checked and confirmed with the poster before going live.",
		},
	},
	{
		title: {
			vi: "Giao nhận và thanh toán rõ ràng",
			en: "Clear handover and payment",
		},
		text: {
			vi: "Kiểm tra món ăn khi nhận; với rao vặt, gặp trực tiếp, xem hàng rồi mới trả tiền — không chuyển khoản trước cho người lạ.",
			en: "Check your food on delivery; for classifieds, meet in person and inspect before paying — never transfer in advance to strangers.",
		},
	},
];

export function MarketView({
	food,
	listings,
}: {
	food: FoodItem[];
	listings: ClassifiedListing[];
}) {
	const { pick, language } = useLanguage();
	const selectedFood = useMemo(
		() => selectPillarItems(food, language),
		[food, language],
	);
	const selectedListings = useMemo(
		() => selectPillarItems(listings, language),
		[listings, language],
	);
	const featuredFood = (
		selectedFood.some((item) => item.featured)
			? selectedFood.filter((item) => item.featured)
			: selectedFood
	).slice(0, 6);
	const featuredListings = (
		selectedListings.some((item) => item.featured)
			? selectedListings.filter((item) => item.featured)
			: selectedListings
	).slice(0, 6);

	return (
		<>
			<PageHero
				kicker="MER Market"
				title={pick({
					vi: "Chợ online của MER: ăn vặt & rao vặt",
					en: "MER's online market: food & classifieds",
				})}
				lead={pick({
					vi: "MER Market gồm MER Ăn Vặt — đồ ăn, ăn vặt, hải sản, đặc sản và đồ uống giao tận nơi — và MER Rao Vặt, nơi đăng tin mua bán quanh bạn với tin được duyệt trước khi hiển thị.",
					en: "MER Market brings together MER Ăn Vặt — food, snacks, seafood, specialties and drinks delivered to you — and MER Rao Vặt, the local classifieds board where listings are reviewed before going live.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ label: "MER Market" },
				]}
				visualSlug="mer-market"
				visualSrc={MARKET_IMAGE}
				visualAlt="MER Market"
			>
				<div className={pillar.heroActions}>
					<Link href="/mer-market/an-vat" className={styles.btnGold}>
						{pick({ vi: "Vào MER Ăn Vặt", en: "Go to MER Ăn Vặt" })}
					</Link>
					<Link
						href="/mer-market/rao-vat"
						className={styles.btnBrown}
					>
						{pick({
							vi: "Vào MER Rao Vặt",
							en: "Go to MER Rao Vặt",
						})}
					</Link>
					<Link
						href="/mer-market/rao-vat#dang-tin"
						className={styles.btnBrown}
					>
						{pick({ vi: "Đăng tin rao vặt", en: "Post a listing" })}
					</Link>
				</div>
			</PageHero>

			<Section>
				<SectionHead
					kicker={pick({ vi: "Hai khu vực", en: "Two areas" })}
					title={pick({
						vi: "Hôm nay bạn cần gì ở chợ MER?",
						en: "What do you need from MER Market today?",
					})}
				/>
				<div className={pillar.splitGrid}>
					<article className={pillar.splitCard}>
						<Link
							href="/mer-market/an-vat"
							className={pillar.splitMedia}
							aria-label="MER Ăn Vặt"
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={FOOD_IMAGE}
								alt="MER Ăn Vặt"
								width={900}
								height={506}
								loading="lazy"
							/>
						</Link>
						<div className={pillar.splitBody}>
							<h3>MER Ăn Vặt</h3>
							<p>
								{pick({
									vi: "Đồ ăn vặt, món ăn nhà làm, hải sản rõ nguồn gốc, đặc sản vùng miền và đồ uống. Đặt qua form hoặc Zalo, MER xác nhận món và giờ giao trước khi chuẩn bị.",
									en: "Snacks, home-style dishes, traceable seafood, regional specialties and drinks. Order via form or Zalo; MER confirms items and delivery time first.",
								})}
							</p>
							<ul className={pillar.chipRow}>
								{FOOD_CATEGORIES.map((category) => (
									<li key={category.slug}>
										<Link
											className={pillar.chip}
											href={`/mer-market/an-vat?danh-muc=${category.slug}`}
										>
											{pick(category.label)}
										</Link>
									</li>
								))}
							</ul>
							<Link
								href="/mer-market/an-vat"
								className={pillar.splitCta}
							>
								{pick({
									vi: "Xem món và đặt hàng",
									en: "Browse and order",
								})}{" "}
								→
							</Link>
						</div>
					</article>
					<article className={pillar.splitCard}>
						<Link
							href="/mer-market/rao-vat"
							className={pillar.splitMedia}
							aria-label="MER Rao Vặt"
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={MARKET_IMAGE}
								alt="MER Rao Vặt"
								width={900}
								height={506}
								loading="lazy"
							/>
						</Link>
						<div className={pillar.splitBody}>
							<h3>MER Rao Vặt</h3>
							<p>
								{pick({
									vi: "Đăng tin và tìm mua điện tử, xe cộ, nhà đất, đồ gia dụng, thời trang, việc làm và dịch vụ quanh bạn. Mọi tin đều được MER duyệt trước khi hiển thị.",
									en: "Post and browse electronics, vehicles, property, home goods, fashion, jobs and local services. Every listing is reviewed by MER before going live.",
								})}
							</p>
							<ul className={pillar.chipRow}>
								{CLASSIFIED_CATEGORIES.map((category) => (
									<li key={category.slug}>
										<Link
											className={pillar.chip}
											href={`/mer-market/rao-vat?danh-muc=${category.slug}`}
										>
											{pick(category.label)}
										</Link>
									</li>
								))}
							</ul>
							<Link
								href="/mer-market/rao-vat"
								className={pillar.splitCta}
							>
								{pick({
									vi: "Xem tin và đăng tin",
									en: "Browse and post listings",
								})}{" "}
								→
							</Link>
						</div>
					</article>
				</div>
			</Section>

			<Section tint>
				<SectionHead
					kicker="MER Ăn Vặt"
					title={pick({
						vi: "Món nổi bật đang nhận đặt",
						en: "Featured dishes available to order",
					})}
					action={
						<Link
							href="/mer-market/an-vat"
							className={styles.btnBrown}
						>
							{pick({
								vi: "Xem tất cả món",
								en: "See all dishes",
							})}{" "}
							→
						</Link>
					}
				/>
				{featuredFood.length > 0 ? (
					<ul className={pillar.cardGrid}>
						{featuredFood.map((item) => (
							<li key={item.slug}>
								<FoodCard item={item} />
							</li>
						))}
					</ul>
				) : (
					<EmptyState
						image={FOOD_IMAGE}
						title={{
							vi: "MER đang cập nhật thực đơn",
							en: "MER is updating the menu",
						}}
						text={{
							vi: "Món ăn đang được MER đăng dần lên hệ thống. Nhắn Zalo để hỏi món và giá hôm nay, hoặc vào trang MER Ăn Vặt gửi yêu cầu đặt món theo nhu cầu của bạn.",
							en: "Dishes are being published gradually. Message MER on Zalo for today's menu and prices, or send an order request on the MER Ăn Vặt page.",
						}}
					>
						<Link
							href="/mer-market/an-vat#dat-mon"
							className={styles.btnBrown}
						>
							{pick({
								vi: "Gửi yêu cầu đặt món",
								en: "Send an order request",
							})}
						</Link>
					</EmptyState>
				)}
			</Section>

			<Section>
				<SectionHead
					kicker="MER Rao Vặt"
					title={pick({
						vi: "Tin rao vặt mới nhất",
						en: "Latest classified listings",
					})}
					action={
						<Link
							href="/mer-market/rao-vat"
							className={styles.btnBrown}
						>
							{pick({
								vi: "Xem tất cả tin",
								en: "See all listings",
							})}{" "}
							→
						</Link>
					}
				/>
				{featuredListings.length > 0 ? (
					<ul className={pillar.cardGrid}>
						{featuredListings.map((listing) => (
							<li key={listing.slug}>
								<ListingCard listing={listing} />
							</li>
						))}
					</ul>
				) : (
					<EmptyState
						image={MARKET_IMAGE}
						title={{
							vi: "Chưa có tin nào được duyệt hiển thị",
							en: "No approved listings yet",
						}}
						text={{
							vi: "MER Rao Vặt đang mở đăng tin: gửi tin của bạn, MER kiểm tra và liên hệ xác nhận trước khi tin hiển thị tại đây. Tin đầu tiên có thể là của bạn.",
							en: "MER Rao Vặt is open for submissions: send your listing and MER will review and confirm it before it appears here.",
						}}
					>
						<Link
							href="/mer-market/rao-vat#dang-tin"
							className={styles.btnBrown}
						>
							{pick({
								vi: "Đăng tin đầu tiên",
								en: "Post the first listing",
							})}
						</Link>
					</EmptyState>
				)}
			</Section>

			<Section tint>
				<SectionHead
					kicker={pick({ vi: "Cách hoạt động", en: "How it works" })}
					title={pick({
						vi: "Mua bán tại MER Market",
						en: "Trading on MER Market",
					})}
				/>
				<InfoGrid items={MARKET_STEPS} numbered />
				<RelatedLinks
					links={[
						{
							href: "/mer-tech",
							label: {
								vi: "MER Tech — linh kiện & thiết bị",
								en: "MER Tech — components & devices",
							},
						},
						{
							href: "/giai-phap/dang-tin-rao-vat",
							label: {
								vi: "Giải pháp website đăng tin rao vặt",
								en: "Classifieds website solutions",
							},
						},
						{
							href: "/giai-phap/fnb-dich-vu",
							label: {
								vi: "Giải pháp website F&B",
								en: "F&B website solutions",
							},
						},
					]}
				/>
			</Section>
		</>
	);
}

/* ------------------------------------------------------------------ */
/* MER Ăn Vặt                                                          */
/* ------------------------------------------------------------------ */

const FOOD_STEPS = [
	{
		title: {
			vi: "Chọn món hoặc ghi nhu cầu",
			en: "Pick dishes or describe your order",
		},
		text: {
			vi: "Xem thực đơn đang đăng, hoặc gửi form/Zalo ghi món, số lượng và thời gian bạn muốn nhận.",
			en: "Browse the published menu, or send the form/Zalo message with dishes, quantities and your preferred time.",
		},
	},
	{
		title: { vi: "MER xác nhận đơn", en: "MER confirms the order" },
		text: {
			vi: "MER kiểm tra món còn hay hết, báo tổng tiền gồm phí giao (nếu có) và giờ giao dự kiến trước khi chuẩn bị.",
			en: "MER checks availability and confirms the total including any delivery fee and the expected delivery time.",
		},
	},
	{
		title: { vi: "Chuẩn bị và giao tận nơi", en: "Prepared and delivered" },
		text: {
			vi: "Món được đóng gói kỹ, hải sản và đồ tươi giữ lạnh trong quá trình giao đến địa chỉ bạn cung cấp.",
			en: "Dishes are packed carefully; seafood and fresh items stay chilled on the way to your address.",
		},
	},
	{
		title: { vi: "Kiểm tra khi nhận", en: "Check on receipt" },
		text: {
			vi: "Bạn kiểm tra món khi nhận và thanh toán theo thỏa thuận lúc xác nhận đơn. Có vấn đề, nhắn MER ngay để xử lý.",
			en: "Check your items on receipt and pay as agreed at confirmation. Message MER right away if anything is wrong.",
		},
	},
];

const FOOD_FAQ = [
	{
		q: {
			vi: "Giá hải sản có cố định không?",
			en: "Are seafood prices fixed?",
		},
		a: {
			vi: "Hải sản tươi thay đổi theo ngày và theo mùa. Giá đăng trên trang là giá MER công bố tại thời điểm đăng; khi xác nhận đơn MER báo lại giá cuối để bạn chốt trước khi giao.",
			en: "Fresh seafood prices move daily and seasonally. Listed prices are what MER published; MER confirms the final price before delivery.",
		},
	},
	{
		q: {
			vi: "Đặt món trước bao lâu?",
			en: "How far ahead should I order?",
		},
		a: {
			vi: "Đồ ăn vặt đóng gói và đặc sản thường giao nhanh trong ngày tại khu vực MER phục vụ. Món chế biến và hải sản nên đặt sớm để MER chuẩn bị tươi nhất; giờ giao cụ thể được xác nhận khi chốt đơn.",
			en: "Packaged snacks and specialties usually deliver same-day in MER's service area. Prepared dishes and seafood are best ordered early; exact timing is confirmed with your order.",
		},
	},
	{
		q: {
			vi: "Phí giao hàng tính thế nào?",
			en: "How is the delivery fee calculated?",
		},
		a: {
			vi: "Phí giao phụ thuộc khoảng cách và kích thước đơn; MER báo rõ trong tổng tiền khi xác nhận, bạn đồng ý rồi MER mới chuẩn bị đơn.",
			en: "The fee depends on distance and order size; MER states it in the confirmed total before preparing anything.",
		},
	},
	{
		q: { vi: "Món hết hàng thì sao?", en: "What if a dish is sold out?" },
		a: {
			vi: "Món tạm hết được ghi rõ trên trang. Bạn có thể nhắn Zalo để MER báo khi có lại, hoặc chọn món tương tự MER gợi ý khi xác nhận đơn.",
			en: "Sold-out dishes are marked on the page. Message MER on Zalo to be notified, or accept a similar suggestion at confirmation.",
		},
	},
];

export function FoodView({
	items,
	initialCategory,
}: {
	items: FoodItem[];
	initialCategory?: string;
}) {
	const { pick, language } = useLanguage();
	const selected = useMemo(
		() => selectPillarItems(items, language),
		[items, language],
	);
	const [category, setCategory] = useCategoryFilter(
		initialCategory,
		FOOD_CATEGORIES,
	);
	const [query, setQuery] = useState("");
	const [availability, setAvailability] = useState("all");
	const [sort, setSort] = useState<SortKey>("featured");
	const counts = useMemo(() => categoryCounts(selected), [selected]);

	const filtered = useMemo(
		() =>
			sortItems(
				selected.filter(
					(item) =>
						(category === "all" || item.category === category) &&
						(availability === "all" ||
							(availability === "available" &&
								item.available === true) ||
							(availability === "unavailable" &&
								item.available === false)) &&
						matchesPillarSearch(
							searchHaystack(item, FOOD_CATEGORIES, [item.unit]),
							query,
						),
				),
				sort,
			),
		[selected, category, availability, query, sort],
	);

	const clearFilters = () => {
		setCategory("all");
		setQuery("");
		setAvailability("all");
		setSort("featured");
	};

	return (
		<>
			<PageHero
				kicker="MER Ăn Vặt · MER Market"
				title={pick({
					vi: "Đồ ăn vặt, hải sản & đặc sản giao tận nơi",
					en: "Snacks, seafood & specialties delivered",
				})}
				lead={pick({
					vi: "Khu ẩm thực của MER Market: ăn vặt, đồ ăn nhà làm, hải sản rõ nguồn gốc, đặc sản vùng miền và đồ uống. Đặt qua form hoặc Zalo, MER xác nhận món, tổng tiền và giờ giao trước khi chuẩn bị.",
					en: "MER Market's food area: snacks, home-style dishes, traceable seafood, regional specialties and drinks. Order via form or Zalo; MER confirms items, total and delivery time first.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-market", label: "MER Market" },
					{ label: "MER Ăn Vặt" },
				]}
				visualSlug="mer-an-vat"
				visualSrc={FOOD_IMAGE}
				visualAlt="MER Ăn Vặt"
			>
				<div className={pillar.heroActions}>
					<button
						type="button"
						className={styles.btnGold}
						onClick={() => scrollToId("thuc-don")}
					>
						{pick({ vi: "Xem thực đơn", en: "See the menu" })}
					</button>
					<button
						type="button"
						className={styles.btnBrown}
						onClick={() => scrollToId("dat-mon")}
					>
						{pick({ vi: "Đặt món ngay", en: "Order now" })}
					</button>
					<a
						className={styles.btnBrown}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pick({ vi: "Nhắn Zalo", en: "Message on Zalo" })}
					</a>
				</div>
			</PageHero>

			<Section>
				<SectionHead
					kicker={pick({ vi: "Danh mục", en: "Categories" })}
					title={pick({
						vi: "Hôm nay bạn thèm món gì?",
						en: "What are you craving today?",
					})}
					lead={pick({
						vi: "Bấm vào một danh mục để lọc thực đơn bên dưới.",
						en: "Tap a category to filter the menu below.",
					})}
				/>
				<CategoryGrid
					categories={FOOD_CATEGORIES}
					active={category}
					counts={counts}
					countNoun={{ vi: "món đang đăng", en: "listed dishes" }}
					onSelect={(slug) => {
						setCategory(slug);
						scrollToId("thuc-don");
					}}
				/>
			</Section>

			<Section id="thuc-don" tint>
				<SectionHead
					kicker={pick({ vi: "Thực đơn", en: "Menu" })}
					title={pick({
						vi: "Món MER Ăn Vặt đang nhận đặt",
						en: "Dishes MER Ăn Vặt is taking orders for",
					})}
					lead={pick({
						vi: "Giá và tình trạng món do MER đăng trực tiếp từ hệ thống quản trị. Hải sản báo lại giá cuối khi xác nhận đơn theo giá ngày.",
						en: "Prices and availability are published by MER from its own admin. Seafood final prices are confirmed with your order at the daily rate.",
					})}
				/>
				<div className={pillar.toolbar}>
					<label className={pillar.toolbarSearch}>
						<span>
							{pick({ vi: "Tìm món", en: "Search dishes" })}
						</span>
						<input
							type="search"
							placeholder={pick({
								vi: "Tên món, từ khóa… (gõ không dấu vẫn tìm được)",
								en: "Dish name, keyword…",
							})}
							value={query}
							onChange={(event) => setQuery(event.target.value)}
						/>
					</label>
					<ToolbarSelect
						label={{ vi: "Danh mục", en: "Category" }}
						value={category}
						onChange={setCategory}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Tất cả danh mục",
									en: "All categories",
								}),
							},
							...FOOD_CATEGORIES.map((item) => ({
								value: item.slug,
								label: pick(item.label),
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Tình trạng", en: "Availability" }}
						value={availability}
						onChange={setAvailability}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Mọi tình trạng",
									en: "Any status",
								}),
							},
							{
								value: "available",
								label: pick({
									vi: "Đang nhận đặt",
									en: "Available to order",
								}),
							},
							{
								value: "unavailable",
								label: pick({
									vi: "Tạm hết",
									en: "Temporarily out",
								}),
							},
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Sắp xếp", en: "Sort" }}
						value={sort}
						onChange={(value) => setSort(value as SortKey)}
						options={sortOptions(pick)}
					/>
				</div>
				{selected.length > 0 ? (
					<p className={pillar.resultMeta} role="status">
						{pick({
							vi: `Đang hiển thị ${filtered.length} / ${selected.length} món`,
							en: `Showing ${filtered.length} / ${selected.length} dishes`,
						})}
					</p>
				) : null}
				{filtered.length > 0 ? (
					<ul className={pillar.cardGrid}>
						{filtered.map((item) => (
							<li key={item.slug}>
								<FoodCard item={item} />
							</li>
						))}
					</ul>
				) : selected.length === 0 ? (
					<EmptyState
						image={FOOD_IMAGE}
						title={{
							vi: "MER đang cập nhật thực đơn",
							en: "MER is updating the menu",
						}}
						text={{
							vi: "Thực đơn đang được MER đăng dần lên hệ thống. Nhắn Zalo để hỏi món và giá hôm nay, hoặc gửi form bên dưới ghi món bạn muốn đặt — MER xác nhận lại ngay khi nhận được.",
							en: "The menu is being published gradually. Message MER on Zalo for today's dishes and prices, or send the form below with what you would like to order.",
						}}
					>
						<button
							type="button"
							className={styles.btnBrown}
							onClick={() => scrollToId("dat-mon")}
						>
							{pick({
								vi: "Gửi yêu cầu đặt món",
								en: "Send an order request",
							})}
						</button>
					</EmptyState>
				) : (
					<EmptyState
						image={FOOD_IMAGE}
						title={{
							vi: "Chưa thấy món khớp bộ lọc",
							en: "No dish matches your filters",
						}}
						text={{
							vi: "Thử bỏ bớt điều kiện lọc, hoặc nhắn Zalo cho MER để hỏi món ngoài thực đơn hôm nay.",
							en: "Try fewer filters, or message MER on Zalo about dishes beyond today's menu.",
						}}
					>
						<button
							type="button"
							className={styles.btnBrown}
							onClick={clearFilters}
						>
							{pick({ vi: "Xóa bộ lọc", en: "Clear filters" })}
						</button>
					</EmptyState>
				)}
			</Section>

			<Section>
				<SectionHead
					kicker={pick({
						vi: "Cách đặt món",
						en: "How ordering works",
					})}
					title={pick({
						vi: "Đặt món và giao hàng",
						en: "Ordering and delivery",
					})}
				/>
				<InfoGrid items={FOOD_STEPS} numbered />
			</Section>

			<Section id="dat-mon" tint>
				<div className={pillar.orderLayout}>
					<OrderForm pillarKind="food" items={selected} />
					<div className={pillar.infoCard}>
						<h3>
							{pick({
								vi: "Đặt món theo yêu cầu",
								en: "Custom orders",
							})}
						</h3>
						<p>
							{pick({
								vi: "Cần hải sản cho tiệc, đặc sản làm quà số lượng nhiều hoặc món ngoài thực đơn? Ghi rõ trong form hoặc nhắn Zalo, MER báo giá và thời gian chuẩn bị trước khi bạn quyết định.",
								en: "Seafood for a party, specialty gifts in quantity, or off-menu dishes? Note it in the form or on Zalo and MER will quote price and preparation time first.",
							})}
						</p>
						<RelatedLinks
							links={[
								{
									href: "/mer-market/rao-vat",
									label: {
										vi: "MER Rao Vặt",
										en: "MER Rao Vặt",
									},
								},
								{
									href: "/mer-tech",
									label: { vi: "MER Tech", en: "MER Tech" },
								},
								{
									href: "/giai-phap/fnb-dich-vu",
									label: {
										vi: "Giải pháp website F&B",
										en: "F&B website solutions",
									},
								},
							]}
						/>
					</div>
				</div>
			</Section>

			<Section>
				<FaqSection
					title={{
						vi: "Câu hỏi thường gặp về MER Ăn Vặt",
						en: "MER Ăn Vặt FAQ",
					}}
					items={FOOD_FAQ}
				/>
			</Section>
		</>
	);
}

/* ------------------------------------------------------------------ */
/* MER Rao Vặt                                                         */
/* ------------------------------------------------------------------ */

const LISTING_RULES = [
	{
		title: {
			vi: "Tin được duyệt trước khi hiển thị",
			en: "Listings are reviewed first",
		},
		text: {
			vi: "Mọi tin gửi lên đều vào hộp thư của MER, được kiểm tra nội dung và xác nhận với người đăng trước khi xuất hiện trên trang. Tin chưa duyệt sẽ không hiển thị.",
			en: "Every submission goes to the MER inbox, is checked and confirmed with the poster before appearing. Unreviewed listings never show.",
		},
	},
	{
		title: {
			vi: "Mô tả trung thực, giá rõ ràng",
			en: "Honest descriptions, clear prices",
		},
		text: {
			vi: "Ghi đúng tình trạng món đồ, thời gian đã dùng và giá mong muốn. Không đăng hàng cấm, hàng giả, hàng không rõ nguồn gốc hoặc thông tin sai lệch.",
			en: "State the real condition, usage time and asking price. No prohibited goods, counterfeits, unclear-origin items or misleading information.",
		},
	},
	{
		title: {
			vi: "Gặp trực tiếp, xem hàng rồi trả tiền",
			en: "Meet in person, inspect, then pay",
		},
		text: {
			vi: "Hẹn gặp nơi công cộng, kiểm tra hàng kỹ trước khi thanh toán. Không chuyển khoản đặt cọc cho người lạ và không bấm vào liên kết thanh toán lạ.",
			en: "Meet in a public place and inspect carefully before paying. Never send deposits to strangers or tap unfamiliar payment links.",
		},
	},
	{
		title: { vi: "MER không thu phí đăng tin", en: "Posting is free" },
		text: {
			vi: "Đăng tin tại MER Rao Vặt không mất phí. Ai yêu cầu bạn chuyển tiền để đăng tin, duyệt tin hay giữ hàng đều không phải MER.",
			en: "Posting on MER Rao Vặt is free. Anyone asking you to transfer money to post, approve or hold an item is not MER.",
		},
	},
];

export function ClassifiedView({
	listings,
	initialCategory,
}: {
	listings: ClassifiedListing[];
	initialCategory?: string;
}) {
	const { pick, language } = useLanguage();
	const selected = useMemo(
		() => selectPillarItems(listings, language),
		[listings, language],
	);
	const [category, setCategory] = useCategoryFilter(
		initialCategory,
		CLASSIFIED_CATEGORIES,
	);
	const [query, setQuery] = useState("");
	const [area, setArea] = useState("all");
	const [condition, setCondition] = useState("all");
	const [sort, setSort] = useState<SortKey>("featured");
	const counts = useMemo(() => categoryCounts(selected), [selected]);
	const areas = useMemo(
		() =>
			[
				...new Set(selected.map((item) => item.area).filter(Boolean)),
			].sort(),
		[selected],
	);
	const conditions = useMemo(
		() => [
			...new Set(selected.map((item) => item.condition).filter(Boolean)),
		],
		[selected],
	);

	const filtered = useMemo(
		() =>
			sortItems(
				selected.filter(
					(item) =>
						(category === "all" || item.category === category) &&
						(area === "all" || item.area === area) &&
						(condition === "all" || item.condition === condition) &&
						matchesPillarSearch(
							searchHaystack(item, CLASSIFIED_CATEGORIES, [
								item.area,
								item.sellerLabel,
							]),
							query,
						),
				),
				sort,
			),
		[selected, category, area, condition, query, sort],
	);

	const clearFilters = () => {
		setCategory("all");
		setQuery("");
		setArea("all");
		setCondition("all");
		setSort("featured");
	};

	return (
		<>
			<PageHero
				kicker="MER Rao Vặt · MER Market"
				title={pick({
					vi: "Đăng tin rao vặt, mua bán quanh bạn",
					en: "Classified listings, buying and selling near you",
				})}
				lead={pick({
					vi: "Chợ rao vặt của MER Market: điện tử, xe cộ, nhà đất, đồ gia dụng, thời trang, việc làm và dịch vụ. Đăng tin miễn phí, mọi tin được MER duyệt và xác nhận với người đăng trước khi hiển thị.",
					en: "MER Market's classifieds board: electronics, vehicles, property, home goods, fashion, jobs and services. Posting is free, and every listing is reviewed and confirmed before going live.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-market", label: "MER Market" },
					{ label: "MER Rao Vặt" },
				]}
				visualSlug="mer-rao-vat"
				visualSrc={MARKET_IMAGE}
				visualAlt="MER Rao Vặt"
			>
				<div className={pillar.heroActions}>
					<button
						type="button"
						className={styles.btnGold}
						onClick={() => scrollToId("danh-sach-tin")}
					>
						{pick({
							vi: "Xem tin đang đăng",
							en: "Browse listings",
						})}
					</button>
					<button
						type="button"
						className={styles.btnBrown}
						onClick={() => scrollToId("dang-tin")}
					>
						{pick({
							vi: "Đăng tin miễn phí",
							en: "Post a free listing",
						})}
					</button>
				</div>
			</PageHero>

			<Section>
				<SectionHead
					kicker={pick({ vi: "Danh mục", en: "Categories" })}
					title={pick({
						vi: "Bạn muốn mua hoặc bán gì?",
						en: "What do you want to buy or sell?",
					})}
					lead={pick({
						vi: "Bấm vào một danh mục để lọc tin bên dưới.",
						en: "Tap a category to filter the listings below.",
					})}
				/>
				<CategoryGrid
					categories={CLASSIFIED_CATEGORIES}
					active={category}
					counts={counts}
					countNoun={{ vi: "tin đang đăng", en: "live listings" }}
					onSelect={(slug) => {
						setCategory(slug);
						scrollToId("danh-sach-tin");
					}}
				/>
			</Section>

			<Section id="danh-sach-tin" tint>
				<SectionHead
					kicker={pick({ vi: "Tin đăng", en: "Listings" })}
					title={pick({
						vi: "Tin rao vặt đã được duyệt",
						en: "Approved classified listings",
					})}
					lead={pick({
						vi: "Chỉ những tin đã qua kiểm tra và xác nhận với người đăng mới hiển thị tại đây. Liên hệ trực tiếp người bán, gặp xem hàng rồi mới thanh toán.",
						en: "Only listings that passed review and poster confirmation appear here. Contact sellers directly, inspect in person, then pay.",
					})}
				/>
				<div className={pillar.toolbar}>
					<label className={pillar.toolbarSearch}>
						<span>
							{pick({ vi: "Tìm tin", en: "Search listings" })}
						</span>
						<input
							type="search"
							placeholder={pick({
								vi: "Món đồ, khu vực, từ khóa… (gõ không dấu vẫn tìm được)",
								en: "Item, area, keyword…",
							})}
							value={query}
							onChange={(event) => setQuery(event.target.value)}
						/>
					</label>
					<ToolbarSelect
						label={{ vi: "Danh mục", en: "Category" }}
						value={category}
						onChange={setCategory}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Tất cả danh mục",
									en: "All categories",
								}),
							},
							...CLASSIFIED_CATEGORIES.map((item) => ({
								value: item.slug,
								label: pick(item.label),
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Khu vực", en: "Area" }}
						value={area}
						onChange={setArea}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Mọi khu vực",
									en: "All areas",
								}),
							},
							...areas.map((item) => ({
								value: item,
								label: item,
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Tình trạng", en: "Condition" }}
						value={condition}
						onChange={setCondition}
						options={[
							{
								value: "all",
								label: pick({
									vi: "Mọi tình trạng",
									en: "Any condition",
								}),
							},
							...conditions.map((item) => ({
								value: item,
								label: CONDITION_LABELS[item]
									? pick(CONDITION_LABELS[item])
									: item,
							})),
						]}
					/>
					<ToolbarSelect
						label={{ vi: "Sắp xếp", en: "Sort" }}
						value={sort}
						onChange={(value) => setSort(value as SortKey)}
						options={sortOptions(pick)}
					/>
				</div>
				{selected.length > 0 ? (
					<p className={pillar.resultMeta} role="status">
						{pick({
							vi: `Đang hiển thị ${filtered.length} / ${selected.length} tin`,
							en: `Showing ${filtered.length} / ${selected.length} listings`,
						})}
					</p>
				) : null}
				{filtered.length > 0 ? (
					<ul className={pillar.cardGrid}>
						{filtered.map((listing) => (
							<li key={listing.slug}>
								<ListingCard listing={listing} />
							</li>
						))}
					</ul>
				) : selected.length === 0 ? (
					<EmptyState
						image={MARKET_IMAGE}
						title={{
							vi: "Chưa có tin nào được duyệt hiển thị",
							en: "No approved listings yet",
						}}
						text={{
							vi: "MER Rao Vặt đang mở đăng tin miễn phí. Gửi tin của bạn qua form bên dưới — MER kiểm tra và liên hệ xác nhận trước khi tin hiển thị tại đây.",
							en: "MER Rao Vặt is open for free submissions. Send your listing via the form below — MER reviews and confirms it before it appears here.",
						}}
					>
						<button
							type="button"
							className={styles.btnBrown}
							onClick={() => scrollToId("dang-tin")}
						>
							{pick({
								vi: "Đăng tin của bạn",
								en: "Post your listing",
							})}
						</button>
					</EmptyState>
				) : (
					<EmptyState
						image={MARKET_IMAGE}
						title={{
							vi: "Chưa thấy tin khớp bộ lọc",
							en: "No listing matches your filters",
						}}
						text={{
							vi: "Thử bỏ bớt điều kiện lọc, hoặc đăng tin tìm mua để người bán quanh bạn liên hệ.",
							en: "Try fewer filters, or post a wanted listing so nearby sellers can reach you.",
						}}
					>
						<button
							type="button"
							className={styles.btnBrown}
							onClick={clearFilters}
						>
							{pick({ vi: "Xóa bộ lọc", en: "Clear filters" })}
						</button>
					</EmptyState>
				)}
			</Section>

			<Section>
				<SectionHead
					kicker={pick({
						vi: "Quy định & an toàn",
						en: "Rules & safety",
					})}
					title={pick({
						vi: "Đăng tin và giao dịch an toàn",
						en: "Posting and trading safely",
					})}
				/>
				<InfoGrid items={LISTING_RULES} />
			</Section>

			<Section id="dang-tin" tint>
				<div className={pillar.orderLayout}>
					<ListingForm />
					<div className={pillar.infoCard}>
						<h3>
							{pick({
								vi: "Sau khi bạn gửi tin",
								en: "After you submit",
							})}
						</h3>
						<p>
							{pick({
								vi: "Tin vào hộp thư quản trị của MER ở trạng thái chờ duyệt. MER kiểm tra nội dung, liên hệ xác nhận qua số điện thoại bạn để lại, rồi mới đăng tin lên MER Rao Vặt. Nếu tin chưa đạt, MER sẽ cho bạn biết lý do để chỉnh sửa.",
								en: "Your listing enters the MER admin inbox as pending review. MER checks the content, confirms with you by phone, and only then publishes it on MER Rao Vặt. If it needs changes, MER will tell you why.",
							})}
						</p>
						<RelatedLinks
							links={[
								{
									href: "/mer-market/an-vat",
									label: {
										vi: "MER Ăn Vặt",
										en: "MER Ăn Vặt",
									},
								},
								{
									href: "/mer-tech",
									label: { vi: "MER Tech", en: "MER Tech" },
								},
								{
									href: "/giai-phap/dang-tin-rao-vat",
									label: {
										vi: "Giải pháp website đăng tin",
										en: "Classifieds website solutions",
									},
								},
							]}
						/>
					</div>
				</div>
			</Section>
		</>
	);
}

/* ------------------------------------------------------------------ */
/* Detail pages                                                        */
/* ------------------------------------------------------------------ */

function DetailBody({ body, summary }: { body: string; summary: string }) {
	const paragraphs = (body || summary)
		.split(/\n{2,}/)
		.map((paragraph) => paragraph.trim())
		.filter(Boolean);
	if (paragraphs.length === 0) return null;
	return (
		<div className={pillar.detailBody}>
			{paragraphs.map((paragraph, index) => (
				<p key={index}>
					{paragraph.split("\n").map((line, lineIndex) => (
						<React.Fragment key={lineIndex}>
							{lineIndex > 0 ? <br /> : null}
							{line}
						</React.Fragment>
					))}
				</p>
			))}
		</div>
	);
}

function SpecList({ rows }: { rows: { label: Localized; value: string }[] }) {
	const { pick } = useLanguage();
	const visible = rows.filter((row) => row.value.trim().length > 0);
	if (visible.length === 0) return null;
	return (
		<dl className={pillar.specList}>
			{visible.map((row) => (
				<div key={row.label.vi}>
					<dt>{pick(row.label)}</dt>
					<dd>{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

function TagList({ tags }: { tags: string[] }) {
	if (tags.length === 0) return null;
	return (
		<ul className={pillar.tagRow}>
			{tags.map((tag) => (
				<li key={tag} className={pillar.tag}>
					{tag}
				</li>
			))}
		</ul>
	);
}

export function TechDetailView({
	product: initialProduct,
	related: initialRelated,
	items,
}: {
	product: TechProduct;
	related: TechProduct[];
	/** All locales, so the view follows the visitor language. */
	items?: TechProduct[];
}) {
	const { pick, language } = useLanguage();
	const selected = items ? selectPillarItems(items, language) : null;
	const product =
		selected?.find((item) => item.slug === initialProduct.slug) ??
		initialProduct;
	const related = selected
		? selected
				.filter(
					(item) =>
						item.slug !== product.slug &&
						item.category === product.category,
				)
				.slice(0, 6)
		: initialRelated;
	const category = categoryOf(TECH_CATEGORIES, product.category);
	return (
		<>
			<PageHero
				kicker={`MER Tech${category ? ` · ${pick(category.label)}` : ""}`}
				title={product.title}
				lead={
					product.summary ||
					pick({
						vi: "Sản phẩm đang đăng tại MER Tech. Gửi form đặt hàng hoặc nhắn Zalo để MER xác nhận tồn kho, giá và bảo hành.",
						en: "Listed at MER Tech. Send the order form or a Zalo message and MER will confirm stock, price and warranty.",
					})
				}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-tech", label: "MER Tech" },
					...(category
						? [
								{
									href: `/mer-tech?danh-muc=${category.slug}`,
									label: pick(category.label),
								},
							]
						: []),
					{ label: product.title },
				]}
				visualSlug="mer-tech"
				visualSrc={itemCover(product, TECH_CATEGORIES, TECH_IMAGE)}
				visualAlt={product.title}
			>
				<div className={pillar.heroActions}>
					<button
						type="button"
						className={styles.btnGold}
						onClick={() => scrollToId("dat-hang")}
					>
						{pick({
							vi: "Đặt hàng sản phẩm này",
							en: "Order this product",
						})}
					</button>
					<a
						className={styles.btnBrown}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pick({ vi: "Hỏi qua Zalo", en: "Ask on Zalo" })}
					</a>
				</div>
			</PageHero>

			<Section>
				<div className={pillar.detailGrid}>
					<div>
						<figure className={pillar.detailMedia}>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={itemCover(
									product,
									TECH_CATEGORIES,
									TECH_IMAGE,
								)}
								alt={product.title}
								width={1000}
								height={750}
							/>
						</figure>
						<DetailBody
							body={product.body}
							summary={product.summary}
						/>
						<TagList tags={product.tags} />
					</div>
					<aside className={pillar.specCard}>
						<p className={pillar.specPrice}>
							{product.priceVnd
								? formatVnd(product.priceVnd)
								: pick({
										vi: "Liên hệ để biết giá",
										en: "Contact for price",
									})}
						</p>
						{product.priceVnd &&
						product.compareAtPriceVnd &&
						product.compareAtPriceVnd > product.priceVnd ? (
							<p className={pillar.comparePrice}>
								{formatVnd(product.compareAtPriceVnd)}
							</p>
						) : null}
						<SpecList
							rows={[
								{
									label: { vi: "Danh mục", en: "Category" },
									value: category ? pick(category.label) : "",
								},
								{
									label: { vi: "Thương hiệu", en: "Brand" },
									value: product.brand,
								},
								{
									label: {
										vi: "Tình trạng",
										en: "Condition",
									},
									value: labelOf(
										CONDITION_LABELS,
										product.condition,
										pick,
									),
								},
								{
									label: { vi: "Tồn kho", en: "Stock" },
									value: labelOf(
										STOCK_LABELS,
										product.stockStatus,
										pick,
									),
								},
								{
									label: { vi: "Bảo hành", en: "Warranty" },
									value: product.warranty,
								},
							]}
						/>
						<div className={pillar.safetyBox}>
							<h3>
								{pick({
									vi: "MER xác nhận trước khi chốt đơn",
									en: "MER confirms before finalising",
								})}
							</h3>
							<ul>
								<li>
									{pick({
										vi: "Giá và tồn kho được kiểm tra lại tại thời điểm bạn đặt.",
										en: "Price and stock are re-checked when you order.",
									})}
								</li>
								<li>
									{pick({
										vi: "Chỉ giao dịch qua Zalo và số điện thoại công khai của MER.",
										en: "Only deal through MER's public Zalo and phone number.",
									})}
								</li>
							</ul>
						</div>
					</aside>
				</div>
			</Section>

			<Section id="dat-hang" tint>
				<OrderForm
					pillarKind="tech"
					items={[product]}
					preselectedSlug={product.slug}
				/>
			</Section>

			{related.length > 0 ? (
				<Section>
					<SectionHead
						kicker={pick({
							vi: "Cùng danh mục",
							en: "Same category",
						})}
						title={pick({
							vi: "Sản phẩm liên quan",
							en: "Related products",
						})}
					/>
					<ul className={pillar.cardGrid}>
						{related.map((item) => (
							<li key={item.slug}>
								<TechCard product={item} />
							</li>
						))}
					</ul>
					<RelatedLinks
						links={[
							{
								href: "/mer-tech",
								label: {
									vi: "Tất cả sản phẩm MER Tech",
									en: "All MER Tech products",
								},
							},
							{
								href: "/mer-market",
								label: { vi: "MER Market", en: "MER Market" },
							},
						]}
					/>
				</Section>
			) : null}
		</>
	);
}

export function FoodDetailView({
	item: initialItem,
	related: initialRelated,
	items,
}: {
	item: FoodItem;
	related: FoodItem[];
	items?: FoodItem[];
}) {
	const { pick, language } = useLanguage();
	const selected = items ? selectPillarItems(items, language) : null;
	const item =
		selected?.find((entry) => entry.slug === initialItem.slug) ??
		initialItem;
	const related = selected
		? selected
				.filter(
					(entry) =>
						entry.slug !== item.slug &&
						entry.category === item.category,
				)
				.slice(0, 6)
		: initialRelated;
	const category = categoryOf(FOOD_CATEGORIES, item.category);
	return (
		<>
			<PageHero
				kicker={`MER Ăn Vặt${category ? ` · ${pick(category.label)}` : ""}`}
				title={item.title}
				lead={
					item.summary ||
					pick({
						vi: "Món đang nhận đặt tại MER Ăn Vặt. Gửi form đặt món hoặc nhắn Zalo để MER xác nhận món, tổng tiền và giờ giao.",
						en: "Available to order at MER Ăn Vặt. Send the order form or a Zalo message and MER will confirm items, total and delivery time.",
					})
				}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-market", label: "MER Market" },
					{ href: "/mer-market/an-vat", label: "MER Ăn Vặt" },
					...(category
						? [
								{
									href: `/mer-market/an-vat?danh-muc=${category.slug}`,
									label: pick(category.label),
								},
							]
						: []),
					{ label: item.title },
				]}
				visualSlug="mer-an-vat"
				visualSrc={itemCover(item, FOOD_CATEGORIES, FOOD_IMAGE)}
				visualAlt={item.title}
			>
				<div className={pillar.heroActions}>
					<button
						type="button"
						className={styles.btnGold}
						onClick={() => scrollToId("dat-mon")}
					>
						{pick({ vi: "Đặt món này", en: "Order this dish" })}
					</button>
					<a
						className={styles.btnBrown}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pick({ vi: "Hỏi qua Zalo", en: "Ask on Zalo" })}
					</a>
				</div>
			</PageHero>

			<Section>
				<div className={pillar.detailGrid}>
					<div>
						<figure className={pillar.detailMedia}>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={itemCover(
									item,
									FOOD_CATEGORIES,
									FOOD_IMAGE,
								)}
								alt={item.title}
								width={1000}
								height={750}
							/>
						</figure>
						<DetailBody body={item.body} summary={item.summary} />
						<TagList tags={item.tags} />
					</div>
					<aside className={pillar.specCard}>
						<p className={pillar.specPrice}>
							{item.priceVnd
								? `${formatVnd(item.priceVnd)}${item.unit ? ` / ${item.unit}` : ""}`
								: pick({
										vi: "Liên hệ để biết giá",
										en: "Contact for price",
									})}
						</p>
						<SpecList
							rows={[
								{
									label: { vi: "Danh mục", en: "Category" },
									value: category ? pick(category.label) : "",
								},
								{
									label: { vi: "Đơn vị", en: "Unit" },
									value: item.unit,
								},
								{
									label: {
										vi: "Tình trạng",
										en: "Availability",
									},
									value:
										item.available === true
											? pick({
													vi: "Đang nhận đặt",
													en: "Available to order",
												})
											: item.available === false
												? pick({
														vi: "Tạm hết",
														en: "Temporarily out",
													})
												: "",
								},
							]}
						/>
						<div className={pillar.safetyBox}>
							<h3>
								{pick({
									vi: "MER xác nhận trước khi chuẩn bị",
									en: "MER confirms before preparing",
								})}
							</h3>
							<ul>
								<li>
									{pick({
										vi: "Tổng tiền gồm phí giao (nếu có) được báo rõ khi xác nhận đơn.",
										en: "The total including any delivery fee is stated at confirmation.",
									})}
								</li>
								<li>
									{pick({
										vi: "Hải sản tươi báo lại giá cuối theo giá ngày trước khi giao.",
										en: "Fresh seafood final prices follow the daily rate, confirmed before delivery.",
									})}
								</li>
							</ul>
						</div>
					</aside>
				</div>
			</Section>

			<Section id="dat-mon" tint>
				<OrderForm
					pillarKind="food"
					items={[item]}
					preselectedSlug={item.slug}
				/>
			</Section>

			{related.length > 0 ? (
				<Section>
					<SectionHead
						kicker={pick({
							vi: "Cùng danh mục",
							en: "Same category",
						})}
						title={pick({
							vi: "Món liên quan",
							en: "Related dishes",
						})}
					/>
					<ul className={pillar.cardGrid}>
						{related.map((relatedItem) => (
							<li key={relatedItem.slug}>
								<FoodCard item={relatedItem} />
							</li>
						))}
					</ul>
					<RelatedLinks
						links={[
							{
								href: "/mer-market/an-vat",
								label: {
									vi: "Tất cả món MER Ăn Vặt",
									en: "All MER Ăn Vặt dishes",
								},
							},
							{
								href: "/mer-market/rao-vat",
								label: { vi: "MER Rao Vặt", en: "MER Rao Vặt" },
							},
						]}
					/>
				</Section>
			) : null}
		</>
	);
}

export function ListingDetailView({
	listing: initialListing,
	related: initialRelated,
	items,
}: {
	listing: ClassifiedListing;
	related: ClassifiedListing[];
	items?: ClassifiedListing[];
}) {
	const { pick, language } = useLanguage();
	const selected = items ? selectPillarItems(items, language) : null;
	const listing =
		selected?.find((item) => item.slug === initialListing.slug) ??
		initialListing;
	const related = selected
		? selected
				.filter(
					(item) =>
						item.slug !== listing.slug &&
						item.category === listing.category,
				)
				.slice(0, 6)
		: initialRelated;
	const category = categoryOf(CLASSIFIED_CATEGORIES, listing.category);
	const phoneHref = listing.contactPhone.replace(/[^\d+]/g, "");
	return (
		<>
			<PageHero
				kicker={`MER Rao Vặt${category ? ` · ${pick(category.label)}` : ""}`}
				title={listing.title}
				lead={
					listing.summary ||
					pick({
						vi: "Tin đã được MER kiểm tra và xác nhận với người đăng. Liên hệ trực tiếp người bán, gặp xem hàng rồi mới thanh toán.",
						en: "This listing was checked and confirmed with the poster by MER. Contact the seller directly, inspect in person, then pay.",
					})
				}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-market", label: "MER Market" },
					{ href: "/mer-market/rao-vat", label: "MER Rao Vặt" },
					...(category
						? [
								{
									href: `/mer-market/rao-vat?danh-muc=${category.slug}`,
									label: pick(category.label),
								},
							]
						: []),
					{ label: listing.title },
				]}
				visualSlug="mer-rao-vat"
				visualSrc={itemCover(
					listing,
					CLASSIFIED_CATEGORIES,
					MARKET_IMAGE,
				)}
				visualAlt={listing.title}
			>
				<div className={pillar.heroActions}>
					{phoneHref ? (
						<a className={styles.btnGold} href={`tel:${phoneHref}`}>
							{pick({
								vi: "Gọi người bán",
								en: "Call the seller",
							})}
							: {listing.contactPhone}
						</a>
					) : (
						<a
							className={styles.btnGold}
							href={ZALO_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							{pick({
								vi: "Liên hệ qua MER (Zalo)",
								en: "Contact via MER (Zalo)",
							})}
						</a>
					)}
					<Link
						href="/mer-market/rao-vat#dang-tin"
						className={styles.btnBrown}
					>
						{pick({
							vi: "Đăng tin của bạn",
							en: "Post your listing",
						})}
					</Link>
				</div>
			</PageHero>

			<Section>
				<div className={pillar.detailGrid}>
					<div>
						<figure className={pillar.detailMedia}>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={itemCover(
									listing,
									CLASSIFIED_CATEGORIES,
									MARKET_IMAGE,
								)}
								alt={listing.title}
								width={1000}
								height={750}
							/>
						</figure>
						<DetailBody
							body={listing.body}
							summary={listing.summary}
						/>
						<TagList tags={listing.tags} />
					</div>
					<aside className={pillar.specCard}>
						<p className={pillar.specPrice}>
							{listing.priceVnd
								? formatVnd(listing.priceVnd)
								: pick({
										vi: "Giá thương lượng",
										en: "Negotiable price",
									})}
						</p>
						<SpecList
							rows={[
								{
									label: { vi: "Danh mục", en: "Category" },
									value: category ? pick(category.label) : "",
								},
								{
									label: { vi: "Khu vực", en: "Area" },
									value: listing.area,
								},
								{
									label: {
										vi: "Tình trạng",
										en: "Condition",
									},
									value: labelOf(
										CONDITION_LABELS,
										listing.condition,
										pick,
									),
								},
								{
									label: {
										vi: "Người đăng",
										en: "Posted by",
									},
									value: listing.sellerLabel,
								},
								{
									label: { vi: "Liên hệ", en: "Contact" },
									value: listing.contactPhone,
								},
							]}
						/>
						<div className={pillar.safetyBox}>
							<h3>
								{pick({
									vi: "Giao dịch an toàn",
									en: "Trade safely",
								})}
							</h3>
							<ul>
								<li>
									{pick({
										vi: "Hẹn gặp nơi công cộng, kiểm tra hàng kỹ rồi mới trả tiền.",
										en: "Meet in a public place and inspect carefully before paying.",
									})}
								</li>
								<li>
									{pick({
										vi: "Không chuyển khoản đặt cọc cho người lạ, không bấm liên kết thanh toán lạ.",
										en: "Never send deposits to strangers or tap unfamiliar payment links.",
									})}
								</li>
								<li>
									{pick({
										vi: "Thấy tin có dấu hiệu lừa đảo, nhắn Zalo cho MER để kiểm tra và gỡ tin.",
										en: "Spot a suspicious listing? Message MER on Zalo so we can check and remove it.",
									})}
								</li>
							</ul>
						</div>
					</aside>
				</div>
			</Section>

			{related.length > 0 ? (
				<Section tint>
					<SectionHead
						kicker={pick({
							vi: "Cùng danh mục",
							en: "Same category",
						})}
						title={pick({
							vi: "Tin liên quan",
							en: "Related listings",
						})}
					/>
					<ul className={pillar.cardGrid}>
						{related.map((item) => (
							<li key={item.slug}>
								<ListingCard listing={item} />
							</li>
						))}
					</ul>
					<RelatedLinks
						links={[
							{
								href: "/mer-market/rao-vat",
								label: {
									vi: "Tất cả tin rao vặt",
									en: "All classified listings",
								},
							},
							{
								href: "/mer-market/an-vat",
								label: { vi: "MER Ăn Vặt", en: "MER Ăn Vặt" },
							},
							{
								href: "/mer-tech",
								label: { vi: "MER Tech", en: "MER Tech" },
							},
						]}
					/>
				</Section>
			) : null}
		</>
	);
}

/* ------------------------------------------------------------------ */
/* Home: the three pillars                                             */
/* ------------------------------------------------------------------ */

export function HomePillarsSection() {
	const { pick } = useLanguage();
	return (
		<Section id="ba-mang-chinh" tint>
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
							/>
						</Link>
						<div className={pillar.splitBody}>
							<h3>
								<Link href={item.href}>{pick(item.name)}</Link>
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
							<Link href={item.href} className={pillar.splitCta}>
								{pick({ vi: "Khám phá", en: "Explore" })}{" "}
								{pick(item.name)} →
							</Link>
						</div>
					</article>
				))}
			</div>
		</Section>
	);
}
