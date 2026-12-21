import type { Metadata } from "next";
import { AboutView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";
import { JsonLd, webPageJsonLd } from "../../components/site/jsonld";
import { landingText } from "../../components/landing/locales";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoAboutTitle",
	"mer.landing.seoAboutDesc",
	"/gioi-thieu",
);

export default function AboutPage() {
	return (
		<>
			<JsonLd
				data={webPageJsonLd({
					type: "AboutPage",
					name: landingText.vi["mer.landing.seoAboutTitle"],
					description: landingText.vi["mer.landing.seoAboutDesc"],
					path: "/gioi-thieu",
				})}
			/>
			<AboutView />
		</>
	);
}
