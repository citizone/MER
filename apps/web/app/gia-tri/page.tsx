import type { Metadata } from "next";
import {
	CompareWaysSection,
	DevTeamChecklistSection,
	InvestmentLevelsSection,
	MoneyFaqSection,
	ProofSection,
	ValueCtaSection,
	ValueHeroSection,
	WhyWorthItSection,
} from "../../components/site/value-sections";
import { MONEY_FAQ, VALUE_COPY } from "../../components/site/value-content";
import { pageMetadata } from "../../components/site/seo";
import { JsonLd, breadcrumbJsonLd, faqJsonLd } from "../../components/site/jsonld";

/**
 * "Why it's worth it" value-story page. Assembles the reusable
 * sections from components/site/value-sections.tsx; each section can
 * also be dropped into home/pricing/blog pages at merge time (see the
 * integration notes in that file). Ranges are reference only, so no
 * Offer/price structured data is declared.
 */
export const metadata: Metadata = pageMetadata({
	title: VALUE_COPY.seoTitle.vi,
	description: VALUE_COPY.seoDescription.vi,
	path: "/gia-tri",
	image: "/images/mer-wide-pain-cheap-trap.svg",
	imageAlt: VALUE_COPY.heroTitle.vi,
});

export default function ValuePage() {
	return (
		<>
			<JsonLd
				data={faqJsonLd(
					MONEY_FAQ.map((item) => ({ question: item.q.vi, answer: item.a.vi })),
				)}
			/>
			<JsonLd
				data={breadcrumbJsonLd([
					{ href: "/", label: "Trang chủ" },
					{ href: "/gia-tri", label: "Vì sao đáng đầu tư" },
				])}
			/>
			<ValueHeroSection />
			<WhyWorthItSection />
			<InvestmentLevelsSection />
			<ProofSection />
			<CompareWaysSection />
			<DevTeamChecklistSection />
			<MoneyFaqSection />
			<ValueCtaSection />
		</>
	);
}
