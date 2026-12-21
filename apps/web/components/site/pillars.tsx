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
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "../landing/landing.module.css";
import pillar from "./pillars.module.css";
import { useLanguage } from "./language";
import { PageHero, SectionHead, ZALO_URL } from "./ui";
import {
	ListingForm,
	OrderForm,
	OrderTrackForm,
	ReportListingForm,
} from "./pillar-forms";
import { addToTechCart, TechCartButton } from "./tech-cart";
import { TechListButtons, TechReviewsSection } from "./tech-lists";
import { FoodAddButton, FoodCartPanel } from "./food-cart";
import {
	fetchMerPlatformContent,
	publishedArticles,
	type MerPlatformArticle,
} from "./mer-platform";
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

/** Real discount percent, only when admin published both prices. */
function techDiscountPercent(product: TechProduct): number | null {
	if (
		product.priceVnd &&
		product.compareAtPriceVnd &&
		product.compareAtPriceVnd > product.priceVnd
	) {
		return Math.round(
			((product.compareAtPriceVnd - product.priceVnd) /
				product.compareAtPriceVnd) *
				100,
		);
	}
	return null;
}

/** Localized warranty label: catalog months or free-text warranty. */
function warrantyLabel(
	product: TechProduct,
	pick: (text: Localized) => string,
): string {
	if (product.warrantyMonths)
		return `${product.warrantyMonths} ${pick({ vi: "tháng", en: "months" })}`;
	return /^\d+$/.test(product.warranty.trim())
		? `${product.warranty.trim()} ${pick({ vi: "tháng", en: "months" })}`
		: product.warranty;
}

export function TechCard({ product }: { product: TechProduct }) {
	const { pick } = useLanguage();
	const [added, setAdded] = useState(false);
	const discount = techDiscountPercent(product);
	const outOfStock = product.stockStatus === "out-of-stock";
	const canAdd = Boolean(product.priceVnd) && !outOfStock;
	const handleAdd = () => {
		addToTechCart(product);
		setAdded(true);
		window.setTimeout(() => setAdded(false), 1800);
	};
	return (
		<div className={pillar.techCardWrap}>
			<ItemCard
				href={`/mer-tech/${product.slug}`}
				item={product}
				categories={TECH_CATEGORIES}
				fallbackImage={TECH_IMAGE}
				compareAtPriceVnd={product.compareAtPriceVnd}
				badges={
					<>
						{discount ? (
							<span
								className={`${pillar.badge} ${pillar.techBadgeDiscount}`}
							>
								-{discount}%
							</span>
						) : null}
						{stockBadge(product.stockStatus, pick)}
						{conditionBadge(product.condition, pick)}
						{featuredBadge(product.featured, pick)}
					</>
				}
				meta={[
					...(product.brand ? [product.brand] : []),
					...(product.warranty
						? [
								`${pick({ vi: "Bảo hành", en: "Warranty" })}: ${warrantyLabel(product, pick)}`,
							]
						: []),
				]}
			/>
			<div className={pillar.techCardActions}>
				<TechListButtons product={product} compact />
				{canAdd ? (
					<button
						type="button"
						className={pillar.techAddBtn}
						onClick={handleAdd}
						aria-live="polite"
					>
						{added
							? pick({
									vi: "Đã thêm vào giỏ ✓",
									en: "Added to cart ✓",
								})
							: pick({ vi: "Thêm vào giỏ", en: "Add to cart" })}
					</button>
				) : (
					<a
						className={pillar.techAskBtn}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{outOfStock
							? pick({
									vi: "Hết hàng — hỏi MER qua Zalo",
									en: "Out of stock — ask MER on Zalo",
								})
							: pick({
									vi: "Hỏi giá qua Zalo",
									en: "Ask the price on Zalo",
								})}
					</a>
				)}
			</div>
		</div>
	);
}

