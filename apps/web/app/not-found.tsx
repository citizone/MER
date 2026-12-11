import type { Metadata } from "next";
import { NotFoundView } from "../components/site/views";
import { landingText } from "../components/landing/locales";

export const metadata: Metadata = {
	title: landingText.vi["mer.landing.notFoundTitle"],
	robots: { index: false, follow: true },
};

export default function NotFound() {
	return <NotFoundView />;
}
