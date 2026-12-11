import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { landingText } from "../components/landing/locales";
import SiteShell from "../components/site/SiteShell";
import {
	JsonLd,
	organizationJsonLd,
	websiteJsonLd,
} from "../components/site/jsonld";
import "./globals.css";

/**
 * Google tag (gtag.js), measurement ID G-SS0HEQPR5S. Loaded only on
 * mercms.shop and its subdomains so localhost/preview traffic never
 * reaches the production property. The same snippet lives in the admin
 * root layout (frontend/src/app/layout.tsx) and the static docs pages
 * (infra/docs-site/*.html) — keep all copies in sync.
 */
const GOOGLE_TAG = `(function () {
    var host = window.location.hostname;
    if (host !== "mercms.shop" && !host.endsWith(".mercms.shop")) return;
    var script = document.createElement("script");
    script.async = true;
    script.src =
        "https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S";
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    function gtag() {
        window.dataLayer.push(arguments);
    }
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", "G-SS0HEQPR5S");
})();`;

/**
 * Root layout for the public apex app (mercms.shop). The apex is the
 * indexable storefront surface (ARCH-18/PSEO-23 host policy), so the layout
 * carries no blanket noindex — pages set their own metadata (the landing
 * page builds its SEO via @mer/ui buildSeoMetadata).
 *
 * The Be Vietnam Pro brand font and Playfair Display (display serif
 * with a Vietnamese subset, used for the MER wordmark/headings) are
 * loaded here. Landing styles are a scoped CSS module
 * (components/landing/landing.module.css); the old Velzon Bootstrap
 * landing stylesheet is no longer loaded.
 */
export const metadata: Metadata = {
	metadataBase: new URL("https://mercms.shop"),
	title: {
		default: landingText.vi["mer.landing.seoTitle"],
		template: "%s",
	},
	description: landingText.vi["mer.landing.seoDescriptionShort"],
	applicationName: "MER Platform",
	icons: {
		icon: "/images/mer-badge.svg",
		apple: "/images/mer-badge.svg",
	},
	manifest: "/manifest.webmanifest",
	robots: { index: true, follow: true },
	openGraph: {
		siteName: "MER Platform",
		type: "website",
		locale: "vi_VN",
	},
	twitter: { card: "summary_large_image" },
};

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="vi">
			<head>
				<Script id="google-tag" strategy="beforeInteractive">
					{GOOGLE_TAG}
				</Script>
				<link rel="preconnect" href="https://fonts.googleapis.com" />
				<link
					rel="preconnect"
					href="https://fonts.gstatic.com"
					crossOrigin="anonymous"
				/>
				<link
					href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Playfair+Display:wght@700;800;900&display=swap"
					rel="stylesheet"
				/>
			</head>
			<body>
				<JsonLd data={organizationJsonLd} />
				<JsonLd data={websiteJsonLd} />
				<SiteShell>{children}</SiteShell>
			</body>
		</html>
	);
}
