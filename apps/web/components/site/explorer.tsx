"use client";

/**
 * Interactive explorer utilities for the public MER site: list/grid
 * view toggle (persisted per section + ?view= query), instant
 * diacritic-free search with keyboard suggestions and highlighting,
 * tag chips, load-more, favourites, recently viewed, module compare
 * tray, reading tools (TOC, progress, share/print), back-to-top and
 * the Ctrl/Cmd+K command palette over every content type.
 */
import React, {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { matchesSearch, normalizeSearchText, useLanguage } from "./language";
import { ARTICLES, CATEGORIES, EXAMPLES } from "./content";
import { GUIDES } from "./guides";
import { POLICIES } from "./policies";
import { PROJECTS } from "./projects";
import { landingText } from "../landing/locales";
import { MODULE_ARTICLES } from "./module-articles";
import { PRODUCTS } from "./products";
import { TAGS, tagBySlug, tagsFor, type TaggedKind } from "./tags";

/* ---------------- View mode (list / grid) ---------------- */

export type ViewMode = "list" | "grid";

export function useViewMode(section: string, fallback: ViewMode) {
	const [view, setViewState] = useState<ViewMode>(fallback);
	useEffect(() => {
		const fromUrl = new URLSearchParams(window.location.search).get(
			"view",
		);
		const stored = window.localStorage.getItem(`mer-view-${section}`);
		if (fromUrl === "list" || fromUrl === "grid") setViewState(fromUrl);
		else if (stored === "list" || stored === "grid")
			setViewState(stored);
	}, [section]);
	const setView = useCallback(
		(next: ViewMode) => {
			setViewState(next);
			window.localStorage.setItem(`mer-view-${section}`, next);
			const url = new URL(window.location.href);
			url.searchParams.set("view", next);
			window.history.replaceState(null, "", url.toString());
		},
		[section],
	);
	return [view, setView] as const;
}

export function ViewToggle({
	view,
	onChange,
}: {
	view: ViewMode;
	onChange: (view: ViewMode) => void;
}) {
	const { t } = useLanguage();
	return (
		<div
			className={site.viewToggle}
			role="group"
			aria-label={t("mer.landing.viewLabel")}
		>
			<button
				type="button"
				className={view === "grid" ? site.viewActive : ""}
				aria-pressed={view === "grid"}
				onClick={() => onChange("grid")}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<rect x="3" y="3" width="8" height="8" rx="2" />
					<rect x="13" y="3" width="8" height="8" rx="2" />
					<rect x="3" y="13" width="8" height="8" rx="2" />
					<rect x="13" y="13" width="8" height="8" rx="2" />
				</svg>
				{t("mer.landing.viewGrid")}
			</button>
			<button
				type="button"
				className={view === "list" ? site.viewActive : ""}
				aria-pressed={view === "list"}
				onClick={() => onChange("list")}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<rect x="3" y="4" width="18" height="4" rx="2" />
					<rect x="3" y="10" width="18" height="4" rx="2" />
					<rect x="3" y="16" width="18" height="4" rx="2" />
				</svg>
				{t("mer.landing.viewList")}
			</button>
		</div>
	);
}

/* ---------------- Highlight matched words ---------------- */

export function Highlight({
	text,
	query,
}: {
	text: string;
	query: string;
}) {
	const words = normalizeSearchText(query).split(" ").filter(Boolean);
	if (words.length === 0) return <>{text}</>;
	const parts = text.split(/(\s+)/);
	return (
		<>
			{parts.map((part, index) => {
				const hit =
					part.trim() &&
					words.some((word) =>
						normalizeSearchText(part).includes(word),
					);
				return hit ? (
					<mark key={index} className={site.mark}>
						{part}
					</mark>
				) : (
					<React.Fragment key={index}>{part}</React.Fragment>
				);
			})}
		</>
	);
}

/* ---------------- Instant search with suggestions ---------------- */

export interface Suggestion {
	href: string;
	title: string;
	typeLabel: string;
}

export function SearchBox({
	value,
	onChange,
	placeholder,
	label,
	suggestions,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
	label: string;
	suggestions: Suggestion[];
}) {
	const { t } = useLanguage();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(-1);
	const inputRef = useRef<HTMLInputElement>(null);
	const listId = useRef(
		`mer-suggest-${Math.random().toString(36).slice(2, 8)}`,
	).current;
	const shown = value.trim() ? suggestions.slice(0, 7) : [];
	return (
		<div className={site.searchBox}>
			<label className={site.searchLabel}>
				{label}
				<span className={site.searchField}>
					<input
						ref={inputRef}
						type="search"
						role="combobox"
						aria-expanded={open && shown.length > 0}
						aria-controls={listId}
						aria-activedescendant={
							active >= 0 ? `${listId}-${active}` : undefined
						}
						value={value}
						placeholder={placeholder}
						aria-label={label}
						onChange={(event) => {
							onChange(event.target.value);
							setOpen(true);
							setActive(-1);
						}}
						onFocus={() => setOpen(true)}
						onBlur={() =>
							window.setTimeout(() => setOpen(false), 150)
						}
						onKeyDown={(event) => {
							if (event.key === "ArrowDown") {
								event.preventDefault();
								setOpen(true);
								setActive((a) =>
									Math.min(a + 1, shown.length - 1),
								);
							} else if (event.key === "ArrowUp") {
								event.preventDefault();
								setActive((a) => Math.max(a - 1, -1));
							} else if (event.key === "Enter") {
								if (active >= 0 && shown[active]) {
									event.preventDefault();
									setOpen(false);
									router.push(shown[active].href);
								}
							} else if (event.key === "Escape") {
								if (open) setOpen(false);
								else onChange("");
							}
						}}
					/>
					{value ? (
						<button
							type="button"
							className={site.searchClear}
							aria-label={t("mer.landing.searchClear")}
							onClick={() => {
								onChange("");
								inputRef.current?.focus();
							}}
						>
							×
						</button>
					) : null}
				</span>
			</label>
			{open && shown.length > 0 ? (
				<ul
					id={listId}
					role="listbox"
					aria-label={t("mer.landing.searchSuggestions")}
					className={site.suggestList}
				>
					{shown.map((item, index) => (
						<li
							key={item.href}
							id={`${listId}-${index}`}
							role="option"
							aria-selected={index === active}
							className={
								index === active ? site.suggestActive : ""
							}
							onMouseEnter={() => setActive(index)}
							onMouseDown={(event) => {
								event.preventDefault();
								setOpen(false);
								router.push(item.href);
							}}
						>
							<span>{item.title}</span>
							<small>{item.typeLabel}</small>
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}

/* ---------------- Tags ---------------- */

export function TagChips({
	kind,
	slug,
	categorySlug,
	onPick,
	activeTag,
}: {
	kind: TaggedKind;
	slug: string;
	categorySlug?: string;
	onPick?: (tagSlug: string) => void;
	activeTag?: string;
}) {
	const { pick } = useLanguage();
	const slugs = tagsFor(kind, slug, categorySlug);
	return (
		<ul className={site.tagRow}>
			{slugs.map((tagSlug) => {
				const def = tagBySlug(tagSlug);
				if (!def) return null;
				const label = `#${pick(def.name)}`;
				return (
					<li key={tagSlug}>
						{onPick ? (
							<button
								type="button"
								className={`${site.tagChip} ${activeTag === tagSlug ? site.tagActive : ""}`}
								aria-pressed={activeTag === tagSlug}
								onClick={() => onPick(tagSlug)}
							>
								{label}
							</button>
						) : (
							<Link
								href={`/tags/${tagSlug}`}
								className={site.tagChip}
							>
								{label}
							</Link>
						)}
					</li>
				);
			})}
		</ul>
	);
}

export function TagFilterRow({
	activeTag,
	onPick,
	available,
}: {
	activeTag: string;
	onPick: (tagSlug: string) => void;
	available?: string[];
}) {
	const { pick, t } = useLanguage();
	const defs = available
		? TAGS.filter((def) => available.includes(def.slug))
		: TAGS;
	return (
		<ul className={site.tagRow} aria-label={t("mer.landing.navTags")}>
			{defs.map((def) => (
				<li key={def.slug}>
					<button
						type="button"
						className={`${site.tagChip} ${activeTag === def.slug ? site.tagActive : ""}`}
						aria-pressed={activeTag === def.slug}
						onClick={() =>
							onPick(activeTag === def.slug ? "" : def.slug)
						}
					>
						#{pick(def.name)}
					</button>
				</li>
			))}
		</ul>
	);
}

export function ActiveFilters({
	filters,
	onClearAll,
}: {
	filters: { label: string; onClear: () => void }[];
	onClearAll: () => void;
}) {
	const { t } = useLanguage();
	if (filters.length === 0) return null;
	return (
		<div className={site.activeFilters}>
			<span>{t("mer.landing.activeFilters")}:</span>
			{filters.map((filter) => (
				<button
					key={filter.label}
					type="button"
					className={site.activeChip}
					onClick={filter.onClear}
				>
					{filter.label} ×
				</button>
			))}
			<button
				type="button"
				className={site.clearBtn}
				onClick={onClearAll}
			>
				{t("mer.landing.clearAllFilters")}
			</button>
		</div>
	);
}

/* ---------------- Load more ---------------- */

export function useLoadMore<T>(items: T[], pageSize = 12) {
	const [count, setCount] = useState(pageSize);
	useEffect(() => {
		setCount(pageSize);
	}, [items, pageSize]);
	return {
		visible: items.slice(0, count),
		hasMore: count < items.length,
		loadMore: () => setCount((c) => c + pageSize),
		shown: Math.min(count, items.length),
		total: items.length,
	};
}

export function LoadMoreBar({
	shown,
	total,
	hasMore,
	onLoadMore,
}: {
	shown: number;
	total: number;
	hasMore: boolean;
	onLoadMore: () => void;
}) {
	const { t } = useLanguage();
	if (total === 0) return null;
	return (
		<div className={site.loadMoreBar}>
			<span role="status">
				{t("mer.landing.showingCount", { v0: shown, v1: total })}
			</span>
			{hasMore ? (
				<button
					type="button"
					className={styles.btnBrown}
					onClick={onLoadMore}
				>
					{t("mer.landing.loadMore")}
				</button>
			) : null}
		</div>
	);
}

/* ---------------- Favourites ---------------- */

export interface SavedItem {
	kind: TaggedKind;
	slug: string;
	href: string;
	titleVi: string;
	titleEn: string;
}

const FAV_KEY = "mer-favorites";
const FAV_EVENT = "mer-favorites-change";

export function readFavorites(): SavedItem[] {
	try {
		return JSON.parse(
			window.localStorage.getItem(FAV_KEY) ?? "[]",
		) as SavedItem[];
	} catch {
		return [];
	}
}

export function useFavorites() {
	const [items, setItems] = useState<SavedItem[]>([]);
	useEffect(() => {
		const sync = () => setItems(readFavorites());
		sync();
		window.addEventListener(FAV_EVENT, sync);
		return () => window.removeEventListener(FAV_EVENT, sync);
	}, []);
	return items;
}

export function FavoriteButton({ item }: { item: SavedItem }) {
	const { t } = useLanguage();
	const items = useFavorites();
	const saved = items.some(
		(entry) => entry.kind === item.kind && entry.slug === item.slug,
	);
	return (
		<button
			type="button"
			className={`${site.favBtn} ${saved ? site.favActive : ""}`}
			aria-pressed={saved}
			aria-label={t(
				saved
					? "mer.landing.favoriteRemove"
					: "mer.landing.favoriteAdd",
			)}
			title={t(
				saved
					? "mer.landing.favoriteRemove"
					: "mer.landing.favoriteAdd",
			)}
			onClick={() => {
				const current = readFavorites();
				const next = saved
					? current.filter(
							(entry) =>
								!(
									entry.kind === item.kind &&
									entry.slug === item.slug
								),
						)
					: [item, ...current];
				window.localStorage.setItem(FAV_KEY, JSON.stringify(next));
				window.dispatchEvent(new Event(FAV_EVENT));
			}}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M6 3h12v18l-6-4.5L6 21z" />
			</svg>
			<span className={site.favLabel}>
				{t(saved ? "mer.landing.savedShort" : "mer.landing.saveShort")}
			</span>
		</button>
	);
}

/* ---------------- Recently viewed ---------------- */

const RECENT_KEY = "mer-recently-viewed";

export function recordRecent(item: SavedItem) {
	try {
		const current = JSON.parse(
			window.localStorage.getItem(RECENT_KEY) ?? "[]",
		) as SavedItem[];
		const next = [
			item,
			...current.filter(
				(entry) =>
					!(entry.kind === item.kind && entry.slug === item.slug),
			),
		].slice(0, 8);
		window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
	} catch {
		/* storage unavailable */
	}
}

export function useRecordRecent(item: SavedItem) {
	const key = `${item.kind}:${item.slug}`;
	useEffect(() => {
		recordRecent(item);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key]);
}

export function RecentlyViewed({ excludeSlug }: { excludeSlug?: string }) {
	const { t, language } = useLanguage();
	const [items, setItems] = useState<SavedItem[]>([]);
	useEffect(() => {
		try {
			const all = JSON.parse(
				window.localStorage.getItem(RECENT_KEY) ?? "[]",
			) as SavedItem[];
			setItems(all.filter((entry) => entry.slug !== excludeSlug));
		} catch {
			setItems([]);
		}
	}, [excludeSlug]);
	if (items.length === 0) return null;
	return (
		<section className={styles.section}>
			<div className={styles.container}>
				<h2 className={styles.h2}>
					{t("mer.landing.recentlyViewed")}
				</h2>
				<ul className={site.recentRow}>
					{items.slice(0, 6).map((item) => (
						<li key={`${item.kind}-${item.slug}`}>
							<Link href={item.href}>
								{language === "vi"
									? item.titleVi
									: item.titleEn}
							</Link>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}

/* ---------------- Module compare ---------------- */

const COMPARE_KEY = "mer-compare-modules";
const COMPARE_EVENT = "mer-compare-change";

export function readCompare(): string[] {
	try {
		return JSON.parse(
			window.sessionStorage.getItem(COMPARE_KEY) ?? "[]",
		) as string[];
	} catch {
		return [];
	}
}

function writeCompare(slugs: string[]) {
	window.sessionStorage.setItem(COMPARE_KEY, JSON.stringify(slugs));
	window.dispatchEvent(new Event(COMPARE_EVENT));
}

export function useCompare() {
	const [slugs, setSlugs] = useState<string[]>([]);
	useEffect(() => {
		const sync = () => setSlugs(readCompare());
		sync();
		window.addEventListener(COMPARE_EVENT, sync);
		return () => window.removeEventListener(COMPARE_EVENT, sync);
	}, []);
	return slugs;
}

export function CompareButton({ slug }: { slug: string }) {
	const { t } = useLanguage();
	const slugs = useCompare();
	const active = slugs.includes(slug);
	return (
		<button
			type="button"
			className={`${site.compareBtn} ${active ? site.compareActive : ""}`}
			aria-pressed={active}
			disabled={!active && slugs.length >= 3}
			onClick={() =>
				writeCompare(
					active
						? slugs.filter((entry) => entry !== slug)
						: [...slugs, slug].slice(0, 3),
				)
			}
		>
			{active ? "✓ " : "+ "}
			{t("mer.landing.compare")}
		</button>
	);
}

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
													CATEGORIES.find(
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

/* ---------------- Reading tools ---------------- */

export function ReadingProgress() {
	const [progress, setProgress] = useState(0);
	useEffect(() => {
		const onScroll = () => {
			const max =
				document.documentElement.scrollHeight - window.innerHeight;
			setProgress(
				max > 0 ? Math.min(1, window.scrollY / max) : 0,
			);
		};
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	return (
		<div
			className={site.readingProgress}
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(progress * 100)}
		>
			<span style={{ width: `${progress * 100}%` }} />
		</div>
	);
}

export function Toc({
	items,
}: {
	items: { id: string; label: string }[];
}) {
	const { t } = useLanguage();
	const [active, setActive] = useState("");
	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) setActive(entry.target.id);
				}
			},
			{ rootMargin: "-20% 0px -70% 0px" },
		);
		for (const item of items) {
			const element = document.getElementById(item.id);
			if (element) observer.observe(element);
		}
		return () => observer.disconnect();
	}, [items]);
	if (items.length < 2) return null;
	return (
		<nav className={site.toc} aria-label={t("mer.landing.tocTitle")}>
			<h2>{t("mer.landing.tocTitle")}</h2>
			<ul>
				{items.map((item) => (
					<li key={item.id}>
						<a
							href={`#${item.id}`}
							className={
								active === item.id ? site.tocActive : ""
							}
							aria-current={
								active === item.id ? "true" : undefined
							}
						>
							{item.label}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}

export function ShareButtons({ title }: { title: string }) {
	const { t } = useLanguage();
	const [copied, setCopied] = useState(false);
	return (
		<div className={site.shareRow} aria-label={t("mer.landing.shareLabel")}>
			<button
				type="button"
				className={styles.btnBrown}
				onClick={async () => {
					const url = window.location.href;
					if (navigator.share) {
						try {
							await navigator.share({ title, url });
							return;
						} catch {
							/* fall through to copy */
						}
					}
					await navigator.clipboard.writeText(url);
					setCopied(true);
					window.setTimeout(() => setCopied(false), 2500);
				}}
			>
				{copied
					? t("mer.landing.shareCopied")
					: t("mer.landing.shareCopy")}
			</button>
			<button
				type="button"
				className={styles.btnBrown}
				onClick={() => window.print()}
			>
				{t("mer.landing.sharePrint")}
			</button>
			<span role="status" aria-live="polite">
				{copied ? t("mer.landing.shareCopied") : ""}
			</span>
		</div>
	);
}

export function BackToTop() {
	const { t } = useLanguage();
	const [visible, setVisible] = useState(false);
	useEffect(() => {
		const onScroll = () => setVisible(window.scrollY > 900);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	if (!visible) return null;
	return (
		<button
			type="button"
			className={site.backToTop}
			aria-label={t("mer.landing.backToTop")}
			onClick={() =>
				window.scrollTo({
					top: 0,
					behavior: window.matchMedia(
						"(prefers-reduced-motion: reduce)",
					).matches
						? "auto"
						: "smooth",
				})
			}
		>
			↑
		</button>
	);
}

/* ---------------- Command palette (Ctrl/Cmd+K) ---------------- */

interface PaletteItem {
	href: string;
	titleVi: string;
	titleEn: string;
	kind: TaggedKind;
	haystack: string;
}

function buildIndex(): PaletteItem[] {
	const items: PaletteItem[] = [];
	for (const product of PRODUCTS)
		items.push({
			href: `/san-pham/${product.slug}`,
			titleVi: product.nameVi,
			titleEn: product.nameEn,
			kind: "product",
			haystack: `${product.nameVi} ${product.nameEn} ${product.descVi} ${product.descEn} ${product.slug}`,
		});
	for (const category of CATEGORIES)
		items.push({
			href: `/giai-phap/${category.slug}`,
			titleVi: category.name.vi,
			titleEn: category.name.en,
			kind: "category",
			haystack: `${category.name.vi} ${category.name.en} ${category.tagline.vi} ${category.tagline.en}`,
		});
	for (const example of EXAMPLES)
		items.push({
			href: `/vi-du/${example.slug}`,
			titleVi: example.name.vi,
			titleEn: example.name.en,
			kind: "example",
			haystack: `${example.name.vi} ${example.name.en} ${example.summary.vi} ${example.summary.en}`,
		});
	for (const article of ARTICLES)
		items.push({
			href: `/bai-viet/${article.slug}`,
			titleVi: article.title.vi,
			titleEn: article.title.en,
			kind: "article",
			haystack: `${article.title.vi} ${article.title.en} ${article.excerpt.vi} ${article.excerpt.en}`,
		});
	for (const guide of GUIDES)
		items.push({
			href: `/huong-dan/${guide.slug}`,
			titleVi: guide.title.vi,
			titleEn: guide.title.en,
			kind: "guide",
			haystack: `${guide.title.vi} ${guide.title.en} ${guide.excerpt.vi} ${guide.excerpt.en}`,
		});
	for (const project of PROJECTS)
		items.push({
			href: `/du-an/${project.slug}`,
			titleVi: project.name.vi,
			titleEn: project.name.en,
			kind: "project",
			haystack: `${project.name.vi} ${project.name.en} ${project.summary.vi} ${project.summary.en} ${project.type.vi} ${project.type.en}`,
		});
	for (const article of MODULE_ARTICLES)
		items.push({
			href: `/bai-viet/module/${article.slug}`,
			titleVi: article.title.vi,
			titleEn: article.title.en,
			kind: "article",
			haystack: `${article.title.vi} ${article.title.en} ${article.description.vi}`,
		});
	items.push(
		{
			href: "/uoc-tinh-chi-phi",
			titleVi: landingText.vi["mer.landing.estimatorSeoTitle"],
			titleEn: landingText.en["mer.landing.estimatorSeoTitle"],
			kind: "guide",
			haystack: "uoc tinh chi phi bao gia ngan sach estimate cost price budget",
		},
		{
			href: "/bang-gia",
			titleVi: landingText.vi["mer.landing.pricingPaletteTitle"],
			titleEn: landingText.en["mer.landing.pricingPaletteTitle"],
			kind: "guide",
			haystack: "bang gia bao gia goi starter business platform erp chi phi pricing packages cost",
		},
		{
			href: "/thu-vien-hinh-anh",
			titleVi: landingText.vi["mer.landing.galleryPaletteTitle"],
			titleEn: landingText.en["mer.landing.galleryPaletteTitle"],
			kind: "guide",
			haystack: "thu vien hinh anh gallery minh hoa crm erp dashboard image library",
		},
		{
			href: "/dat-lich-tu-van",
			titleVi: landingText.vi["mer.landing.bookingSeoTitle"],
			titleEn: landingText.en["mer.landing.bookingSeoTitle"],
			kind: "guide",
			haystack: "dat lich tu van hen gap sai gon booking consultation",
		},
	);
	items.push({
		href: "/portfolio",
		titleVi: "Leader team dev MER",
		titleEn: "MER dev team leader",
		kind: "project",
		haystack: "portfolio leader team dev mer tech lead",
	});
	for (const policy of POLICIES)
		items.push({
			href: `/chinh-sach/${policy.slug}`,
			titleVi: policy.name.vi,
			titleEn: policy.name.en,
			kind: "policy",
			haystack: `${policy.name.vi} ${policy.name.en} ${policy.summary.vi} ${policy.summary.en}`,
		});
	return items;
}

const KIND_KEY: Record<TaggedKind, string> = {
	product: "mer.landing.typeModule",
	category: "mer.landing.typeCategory",
	example: "mer.landing.typeExample",
	article: "mer.landing.typeArticle",
	guide: "mer.landing.typeGuide",
	policy: "mer.landing.typePolicy",
	project: "mer.landing.typeProject",
};

export function CommandPalette() {
	const { t, language } = useLanguage();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [active, setActive] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);
	const index = useMemo(buildIndex, []);
	const results = useMemo(() => {
		if (!query.trim()) {
			const hot = ["/bang-gia", "/uoc-tinh-chi-phi", "/dat-lich-tu-van", "/portfolio", "/du-an/wifiprovn"];
			const picked = hot
				.map((href) => index.find((item) => item.href === href))
				.filter(Boolean) as PaletteItem[];
			return [...picked, ...index.filter((item) => !hot.includes(item.href))].slice(0, 8);
		}
		const needle = normalizeSearchText(query);
		const score = (item: PaletteItem) => {
			const title = normalizeSearchText(
				`${item.titleVi} ${item.titleEn}`,
			);
			if (title.startsWith(needle)) return 0;
			if (title.includes(needle)) return 1;
			return 2;
		};
		return index
			.filter((item) => matchesSearch(item.haystack, query))
			.sort((a, b) => score(a) - score(b))
			.slice(0, 24);
	}, [index, query]);
	const groups = useMemo(() => {
		const map = new Map<TaggedKind, PaletteItem[]>();
		for (const item of results) {
			const list = map.get(item.kind) ?? [];
			list.push(item);
			map.set(item.kind, list);
		}
		return [...map.entries()];
	}, [results]);
	const flat = groups.flatMap(([, list]) => list);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				setOpen((value) => !value);
			}
		};
		const onOpen = () => setOpen(true);
		window.addEventListener("keydown", onKey);
		window.addEventListener("mer-open-palette", onOpen);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("mer-open-palette", onOpen);
		};
	}, []);
	useEffect(() => {
		if (open) {
			setQuery("");
			setActive(0);
			window.setTimeout(() => inputRef.current?.focus(), 30);
		}
	}, [open ]);
	if (!open) return null;
	return (
		<div
			className={site.paletteBackdrop}
			role="presentation"
			onMouseDown={(event) => {
				if (event.target === event.currentTarget) setOpen(false);
			}}
		>
			<div
				className={site.palette}
				role="dialog"
				aria-modal="true"
				aria-label={t("mer.landing.searchSite")}
			>
				<input
					ref={inputRef}
					type="search"
					role="combobox"
					aria-expanded={flat.length > 0}
					aria-controls="mer-palette-list"
					value={query}
					placeholder={t("mer.landing.searchPalettePlaceholder")}
					aria-label={t("mer.landing.searchSite")}
					onChange={(event) => {
						setQuery(event.target.value);
						setActive(0);
					}}
					onKeyDown={(event) => {
						if (event.key === "ArrowDown") {
							event.preventDefault();
							setActive((a) =>
								Math.min(a + 1, flat.length - 1),
							);
						} else if (event.key === "ArrowUp") {
							event.preventDefault();
							setActive((a) => Math.max(a - 1, 0));
						} else if (event.key === "Enter") {
							const item = flat[active];
							if (item) {
								setOpen(false);
								router.push(item.href);
							}
						} else if (event.key === "Escape") {
							setOpen(false);
						} else if (event.key === "Tab") {
							event.preventDefault();
							inputRef.current?.focus();
						}
					}}
				/>
				<p className={site.paletteHint}>
					{t("mer.landing.searchPaletteHint")}
				</p>
				<div id="mer-palette-list" role="listbox" className={site.paletteList}>
					{flat.length === 0 ? (
						<p className={site.emptyState}>
							{t("mer.landing.noResults")}
						</p>
					) : (
						groups.map(([kind, list]) => (
							<div key={kind}>
								<h3>
									{t(KIND_KEY[kind] as never)}
								</h3>
								<ul>
									{list.map((item) => {
										const flatIndex = flat.indexOf(item);
										return (
											<li
												key={item.href}
												role="option"
												aria-selected={
													flatIndex === active
												}
												className={
													flatIndex === active
														? site.suggestActive
														: ""
												}
												onMouseEnter={() =>
													setActive(flatIndex)
												}
												onMouseDown={(event) => {
													event.preventDefault();
													setOpen(false);
													router.push(item.href);
												}}
											>
												<Highlight
													text={
														language === "vi"
															? item.titleVi
															: item.titleEn
													}
													query={query}
												/>
											</li>
										);
									})}
								</ul>
							</div>
						))
					)}
				</div>
			</div>
		</div>
	);
}

export function PaletteButton() {
	const { t } = useLanguage();
	return (
		<button
			type="button"
			className={site.paletteBtn}
			aria-label={t("mer.landing.searchSite")}
			title={t("mer.landing.searchSite")}
			onClick={() =>
				window.dispatchEvent(new Event("mer-open-palette"))
			}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<circle cx="11" cy="11" r="7" />
				<path d="m20 20-3.8-3.8" />
			</svg>
			<kbd aria-hidden="true">{"Ctrl K"}</kbd>
		</button>
	);
}
