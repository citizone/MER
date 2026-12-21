"use client";

/**
 * Image gallery view (/thu-vien-hinh-anh): original MER illustrations
 * grouped by business pain point, with diacritic-free search, topic
 * chips, persisted list/grid toggle (mobile grid = 2 columns) and an
 * accessible lightbox (Esc / arrow keys, prev-next, related links).
 * UI strings are bilingual pairs kept in this file so the shared
 * landing dictionary stays untouched.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import gallery from "./gallery.module.css";
import { matchesSearch, useLanguage, type Localized } from "./language";
import { GALLERY_ITEMS, GALLERY_TOPICS, galleryTopicLabel, type GalleryItem, type GalleryTopicId } from "./gallery";
import { Breadcrumb, ContactChannels, Squiggle } from "./ui";
import { useViewMode, ViewToggle } from "./explorer";
import { imageFit } from "./images";

const UI = {
	kicker: { vi: "Thư viện hình ảnh MER", en: "MER image gallery" },
	title: {
		vi: "Hình minh họa cho từng nỗi đau doanh nghiệp",
		en: "Illustrations for every business pain point",
	},
	lead: {
		vi: "Mỗi hình là một tình huống quản trị quen thuộc — khách bị bỏ sót, kho thất thoát, trả lời chậm, số liệu rời rạc — kèm đường dẫn tới module và giải pháp xử lý đúng vấn đề đó.",
		en: "Each artwork shows a familiar management situation — missed customers, warehouse losses, slow replies, scattered data — with links to the module and solution that fix it.",
	},
	heroNote: {
		vi: "Toàn bộ hình minh họa do MER tự sáng tạo, không dùng ảnh stock hay ảnh khách hàng.",
		en: "All artwork is created by MER — no stock photos, no customer screenshots.",
	},
	home: { vi: "Trang chủ", en: "Home" },
	crumb: { vi: "Thư viện hình ảnh", en: "Image gallery" },
	searchLabel: { vi: "Tìm hình theo chủ đề", en: "Search artwork by topic" },
	searchPlaceholder: {
		vi: "Ví dụ: kho, bao mat, KPI, SEO… (gõ không dấu vẫn ra)",
		en: "E.g. warehouse, security, KPI, SEO… (diacritics optional)",
	},
	allTopics: { vi: "Tất cả", en: "All" },
	results: { vi: "hình", en: "artworks" },
	clear: { vi: "Xóa bộ lọc", en: "Clear filters" },
	empty: {
		vi: "Chưa có hình nào khớp. Thử từ khóa ngắn hơn hoặc chọn chủ đề khác.",
		en: "No artwork matches yet. Try a shorter keyword or another topic.",
	},
	newBadge: { vi: "Mới", en: "New" },
	openImage: { vi: "Xem hình lớn:", en: "View larger:" },
	credit: {
		vi: "Hình minh họa do đội MER sáng tạo cho MER Platform. Muốn một bộ hình riêng cho thương hiệu của bạn? Nhắn Zalo 093.878.8091 hoặc Messenger để trao đổi.",
		en: "Artwork created by the MER team for MER Platform. Want a set made for your own brand? Message Zalo 093.878.8091 or Messenger to talk.",
	},
	ctaTitle: {
		vi: "Thấy đúng nỗi đau của doanh nghiệp mình?",
		en: "See your own business pain point here?",
	},
	ctaText: {
		vi: "Nhắn cho MER tình huống của bạn, đội ngũ sẽ đề xuất module và lộ trình triển khai phù hợp — gặp trực tiếp tại Sài Gòn nếu bạn muốn.",
		en: "Tell MER about your situation and the team will suggest the right modules and rollout path — meet in person in Saigon if you like.",
	},
	close: { vi: "Đóng hình lớn", en: "Close large view" },
	prev: { vi: "Hình trước", en: "Previous artwork" },
	next: { vi: "Hình tiếp theo", en: "Next artwork" },
	related: { vi: "Xem thêm:", en: "Related:" },
	dialogLabel: { vi: "Xem hình minh họa lớn", en: "Large artwork view" },
} satisfies Record<string, Localized>;

function GalleryCard({
	item,
	onOpen,
}: {
	item: GalleryItem;
	onOpen: (item: GalleryItem) => void;
}) {
	const { pick } = useLanguage();
	return (
		<li
			className={gallery.card}
			onClick={(event) => {
				/* Whole card opens the lightbox; inner links keep their
				   own destination and text selection is left alone. */
				if ((event.target as HTMLElement).closest("a, button")) return;
				if (window.getSelection()?.toString()) return;
				onOpen(item);
			}}
		>
			<button
				type="button"
				className={gallery.thumbBtn}
				onClick={() => onOpen(item)}
				aria-label={`${pick(UI.openImage)} ${pick(item.title)}`}
			>
				<Image
					src={item.src}
					data-fit={imageFit(item.src)}
					alt={pick(item.alt)}
					width={800}
					height={600}
					sizes="(max-width: 720px) 46vw, 380px"
				/>
				{item.isNew ? <span className={gallery.newBadge}>{pick(UI.newBadge)}</span> : null}
			</button>
			<div className={gallery.cardBody}>
				<span className={gallery.topicTag}>{pick(galleryTopicLabel(item.topic))}</span>
				<h3>{pick(item.title)}</h3>
				<p>{pick(item.caption)}</p>
				<div className={gallery.cardLinks}>
					{item.links.map((link) => (
						<Link key={link.href} href={link.href}>
							{pick(link.label)} →
						</Link>
					))}
				</div>
			</div>
		</li>
	);
}

