import { Suspense } from "react";
import type { Metadata } from "next";
import { ContactView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";
import { JsonLd, webPageJsonLd } from "../../components/site/jsonld";
import { landingText } from "../../components/landing/locales";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoContactTitle",
	"mer.landing.seoContactDesc",
	"/lien-he",
);

export default function ContactPage() {
	return (
		<>
			<JsonLd
				data={webPageJsonLd({
					type: "ContactPage",
					name: landingText.vi["mer.landing.seoContactTitle"],
					description: landingText.vi["mer.landing.seoContactDesc"],
					path: "/lien-he",
				})}
			/>
			<Suspense>
				<ContactView />
			</Suspense>
		</>
	);
}
