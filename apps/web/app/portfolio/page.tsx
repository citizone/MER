import type { Metadata } from "next";
import { PortfolioView } from "../../components/site/views-extra";
import { pageMetadata } from "../../components/site/seo";
import { landingText } from "../../components/landing/locales";

export const metadata: Metadata = pageMetadata({
	title: landingText.vi["mer.landing.portfolioSeoTitle"],
	description: landingText.vi["mer.landing.portfolioSeoDesc"],
	path: "/portfolio",
	image: "/images/mer-leader-og-illustration.svg",
	imageAlt: landingText.vi["mer.landing.leaderName"],
});

export default function PortfolioPage() {
	return <PortfolioView />;
}
