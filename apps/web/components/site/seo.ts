/**
 * Shared SEO metadata builder for inner pages. The apex
 * (mercms.shop) is the indexable public surface, so every page
 * carries its own title, description, canonical URL and Open Graph
 * poster image, mirroring the home page policy.
 */
import type { Metadata } from "next";
import { landingText, type LandingKey } from "../landing/locales";

export function pageMetadata({
	title,
	description,
	path,
}: {
	title: string;
	description: string;
	path: string;
}): Metadata {
	const canonicalUrl = `https://mercms.shop${path}`;
	return {
		title,
		description,
		alternates: { canonical: canonicalUrl },
		robots: { index: true, follow: true },
		openGraph: {
			title,
			description,
			url: canonicalUrl,
			type: "website",
			locale: "vi_VN",
			images: [
				{
					url: "https://mercms.shop/images/mer-poster-backend.svg",
					width: 900,
					height: 1125,
					alt: landingText.vi["mer.landing.heroPosterAlt"],
				},
			],
		},
	};
}

export function staticPageMetadata(
	titleKey: LandingKey,
	descriptionKey: LandingKey,
	path: string,
): Metadata {
	return pageMetadata({
		title: landingText.vi[titleKey],
		description: landingText.vi[descriptionKey],
		path,
	});
}
