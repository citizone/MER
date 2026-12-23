import type { Metadata } from "next";
import { NotFoundView } from "../components/site/not-found-view";
import { landingText } from "../components/landing/locales";

export const metadata: Metadata = {
	title: landingText.vi["mer.landing.notFoundTitle"],
	description: landingText.vi["mer.landing.seoDescriptionShort"],
	// A 404 must stay crawlable so Google sees the status and the
	// noindex; it carries no canonical of its own.
	robots: { index: false, follow: true },
	openGraph: {
		title: landingText.vi["mer.landing.notFoundTitle"],
		description: landingText.vi["mer.landing.seoDescriptionShort"],
		siteName: "MER Platform",
		type: "website",
		locale: "vi_VN",
	},
};

export default function NotFound() {
	return <NotFoundView />;
}
