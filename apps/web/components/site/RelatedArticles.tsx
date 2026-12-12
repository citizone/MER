"use client";

/**
 * "Read next on the same topic" blocks (luong L): compact whole-card
 * links interleaved in article/module/guide bodies, the end-of-article
 * same + adjacent category grids, the pillar block on category pages
 * and the pain -> solution -> module -> price/demo journey strip.
 * Selection lives in ./related-articles (scored, deterministic);
 * copy is local bilingual data so this stays merge-friendly with the
 * SEO/locale work in flight elsewhere.
 */
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "./language";
import type { JourneyLink, RelatedItem } from "./related-articles";
import styles from "./related-articles.module.css";
import { DemoEnterButton } from "./demo-enter";
import { imageFit } from "./images";

const COPY = {
	inlineTitle: {
		vi: "Đọc tiếp cùng chủ đề",
		en: "Keep reading on this topic",
	},
	inlineLead: {
		vi: "Bài liên quan trực tiếp tới phần bạn vừa đọc — đọc tiếp để hiểu trọn vấn đề trước khi quyết định.",
		en: "Directly related to what you just read — keep going to see the whole problem before deciding.",
	},
	endSameTitle: {
		vi: "Đọc tiếp: cùng danh mục và giải pháp liên quan",
		en: "Keep reading: same category and related solutions",
	},
	endNextTitle: {
		vi: "Bước tiếp theo: danh mục lân cận",
		en: "Next step: neighbouring topics",
	},
	pillarTitle: { vi: "Bài trụ cột của danh mục", en: "Pillar articles" },
	pillarLead: {
		vi: "Đọc các bài trụ cột trước để nắm khung vấn đề, rồi đi sâu vào từng bài chi tiết bên dưới.",
		en: "Start with the pillar articles to grasp the frame, then dive into the detailed pieces below.",
	},
	adjacentTitle: {
		vi: "Danh mục lân cận nên đọc tiếp",
		en: "Neighbouring categories to read next",
	},
	journeyTitle: {
		vi: "Từ nỗi lo tới giải pháp, giá và demo thật",
		en: "From pain point to solution, pricing and a real demo",
	},
	minutes: { vi: "phút đọc", en: "min read" },
	kind: {
		article: { vi: "Bài viết", en: "Article" },
		module: { vi: "Bài module", en: "Module article" },
		guide: { vi: "Hướng dẫn", en: "Guide" },
	},
};

function RelatedCard({
	item,
	compact,
}: {
	item: RelatedItem;
	compact?: boolean;
}) {
	const { pick } = useLanguage();
	return (
		<Link
			href={item.href}
			className={compact ? styles.cardCompact : styles.card}
			aria-label={pick(item.title)}
		>
			<span className={styles.thumb}>
				<Image
					src={item.image}
					data-fit={imageFit(item.image)}
					alt={pick(item.imageAlt)}
					width={320}
					height={200}
					sizes="(max-width: 640px) 34vw, 160px"
				/>
			</span>
			<span className={styles.body}>
				<span className={styles.meta}>
					<strong>{pick(COPY.kind[item.kind])}</strong>
					<span>{pick(item.categoryLabel)}</span>
					<span>
						{item.minutes} {pick(COPY.minutes)}
					</span>
				</span>
				<span className={styles.title}>{pick(item.title)}</span>
				<span className={styles.excerpt}>{pick(item.excerpt)}</span>
			</span>
		</Link>
	);
}

/** Inline block interleaved in the body (after opening / mid / pre-FAQ). */
export function RelatedInline({ items }: { items: RelatedItem[] }) {
	const { pick } = useLanguage();
	if (!items.length) return null;
	return (
		<aside className={styles.inline} aria-label={pick(COPY.inlineTitle)}>
			<p className={styles.inlineTitle}>{pick(COPY.inlineTitle)}</p>
			<p className={styles.inlineLead}>{pick(COPY.inlineLead)}</p>
			<div className={styles.inlineGrid}>
				{items.map((item) => (
					<RelatedCard key={item.id} item={item} compact />
				))}
			</div>
		</aside>
	);
}

/** End-of-article grids: same category, then adjacent/next step. */
export function RelatedEnd({
	endSame,
	endNext,
}: {
	endSame: RelatedItem[];
	endNext: RelatedItem[];
}) {
	const { pick } = useLanguage();
	return (
		<>
			{endSame.length ? (
				<section className={styles.endBlock}>
					<h2 className={styles.endTitle}>
						{pick(COPY.endSameTitle)}
					</h2>
					<div className={styles.endGrid}>
						{endSame.map((item) => (
							<RelatedCard key={item.id} item={item} />
						))}
					</div>
				</section>
			) : null}
			{endNext.length ? (
				<section className={styles.endBlock}>
					<h2 className={styles.endTitle}>
						{pick(COPY.endNextTitle)}
					</h2>
					<div className={styles.endGrid}>
						{endNext.map((item) => (
							<RelatedCard key={item.id} item={item} />
						))}
					</div>
				</section>
			) : null}
		</>
	);
}

/** Pillar block + adjacent categories on an article category page. */
export function CategoryPillar({
	pillars,
	adjacent,
}: {
	pillars: RelatedItem[];
	adjacent: {
		slug: string;
		name: { vi: string; en: string };
		description: { vi: string; en: string };
	}[];
}) {
	const { pick } = useLanguage();
	if (!pillars.length && !adjacent.length) return null;
	return (
		<section className={styles.pillar} aria-label={pick(COPY.pillarTitle)}>
			{pillars.length ? (
				<>
					<h2 className={styles.endTitle}>
						{pick(COPY.pillarTitle)}
					</h2>
					<p className={styles.inlineLead}>{pick(COPY.pillarLead)}</p>
					<div className={styles.endGrid}>
						{pillars.map((item) => (
							<RelatedCard key={item.id} item={item} compact />
						))}
					</div>
				</>
			) : null}
			{adjacent.length ? (
				<>
					<p className={styles.inlineTitle}>
						{pick(COPY.adjacentTitle)}
					</p>
					<ul className={styles.journeyList}>
						{adjacent.map((category) => (
							<li key={category.slug}>
								<Link
									href={`/bai-viet/danh-muc/${category.slug}`}
								>
									<strong>
										{pick({
											vi: `Bài viết về ${category.name.vi.toLowerCase()}`,
											en: `Articles on ${category.name.en.toLowerCase()}`,
										})}
									</strong>
									<span>{pick(category.description)}</span>
								</Link>
							</li>
						))}
					</ul>
				</>
			) : null}
		</section>
	);
}

/** Pain -> category/module/industry/project -> demo/price/estimate. */
export function JourneyStrip({ links }: { links: JourneyLink[] }) {
	const { pick } = useLanguage();
	if (!links.length) return null;
	return (
		<aside className={styles.journey} aria-label={pick(COPY.journeyTitle)}>
			<p className={styles.inlineTitle}>{pick(COPY.journeyTitle)}</p>
			<ul className={styles.journeyList}>
				{links.map((link) => (
					<li key={link.href}>
						{link.href === "/demo-admin" ? (
							// The journey's demo step enters the real admin in
							// one touch instead of detouring via the guide page.
							<DemoEnterButton className={styles.journeyDemoBtn}>
								<strong>{pick(link.label)}</strong>
								<span>{pick(link.desc)}</span>
							</DemoEnterButton>
						) : (
							<Link href={link.href}>
								<strong>{pick(link.label)}</strong>
								<span>{pick(link.desc)}</span>
							</Link>
						)}
					</li>
				))}
			</ul>
		</aside>
	);
}
