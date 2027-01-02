import type { Metadata } from "next";
import { PricingView } from "../../components/site/pricing-view";
import {
	fetchMerPlatformContent,
	resolveFlexPricingConfig,
} from "../../components/site/mer-platform";
import {
	PRICING_COPY,
	PRICING_FAQ,
	PRICING_PACKAGES,
} from "../../components/site/pricing";
import { pageMetadata } from "../../components/site/seo";
import {
	JsonLd,
	breadcrumbJsonLd,
	faqJsonLd,
	pricingJsonLd,
} from "../../components/site/jsonld";

/**
 * Reference pricing page. Ranges mirror the estimator base ranges;
 * no Offer/price structured data is declared because every range is
 * a reference only and the binding quote follows a scope survey.
 * SiteShell (header/footer/language) wraps this page via app/layout,
 * exactly like the other inner pages.
 */
export const metadata: Metadata = pageMetadata({
	title: PRICING_COPY.seoTitle,
	description: PRICING_COPY.seoDescription,
	path: "/bang-gia",
	image: "/images/mer-wide-pain-cost-saving.svg",
	imageAlt: PRICING_COPY.heroImageAlt.vi,
});

export default async function PricingPage() {
	const flexConfig = resolveFlexPricingConfig(
		await fetchMerPlatformContent(),
	);
	return (
		<>
			<JsonLd
				data={faqJsonLd(
					PRICING_FAQ.map((item) => ({
						question: item.question.vi,
						answer: item.answer.vi,
					})),
				)}
			/>
			<JsonLd
				data={pricingJsonLd(
					PRICING_PACKAGES.map((item) => ({
						name: item.name.vi,
						description: item.tagline.vi,
					})),
				)}
			/>
			<JsonLd
				data={breadcrumbJsonLd([
					{ href: "/", label: PRICING_COPY.homeCrumb.vi },
					{ href: "/bang-gia", label: PRICING_COPY.pricingCrumb.vi },
				])}
			/>
			<PricingView flexConfig={flexConfig} />
		</>
	);
}
