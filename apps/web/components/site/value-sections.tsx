"use client";

/**
 * Reusable value-story sections for the MER public site.
 *
 * Integration points (for merging with the home/pricing/blog streams):
 * - Home (stream A): <WhyWorthItSection/> after the hero/pain block,
 *   <ProofSection/> before testimonials/CTA, <ValueCtaSection/> last.
 * - Pricing (stream B): <InvestmentLevelsSection/> above the package
 *   table, <MoneyFaqSection/> below it.
 * - Blog/projects/contact (stream C): <DevTeamChecklistSection/> and
 *   <CompareWaysSection/> as standalone blocks; every card links to a
 *   real detail page (/du-an, /san-pham, /bang-gia, /uoc-tinh-chi-phi,
 *   /dat-lich-tu-van) or the real admin demo.
 * - The assembled page lives at /gia-tri (app/gia-tri/page.tsx).
 * Content is bilingual data in value-content.ts; styling is scoped in
 * value.module.css and inherits the landing palette variables.
 */
import Link from "next/link";
import { DemoEnterButton } from "./demo-enter";
import { useLanguage, type Localized } from "./language";
import {
	CHECKLIST,
	COMPARE_HEADS,
	COMPARE_ROWS,
	HIDDEN_COSTS,
	INVESTMENT_LEVELS,
	MONEY_FAQ,
	PROOF_CARDS,
	PROOF_STATS,
	VALUE_COPY,
	VALUE_SECTIONS as S,
} from "./value-content";
import styles from "./value.module.css";

function Head({ kicker, title, lead }: { kicker: Localized; title: Localized; lead?: Localized }) {
	const { pick } = useLanguage();
	return (
		<div className={styles.head}>
			<p className={styles.kicker}>{pick(kicker)}</p>
			<h2 className={styles.title}>{pick(title)}</h2>
			{lead ? <p className={styles.lead}>{pick(lead)}</p> : null}
		</div>
	);
}

export function ValueHeroSection() {
	const { pick } = useLanguage();
	return (
		<section className={`${styles.section} ${styles.sectionDark}`} aria-label={pick(VALUE_COPY.heroKicker)}>
			<div className={styles.wrap}>
				<div className={styles.head}>
					<p className={styles.kicker}>{pick(VALUE_COPY.heroKicker)}</p>
					<h1 className={styles.title}>{pick(VALUE_COPY.heroTitle)}</h1>
					<p className={styles.lead}>{pick(VALUE_COPY.heroLead)}</p>
				</div>
				<div className={styles.ctaRow} style={{ justifyContent: "flex-start", marginTop: 0 }}>
					<Link href="/uoc-tinh-chi-phi" className={styles.btnGold}>{pick(S.ctaEstimate)}</Link>
					<DemoEnterButton className={styles.btnOutline}>{pick(S.ctaDemo)}</DemoEnterButton>
				</div>
			</div>
		</section>
	);
}

export function WhyWorthItSection() {
	const { pick } = useLanguage();
	return (
		<section className={styles.section} aria-label={pick(S.whyKicker)}>
			<div className={styles.wrap}>
				<Head kicker={S.whyKicker} title={S.whyTitle} lead={S.whyLead} />
				<div className={styles.grid2}>
					{HIDDEN_COSTS.map((item) => (
						<article key={item.id} className={styles.card}>
							<h3>{pick(item.title)}</h3>
							<p><strong>{pick(S.painLabel)}:</strong> {pick(item.pain)}</p>
							<p><strong>{pick(S.merLabel)}:</strong> {pick(item.mer)}</p>
							<p className={styles.benefit}>{pick(S.benefitLabel)}: {pick(item.benefit)}</p>
							<p className={styles.example}>{pick(item.example)}</p>
						</article>
					))}
				</div>
			</div>
		</section>
	);
}

const LEVEL_HREFS: Record<string, string> = {
	starter: "/bang-gia",
	business: "/uoc-tinh-chi-phi",
	platform: "/dat-lich-tu-van",
	erp: "/demo-admin",
};

export function InvestmentLevelsSection() {
	const { pick } = useLanguage();
	return (
		<section className={`${styles.section} ${styles.sectionDark}`} aria-label={pick(S.levelsKicker)}>
			<div className={styles.wrap}>
				<Head kicker={S.levelsKicker} title={S.levelsTitle} lead={S.levelsLead} />
				<div className={styles.grid4}>
					{INVESTMENT_LEVELS.map((level) => {
						const href = LEVEL_HREFS[level.id] ?? "/bang-gia";
						const external = href.startsWith("http");
						const inner = (
							<>
								<p className={styles.range}>{pick(level.range)}</p>
								<h3>{pick(level.name)}</h3>
								<ul>
									{level.gets.map((g) => (
										<li key={g.vi}>{pick(g)}</li>
									))}
								</ul>
								<p className={styles.example}>{pick(level.example)}</p>
								<span className={styles.cardCta}>{pick(level.nextStep)} →</span>
							</>
						);
						return external ? (
							<a key={level.id} href={href} target="_blank" rel="noreferrer" className={`${styles.card} ${styles.cardLink}`}>
								{inner}
							</a>
						) : (
							<Link key={level.id} href={href} className={`${styles.card} ${styles.cardLink}`}>
								{inner}
							</Link>
						);
					})}
				</div>
			</div>
		</section>
	);
}