export function GalleryView() {
	const { pick } = useLanguage();
	const [query, setQuery] = useState("");
	const [topic, setTopic] = useState<GalleryTopicId | "">("");
	const [view, setView] = useViewMode("thu-vien-hinh-anh", "grid");
	const [openId, setOpenId] = useState<string | null>(null);
	const closeRef = useRef<HTMLButtonElement>(null);

	const items = useMemo<GalleryItem[]>(
		() =>
			GALLERY_ITEMS.filter((item) => {
				if (topic && item.topic !== topic) return false;
				const label = galleryTopicLabel(item.topic);
				const haystack = [
					item.title.vi,
					item.title.en,
					item.caption.vi,
					item.caption.en,
					item.alt.vi,
					item.alt.en,
					label.vi,
					label.en,
					item.id,
				].join(" ");
				return matchesSearch(haystack, query);
			}),
		[query, topic],
	);

	const openIndex = openId ? items.findIndex((item) => item.id === openId) : -1;
	const openItem = openIndex >= 0 ? items[openIndex] : undefined;

	const step = useCallback(
		(delta: number) => {
			if (openIndex < 0 || items.length === 0) return;
			const next = items[(openIndex + delta + items.length) % items.length];
			if (next) setOpenId(next.id);
		},
		[items, openIndex],
	);

	useEffect(() => {
		if (!openItem) return;
		closeRef.current?.focus();
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpenId(null);
			else if (event.key === "ArrowLeft") step(-1);
			else if (event.key === "ArrowRight") step(1);
		};
		document.addEventListener("keydown", onKey);
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		return () => {
			document.removeEventListener("keydown", onKey);
			document.body.style.overflow = previousOverflow;
		};
	}, [openItem, step]);

	return (
		<>
			<section className={site.pageHero}>
				<Squiggle className={`${styles.squiggle} ${styles.squiggleHero}`} />
				<div className={`${styles.container} ${site.pageHeroGrid}`}>
					<div>
						<Breadcrumb
							items={[
								{ href: "/", label: pick(UI.home) },
								{ label: pick(UI.crumb) },
							]}
						/>
						<p className={styles.kicker}>{pick(UI.kicker)}</p>
						<h1 className={site.pageTitle}>{pick(UI.title)}</h1>
						<p className={site.pageLead}>{pick(UI.lead)}</p>
						<p className={gallery.heroNote}>{pick(UI.heroNote)}</p>
					</div>
					<figure className={site.heroVisual}>
<Link href="/san-pham" className={site.imgLink} aria-label={pick(GALLERY_ITEMS[1]!.alt)}>
						<Image
							src="/images/mer-wide-pain-erp-command.svg"
							data-fit={imageFit("/images/mer-wide-pain-erp-command.svg")}
							alt={pick(GALLERY_ITEMS[1]!.alt)}
							width={800}
							height={600}
							sizes="(max-width: 820px) 92vw, 460px"
							priority
						/>
					</Link>
</figure>
				</div>
			</section>

			<section className={styles.section}>
				<div className={styles.container}>
					<div className={gallery.toolbar}>
						<label className={gallery.searchBox}>
							{pick(UI.searchLabel)}
							<input
								type="search"
								value={query}
								onChange={(event: React.ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
								placeholder={pick(UI.searchPlaceholder)}
								autoComplete="off"
							/>
						</label>
						<ViewToggle view={view} onChange={setView} />
					</div>

					<ul className={site.chipRow} aria-label={pick(UI.searchLabel)}>
						<li>
							<button
								type="button"
								className={`${site.chip} ${topic === "" ? site.chipActive : ""}`}
								aria-pressed={topic === ""}
								onClick={() => setTopic("")}
							>
								{pick(UI.allTopics)} ({GALLERY_ITEMS.length})
							</button>
						</li>
						{GALLERY_TOPICS.map((item) => {
							const count = GALLERY_ITEMS.filter((entry) => entry.topic === item.id).length;
							return (
								<li key={item.id}>
									<button
										type="button"
										className={`${site.chip} ${topic === item.id ? site.chipActive : ""}`}
										aria-pressed={topic === item.id}
										onClick={() => setTopic(topic === item.id ? "" : item.id)}
									>
										{pick(item.label)} ({count})
									</button>
								</li>
							);
						})}
					</ul>

					<div className={gallery.resultLine} aria-live="polite">
						<h2>
							{items.length} {pick(UI.results)}
						</h2>
						{query || topic ? (
							<button
								type="button"
								className={gallery.clearBtn}
								onClick={() => {
									setQuery("");
									setTopic("");
								}}
							>
								{pick(UI.clear)}
							</button>
						) : null}
					</div>

					{items.length > 0 ? (
						<ul className={view === "grid" ? gallery.grid : gallery.list}>
							{items.map((item) => (
								<GalleryCard key={item.id} item={item} onOpen={(entry) => setOpenId(entry.id)} />
							))}
						</ul>
					) : (
						<p className={gallery.emptyState}>{pick(UI.empty)}</p>
					)}

					<p className={gallery.creditNote}>{pick(UI.credit)}</p>
				</div>
			</section>

			<section className={styles.ctaBand}>
				<div className={styles.container}>
					<h2>{pick(UI.ctaTitle)}</h2>
					<p>{pick(UI.ctaText)}</p>
					<ContactChannels formHref="/dat-lich-tu-van" />
				</div>
			</section>

			{openItem ? (
				<div
					className={gallery.lightboxBackdrop}
					onClick={(event: React.MouseEvent<HTMLDivElement>) => {
						if (event.target === event.currentTarget) setOpenId(null);
					}}
				>
					<div
						className={gallery.lightbox}
						role="dialog"
						aria-modal="true"
						aria-label={`${pick(UI.dialogLabel)}: ${pick(openItem.title)}`}
					>
						<button
							type="button"
							ref={closeRef}
							className={`${gallery.lightboxBtn} ${gallery.closeBtn}`}
							onClick={() => setOpenId(null)}
							aria-label={pick(UI.close)}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
								<path d="M5 5l14 14M19 5L5 19" />
							</svg>
						</button>
						<button
							type="button"
							className={`${gallery.lightboxBtn} ${gallery.prevBtn}`}
							onClick={() => step(-1)}
							aria-label={pick(UI.prev)}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
								<path d="m14.5 5.5-6.5 6.5 6.5 6.5" />
							</svg>
						</button>
						<button
							type="button"
							className={`${gallery.lightboxBtn} ${gallery.nextBtn}`}
							onClick={() => step(1)}
							aria-label={pick(UI.next)}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
								<path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
							</svg>
						</button>
						<figure>
							<button type="button" className={gallery.lightboxImgBtn} onClick={() => step(1)} aria-label={pick(UI.next)}>
								<Image
									src={openItem.src}
									data-fit={imageFit(openItem.src)}
								alt={pick(openItem.alt)}
								width={800}
								height={600}
								sizes="(max-width: 960px) 94vw, 920px"
								/>
							</button>
							<figcaption className={gallery.lightboxBody}>
								<div className={gallery.lightboxMeta}>
									<span className={gallery.topicTag}>{pick(galleryTopicLabel(openItem.topic))}</span>
									<span>
										{openIndex + 1} / {items.length}
									</span>
								</div>
								<h2>{pick(openItem.title)}</h2>
								<p>{pick(openItem.caption)}</p>
								<p>{pick(UI.heroNote)}</p>
								<div className={gallery.lightboxLinks}>
									<span className={gallery.topicTag}>{pick(UI.related)}</span>
									{openItem.links.map((link) => (
										<Link key={link.href} href={link.href} onClick={() => setOpenId(null)}>
											{pick(link.label)} →
										</Link>
									))}
								</div>
							</figcaption>
						</figure>
					</div>
				</div>
			) : null}
		</>
	);
}