export function FoodCard({ item }: { item: FoodItem }) {
	const { pick } = useLanguage();
	return (
		<div>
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
		<div className={pillar.techCardActions}>
			<FoodAddButton item={item} />
		</div>
		</div>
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

/** MARK3 price-range filter (VND); empty bound = open-ended. */
function priceInRange(
	priceVnd: number | null,
	minRaw: string,
	maxRaw: string,
): boolean {
	const min = Number(minRaw.replace(/[^\d]/g, ""));
	const max = Number(maxRaw.replace(/[^\d]/g, ""));
	if (!min && !max) return true;
	if (priceVnd === null) return false;
	if (min && priceVnd < min) return false;
	if (max && priceVnd > max) return false;
	return true;
}

function PriceRangeFilter({
	min,
	max,
	onMin,
	onMax,
}: {
	min: string;
	max: string;
	onMin: (value: string) => void;
	onMax: (value: string) => void;
}) {
	const { pick } = useLanguage();
	return (
		<>
			<label>
				<span>{pick({ vi: "Giá từ (đ)", en: "Price from (VND)" })}</span>
				<input
					type="text"
					inputMode="numeric"
					placeholder="0"
					value={min}
					onChange={(event) => onMin(event.target.value.replace(/[^\d]/g, ""))}
				/>
			</label>
			<label>
				<span>{pick({ vi: "Giá đến (đ)", en: "Price to (VND)" })}</span>
				<input
					type="text"
					inputMode="numeric"
					placeholder={pick({ vi: "Không giới hạn", en: "No limit" })}
					value={max}
					onChange={(event) => onMax(event.target.value.replace(/[^\d]/g, ""))}
				/>
			</label>
		</>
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
		// CATALOG-FIX-2012: catalog products carry ancestor slugs, so a
		// child-category product also counts toward its parent section.
		const slugs =
			"categorySlugs" in item &&
			Array.isArray(item.categorySlugs) &&
			item.categorySlugs.length
				? item.categorySlugs
				: [item.category];
		for (const slug of slugs) {
			counts.set(slug, (counts.get(slug) ?? 0) + 1);
		}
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

type TechSortKey =
	"featured" | "newest" | "price-asc" | "price-desc" | "discount" | "title";

const TECH_PRICE_RANGES: {
	value: string;
	min: number;
	max: number | null;
	label: Localized;
}[] = [
	{
		value: "under-2m",
		min: 0,
		max: 2_000_000,
		label: { vi: "Dưới 2 triệu", en: "Under 2 million ₫" },
	},
	{
		value: "2m-5m",
		min: 2_000_000,
		max: 5_000_000,
		label: { vi: "2 – 5 triệu", en: "2 – 5 million ₫" },
	},
	{
		value: "5m-10m",
		min: 5_000_000,
		max: 10_000_000,
		label: { vi: "5 – 10 triệu", en: "5 – 10 million ₫" },
	},
	{
		value: "10m-20m",
		min: 10_000_000,
		max: 20_000_000,
		label: { vi: "10 – 20 triệu", en: "10 – 20 million ₫" },
	},
	{
		value: "20m-50m",
		min: 20_000_000,
		max: 50_000_000,
		label: { vi: "20 – 50 triệu", en: "20 – 50 million ₫" },
	},
	{
		value: "over-50m",
		min: 50_000_000,
		max: null,
		label: { vi: "Trên 50 triệu", en: "Over 50 million ₫" },
	},
];

const TECH_GUIDE = [
	{
		title: {
			vi: "Build PC: cân đối trước, mạnh sau",
			en: "Building a PC: balance first",
		},
		text: {
			vi: "Một bộ PC tốt không phải bộ dồn hết tiền vào VGA. Hãy chốt trước bạn chơi game gì, độ phân giải màn hình bao nhiêu, có stream hay render không — rồi chia ngân sách cho CPU, VGA, RAM tối thiểu 16GB, SSD NVMe và một bộ nguồn tử tế đủ công suất thật. Nguồn rẻ là thứ giết linh kiện nhanh nhất; MER luôn báo rõ từng món để bạn tự cân đối lại trước khi lắp.",
			en: "A good PC is not one that spends everything on the GPU. Decide your games, monitor resolution and whether you stream or render, then split the budget across CPU, GPU, at least 16GB RAM, an NVMe SSD and a quality PSU with real wattage. A cheap PSU kills components fastest; MER quotes every part so you can rebalance before assembly.",
		},
	},
	{
		title: {
			vi: "Chọn laptop theo việc thật, không theo thông số đẹp",
			en: "Pick a laptop for real work",
		},
		text: {
			vi: "Văn phòng và học tập cần máy nhẹ, pin lâu, màn hình sáng và bàn phím gõ sướng hơn là CPU đời mới nhất. Làm đồ họa, dựng video thì ưu tiên RAM 16GB trở lên, SSD lớn và màn hình đúng màu. Chơi game thì nhìn VGA rời và hệ thống tản nhiệt trước. Gửi MER phần mềm bạn chạy hằng ngày, MER gợi ý đúng tầm thay vì bán máy đắt nhất.",
			en: "Office and study need light weight, long battery, a bright screen and a good keyboard more than the newest CPU. Design and video work want 16GB+ RAM, a big SSD and accurate colour. Gaming means a discrete GPU and cooling first. Tell MER the software you run daily and we will match the tier, not push the priciest machine.",
		},
	},
	{
		title: {
			vi: "Linh kiện nâng cấp: kiểm tra tương thích trước khi mua",
			en: "Upgrades: check compatibility first",
		},
		text: {
			vi: "Nâng RAM phải đúng chuẩn DDR và bus mainboard hỗ trợ; thay SSD phải biết máy còn khe M.2 hay chỉ SATA; lên VGA phải xem nguồn đủ watt và case có vừa chiều dài card không. Chụp tem cấu hình hoặc gửi model máy qua Zalo, MER kiểm tra tương thích giúp trước khi bạn xuống tiền — tránh mua về lắp không được.",
			en: "RAM must match the DDR generation and bus your board supports; an SSD swap depends on a free M.2 slot versus SATA only; a GPU upgrade needs enough PSU wattage and case clearance. Send a photo of your spec label or the model name on Zalo and MER checks compatibility before you spend.",
		},
	},
	{
		title: {
			vi: "Điện thoại, máy tính bảng cũ: xem kỹ 4 điểm",
			en: "Used phones & tablets: check 4 things",
		},
		text: {
			vi: "Máy đã qua sử dụng hãy kiểm tra: tình trạng pin, màn hình có ám/điểm chết không, Face ID/vân tay và camera còn hoạt động không, máy có dính tài khoản hay khóa mạng không. Tại MER Tech, tình trạng từng máy được ghi rõ trên trang và bạn kiểm tra lại khi nhận. Đừng ham rẻ bất thường — giá rẻ hơn mặt bằng quá nhiều thường có lý do của nó.",
			en: "For pre-owned devices check battery health, screen burn-in or dead pixels, Face ID/fingerprint and cameras, and any account or carrier lock. At MER Tech each unit's condition is stated on the page and you re-check on receipt. Be wary of prices far below market — there is usually a reason.",
		},
	},
	{
		title: {
			vi: "Bảo hành: hỏi rõ trước, đỡ phiền sau",
			en: "Warranty: ask clearly up front",
		},
		text: {
			vi: "Mỗi sản phẩm tại MER Tech ghi rõ bảo hành trên thẻ và trang chi tiết: bảo hành chính hãng, bảo hành tại MER hay bao test. Trước khi chốt, hãy hỏi: lỗi thì mang đi đâu, mất bao lâu, có máy dùng tạm không, phụ kiện đi kèm gồm những gì. MER nhắc lại đầy đủ khi xác nhận đơn để hai bên cùng rõ ràng.",
			en: "Every MER Tech product states its warranty on the card and detail page: manufacturer, MER in-house, or test-only. Before finalising ask where to bring it, how long it takes, whether a loaner exists and which accessories are included. MER repeats it all at order confirmation.",
		},
	},
	{
		title: {
			vi: "Ngân sách ít: ưu tiên thứ tạo khác biệt rõ nhất",
			en: "Small budget: fund what you feel most",
		},
		text: {
			vi: "Máy chậm vì ổ cứng cũ thì thay SSD cho cảm giác khác hẳn với chi phí thấp nhất. Thiếu RAM khi mở nhiều tab, nhiều file thì thêm RAM. Chỉ khi CPU/VGA thật sự không gánh nổi nhu cầu mới cần lên đời cả bộ. Nói rõ ngân sách tối đa của bạn, MER đề xuất thứ tự nâng cấp theo hiệu quả trên từng đồng.",
			en: "A slow old hard drive? An SSD swap is the cheapest transformation. Many tabs and files? Add RAM. Only replace the whole machine when CPU/GPU truly cannot keep up. State your ceiling and MER ranks upgrades by effect per đồng spent.",
		},
	},
];

const TECH_COMMITMENTS = [
	{
		title: {
			vi: "Tư vấn đúng cấu hình",
			en: "Honest configuration advice",
		},
		text: {
			vi: "Nói rõ nhu cầu và ngân sách, MER gợi ý cấu hình vừa đủ dùng — không đẩy máy đắt hơn nhu cầu thật của bạn.",
			en: "Share your need and budget; MER recommends a right-sized setup, never overselling beyond it.",
		},
	},
	{
		title: { vi: "Bảo hành rõ ràng", en: "Clear warranty" },
		text: {
			vi: "Tình trạng và bảo hành ghi rõ từng sản phẩm, nhắc lại khi xác nhận đơn trước khi bạn thanh toán.",
			en: "Condition and warranty stated per product and repeated at confirmation before you pay.",
		},
	},
	{
		title: { vi: "Kiểm tra khi nhận hàng", en: "Inspect on receipt" },
		text: {
			vi: "Nhận tại Sài Gòn hoặc giao tận nơi theo thỏa thuận; kiểm tra máy và phụ kiện ngay lúc nhận.",
			en: "Pick up in Saigon or delivery as agreed; inspect device and accessories on receipt.",
		},
	},
	{
		title: { vi: "Thanh toán linh hoạt", en: "Flexible payment" },
		text: {
			vi: "Giá cuối và cách thanh toán được xác nhận trước khi chốt đơn. Chỉ giao dịch qua kênh công khai của MER.",
			en: "Final price and payment are confirmed before finalising. Only deal through MER's public channels.",
		},
	},
];

/** Horizontal product rail with prev/next controls (scroll-snap). */
function TechCarousel({
	products,
	ariaLabel,
}: {
	products: TechProduct[];
	ariaLabel: string;
}) {
	const { pick } = useLanguage();
	const railRef = useRef<HTMLUListElement>(null);
	const scrollRail = (direction: 1 | -1) => {
		const rail = railRef.current;
		if (!rail) return;
		rail.scrollBy({
			left: direction * rail.clientWidth * 0.85,
			behavior: "smooth",
		});
	};
	return (
		<div className={pillar.techRailWrap}>
			<div className={pillar.techRailNav}>
				<button
					type="button"
					className={pillar.techRailBtn}
					onClick={() => scrollRail(-1)}
					aria-label={pick({
						vi: "Xem sản phẩm trước",
						en: "Previous products",
					})}
				>
					‹
				</button>
				<button
					type="button"
					className={pillar.techRailBtn}
					onClick={() => scrollRail(1)}
					aria-label={pick({
						vi: "Xem sản phẩm tiếp theo",
						en: "Next products",
					})}
				>
					›
				</button>
			</div>
			<ul
				ref={railRef}
				className={pillar.techRail}
				aria-label={ariaLabel}
			>
				{products.map((product) => (
					<li key={product.slug} className={pillar.techRailItem}>
						<TechCard product={product} />
					</li>
				))}
			</ul>
		</div>
	);
}

/** One rich section per category that really has products. */
function TechCategorySection({
	category,
	products,
	onViewAll,
}: {
	category: PillarCategory;
	products: TechProduct[];
	onViewAll: (slug: string) => void;
}) {
	const { pick } = useLanguage();
	const [tab, setTab] = useState("all");
	const brands = useMemo(
		() =>
			[
				...new Set(products.map((item) => item.brand).filter(Boolean)),
			].sort(),
		[products],
	);
	const tags = useMemo(() => {
		const counts = new Map<string, number>();
		for (const item of products)
			for (const tag of item.tags)
				counts.set(tag, (counts.get(tag) ?? 0) + 1);
		return [...counts.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 6)
			.map(([tag]) => tag);
	}, [products]);
	const tabs =
		brands.length >= 2
			? brands.map((brand) => ({ value: `brand:${brand}`, label: brand }))
			: tags.map((tag) => ({ value: `tag:${tag}`, label: tag }));
	const visible = products.filter((item) => {
		if (tab === "all") return true;
		if (tab.startsWith("brand:")) return item.brand === tab.slice(6);
		return item.tags.includes(tab.slice(4));
	});
	return (
		<section
			className={pillar.techCatSection}
			aria-label={pick(category.label)}
		>
			<div className={pillar.techSectionHead}>
				<div>
					<h2 className={pillar.techSectionTitle}>
						{pick(category.label)}
					</h2>
					<p className={pillar.techSectionLead}>
						{pick(category.desc)}
					</p>
				</div>
				<button
					type="button"
					className={pillar.techViewAll}
					onClick={() => onViewAll(category.slug)}
				>
					{pick({ vi: "Xem tất cả", en: "View all" })} (
					{products.length}) →
				</button>
			</div>
			{tabs.length > 0 ? (
				<ul className={pillar.techTabRow}>
					<li>
						<button
							type="button"
							className={`${pillar.chip} ${tab === "all" ? pillar.chipActive : ""}`}
							aria-pressed={tab === "all"}
							onClick={() => setTab("all")}
						>
							{pick({ vi: "Tất cả", en: "All" })}
						</button>
					</li>
					{tabs.map((item) => (
						<li key={item.value}>
							<button
								type="button"
								className={`${pillar.chip} ${tab === item.value ? pillar.chipActive : ""}`}
								aria-pressed={tab === item.value}
								onClick={() => setTab(item.value)}
							>
								{item.label}
							</button>
						</li>
					))}
				</ul>
			) : null}
			<TechCarousel products={visible} ariaLabel={pick(category.label)} />
		</section>
	);
}

/** Real published articles from the admin; honest CTA when none. */
function TechArticles() {
	const { pick, language } = useLanguage();
	const [articles, setArticles] = useState<MerPlatformArticle[]>([]);
	useEffect(() => {
		let cancelled = false;
		void fetchMerPlatformContent().then((content) => {
			if (!cancelled)
				setArticles(publishedArticles(content, language).slice(0, 3));
		});
		return () => {
			cancelled = true;
		};
	}, [language]);
	return (
		<>
			<SectionHead
				kicker={pick({
					vi: "Tin tức & hướng dẫn",
					en: "News & guides",
				})}
				title={pick({
					vi: "Đọc thêm trước khi mua",
					en: "Read before you buy",
				})}
				lead={pick({
					vi: "Bài viết do MER đăng từ hệ thống quản trị: kinh nghiệm chọn máy, nâng cấp và vận hành thiết bị cho gia đình, văn phòng, cửa hàng.",
					en: "Articles MER publishes from its own admin: choosing, upgrading and running devices for home, office and shops.",
				})}
			/>
			{articles.length > 0 ? (
				<ul className={pillar.cardGrid}>
					{articles.map((article) => (
						<li key={article.slug}>
							<article className={pillar.card}>
								<Link
									href={`/bai-viet/${article.slug}`}
									aria-label={article.title}
								>
									<span
										className={`${pillar.cardMedia} ${pillar.articleMedia}`}
									>
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img
											src={
												article.coverImageUrl ||
												TECH_IMAGE
											}
											alt={article.title}
											width={800}
											height={500}
											loading="lazy"
										/>
									</span>
									<span className={pillar.cardBody}>
										<span className={pillar.cardTitle}>
											{article.title}
										</span>
										{article.summary ? (
											<span
												className={pillar.cardSummary}
											>
												{article.summary}
											</span>
										) : null}
										<span
											className={pillar.techArticleMeta}
										>
											{article.date}
											{article.readingMinutes
												? ` · ${article.readingMinutes} ${pick({ vi: "phút đọc", en: "min read" })}`
												: ""}
										</span>
									</span>
								</Link>
							</article>
						</li>
					))}
				</ul>
			) : null}
			<div className={pillar.techCtaRow}>
				<Link href="/bai-viet" className={styles.btnGold}>
					{pick({
						vi: "Xem tất cả bài viết",
						en: "Browse all articles",
					})}{" "}
					→
				</Link>
				<Link href="/huong-dan" className={styles.btnBrown}>
					{pick({ vi: "Hướng dẫn của MER", en: "MER guides" })}
				</Link>
			</div>
		</>
	);
}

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
	const [stock, setStock] = useState("all");
	const [priceRange, setPriceRange] = useState("all");
	const [onlyDeal, setOnlyDeal] = useState(false);
	const [onlyFeatured, setOnlyFeatured] = useState(false);
	const [sort, setSort] = useState<TechSortKey>("featured");
	const [visibleCount, setVisibleCount] = useState(12);
	const [filtersOpen, setFiltersOpen] = useState(false);

	const brands = useMemo(() => {
		const counts = new Map<string, number>();
		for (const item of selected)
			if (item.brand)
				counts.set(item.brand, (counts.get(item.brand) ?? 0) + 1);
		return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
	}, [selected]);
	const conditions = useMemo(
		() => [
			...new Set(selected.map((item) => item.condition).filter(Boolean)),
		],
		[selected],
	);
	const stocks = useMemo(
		() => [
			...new Set(
				selected.map((item) => item.stockStatus).filter(Boolean),
			),
		],
		[selected],
	);
	const counts = useMemo(() => categoryCounts(selected), [selected]);
	const priceRanges = useMemo(
		() =>
			TECH_PRICE_RANGES.map((range) => ({
				...range,
				count: selected.filter(
					(item) =>
						item.priceVnd !== null &&
						item.priceVnd >= range.min &&
						(range.max === null || item.priceVnd < range.max),
				).length,
			})).filter((range) => range.count > 0),
		[selected],
	);

	const deals = useMemo(
		() =>
			selected
				.filter((item) => techDiscountPercent(item) !== null)
				.sort(
					(a, b) =>
						(techDiscountPercent(b) ?? 0) -
						(techDiscountPercent(a) ?? 0),
				),
		[selected],
	);
	const featured = useMemo(() => {
		const flagged = selected.filter((item) => item.featured);
		// No featured flag yet: newest published first (admin order reversed).
		return (flagged.length > 0 ? flagged : [...selected].reverse()).slice(
			0,
			12,
		);
	}, [selected]);
	const heroDeal = deals[0];
	const heroFeatured = featured.find((item) => item.slug !== heroDeal?.slug);

	const isFiltering =
		category !== "all" ||
		query.trim() !== "" ||
		brand !== "all" ||
		condition !== "all" ||
		stock !== "all" ||
		priceRange !== "all" ||
		onlyDeal ||
		onlyFeatured;

	const filtered = useMemo(() => {
		const range = TECH_PRICE_RANGES.find(
			(item) => item.value === priceRange,
		);
		const matched = selected.filter(
			(item) =>
				(category === "all" ||
					item.category === category ||
					(item.categorySlugs ?? []).includes(category)) &&
				(brand === "all" || item.brand === brand) &&
				(condition === "all" || item.condition === condition) &&
				(stock === "all" || item.stockStatus === stock) &&
				(!range ||
					(item.priceVnd !== null &&
						item.priceVnd >= range.min &&
						(range.max === null || item.priceVnd < range.max))) &&
				(!onlyDeal || techDiscountPercent(item) !== null) &&
				(!onlyFeatured || item.featured) &&
				matchesPillarSearch(
					searchHaystack(item, TECH_CATEGORIES, [
						item.brand,
						item.warranty,
					]),
					query,
				),
		);
		if (sort === "newest") return [...matched].reverse();
		if (sort === "discount")
			return [...matched].sort(
				(a, b) =>
					(techDiscountPercent(b) ?? -1) -
					(techDiscountPercent(a) ?? -1),
			);
		return sortItems(matched, sort);
	}, [
		selected,
		category,
		brand,
		condition,
		stock,
		priceRange,
		onlyDeal,
		onlyFeatured,
		query,
		sort,
	]);

	useEffect(() => {
		setVisibleCount(12);
	}, [
		category,
		query,
		brand,
		condition,
		stock,
		priceRange,
		onlyDeal,
		onlyFeatured,
		sort,
	]);

	const clearFilters = () => {
		setCategory("all");
		setQuery("");
		setBrand("all");
		setCondition("all");
		setStock("all");
		setPriceRange("all");
		setOnlyDeal(false);
		setOnlyFeatured(false);
		setSort("featured");
	};
	const goToList = () => scrollToId("danh-sach");
	const pickCategory = (slug: string) => {
		setCategory(slug);
		goToList();
	};
	const activeCategory = categoryOf(TECH_CATEGORIES, category);

	const filterGroup = (
		title: Localized,
		options: { value: string; label: string; count?: number }[],
		value: string,
		onChange: (next: string) => void,
	) => (
		<fieldset className={pillar.techFilterGroup}>
			<legend>{pick(title)}</legend>
			{options.map((option) => (
				<label key={option.value} className={pillar.techFilterOption}>
					<input
						type="radio"
						name={`tech-filter-${title.en}`}
						checked={value === option.value}
						onChange={() => onChange(option.value)}
					/>
					<span>{option.label}</span>
					{option.count !== undefined ? (
						<span className={pillar.techFilterCount}>
							{option.count}
						</span>
					) : null}
				</label>
			))}
		</fieldset>
	);

	return (
		<>
			{/* Sticky MER Tech sub-header: quick categories, search, cart. */}
			<div className={pillar.techSubHeader}>
				<div
					className={`${styles.container} ${pillar.techSubHeaderInner}`}
				>
					<nav
						className={pillar.techQuickCats}
						aria-label={pick({
							vi: "Danh mục MER Tech",
							en: "MER Tech categories",
						})}
					>
						<button
							type="button"
							className={`${pillar.techQuickCat} ${category === "all" ? pillar.techQuickCatActive : ""}`}
							aria-pressed={category === "all"}
							onClick={() => pickCategory("all")}
						>
							{pick({ vi: "Tất cả", en: "All" })}
						</button>
						{TECH_CATEGORIES.map((item) => (
							<button
								key={item.slug}
								type="button"
								className={`${pillar.techQuickCat} ${category === item.slug ? pillar.techQuickCatActive : ""}`}
								aria-pressed={category === item.slug}
								onClick={() => pickCategory(item.slug)}
							>
								{pick(item.label)}
							</button>
						))}
					</nav>
					<form
						className={pillar.techSubSearch}
						onSubmit={(event) => {
							event.preventDefault();
							goToList();
						}}
					>
						<label
							className={pillar.techSrOnly}
							htmlFor="tech-search"
						>
							{pick({
								vi: "Tìm sản phẩm",
								en: "Search products",
							})}
						</label>
						<input
							id="tech-search"
							type="search"
							placeholder={pick({
								vi: "Tìm linh kiện, laptop, PC… (gõ không dấu vẫn được)",
								en: "Search components, laptops, PCs…",
							})}
							value={query}
							onChange={(event) => setQuery(event.target.value)}
						/>
						<button
							type="submit"
							aria-label={pick({ vi: "Tìm kiếm", en: "Search" })}
						>
							⌕
						</button>
					</form>
					<TechCartButton />
				</div>
				<nav
					className={pillar.techQuickLinks}
					aria-label={pick({
						vi: "Tiện ích MER Tech",
						en: "MER Tech shortcuts",
					})}
				>
					<Link href="/mer-tech/yeu-thich">
						{pick({
							vi: "♡ Sản phẩm đã lưu",
							en: "♡ Saved products",
						})}
					</Link>
					<Link href="/mer-tech/so-sanh">
						{pick({
							vi: "So sánh sản phẩm",
							en: "Compare products",
						})}
					</Link>
					<Link href="/mer-tech/tra-cuu-don">
						{pick({
							vi: "Tra cứu đơn hàng",
							en: "Track your order",
						})}
					</Link>
				</nav>
			</div>

			{/* Hero: split copy/media (no text over image) + side banners + trust strip. */}
			<section className={pillar.techHeroSection}>
				<div className={styles.container}>
					<div className={pillar.techHeroGrid}>
						<div className={pillar.techHeroMain}>
							<div className={pillar.techHeroCopy}>
								<p className={pillar.techHeroKicker}>
									MER Tech
								</p>
								<h1 className={pillar.techHeroTitle}>
									{pick({
										vi: "Linh kiện, laptop, PC & thiết bị số",
										en: "Components, laptops, PCs & devices",
									})}
								</h1>
								<p className={pillar.techHeroLead}>
									{pick({
										vi: "Tư vấn đúng cấu hình theo nhu cầu thật, giá và tình trạng rõ ràng từng món — kèm build PC, nâng cấp và sửa chữa tại Sài Gòn.",
										en: "Honest configuration advice for your real needs, clear price and condition on every item — plus custom builds, upgrades and repairs in Saigon.",
									})}
								</p>
								<div className={pillar.heroActions}>
									<button
										type="button"
										className={styles.btnGold}
										onClick={goToList}
									>
										{pick({
											vi: "Xem sản phẩm đang đăng",
											en: "Browse listed products",
										})}
									</button>
									<a
										className={styles.btnBrown}
										href={ZALO_URL}
										target="_blank"
										rel="noopener noreferrer"
									>
										{pick({
											vi: "Tư vấn build PC qua Zalo 093.878.8091",
											en: "PC build advice on Zalo 093.878.8091",
										})}
									</a>
								</div>
							</div>
							<figure className={pillar.techHeroMedia}>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									className={pillar.techHeroImg}
									src={TECH_IMAGE}
									alt=""
									width={1600}
									height={900}
								/>
							</figure>
						</div>
						<div className={pillar.techHeroSide}>
							{heroDeal ? (
								<Link
									href={`/mer-tech/${heroDeal.slug}`}
									className={pillar.techSideBanner}
								>
									<span className={pillar.techSideKicker}>
										{pick({
											vi: "Khuyến mãi đang có",
											en: "Current deal",
										})}{" "}
										· -{techDiscountPercent(heroDeal)}%
									</span>
									<strong>{heroDeal.title}</strong>
									<span className={pillar.techSidePrice}>
										{heroDeal.priceVnd
											? formatVnd(heroDeal.priceVnd)
											: ""}
										{heroDeal.compareAtPriceVnd ? (
											<s>
												{formatVnd(
													heroDeal.compareAtPriceVnd,
												)}
											</s>
										) : null}
									</span>
									<span className={pillar.techSideCta}>
										{pick({
											vi: "Xem sản phẩm",
											en: "View product",
										})}{" "}
										→
									</span>
								</Link>
							) : (
								<button
									type="button"
									className={pillar.techSideBanner}
									onClick={() => scrollToId("dat-hang")}
								>
									<span className={pillar.techSideKicker}>
										{pick({
											vi: "Build PC theo ngân sách",
											en: "PC builds to your budget",
										})}
									</span>
									<strong>
										{pick({
											vi: "Gửi nhu cầu, MER lên cấu hình và báo giá từng linh kiện",
											en: "Send your need; MER specs the build and quotes every part",
										})}
									</strong>
									<span className={pillar.techSideCta}>
										{pick({
											vi: "Gửi nhu cầu",
											en: "Send your need",
										})}{" "}
										→
									</span>
								</button>
							)}
							{heroFeatured ? (
								<Link
									href={`/mer-tech/${heroFeatured.slug}`}
									className={`${pillar.techSideBanner} ${pillar.techSideBannerAlt}`}
								>
									<span className={pillar.techSideKicker}>
										{pick({
											vi: "Sản phẩm nổi bật",
											en: "Featured product",
										})}
									</span>
									<strong>{heroFeatured.title}</strong>
									<span className={pillar.techSidePrice}>
										{heroFeatured.priceVnd
											? formatVnd(heroFeatured.priceVnd)
											: pick({
													vi: "Liên hệ để biết giá",
													en: "Contact for price",
												})}
									</span>
									<span className={pillar.techSideCta}>
										{pick({
											vi: "Xem chi tiết",
											en: "View details",
										})}{" "}
										→
									</span>
								</Link>
							) : (
								<Link
									href="/dat-lich-tu-van"
									className={`${pillar.techSideBanner} ${pillar.techSideBannerAlt}`}
								>
									<span className={pillar.techSideKicker}>
										{pick({
											vi: "Chưa biết chọn máy nào?",
											en: "Not sure what to pick?",
										})}
									</span>
									<strong>
										{pick({
											vi: "Đặt lịch tư vấn chọn laptop, PC đúng nhu cầu",
											en: "Book advice to pick the right laptop or PC",
										})}
									</strong>
									<span className={pillar.techSideCta}>
										{pick({
											vi: "Đặt lịch tư vấn",
											en: "Book a consultation",
										})}{" "}
										→
									</span>
								</Link>
							)}
						</div>
					</div>
					<ul className={pillar.techTrustStrip}>
						{TECH_COMMITMENTS.map((item) => (
							<li key={item.title.vi}>
								<strong>{pick(item.title)}</strong>
								<span>{pick(item.text)}</span>
							</li>
						))}
					</ul>
				</div>
			</section>

			{!isFiltering ? (
				<>
					{/* Category tiles with artwork and real counts. */}
					<Section>
						<SectionHead
							kicker={pick({
								vi: "Danh mục sản phẩm",
								en: "Product categories",
							})}
							title={pick({
								vi: "Bạn đang cần thiết bị nào?",
								en: "What device do you need?",
							})}
							lead={pick({
								vi: "Bấm vào một danh mục để xem sản phẩm đang đăng trong nhóm đó.",
								en: "Tap a category to see the products listed in it.",
							})}
						/>
						<ul className={pillar.techCatTiles}>
							{TECH_CATEGORIES.map((item) => {
								const count = counts.get(item.slug) ?? 0;
								return (
									<li key={item.slug}>
										<button
											type="button"
											className={pillar.techCatTile}
											onClick={() =>
												pickCategory(item.slug)
											}
										>
											<span
												className={
													pillar.techCatTileMedia
												}
											>
												{/* eslint-disable-next-line @next/next/no-img-element */}
												<img
													src={item.image}
													alt=""
													width={800}
													height={450}
													loading="lazy"
												/>
											</span>
											<strong>{pick(item.label)}</strong>
											<span>
												{count > 0
													? `${count} ${pick({ vi: "sản phẩm đang đăng", en: "listed products" })}`
													: pick({
															vi: "Hỏi hàng qua Zalo",
															en: "Ask on Zalo",
														})}
											</span>
										</button>
									</li>
								);
							})}
						</ul>
					</Section>

					{/* Real deals only — hidden entirely without one. */}
					{deals.length > 0 ? (
						<section
							className={pillar.techDealSection}
							id="khuyen-mai"
						>
							<div className={styles.container}>
								<div className={pillar.techSectionHead}>
									<div>
										<p className={pillar.techDealKicker}>
											{pick({
												vi: "Khuyến mãi",
												en: "Promotions",
											})}
										</p>
										<h2 className={pillar.techDealTitle}>
											{pick({
												vi: "Deal đang giảm giá thật",
												en: "Real deals, real discounts",
											})}
										</h2>
										<p className={pillar.techDealLead}>
											{pick({
												vi: "Giá gạch ngang là giá MER đã đăng trước đó; phần trăm giảm tính từ hai mức giá thật trên hệ thống.",
												en: "The struck-through price is MER's previously listed price; the percent comes from those two real prices.",
											})}
										</p>
									</div>
									<button
										type="button"
										className={pillar.techViewAll}
										onClick={() => {
											setOnlyDeal(true);
											goToList();
										}}
									>
										{pick({
											vi: "Xem tất cả deal",
											en: "View all deals",
										})}{" "}
										({deals.length}) →
									</button>
								</div>
								<TechCarousel
									products={deals}
									ariaLabel={pick({
										vi: "Sản phẩm khuyến mãi",
										en: "Promotional products",
									})}
								/>
							</div>
						</section>
					) : null}

					{featured.length > 0 ? (
						<Section tint>
							<div className={pillar.techSectionHead}>
								<div>
									<p className={styles.kickerDark}>
										{pick({
											vi: "Nổi bật",
											en: "Featured",
										})}
									</p>
									<h2 className={styles.h2}>
										{pick({
											vi: "Sản phẩm nổi bật tại MER Tech",
											en: "Featured at MER Tech",
										})}
									</h2>
								</div>
								<button
									type="button"
									className={pillar.techViewAll}
									onClick={() => {
										setOnlyFeatured(true);
										goToList();
									}}
								>
									{pick({ vi: "Xem tất cả", en: "View all" })}{" "}
									→
								</button>
							</div>
							<TechCarousel
								products={featured}
								ariaLabel={pick({
									vi: "Sản phẩm nổi bật",
									en: "Featured products",
								})}
							/>
						</Section>
					) : null}

					{TECH_CATEGORIES.filter(
						(item) => (counts.get(item.slug) ?? 0) > 0,
					).length > 0 ? (
						<Section>
							<div className={pillar.techCatSections}>
								{TECH_CATEGORIES.filter(
									(item) => (counts.get(item.slug) ?? 0) > 0,
								).map((item) => (
									<TechCategorySection
										key={item.slug}
										category={item}
										products={selected.filter(
											(p) =>
												p.category === item.slug ||
												(
													p.categorySlugs ?? []
												).includes(item.slug),
										)}
										onViewAll={pickCategory}
									/>
								))}
							</div>
						</Section>
					) : null}

					{brands.length > 0 ? (
						<Section tint>
							<SectionHead
								kicker={pick({
									vi: "Thương hiệu",
									en: "Brands",
								})}
								title={pick({
									vi: "Thương hiệu đang có tại MER Tech",
									en: "Brands at MER Tech",
								})}
							/>
							<ul className={pillar.techBrandStrip}>
								{brands.map(([name, count]) => (
									<li key={name}>
										<button
											type="button"
											className={pillar.techBrandTile}
											onClick={() => {
												setBrand(name);
												goToList();
											}}
										>
											<strong>{name}</strong>
											<span>
												{count}{" "}
												{pick({
													vi: "sản phẩm",
													en: "products",
												})}
											</span>
										</button>
									</li>
								))}
							</ul>
						</Section>
					) : null}
				</>
			) : null}

			{/* Full listing: sidebar filters + grid + load more. */}
			<Section id="danh-sach" tint={!isFiltering}>
				<SectionHead
					kicker={pick({ vi: "Sản phẩm", en: "Products" })}
					title={
						isFiltering && activeCategory
							? pick(activeCategory.label)
							: isFiltering
								? pick({
										vi: "Kết quả lọc sản phẩm",
										en: "Filtered products",
									})
								: pick({
										vi: "Tất cả sản phẩm MER Tech đang đăng",
										en: "All products listed at MER Tech",
									})
					}
					lead={pick({
						vi: "Giá, tình trạng và bảo hành do MER đăng trực tiếp từ hệ thống quản trị. Chưa thấy món cần tìm, cứ gửi nhu cầu — kho còn nhiều hàng chưa đăng.",
						en: "Prices, condition and warranty are published by MER from its own admin. If your item is not here, send your need — more stock is unlisted.",
					})}
				/>
				<div className={pillar.techListLayout}>
					<button
						type="button"
						className={pillar.techFilterToggle}
						aria-expanded={filtersOpen}
						onClick={() => setFiltersOpen((open) => !open)}
					>
						{pick({ vi: "Bộ lọc", en: "Filters" })}
						{isFiltering
							? ` • ${pick({ vi: "đang lọc", en: "active" })}`
							: ""}{" "}
						{filtersOpen ? "▲" : "▼"}
					</button>
					<aside
						className={`${pillar.techSidebar} ${filtersOpen ? pillar.techSidebarOpen : ""}`}
						aria-label={pick({
							vi: "Lọc sản phẩm",
							en: "Filter products",
						})}
					>
						{filterGroup(
							{ vi: "Danh mục", en: "Category" },
							[
								{
									value: "all",
									label: pick({
										vi: "Tất cả danh mục",
										en: "All categories",
									}),
									count: selected.length,
								},
								...TECH_CATEGORIES.map((item) => ({
									value: item.slug,
									label: pick(item.label),
									count: counts.get(item.slug) ?? 0,
								})),
							],
							category,
							setCategory,
						)}
						{brands.length > 0
							? filterGroup(
									{ vi: "Thương hiệu", en: "Brand" },
									[
										{
											value: "all",
											label: pick({
												vi: "Mọi thương hiệu",
												en: "All brands",
											}),
										},
										...brands.map(([name, count]) => ({
											value: name,
											label: name,
											count,
										})),
									],
									brand,
									setBrand,
								)
							: null}
						{priceRanges.length > 0
							? filterGroup(
									{ vi: "Khoảng giá", en: "Price range" },
									[
										{
											value: "all",
											label: pick({
												vi: "Mọi mức giá",
												en: "Any price",
											}),
										},
										...priceRanges.map((range) => ({
											value: range.value,
											label: pick(range.label),
											count: range.count,
										})),
									],
									priceRange,
									setPriceRange,
								)
							: null}
						{stocks.length > 0
							? filterGroup(
									{
										vi: "Tình trạng hàng",
										en: "Stock status",
									},
									[
										{
											value: "all",
											label: pick({
												vi: "Mọi tình trạng hàng",
												en: "Any stock status",
											}),
										},
										...stocks.map((item) => ({
											value: item,
											label: STOCK_LABELS[item]
												? pick(STOCK_LABELS[item])
												: item,
										})),
									],
									stock,
									setStock,
								)
							: null}
						{conditions.length > 0
							? filterGroup(
									{ vi: "Tình trạng máy", en: "Condition" },
									[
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
									],
									condition,
									setCondition,
								)
							: null}
						<fieldset className={pillar.techFilterGroup}>
							<legend>
								{pick({
									vi: "Ưu đãi & nổi bật",
									en: "Deals & featured",
								})}
							</legend>
							<label className={pillar.techFilterOption}>
								<input
									type="checkbox"
									checked={onlyDeal}
									onChange={(event) =>
										setOnlyDeal(event.target.checked)
									}
								/>
								<span>
									{pick({
										vi: "Chỉ sản phẩm giảm giá",
										en: "On sale only",
									})}
								</span>
								<span className={pillar.techFilterCount}>
									{deals.length}
								</span>
							</label>
							<label className={pillar.techFilterOption}>
								<input
									type="checkbox"
									checked={onlyFeatured}
									onChange={(event) =>
										setOnlyFeatured(event.target.checked)
									}
								/>
								<span>
									{pick({
										vi: "Chỉ sản phẩm nổi bật",
										en: "Featured only",
									})}
								</span>
							</label>
						</fieldset>
						{isFiltering ? (
							<button
								type="button"
								className={pillar.techClearBtn}
								onClick={clearFilters}
							>
								{pick({
									vi: "Xóa toàn bộ bộ lọc",
									en: "Clear all filters",
								})}
							</button>
						) : null}
					</aside>
					<div className={pillar.techListMain}>
						<div className={pillar.techListToolbar}>
							<p className={pillar.resultMeta} role="status">
								{selected.length > 0
									? pick({
											vi: `Đang hiển thị ${Math.min(visibleCount, filtered.length)} / ${filtered.length} sản phẩm`,
											en: `Showing ${Math.min(visibleCount, filtered.length)} / ${filtered.length} products`,
										})
									: pick({
											vi: "Chưa có sản phẩm đang đăng",
											en: "No products listed yet",
										})}
							</p>
							<label className={pillar.techSortLabel}>
								<span>
									{pick({ vi: "Sắp xếp", en: "Sort" })}
								</span>
								<select
									value={sort}
									onChange={(event) =>
										setSort(
											event.target.value as TechSortKey,
										)
									}
								>
									<option value="featured">
										{pick({
											vi: "Nổi bật trước",
											en: "Featured first",
										})}
									</option>
									<option value="newest">
										{pick({
											vi: "Mới đăng trước",
											en: "Newest first",
										})}
									</option>
									<option value="price-asc">
										{pick({
											vi: "Giá thấp đến cao",
											en: "Price: low to high",
										})}
									</option>
									<option value="price-desc">
										{pick({
											vi: "Giá cao đến thấp",
											en: "Price: high to low",
										})}
									</option>
									<option value="discount">
										{pick({
											vi: "Giảm giá nhiều nhất",
											en: "Biggest discount",
										})}
									</option>
									<option value="title">
										{pick({
											vi: "Tên A–Z",
											en: "Name A–Z",
										})}
									</option>
								</select>
							</label>
						</div>
						{filtered.length > 0 ? (
							<>
								<ul className={pillar.techCardGrid}>
									{filtered
										.slice(0, visibleCount)
										.map((product) => (
											<li key={product.slug}>
												<TechCard product={product} />
											</li>
										))}
								</ul>
								{visibleCount < filtered.length ? (
									<div className={pillar.techLoadMore}>
										<button
											type="button"
											className={styles.btnGold}
											onClick={() =>
												setVisibleCount(
													(count) => count + 12,
												)
											}
										>
											{pick({
												vi: `Xem thêm sản phẩm (còn ${filtered.length - visibleCount})`,
												en: `Show more products (${filtered.length - visibleCount} left)`,
											})}
										</button>
									</div>
								) : null}
							</>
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
									{pick({
										vi: "Xóa bộ lọc",
										en: "Clear filters",
									})}
								</button>
							</EmptyState>
						)}
					</div>
				</div>
			</Section>

			<Section>
				<TechArticles />
			</Section>

			<Section tint>
				<SectionHead
					kicker={pick({ vi: "Dịch vụ", en: "Services" })}
					title={pick({
						vi: "MER Tech làm gì cho bạn?",
						en: "What MER Tech does for you",
					})}
				/>
				<InfoGrid items={TECH_SERVICES} />
			</Section>

			<Section>
				<SectionHead
					kicker={pick({
						vi: "Hướng dẫn chọn mua",
						en: "Buying guide",
					})}
					title={pick({
						vi: "Chọn đúng máy, đúng linh kiện, không tốn tiền oan",
						en: "Choose the right device without wasting money",
					})}
					lead={pick({
						vi: "Kinh nghiệm thực tế từ quầy bán hàng của MER: những điều nên kiểm tra trước khi build PC, mua laptop, nâng cấp linh kiện hay chọn máy đã qua sử dụng.",
						en: "Practical experience from MER's counter: what to check before building a PC, buying a laptop, upgrading parts or choosing a pre-owned device.",
					})}
				/>
				<InfoGrid items={TECH_GUIDE} />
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
						<div className={pillar.techCtaRow}>
							<a
								className={styles.btnGold}
								href={ZALO_URL}
								target="_blank"
								rel="noopener noreferrer"
							>
								{pick({
									vi: "Nhắn Zalo 093.878.8091",
									en: "Message Zalo 093.878.8091",
								})}
							</a>
							<Link
								href="/dat-lich-tu-van"
								className={styles.btnBrown}
							>
								{pick({
									vi: "Đặt lịch tư vấn",
									en: "Book a consultation",
								})}
							</Link>
						</div>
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

			<Section id="tra-cuu-don">
				<OrderTrackForm />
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
	const [priceMin, setPriceMin] = useState("");
	const [priceMax, setPriceMax] = useState("");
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
		[selected, category, availability, priceMin, priceMax, query, sort],
	);

	const clearFilters = () => {
		setCategory("all");
		setQuery("");
		setAvailability("all");
		setPriceMin("");
		setPriceMax("");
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
					<PriceRangeFilter
						min={priceMin}
						max={priceMax}
						onMin={setPriceMin}
						onMax={setPriceMax}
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
				<FoodCartPanel items={selected} />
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
	const [priceMin, setPriceMin] = useState("");
	const [priceMax, setPriceMax] = useState("");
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
		[selected, category, area, condition, priceMin, priceMax, query, sort],
	);

	const clearFilters = () => {
		setCategory("all");
		setQuery("");
		setArea("all");
		setCondition("all");
		setPriceMin("");
		setPriceMax("");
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
					<PriceRangeFilter
						min={priceMin}
						max={priceMax}
						onMin={setPriceMin}
						onMax={setPriceMax}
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

/* ------------------------------------------------------------------ */
/* MER Tech product detail (commerce layout)                           */
/* ------------------------------------------------------------------ */

const TECH_RECENT_KEY = "mer-tech-recently-viewed";

function TechDetailIcon({
	name,
}: {
	name: "check" | "shield" | "truck" | "refresh" | "chat" | "cart";
}) {
	const paths: Record<typeof name, React.ReactNode> = {
		check: <path d="M4.5 12.5l5 5L19.5 6.5" />,
		shield: (
			<>
				<path d="M12 3l7 2.6V11c0 4.8-2.9 8-7 10-4.1-2-7-5.2-7-10V5.6z" />
				<path d="M9 11.6l2.2 2.2L15.4 9.6" />
			</>
		),
		truck: (
			<>
				<path d="M3 7h11v9H3zM14 10.5h3.6L21 14v2h-7" />
				<circle cx="7" cy="18.4" r="1.7" />
				<circle cx="17" cy="18.4" r="1.7" />
			</>
		),
		refresh: (
			<>
				<path d="M20 12a8 8 0 1 1-2.3-5.7" />
				<path d="M20 3.8V8h-4.2" />
			</>
		),
		chat: <path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.9A8 8 0 1 1 21 12z" />,
		cart: (
			<>
				<circle cx="9" cy="20" r="1.6" />
				<circle cx="17" cy="20" r="1.6" />
				<path d="M3 3h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.2L20 7H6" />
			</>
		),
	};
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
		>
			{paths[name]}
		</svg>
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
	const router = useRouter();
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
	const cover = itemCover(product, TECH_CATEGORIES, TECH_IMAGE);
	const hasRealCover = product.coverImageUrl.length > 0;

	const [qty, setQty] = useState(1);
	const [added, setAdded] = useState(false);
	const [variantSku, setVariantSku] = useState("");
	const [tab, setTab] = useState<"description" | "specs" | "support">(
		"description",
	);
	const [recentSlugs, setRecentSlugs] = useState<string[]>([]);

	/* Reset the buy box when navigating to another product. */
	useEffect(() => {
		setQty(1);
		setAdded(false);
		setVariantSku("");
		setTab("description");
	}, [product.slug]);

	/*
	 * Recently viewed: remember this slug (newest first, capped) and
	 * surface the previous ones. Only slugs are stored; titles/prices
	 * always come from the freshly published admin data.
	 */
	useEffect(() => {
		try {
			const raw = window.localStorage.getItem(TECH_RECENT_KEY);
			const parsed: unknown = raw ? JSON.parse(raw) : [];
			const previous = Array.isArray(parsed)
				? parsed.filter(
						(slug): slug is string =>
							typeof slug === "string" && slug.length > 0,
					)
				: [];
			setRecentSlugs(
				previous.filter((slug) => slug !== product.slug).slice(0, 8),
			);
			const next = [
				product.slug,
				...previous.filter((slug) => slug !== product.slug),
			].slice(0, 12);
			window.localStorage.setItem(TECH_RECENT_KEY, JSON.stringify(next));
		} catch {
			setRecentSlugs([]);
		}
	}, [product.slug]);

	const pool = selected ?? [product, ...initialRelated];
	const recent = recentSlugs
		.map((slug) => pool.find((item) => item.slug === slug))
		.filter((item): item is TechProduct => Boolean(item))
		.slice(0, 8);

	const variants = product.variants ?? [];
	const selectedVariant =
		variants.find((variant) => variant.sku === variantSku) ??
		variants.find((variant) => variant.isDefault) ??
		variants[0] ??
		null;
	const effectivePriceVnd = selectedVariant
		? selectedVariant.priceVnd
		: product.priceVnd;
	const variantLabel = selectedVariant
		? Object.entries(selectedVariant.attributes)
				.map(([key, value]) => `${key}: ${value}`)
				.join(" · ") || selectedVariant.sku
		: "";
	const outOfStock =
		product.stockStatus === "out-of-stock" ||
		(selectedVariant !== null &&
			selectedVariant.availableQuantity !== null &&
			selectedVariant.availableQuantity <= 0);
	const purchasable = effectivePriceVnd !== null && !outOfStock;
	const compareAtVnd =
		selectedVariant?.compareAtPriceVnd ?? product.compareAtPriceVnd;
	const discount =
		effectivePriceVnd && compareAtVnd && compareAtVnd > effectivePriceVnd
			? {
					percent: Math.round(
						(1 - effectivePriceVnd / compareAtVnd) * 100,
					),
					saved: compareAtVnd - effectivePriceVnd,
				}
			: null;

	const highlights = [
		...product.summary
			.split(/(?<=[.!?])\s+/)
			.map((sentence) => sentence.trim())
			.filter(Boolean)
			.slice(0, 3),
		...product.tags,
	]
		.filter((entry, index, all) => all.indexOf(entry) === index)
		.slice(0, 6);

	const specRows = [
		{
			label: { vi: "Thương hiệu", en: "Brand" },
			value: product.brand,
		},
		{
			label: { vi: "Danh mục", en: "Category" },
			value: category ? pick(category.label) : "",
		},
		{
			label: { vi: "Tình trạng sản phẩm", en: "Condition" },
			value: labelOf(CONDITION_LABELS, product.condition, pick),
		},
		{
			label: { vi: "Tình trạng hàng", en: "Availability" },
			value: labelOf(STOCK_LABELS, product.stockStatus, pick),
		},
		{
			label: { vi: "Bảo hành", en: "Warranty" },
			value: warrantyLabel(product, pick),
		},
		{
			label: { vi: "Đặc điểm / từ khóa", en: "Features / keywords" },
			value: product.tags.join(", "),
		},
	].filter((row) => row.value.trim().length > 0);

	const changeQty = (next: number) => {
		setQty(Math.min(999, Math.max(1, next)));
		setAdded(false);
	};
	const variantArg = selectedVariant
		? {
				sku: selectedVariant.sku,
				label: variantLabel,
				priceVnd: selectedVariant.priceVnd,
			}
		: undefined;
	const handleAddToCart = () => {
		addToTechCart(product, qty, variantArg);
		setAdded(true);
	};
	const handleBuyNow = () => {
		addToTechCart(product, qty, variantArg);
		router.push("/mer-tech/thanh-toan");
	};

	const priceBlock = effectivePriceVnd ? (
		<div className={pillar.techDetailPriceBox}>
			<p className={pillar.techDetailPrice}>
				{formatVnd(effectivePriceVnd)}
			</p>
			{discount && compareAtVnd ? (
				<p className={pillar.techDetailPriceMeta}>
					<span className={pillar.comparePrice}>
						{formatVnd(compareAtVnd)}
					</span>
					<span className={pillar.techDetailDiscount}>
						-{discount.percent}%
					</span>
					<span>
						{pick({ vi: "Tiết kiệm", en: "You save" })}{" "}
						<strong>{formatVnd(discount.saved)}</strong>
					</span>
				</p>
			) : null}
			{purchasable && qty > 1 ? (
				<p className={pillar.techDetailSubtotal}>
					{pick({ vi: "Tạm tính", en: "Subtotal" })} {qty} ×{" "}
					{formatVnd(effectivePriceVnd)} ={" "}
					<strong>{formatVnd(effectivePriceVnd * qty)}</strong>
				</p>
			) : null}
		</div>
	) : (
		<div className={pillar.techDetailPriceBox}>
			<p className={pillar.techDetailPriceAsk}>
				{pick({
					vi: "Liên hệ để biết giá",
					en: "Contact for price",
				})}
			</p>
			<p className={pillar.techDetailPriceMeta}>
				{pick({
					vi: "MER báo giá thật theo tình trạng hàng tại thời điểm bạn hỏi — không niêm yết giá ảo.",
					en: "MER quotes the real price for the stock available when you ask — no made-up list price.",
				})}
			</p>
		</div>
	);

	const buyActions = purchasable ? (
		<>
			<div className={pillar.techDetailBuyRow}>
				<div
					className={pillar.techDetailQty}
					role="group"
					aria-label={pick({ vi: "Số lượng", en: "Quantity" })}
				>
					<button
						type="button"
						onClick={() => changeQty(qty - 1)}
						disabled={qty <= 1}
						aria-label={pick({
							vi: "Giảm số lượng",
							en: "Decrease quantity",
						})}
					>
						−
					</button>
					<input
						type="text"
						inputMode="numeric"
						value={qty}
						aria-label={pick({
							vi: "Số lượng muốn mua",
							en: "Quantity to buy",
						})}
						onChange={(event) => {
							const digits = event.target.value
								.replace(/[^\d]/g, "")
								.slice(0, 3);
							changeQty(digits ? Number(digits) : 1);
						}}
					/>
					<button
						type="button"
						onClick={() => changeQty(qty + 1)}
						disabled={qty >= 999}
						aria-label={pick({
							vi: "Tăng số lượng",
							en: "Increase quantity",
						})}
					>
						+
					</button>
				</div>
				<button
					type="button"
					className={pillar.techDetailAddBtn}
					onClick={handleAddToCart}
				>
					<TechDetailIcon name="cart" />
					{pick({ vi: "Thêm vào giỏ", en: "Add to cart" })}
				</button>
			</div>
			<button
				type="button"
				className={pillar.techDetailBuyBtn}
				onClick={handleBuyNow}
			>
				{product.stockStatus === "preorder"
					? pick({ vi: "Đặt trước ngay", en: "Pre-order now" })
					: pick({ vi: "Mua ngay", en: "Buy now" })}
			</button>
			<p className={pillar.techDetailAdded} aria-live="polite">
				{added ? (
					<>
						{pick({
							vi: `Đã thêm ${qty} sản phẩm vào giỏ.`,
							en: `Added ${qty} item(s) to your cart.`,
						})}{" "}
						<Link href="/mer-tech/thanh-toan">
							{pick({
								vi: "Tới thanh toán →",
								en: "Go to checkout →",
							})}
						</Link>
					</>
				) : null}
			</p>
		</>
	) : (
		<div className={pillar.techDetailAskRow}>
			<a
				className={pillar.techDetailBuyBtn}
				href={ZALO_URL}
				target="_blank"
				rel="noopener noreferrer"
			>
				<TechDetailIcon name="chat" />
				{outOfStock
					? pick({
							vi: "Hỏi khi nào có hàng qua Zalo",
							en: "Ask on Zalo when it is back",
						})
					: pick({
							vi: "Hỏi giá qua Zalo",
							en: "Ask the price on Zalo",
						})}
			</a>
			<button
				type="button"
				className={pillar.techDetailAddBtn}
				onClick={() => scrollToId("dat-hang")}
			>
				{pick({
					vi: "Gửi form đặt hàng / đặt trước",
					en: "Send an order / pre-order form",
				})}
			</button>
		</div>
	);

	const tabs: {
		id: typeof tab;
		label: Localized;
	}[] = [
		{ id: "description", label: { vi: "Mô tả", en: "Description" } },
		{
			id: "specs",
			label: { vi: "Thông số kỹ thuật", en: "Specifications" },
		},
		{
			id: "support",
			label: {
				vi: "Bảo hành & giao hàng",
				en: "Warranty & delivery",
			},
		},
	];

	return (
		<div className={pillar.techDetail}>
			<section className={pillar.techDetailTop}>
				<div className={styles.container}>
					<div className={pillar.techDetailCrumbRow}>
						<nav
							aria-label={pick({
								vi: "Đường dẫn trang",
								en: "Breadcrumb",
							})}
						>
							<ol className={pillar.techDetailCrumbs}>
								<li>
									<Link href="/">
										{pick({ vi: "Trang chủ", en: "Home" })}
									</Link>
								</li>
								<li>
									<Link href="/mer-tech">MER Tech</Link>
								</li>
								{category ? (
									<li>
										<Link
											href={`/mer-tech?danh-muc=${category.slug}`}
										>
											{pick(category.label)}
										</Link>
									</li>
								) : null}
								<li aria-current="page">{product.title}</li>
							</ol>
						</nav>
						<TechCartButton />
					</div>

					<div className={pillar.techDetailGrid}>
						<div className={pillar.techDetailGallery}>
							<figure className={pillar.techDetailMedia}>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={cover}
									alt={product.title}
									width={1200}
									height={900}
								/>
								<span className={pillar.badgeRow}>
									{discount ? (
										<span
											className={`${pillar.badge} ${pillar.techDetailBadgeSale}`}
										>
											-{discount.percent}%
										</span>
									) : null}
									{featuredBadge(product.featured, pick)}
									{stockBadge(product.stockStatus, pick)}
								</span>
							</figure>
							{!hasRealCover ? (
								<p className={pillar.techDetailMediaNote}>
									{pick({
										vi: "Hình minh họa theo danh mục. Nhắn Zalo để MER gửi ảnh thật của sản phẩm trước khi bạn quyết định.",
										en: "Category illustration. Message MER on Zalo for real photos of this product before you decide.",
									})}
								</p>
							) : null}
							{highlights.length > 0 ? (
								<div className={pillar.techDetailHighlights}>
									<h2>
										{pick({
											vi: "Điểm nổi bật",
											en: "Highlights",
										})}
									</h2>
									<ul>
										{highlights.map((entry) => (
											<li key={entry}>
												<TechDetailIcon name="check" />
												<span>{entry}</span>
											</li>
										))}
									</ul>
								</div>
							) : null}
						</div>

						<div className={pillar.techDetailBuy}>
							{product.brand || category ? (
								<p className={pillar.techDetailBrand}>
									{product.brand ? (
										<span>{product.brand}</span>
									) : null}
									{product.brand && category ? (
										<span aria-hidden="true"> · </span>
									) : null}
									{category ? (
										<Link
											href={`/mer-tech?danh-muc=${category.slug}`}
										>
											{pick(category.label)}
										</Link>
									) : null}
								</p>
							) : null}
							<h1 className={pillar.techDetailTitle}>
								{product.title}
							</h1>
							<div className={pillar.techDetailBadges}>
								{stockBadge(product.stockStatus, pick)}
								{conditionBadge(product.condition, pick)}
								{product.warranty ? (
									<span className={pillar.badge}>
										{pick({
											vi: "Bảo hành",
											en: "Warranty",
										})}
										: {warrantyLabel(product, pick)}
									</span>
								) : null}
								{featuredBadge(product.featured, pick)}
							</div>

							{product.rating && product.rating.count > 0 ? (
								<p className={pillar.techDetailRating}>
									<span aria-hidden="true">★★★★★</span>{" "}
									<strong>
										{product.rating.average?.toFixed(1)}/5
									</strong>{" "}
									· {product.rating.count}{" "}
									{pick({
										vi: "đánh giá đã duyệt",
										en: "approved reviews",
									})}{" "}
									·{" "}
									<a href="#danh-gia">
										{pick({
											vi: "Xem đánh giá",
											en: "Read reviews",
										})}
									</a>
								</p>
							) : null}
							{priceBlock}
							{variants.length > 1 ? (
								<div
									className={pillar.techVariantPicker}
									role="radiogroup"
									aria-label={pick({
										vi: "Chọn phiên bản",
										en: "Choose a variant",
									})}
								>
									<p>
										{pick({
											vi: "Phiên bản",
											en: "Variant",
										})}
										: <strong>{variantLabel}</strong>
									</p>
									<div className={pillar.techVariantOptions}>
										{variants.map((variant) => {
											const label =
												Object.values(
													variant.attributes,
												).join(" · ") || variant.sku;
											const variantOut =
												variant.availableQuantity !==
													null &&
												variant.availableQuantity <= 0;
											return (
												<button
													key={variant.sku}
													type="button"
													role="radio"
													aria-checked={
														selectedVariant?.sku ===
														variant.sku
													}
													disabled={variantOut}
													className={`${pillar.techVariantOption} ${
														selectedVariant?.sku ===
														variant.sku
															? pillar.techVariantOptionActive
															: ""
													}`}
													onClick={() => {
														setVariantSku(
															variant.sku,
														);
														setAdded(false);
													}}
												>
													<span>{label}</span>
													<strong>
														{formatVnd(
															variant.priceVnd,
														)}
													</strong>
													{variantOut ? (
														<em>
															{pick({
																vi: "Hết hàng",
																en: "Out of stock",
															})}
														</em>
													) : variant.availableQuantity !==
													  null ? (
														<em>
															{pick({
																vi: "Còn",
																en: "Available",
															})}
															:{" "}
															{
																variant.availableQuantity
															}
														</em>
													) : null}
												</button>
											);
										})}
									</div>
								</div>
							) : null}
							{buyActions}
							<TechListButtons product={product} />

							<a
								className={pillar.techDetailZaloBtn}
								href={ZALO_URL}
								target="_blank"
								rel="noopener noreferrer"
							>
								<TechDetailIcon name="chat" />
								{pick({
									vi: "Hỏi nhanh qua Zalo",
									en: "Quick question on Zalo",
								})}
							</a>

							<ul className={pillar.techDetailCommit}>
								<li>
									<TechDetailIcon name="shield" />
									<span>
										{product.warranty
											? `${pick({ vi: "Bảo hành", en: "Warranty" })}: ${warrantyLabel(product, pick)}. `
											: pick({
													vi: "Bảo hành xác nhận cụ thể theo sản phẩm khi chốt đơn. ",
													en: "Warranty is confirmed for this exact product when you order. ",
												})}
										<Link href="/chinh-sach/bao-hanh-ho-tro">
											{pick({
												vi: "Chính sách bảo hành & hỗ trợ",
												en: "Warranty & support policy",
											})}
										</Link>
									</span>
								</li>
								<li>
									<TechDetailIcon name="truck" />
									<span>
										{pick({
											vi: "Cách giao và phí giao (nếu có) được MER xác nhận với bạn trước khi chốt đơn, chưa thanh toán khi chưa rõ.",
											en: "Delivery method and any delivery fee are confirmed with you before the order is finalised — nothing to pay while anything is unclear.",
										})}
									</span>
								</li>
								<li>
									<TechDetailIcon name="refresh" />
									<span>
										{pick({
											vi: "Đổi trả và hoàn tiền xử lý theo thỏa thuận khi chốt đơn. ",
											en: "Returns and refunds follow the agreement made when you order. ",
										})}
										<Link href="/chinh-sach/thanh-toan-hoan-tien">
											{pick({
												vi: "Chính sách thanh toán & hoàn tiền",
												en: "Payment & refund policy",
											})}
										</Link>
									</span>
								</li>
								<li>
									<TechDetailIcon name="check" />
									<span>
										{pick({
											vi: "Giá và tồn kho được kiểm tra lại tại thời điểm bạn đặt; chỉ giao dịch qua Zalo và số điện thoại công khai của MER.",
											en: "Price and stock are re-checked when you order; only deal through MER's public Zalo and phone number.",
										})}
									</span>
								</li>
							</ul>
						</div>
					</div>
				</div>
			</section>

			<Section>
				<div
					className={pillar.techDetailTabs}
					role="tablist"
					aria-label={pick({
						vi: "Thông tin sản phẩm",
						en: "Product information",
					})}
				>
					{tabs.map((entry) => (
						<button
							key={entry.id}
							type="button"
							role="tab"
							id={`tech-detail-tab-${entry.id}`}
							aria-selected={tab === entry.id}
							aria-controls={`tech-detail-panel-${entry.id}`}
							className={
								tab === entry.id
									? pillar.techDetailTabActive
									: pillar.techDetailTab
							}
							onClick={() => setTab(entry.id)}
						>
							{pick(entry.label)}
						</button>
					))}
				</div>

				<div
					role="tabpanel"
					id={`tech-detail-panel-${tab}`}
					aria-labelledby={`tech-detail-tab-${tab}`}
					className={pillar.techDetailPanel}
				>
					{tab === "description" ? (
						product.body || product.summary ? (
							<>
								<DetailBody
									body={product.body}
									summary={product.summary}
								/>
								<TagList tags={product.tags} />
							</>
						) : (
							<p className={pillar.techDetailPanelNote}>
								{pick({
									vi: "MER chưa đăng mô tả chi tiết cho sản phẩm này. Nhắn Zalo hoặc gửi form bên dưới, MER sẽ gửi thông tin thật của sản phẩm cho bạn.",
									en: "MER has not published a detailed description for this product yet. Message us on Zalo or send the form below and MER will send the real product details.",
								})}
							</p>
						)
					) : null}

					{tab === "specs" ? (
						specRows.length > 0 ? (
							<table className={pillar.techDetailSpecTable}>
								<tbody>
									{specRows.map((row) => (
										<tr key={row.label.vi}>
											<th scope="row">
												{pick(row.label)}
											</th>
											<td>{row.value}</td>
										</tr>
									))}
								</tbody>
							</table>
						) : (
							<p className={pillar.techDetailPanelNote}>
								{pick({
									vi: "Thông số chi tiết chưa được đăng cho sản phẩm này. Liên hệ MER qua Zalo để nhận thông số thật trước khi mua.",
									en: "Detailed specifications have not been published for this product yet. Contact MER on Zalo for the real specs before buying.",
								})}
							</p>
						)
					) : null}

					{tab === "support" ? (
						<div className={pillar.techDetailSupport}>
							<h3>
								{pick({
									vi: "Bảo hành",
									en: "Warranty",
								})}
							</h3>
							<p>
								{product.warranty
									? `${pick({ vi: "Sản phẩm này ghi bảo hành", en: "This product lists warranty" })}: ${warrantyLabel(product, pick)}. ${pick({ vi: "Phạm vi và cách tiếp nhận bảo hành cụ thể được MER xác nhận với bạn khi chốt đơn.", en: "The exact coverage and how to claim are confirmed with you when you order." })}`
									: pick({
											vi: "Thời hạn bảo hành chưa được ghi trên trang sản phẩm này. MER sẽ xác nhận rõ bảo hành của đúng sản phẩm trước khi bạn thanh toán.",
											en: "The warranty period is not stated on this product page. MER will confirm the exact warranty for this product before you pay.",
										})}{" "}
								<Link href="/chinh-sach/bao-hanh-ho-tro">
									{pick({
										vi: "Xem chính sách bảo hành & hỗ trợ",
										en: "See the warranty & support policy",
									})}
								</Link>
							</p>
							<h3>
								{pick({
									vi: "Giao hàng & đổi trả",
									en: "Delivery & returns",
								})}
							</h3>
							<p>
								{pick({
									vi: "Cách giao, thời gian giao và phí giao (nếu có) phụ thuộc vào sản phẩm và địa chỉ của bạn nên MER xác nhận trực tiếp qua Zalo hoặc điện thoại trước khi chốt đơn. Điều kiện đổi trả và hoàn tiền cũng được thỏa thuận rõ tại thời điểm đặt hàng.",
									en: "Delivery method, timing and any fee depend on the product and your address, so MER confirms them directly on Zalo or by phone before finalising your order. Return and refund conditions are likewise agreed clearly when you order.",
								})}{" "}
								<Link href="/chinh-sach/thanh-toan-hoan-tien">
									{pick({
										vi: "Xem chính sách thanh toán & hoàn tiền",
										en: "See the payment & refund policy",
									})}
								</Link>
							</p>
							<p>
								<a
									href={ZALO_URL}
									target="_blank"
									rel="noopener noreferrer"
								>
									{pick({
										vi: "Nhắn Zalo cho MER để xác nhận trước khi mua →",
										en: "Message MER on Zalo to confirm before buying →",
									})}
								</a>
							</p>
						</div>
					) : null}
				</div>
			</Section>

			{product.variants && product.variants.length > 0 ? (
				<Section>
					<SectionHead
						kicker={pick({
							vi: "Phiên bản & tồn kho",
							en: "Variants & stock",
						})}
						title={pick({
							vi: "Các phiên bản đang bán",
							en: "Available variants",
						})}
						lead={pick({
							vi: "Giá và tồn kho lấy trực tiếp từ hệ thống catalog/kho của MER; MER vẫn xác nhận lại trước khi chốt đơn.",
							en: "Price and stock come directly from MER's catalog/inventory system; MER still re-confirms before finalising.",
						})}
					/>
					<ul>
						{product.variants.map((variant) => (
							<li key={variant.id}>
								<strong>{variant.sku}</strong>
								{Object.entries(variant.attributes).length > 0
									? ` — ${Object.entries(variant.attributes)
											.map(
												([key, value]) =>
													`${key}: ${value}`,
											)
											.join(", ")}`
									: ""}
								{` — ${formatVnd(variant.priceVnd)}`}
								{variant.availableQuantity !== null
									? ` · ${pick({ vi: "Còn", en: "Available" })}: ${variant.availableQuantity}`
									: ` · ${pick({ vi: "Tồn kho xác nhận khi đặt", en: "Stock confirmed on order" })}`}
							</li>
						))}
					</ul>
					{product.availableQuantity !== null &&
					product.availableQuantity !== undefined ? (
						<p>
							{pick({
								vi: "Tổng tồn khả dụng",
								en: "Total available",
							})}
							: <strong>{product.availableQuantity}</strong>
						</p>
					) : null}
				</Section>
			) : null}

			<Section id="danh-gia">
				<SectionHead
					kicker={pick({
						vi: "Đánh giá thật từ khách hàng",
						en: "Real customer reviews",
					})}
					title={pick({
						vi: "Đánh giá sản phẩm",
						en: "Product reviews",
					})}
					lead={pick({
						vi: "Chỉ đánh giá đã được MER kiểm duyệt mới hiển thị. Nhãn “Đã mua hàng” chỉ cấp cho đánh giá khớp một đơn đã giao thật.",
						en: "Only reviews moderated by MER are shown. The “Verified purchase” label is granted only to reviews matching a truly delivered order.",
					})}
				/>
				<TechReviewsSection slug={product.slug} />
			</Section>

			<Section id="dat-hang" tint>
				<SectionHead
					kicker={pick({
						vi: "Mua nhanh không qua giỏ",
						en: "Quick order without the cart",
					})}
					title={pick({
						vi: "Đặt hàng sản phẩm này",
						en: "Order this product",
					})}
					lead={pick({
						vi: "Gửi form, MER liên hệ xác nhận hàng, giá và cách giao trước khi bạn thanh toán bất cứ khoản nào. Đơn gửi tại đây vào thẳng hộp thư quản trị của MER.",
						en: "Send the form and MER will confirm stock, price and delivery before you pay anything. Orders sent here go straight to MER's admin inbox.",
					})}
				/>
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
					<ul className={pillar.techDetailRelatedTrack}>
						{related.map((item) => (
							<li key={item.slug}>
								<TechCard product={item} />
							</li>
						))}
					</ul>
					<RelatedLinks
						links={[
							...(category
								? [
										{
											href: `/mer-tech?danh-muc=${category.slug}`,
											label: {
												vi: `Tất cả ${category.label.vi} tại MER Tech`,
												en: `All ${category.label.en} at MER Tech`,
											},
										},
									]
								: []),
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

			{recent.length > 0 ? (
				<Section tint={related.length === 0}>
					<SectionHead
						kicker={pick({
							vi: "Bạn vừa xem",
							en: "Recently viewed",
						})}
						title={pick({
							vi: "Sản phẩm đã xem gần đây",
							en: "Recently viewed products",
						})}
					/>
					<ul className={pillar.techDetailRelatedTrack}>
						{recent.map((item) => (
							<li key={item.slug}>
								<TechCard product={item} />
							</li>
						))}
					</ul>
				</Section>
			) : null}

			{/* Mobile sticky buy bar; spacer keeps footer content clear. */}
			<div className={pillar.techDetailStickySpacer} aria-hidden="true" />
			<div className={pillar.techDetailStickyBar}>
				<div className={pillar.techDetailStickyPrice}>
					{product.priceVnd ? (
						<>
							<strong>{formatVnd(product.priceVnd)}</strong>
							{discount && product.compareAtPriceVnd ? (
								<span className={pillar.comparePrice}>
									{formatVnd(product.compareAtPriceVnd)}
								</span>
							) : null}
						</>
					) : (
						<strong>
							{pick({
								vi: "Liên hệ để biết giá",
								en: "Contact for price",
							})}
						</strong>
					)}
				</div>
				{purchasable ? (
					<>
						<button
							type="button"
							className={pillar.techDetailStickyAdd}
							onClick={handleAddToCart}
						>
							{pick({ vi: "Thêm giỏ", en: "Add to cart" })}
						</button>
						<button
							type="button"
							className={pillar.techDetailStickyBuy}
							onClick={handleBuyNow}
						>
							{product.stockStatus === "preorder"
								? pick({ vi: "Đặt trước", en: "Pre-order" })
								: pick({ vi: "Mua ngay", en: "Buy now" })}
						</button>
					</>
				) : (
					<a
						className={pillar.techDetailStickyBuy}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{outOfStock
							? pick({
									vi: "Hỏi khi có hàng",
									en: "Ask when back",
								})
							: pick({ vi: "Hỏi giá Zalo", en: "Ask on Zalo" })}
					</a>
				)}
			</div>
		</div>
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
						<div className={pillar.techCardActions}>
							<FoodAddButton item={item} />
						</div>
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
				<FoodCartPanel items={selected ?? [item]} />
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

			<Section>
				<ReportListingForm slug={listing.slug} />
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