export function ProofSection() {
	const { pick } = useLanguage();
	return (
		<section className={styles.section} aria-label={pick(S.proofKicker)}>
			<div className={styles.wrap}>
				<Head kicker={S.proofKicker} title={S.proofTitle} />
				<div className={styles.stats}>
					{PROOF_STATS.map((stat) => (
						<Link key={stat.label.vi} href={stat.href} className={styles.stat}>
							<strong>{stat.value}</strong>
							<span>{pick(stat.label)}</span>
						</Link>
					))}
				</div>
				<div className={styles.grid2}>
					{PROOF_CARDS.map((card) => {
						const inner = (
							<>
								<h3>{pick(card.title)}</h3>
								<p>{pick(card.body)}</p>
								<span className={styles.cardCta}>{pick(card.cta)} →</span>
							</>
						);
						return card.href.startsWith("http") ? (
							<a key={card.title.vi} href={card.href} target="_blank" rel="noreferrer" className={`${styles.card} ${styles.cardLink}`}>
								{inner}
							</a>
						) : (
							<Link key={card.title.vi} href={card.href} className={`${styles.card} ${styles.cardLink}`}>
								{inner}
							</Link>
						);
					})}
				</div>
			</div>
		</section>
	);
}

export function CompareWaysSection() {
	const { pick } = useLanguage();
	return (
		<section className={`${styles.section} ${styles.sectionAlt}`} aria-label={pick(S.compareKicker)}>
			<div className={styles.wrap}>
				<Head kicker={S.compareKicker} title={S.compareTitle} />
				<div className={styles.tableScroll}>
					<table className={styles.table}>
						<thead>
							<tr>
								<th>{pick(COMPARE_HEADS.criterion)}</th>
								<th>{pick(COMPARE_HEADS.template)}</th>
								<th>{pick(COMPARE_HEADS.freelance)}</th>
								<th className={styles.merCol}>{pick(COMPARE_HEADS.mer)}</th>
							</tr>
						</thead>
						<tbody>
							{COMPARE_ROWS.map((row) => (
								<tr key={row.criterion.vi}>
									<th scope="row">{pick(row.criterion)}</th>
									<td>{pick(row.template)}</td>
									<td>{pick(row.freelance)}</td>
									<td className={styles.merCol}>{pick(row.mer)}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</section>
	);
}

export function DevTeamChecklistSection() {
	const { pick } = useLanguage();
	return (
		<section className={styles.section} aria-label={pick(S.checkKicker)}>
			<div className={styles.wrap}>
				<Head kicker={S.checkKicker} title={S.checkTitle} />
				<ol className={styles.checklist}>
					{CHECKLIST.map((item) => (
						<li key={item.question.vi} className={styles.checkItem}>
							<h3>{pick(item.question)}</h3>
							<p>{pick(item.why)}</p>
							<p className={styles.benefit}>{pick(item.merAnswer)}</p>
						</li>
					))}
				</ol>
			</div>
		</section>
	);
}

export function MoneyFaqSection() {
	const { pick } = useLanguage();
	return (
		<section className={`${styles.section} ${styles.sectionAlt}`} aria-label={pick(S.faqKicker)}>
			<div className={styles.wrap}>
				<Head kicker={S.faqKicker} title={S.faqTitle} />
				<div className={styles.faqList}>
					{MONEY_FAQ.map((item) => (
						<details key={item.q.vi} className={styles.faqItem}>
							<summary>{pick(item.q)}</summary>
							<p>{pick(item.a)}</p>
						</details>
					))}
				</div>
			</div>
		</section>
	);
}

export function ValueCtaSection() {
	const { pick } = useLanguage();
	return (
		<section className={`${styles.section} ${styles.sectionDark}`} aria-label={pick(S.ctaTitle)}>
			<div className={`${styles.wrap} ${styles.ctaWrap}`}>
				<h2 className={styles.title}>{pick(S.ctaTitle)}</h2>
				<p className={styles.lead}>{pick(S.ctaLead)}</p>
				<div className={styles.ctaRow}>
					<Link href="/uoc-tinh-chi-phi" className={styles.btnGold}>{pick(S.ctaEstimate)}</Link>
					<DemoEnterButton className={styles.btnOutline}>{pick(S.ctaDemo)}</DemoEnterButton>
					<Link href="/dat-lich-tu-van" className={styles.btnOutline}>{pick(S.ctaBook)}</Link>
					<Link href="/bang-gia" className={styles.btnOutline}>{pick(S.ctaPricing)}</Link>
				</div>
			</div>
		</section>
	);
}
