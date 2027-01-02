import type { Metadata } from "next";
import { EstimatorView } from "../../components/site/premium-views";
import {
	fetchMerPlatformContent,
	resolveFlexPricingConfig,
} from "../../components/site/mer-platform";
import { pageMetadata } from "../../components/site/seo";
import { landingText } from "../../components/landing/locales";
import { JsonLd, webPageJsonLd } from "../../components/site/jsonld";

export const metadata: Metadata = pageMetadata({
	title: landingText.vi["mer.landing.estimatorSeoTitle"],
	description: landingText.vi["mer.landing.estimatorSeoDesc"],
	path: "/uoc-tinh-chi-phi",
});

export default async function EstimatorPage() {
	const flexConfig = resolveFlexPricingConfig(
		await fetchMerPlatformContent(),
	);
	return (
		<>
			<JsonLd
				data={webPageJsonLd({
					type: "WebPage",
					name: landingText.vi["mer.landing.estimatorSeoTitle"],
					description: landingText.vi["mer.landing.estimatorSeoDesc"],
					path: "/uoc-tinh-chi-phi",
				})}
			/>
			<EstimatorView flexConfig={flexConfig} />
		</>
	);
}
