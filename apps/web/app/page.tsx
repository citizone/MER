import type { Metadata } from "next";
import { pageMetadata, SITE_URL } from "../components/site/seo";
import LandingPage from "../components/landing/LandingPage";
import { landingText } from "../components/landing/locales";
import {
	fetchMerPlatformContent,
	resolveMerPlatformContent,
	sliceMerPlatformContentForLanding,
} from "../components/site/mer-platform";

/**
 * Apex home (https://mercms.com/) — public MER Platform landing page
 * (see components/landing/LandingPage.tsx): layout after the owner
 * Figma board, earthy-brown/gold MER palette, routes visitors to the
 * admin app, docs and contact email.
 *
 * SEO follows the domain policy (ARCH-18/PSEO-23): the apex is the indexable
 * public surface; metadata uses the same pageMetadata builder as every
 * inner page (index,follow + googleBot limits + canonical + PNG share card).
 */
const fallback = {
	heroKicker: landingText.vi["mer.landing.heroKicker"],
	heroTitle: `${landingText.vi["mer.landing.heroTitleA"]} ${landingText.vi["mer.landing.heroTitleB"]}`,
	heroLead: landingText.vi["mer.landing.heroLead"],
	ctaLabel: landingText.vi["mer.landing.heroCtaEstimate"],
	ctaHref: "/uoc-tinh-chi-phi",
	zaloUrl: "https://zalo.me/0938788091",
	zaloLabel: landingText.vi["mer.landing.contactZalo"],
	messengerUrl: "https://m.me/subin.subin.90",
	seoTitle: landingText.vi["mer.landing.seoTitle"],
	seoDescription: landingText.vi["mer.landing.seoDescription"],
	ogImageUrl: `${SITE_URL}/images/mer-wide-poster-backend.svg`,
	faq: [],
	pricing: [],
};

/**
 * SEO meta comes from the MER Platform admin (published settings / SEO
 * item for "/") when the public API answers, and from the built-in
 * landing copy otherwise — the page is identical until an admin
 * publishes a change. Rendered through the shared pageMetadata
 * builder so canonical/robots/OG match every inner page.
 */
export async function generateMetadata(): Promise<Metadata> {
	const content = await fetchMerPlatformContent("vi");
	const managed = resolveMerPlatformContent(fallback, content, "vi");
	return pageMetadata({
		title: managed.seoTitle,
		description: managed.seoDescription,
		path: "/",
		image: managed.ogImageUrl,
		imageAlt: landingText.vi["mer.landing.heroPosterAlt"],
	});
}

export default async function Home() {
	// No locale filter: the landing resolves vi/en client-side, so both
	// languages of FAQ/pricing/menu must arrive in one payload. Slice
	// to exactly what LandingPage renders before crossing to the
	// client — the full corpus (site-copy/articles) was ~1.4MB of
	// inline RSC payload on the live homepage.
	const platformContent = sliceMerPlatformContentForLanding(
		await fetchMerPlatformContent(),
	);
	return <LandingPage platformContent={platformContent} />;
}
