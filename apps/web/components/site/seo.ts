/**
 * Shared SEO metadata builder for inner pages. The apex
 * (mercms.shop) is the indexable public surface, so every page
 * carries its own title, description, canonical URL, Open Graph and
 * Twitter card, mirroring the home page policy. Filter/view query
 * parameters never change the canonical: it always points at the
 * clean page URL so Google indexes one copy.
 */
import type { Metadata } from "next";
import { landingText, type LandingKey } from "../landing/locales";

export const SITE_URL = "https://mercms.shop";

export function pageMetadata({
	title,
	description,
	path,
	type = "website",
	image,
	imageAlt,
	noIndex = false,
}: {
	title: string;
	description: string;
	path: string;
	type?: "website" | "article";
	image?: string;
	imageAlt?: string;
	noIndex?: boolean;
}): Metadata {
	const canonicalUrl = `${SITE_URL}${path}`;
	// Keep meta descriptions inside the snippet window: cut at a
	// sentence boundary when possible, never mid-word.
	if (description.length > 160) {
		const cut = description.slice(0, 160);
		const sentence = cut.lastIndexOf(". ");
		description =
			sentence > 100
				? cut.slice(0, sentence + 1)
				: `${cut.slice(0, cut.lastIndexOf(" "))}…`;
	}
	const imageUrl = image
		? image.startsWith("http")
			? image
			: `${SITE_URL}${image}`
		: `${SITE_URL}/images/mer-poster-backend.svg`;
	const alt = imageAlt ?? landingText.vi["mer.landing.heroPosterAlt"];
	return {
		title,
		description,
		alternates: { canonical: canonicalUrl },
		robots: noIndex
			? { index: false, follow: true }
			: {
					index: true,
					follow: true,
					googleBot: {
						index: true,
						follow: true,
						"max-image-preview": "large",
						"max-snippet": -1,
					},
				},
		openGraph: {
			title,
			description,
			url: canonicalUrl,
			siteName: "MER Platform",
			type,
			locale: "vi_VN",
			images: [{ url: imageUrl, width: 800, height: 600, alt }],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: [{ url: imageUrl, alt }],
		},
	};
}

export function staticPageMetadata(
	titleKey: LandingKey,
	descriptionKey: LandingKey,
	path: string,
	options?: { noIndex?: boolean },
): Metadata {
	return pageMetadata({
		title: landingText.vi[titleKey],
		description: landingText.vi[descriptionKey],
		path,
		noIndex: options?.noIndex,
	});
}
