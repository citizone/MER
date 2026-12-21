import type { Metadata } from "next";
import { BookingView } from "../../components/site/premium-views";
import { pageMetadata } from "../../components/site/seo";
import { landingText } from "../../components/landing/locales";
import { JsonLd, webPageJsonLd } from "../../components/site/jsonld";

export const metadata: Metadata = pageMetadata({
	title: landingText.vi["mer.landing.bookingSeoTitle"],
	description: landingText.vi["mer.landing.bookingSeoDesc"],
	path: "/dat-lich-tu-van",
});

export default function BookingPage() {
	return (
		<>
			<JsonLd
				data={webPageJsonLd({
					type: "ContactPage",
					name: landingText.vi["mer.landing.bookingSeoTitle"],
					description: landingText.vi["mer.landing.bookingSeoDesc"],
					path: "/dat-lich-tu-van",
				})}
			/>
			<BookingView />
		</>
	);
}
