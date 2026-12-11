import type { Metadata } from "next";
import { buildSeoMetadata } from "@mer/ui";
import LandingPage from "../components/landing/LandingPage";
import { landingText } from "../components/landing/locales";

/**
 * Apex home (https://mercms.shop/) — public MER Platform landing page
 * (see components/landing/LandingPage.tsx): layout after the owner
 * Figma board, earthy-brown/gold MER palette, routes visitors to the
 * admin app, docs and contact email.
 *
 * SEO follows the domain policy (ARCH-18/PSEO-23): the apex is the indexable
 * public surface, so metadata is built with the shared @mer/ui SEO helper on
 * the "storefront" surface (index,follow + canonical + Open Graph).
 */
const seo = buildSeoMetadata({
    title: landingText.vi["mer.landing.seoTitle"],
    description: landingText.vi["mer.landing.seoDescription"],
    canonicalUrl: "https://mercms.shop/",
    surface: "storefront",
    locale: "vi_VN",
});

export const metadata: Metadata = {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalUrl },
    robots: seo.robots,
    openGraph: {
        title: seo.openGraph.title,
        description: seo.openGraph.description,
        url: seo.openGraph.url,
        type: seo.openGraph.type,
        locale: seo.openGraph.locale,
        siteName: "MER Platform",
        images: [
            {
                url: "https://mercms.shop/images/mer-poster-backend.svg",
                width: 900,
                height: 1125,
                alt: landingText.vi["mer.landing.heroPosterAlt"],
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: seo.title,
        description: seo.description,
        images: ["https://mercms.shop/images/mer-poster-backend.svg"],
    },
};

export default function Home() {
    return <LandingPage />;
}
